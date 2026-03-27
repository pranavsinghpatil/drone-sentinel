import logging
import os
from typing import List, Optional

import chromadb
from chromadb.utils import embedding_functions

from src.config import config

logger = logging.getLogger("AEGIS.FrameIndexer")


class FrameIndexer:
    """
    AEGIS Mission Memory System — Vector Store Layer.

    Architecture:
    - Collection `frames`  — every analysis frame (semantic search for QA)
    - Collection `alerts`  — threat events only (fast alert retrieval)

    Features:
    - MMR-style deduplication on retrieval (distance threshold)
    - Hybrid retrieval: semantic + optional metadata WHERE filter
    - Pattern summary: count of object_type in a zone (for temporal reasoning)
    - Mission stats: aggregations for mission debrief
    - Per-mission scoping via `mission_id` metadata
    """

    def __init__(self, db_dir: str = config.CHROMA_DB_DIR):
        os.makedirs(db_dir, exist_ok=True)
        self.client = chromadb.PersistentClient(path=db_dir)
        self.ef = embedding_functions.DefaultEmbeddingFunction()
        self._mission_id: Optional[str] = None

        self._frames_col = self.client.get_or_create_collection(
            name="sentryai_frames", embedding_function=self.ef
        )
        self._alerts_col = self.client.get_or_create_collection(
            name="sentryai_alerts", embedding_function=self.ef
        )
        logger.info("[Indexer] Collections 'sentryai_frames' and 'sentryai_alerts' ready.")

    # ── Ingest ────────────────────────────────────────────────────────────────
    def add_frame(
        self,
        timestamp: float,
        event: dict,
        telemetry: dict,
        threat_score: float = 0.0,
        threat_level: str = "INFO",
        threat_category: str = "none",
        confidence: float = 0.85,
        mission_id: str = "default",
        frame_id: str = "",
    ):
        """
        Stores a structured frame event + telemetry into the frames collection.
        Also writes to the alerts collection if threat_level is WARNING or CRITICAL.
        """
        zone       = telemetry.get("zone", "Unknown")
        altitude   = telemetry.get("altitude", 0.0)
        obj        = event.get("object", "none")
        color      = event.get("color", "unknown")
        action     = event.get("action", "none")
        location   = event.get("location", "unknown")
        description = event.get("description", "")
        fmt_time   = event.get("time", f"{int(timestamp//60):02d}:{int(timestamp%60):02d}")
        indicators = ",".join(event.get("threat_indicators", []))

        # Semantic document — rich natural language for embedding
        doc_text = (
            f"At {fmt_time} in zone {zone}, altitude {altitude:.0f}m, "
            f"a {color} {obj} was observed {action} at {location}. "
            f"{description}"
        )

        metadata = {
            "frame_id":          frame_id or f"frame_{timestamp}",
            "mission_id":        mission_id,
            "timestamp":         round(timestamp, 3),
            "format_time":       fmt_time,
            "altitude":          float(altitude),
            "zone":              zone,
            "object":            obj,
            "object_count":      int(event.get("object_count", 1)),
            "color":             color,
            "action":            action,
            "location":          location,
            "description":       description,
            "threat_score":      round(float(threat_score), 2),
            "threat_level":      threat_level,
            "threat_category":   threat_category,
            "confidence":        round(float(confidence), 3),
            "threat_indicators": indicators,
        }

        doc_id = f"{mission_id}_{frame_id or timestamp}"

        self._frames_col.add(documents=[doc_text], metadatas=[metadata], ids=[doc_id])

        # Mirror criticial/warning events into the fast-access alerts collection
        if threat_level in ("WARNING", "CRITICAL"):
            self._alerts_col.add(documents=[doc_text], metadatas=[metadata], ids=[f"alert_{doc_id}"])
            logger.info(
                f"[Indexer] ⚠ {threat_level} | score={threat_score:.1f} | {obj} {action} @ {location} [{fmt_time}]"
            )
        else:
            logger.debug(f"[Indexer] ✓ INFO | {obj} @ {location} [{fmt_time}]")

    # ── Semantic search with MMR deduplication ────────────────────────────────
    def search_frames(
        self,
        query: str,
        n_results: int = config.RAG_TOP_K,
        where: Optional[dict] = None,
        mission_id: Optional[str] = None,
    ) -> List[dict]:
        """
        Hybrid semantic search. Optionally filters by metadata (e.g. zone, object).
        Applies MMR-style deduplication to avoid near-duplicate results.
        """
        try:
            col_count = self._frames_col.count()
        except Exception:
            col_count = 0
        if col_count == 0:
            return []

        # Build where clause
        where_clause = {}
        if mission_id:
            where_clause["mission_id"] = {"$eq": mission_id}
        if where:
            where_clause.update(where)

        query_kwargs = dict(
            query_texts=[query],
            n_results=min(n_results * 2, col_count),  # fetch 2× for MMR filtering
            include=["documents", "metadatas", "distances"],
        )
        if where_clause:
            query_kwargs["where"] = where_clause

        try:
            raw = self._frames_col.query(**query_kwargs)
        except Exception as e:
            logger.warning(f"[Indexer] search_frames error: {e}")
            return []

        if not raw["metadatas"] or not raw["metadatas"][0]:
            return []

        metas     = raw["metadatas"][0]
        distances = raw["distances"][0] if raw.get("distances") else [0.0] * len(metas)

        # MMR deduplication: drop near-duplicate documents
        seen_descriptions: list[str] = []
        results = []
        for meta, dist in zip(metas, distances):
            desc = meta.get("description", "")
            is_dup = any(
                self._text_similarity(desc, seen) > (1.0 - config.MMR_DISTANCE_THRESHOLD)
                for seen in seen_descriptions
            )
            if not is_dup:
                results.append({**meta, "_distance": round(dist, 4)})
                seen_descriptions.append(desc)
            if len(results) >= n_results:
                break

        return results

    @staticmethod
    def _text_similarity(a: str, b: str) -> float:
        """Quick token overlap ratio (Jaccard) for MMR dedup — no heavy dependencies."""
        set_a = set(a.lower().split())
        set_b = set(b.lower().split())
        if not set_a or not set_b:
            return 0.0
        return len(set_a & set_b) / len(set_a | set_b)

    # ── Alerts fast-path ──────────────────────────────────────────────────────
    def get_all_alerts(self, mission_id: Optional[str] = None) -> List[dict]:
        """Returns all alerts sorted by threat_score descending."""
        try:
            col_count = self._alerts_col.count()
        except Exception:
            col_count = 0
        if col_count == 0:
            return []

        where = {"mission_id": {"$eq": mission_id}} if mission_id else None
        try:
            raw = self._alerts_col.get(where=where, include=["metadatas"])
            metas = raw.get("metadatas", [])
        except Exception:
            return []

        return sorted(metas, key=lambda m: m.get("threat_score", 0), reverse=True)

    # ── Temporal pattern summary ───────────────────────────────────────────────
    def get_pattern_summary(
        self, zone: str, object_type: str, mission_id: Optional[str] = None
    ) -> Optional[str]:
        """
        Returns a concise summary of how often `object_type` was seen in `zone`.
        Used by the Evaluator for temporal loitering detection without re-scanning full history.
        """
        try:
            col_count = self._frames_col.count()
        except Exception:
            col_count = 0
        if col_count == 0:
            return None

        where: dict = {
            "$and": [
                {"zone":   {"$eq": zone}},
                {"object": {"$eq": object_type}},
            ]
        }
        if mission_id:
            where["$and"].append({"mission_id": {"$eq": mission_id}})

        try:
            raw = self._frames_col.get(where=where, include=["metadatas"])
            metas = raw.get("metadatas", [])
        except Exception:
            return None

        if not metas:
            return None

        count = len(metas)
        timestamps = sorted(m.get("timestamp", 0) for m in metas)
        first_t = timestamps[0]
        last_t  = timestamps[-1]
        span    = last_t - first_t

        return (
            f"{object_type} seen {count}× in {zone} "
            f"(first: T+{first_t:.1f}s, last: T+{last_t:.1f}s, span: {span:.1f}s)."
        )

    # ── Mission statistics ────────────────────────────────────────────────────
    def get_mission_stats(self, mission_id: Optional[str] = None) -> dict:
        """
        Aggregate counts for mission debrief:
        - total frames indexed
        - counts by threat_level
        - unique objects seen
        - unique zones covered
        - highest threat_score in the mission
        """
        where = {"mission_id": {"$eq": mission_id}} if mission_id else None
        try:
            raw = self._frames_col.get(where=where, include=["metadatas"])
            metas = raw.get("metadatas", [])
        except Exception:
            metas = []

        stats = {
            "total_frames":   len(metas),
            "info_count":     sum(1 for m in metas if m.get("threat_level") == "INFO"),
            "warning_count":  sum(1 for m in metas if m.get("threat_level") == "WARNING"),
            "critical_count": sum(1 for m in metas if m.get("threat_level") == "CRITICAL"),
            "unique_objects": list({m.get("object") for m in metas if m.get("object") != "none"}),
            "unique_zones":   list({m.get("zone") for m in metas if m.get("zone")}),
            "max_threat_score": max((m.get("threat_score", 0) for m in metas), default=0.0),
        }
        return stats

    # ── Mission reset ─────────────────────────────────────────────────────────
    def reset_collection(self):
        """Clear both collections for a fresh mission."""
        for name in ("sentryai_frames", "sentryai_alerts"):
            try:
                self.client.delete_collection(name)
            except Exception:
                pass
        self._frames_col = self.client.get_or_create_collection(
            name="sentryai_frames", embedding_function=self.ef
        )
        self._alerts_col = self.client.get_or_create_collection(
            name="sentryai_alerts", embedding_function=self.ef
        )
        logger.info("[Indexer] Collections reset for new mission.")
