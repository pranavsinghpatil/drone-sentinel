import cv2
import os
import math
import logging
from functools import lru_cache
from typing import Optional

logger = logging.getLogger("AEGIS.VideoProcessor")


# Zone sequence inferred from video timestamp when no CSV present
_INFERRED_ZONES = [
    "Sector-Alpha",
    "Perimeter-North",
    "Sector-7G",
    "Restricted-Zone-3",
    "Loading-Bay",
    "Sector-Delta",
]


class VideoProcessor:
    """
    High-performance VideoProcessor for AEGIS drone footage.

    Key design decisions for zero-latency operation:
    - Persistent VideoCapture: opened once, never closed between frames.
    - LRU frame cache: repeated requests for the same timestamp (e.g., from
      the SSE playback loop) hit memory instead of disk/codec.
    - Telemetry interpolation: smooth lat/lon/alt curves from CSV instead
      of nearest-neighbour snapping.
    - Dynamic zone inference: realistic zone labels even without a CSV.
    - Tunable JPEG quality: default 85 (vs cv2 default 95) → ~35% smaller
      SSE payloads with imperceptible quality loss.
    """

    def __init__(
        self,
        video_path: str,
        telemetry_path: Optional[str] = None,
        jpeg_quality: int = 85,
        cache_size: int = 16,
    ):
        self.video_path = video_path
        self.jpeg_quality = jpeg_quality
        self._telemetry_data: dict[float, dict] = {}
        self._telemetry_keys: list[float] = []  # sorted for bisect

        # ── Load telemetry CSV ────────────────────────────────────────────────
        if telemetry_path and os.path.exists(telemetry_path):
            import csv
            with open(telemetry_path, "r") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    ts = float(row["timestamp"])
                    self._telemetry_data[ts] = {
                        "altitude":  float(row.get("altitude", 0)),
                        "latitude":  float(row.get("latitude", 0)),
                        "longitude": float(row.get("longitude", 0)),
                        "zone":      row.get("zone", "Unknown"),
                    }
            self._telemetry_keys = sorted(self._telemetry_data.keys())
            logger.info(f"[VideoProcessor] Loaded {len(self._telemetry_data)} telemetry rows.")

        # ── Probe video metadata ──────────────────────────────────────────────
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise RuntimeError(f"Cannot open video: {video_path}")
        self._fps: float = cap.get(cv2.CAP_PROP_FPS) or 30.0
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        self.duration: float = frame_count / self._fps if self._fps else 0.0

        # Keep cap open — never open/close per frame
        self._cap = cap
        logger.info(
            f"[VideoProcessor] Opened '{os.path.basename(video_path)}' "
            f"| {frame_count} frames @ {self._fps:.2f} fps | {self.duration:.1f}s"
        )

        # ── LRU frame cache ───────────────────────────────────────────────────
        # Wrap _read_frame with an LRU cache at instance level
        self._read_frame_cached = lru_cache(maxsize=cache_size)(self._read_frame_uncached)

    # ── Internal: read a frame without caching ───────────────────────────────
    def _read_frame_uncached(self, frame_idx: int) -> Optional[bytes]:
        """
        Read a specific frame index from the persistent cap.
        Returns raw JPEG bytes or None if the frame cannot be decoded.
        """
        self._cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ret, frame = self._cap.read()
        if not ret or frame is None:
            return None
        encode_params = [cv2.IMWRITE_JPEG_QUALITY, self.jpeg_quality]
        success, buf = cv2.imencode(".jpg", frame, encode_params)
        return bytes(buf) if success else None

    # ── Public: extract frame to disk ────────────────────────────────────────
    def extract_frame(
        self,
        timestamp: float,
        output_path: str = "temp_frame.jpg",
    ) -> Optional[str]:
        """
        Extracts the frame nearest to `timestamp` seconds and writes it to disk.
        Uses LRU cache to avoid redundant codec decoding.
        Returns the output_path on success, None on failure.
        """
        frame_idx = max(0, int(round(timestamp * self._fps)))
        jpeg_bytes = self._read_frame_cached(frame_idx)
        if jpeg_bytes is None:
            return None
        with open(output_path, "wb") as f:
            f.write(jpeg_bytes)
        return output_path

    # ── Telemetry retrieval with interpolation ────────────────────────────────
    def get_telemetry(self, timestamp: float) -> dict:
        """
        Returns interpolated telemetry for the given timestamp.

        With CSV:   Linear interpolation between the two nearest rows.
        Without CSV: Smooth synthetic trajectory with dynamic zone assignment.
        """
        base = {"timestamp": round(timestamp, 3)}

        if self._telemetry_keys:
            # Binary-search the nearest two rows for linear interpolation
            import bisect
            keys = self._telemetry_keys
            i = bisect.bisect_left(keys, timestamp)

            if i == 0:
                return {**base, **self._telemetry_data[keys[0]]}
            if i >= len(keys):
                return {**base, **self._telemetry_data[keys[-1]]}

            t0, t1 = keys[i - 1], keys[i]
            d0, d1 = self._telemetry_data[t0], self._telemetry_data[t1]
            alpha = (timestamp - t0) / (t1 - t0) if (t1 - t0) > 0 else 0.0

            return {
                **base,
                "altitude":  round(d0["altitude"]  + alpha * (d1["altitude"]  - d0["altitude"]),  2),
                "latitude":  round(d0["latitude"]  + alpha * (d1["latitude"]  - d0["latitude"]),  6),
                "longitude": round(d0["longitude"] + alpha * (d1["longitude"] - d0["longitude"]), 6),
                "zone":      d0["zone"],  # zone snaps to nearest row
            }

        # ── Synthetic telemetry — no CSV ──────────────────────────────────────
        # Simulate a drone climbing, drifting slightly, circling back
        t = timestamp
        dur = max(self.duration, 1.0)

        altitude  = round(120.0 + 40.0 * math.sin(math.pi * t / dur) + t * 0.15, 2)
        latitude  = round(34.0522 + t * 0.000012  + 0.000005 * math.sin(t * 0.3), 6)
        longitude = round(-118.2437 - t * 0.000008 + 0.000004 * math.cos(t * 0.25), 6)

        # Cycle through zones based on elapsed % of mission
        zone_idx = min(int((t / dur) * len(_INFERRED_ZONES)), len(_INFERRED_ZONES) - 1)
        zone = _INFERRED_ZONES[zone_idx]

        return {
            **base,
            "altitude":  altitude,
            "latitude":  latitude,
            "longitude": longitude,
            "zone":      zone,
        }

    # ── Resource cleanup ──────────────────────────────────────────────────────
    def close(self):
        """Release the persistent VideoCapture."""
        if self._cap and self._cap.isOpened():
            self._cap.release()
            logger.info("[VideoProcessor] VideoCapture released.")

    def __del__(self):
        try:
            self.close()
        except Exception:
            pass
