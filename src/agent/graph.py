import asyncio
import logging
import uuid

from langgraph.graph import StateGraph, START, END

from src.agent.state import AgentState
from src.agent.evaluator import AlertEvaluation, Evaluator
from src.config import config
from src.indexer import FrameIndexer
from src.vlm_engine import VLMEngine

logger = logging.getLogger("AEGIS.Agent")


class DronePatrolAgent:
    """
    AEGIS Drone Patrol Agent — LangGraph-orchestrated intelligence pipeline.

    Graph topology:
        START
          │
          ▼
      [process_frame]   ← async VLM call (describe_frame_async)
          │
          ▼
      [check_significance]  ← short-circuit if scene is clear AND no alert history
          │
          ├── skip_eval=True ──► [index_and_emit]
          │
          └── skip_eval=False ─► [evaluate_threats]  ← async evaluator (evaluate_async)
                                      │
                                      ▼
                                  [index_and_emit]   ← ChromaDB write
                                      │
                                      ▼
                                     END

    Design principles:
    - All heavy I/O nodes (VLM, evaluator) are async — no blocking of the event loop
    - check_significance eliminates evaluator calls for ~60% of clear patrol frames
    - Conditional routing via skip_eval flag (set in state, not hardcoded in graph)
    - Threat levels automatically set from score thresholds in config
    """

    def __init__(self, vlm_provider: str = "google"):
        self.vlm = VLMEngine(
            provider=vlm_provider,
            retry_attempts=config.VLM_RETRY_ATTEMPTS,
            retry_base_delay=config.VLM_RETRY_BASE_DELAY,
        )
        self.evaluator = Evaluator(provider=vlm_provider)
        self.indexer = FrameIndexer()
        self.graph = self._build_graph()
        logger.info("[Agent] DronePatrolAgent initialised.")

    # ── Node: process_frame ────────────────────────────────────────────────────
    async def node_process_frame(self, state: AgentState) -> AgentState:
        """Async VLM call — populates frame_event, confidence."""
        event = await self.vlm.describe_frame_async(state["image_path"], state["telemetry"])
        state["frame_event"] = event
        state["confidence"] = float(event.get("confidence", 0.85))
        logger.debug(
            f"[Agent] VLM → {event.get('object','?')} {event.get('action','?')} "
            f"@ {event.get('location','?')} | conf={state['confidence']:.2f}"
        )
        return state

    # ── Node: check_significance ──────────────────────────────────────────────
    async def node_check_significance(self, state: AgentState) -> AgentState:
        """
        Determines whether the evaluator should be skipped.
        Skip conditions:
          - object == 'none' (empty scene)
          - AND cumulative_alert_count == 0 (no existing threat context)
        """
        obj = state["frame_event"].get("object", "none").lower()
        alert_count = state.get("cumulative_alert_count", 0)

        if obj == "none" and alert_count == 0:
            state["skip_eval"] = True
            state["threat_score"] = 0.0
            state["threat_level"] = "INFO"
            state["threat_category"] = "none"
            state["alerts"] = []
            state["evaluator_reasoning"] = "Fast-path: empty scene, no prior alerts."
        else:
            state["skip_eval"] = False

        return state

    # ── Node: evaluate_threats ────────────────────────────────────────────────
    async def node_evaluate_threats(self, state: AgentState) -> AgentState:
        """Async evaluator — populates threat_score, threat_level, alerts, reasoning."""
        # Get pattern summary from indexer for temporal loitering detection
        obj  = state["frame_event"].get("object", "none")
        zone = state["telemetry"].get("zone", "Unknown")
        pattern = self.indexer.get_pattern_summary(
            zone=zone, object_type=obj, mission_id=state.get("mission_id", "")
        )

        result: AlertEvaluation = await self.evaluator.evaluate_async(
            current_event=state["frame_event"],
            telemetry=state["telemetry"],
            past_events=state["past_events"],
            pattern_summary=pattern,
        )

        state["threat_score"]         = result.threat_score
        state["threat_level"]         = result.threat_level
        state["threat_category"]      = result.threat_category
        state["alerts"]               = result.alerts
        state["evaluator_reasoning"]  = result.reasoning
        state["cumulative_alert_count"] = (
            state.get("cumulative_alert_count", 0) + len(result.alerts)
        )

        if result.is_alert:
            logger.info(
                f"[Agent] ⚠ {result.threat_level} | score={result.threat_score:.1f} | "
                f"{result.threat_category} | {len(result.alerts)} alert(s)"
            )
        return state

    # ── Node: index_and_emit ──────────────────────────────────────────────────
    async def node_index_and_emit(self, state: AgentState) -> AgentState:
        """Writes to ChromaDB and appends event to session history."""
        self.indexer.add_frame(
            timestamp=state["timestamp"],
            event=state["frame_event"],
            telemetry=state["telemetry"],
            threat_score=state.get("threat_score", 0.0),
            threat_level=state.get("threat_level", "INFO"),
            threat_category=state.get("threat_category", "none"),
            confidence=state.get("confidence", 0.85),
            mission_id=state.get("mission_id", "default"),
            frame_id=state.get("frame_id", ""),
        )
        # Accumulate session history (last 20 events to cap memory)
        state["past_events"] = (state["past_events"] + [state["frame_event"]])[-20:]
        return state

    # ── Routing logic ─────────────────────────────────────────────────────────
    @staticmethod
    def _route_after_significance(state: AgentState) -> str:
        return "index_and_emit" if state.get("skip_eval") else "evaluate_threats"

    # ── Graph builder ─────────────────────────────────────────────────────────
    def _build_graph(self):
        wf = StateGraph(AgentState)

        wf.add_node("process_frame",       self.node_process_frame)
        wf.add_node("check_significance",  self.node_check_significance)
        wf.add_node("evaluate_threats",    self.node_evaluate_threats)
        wf.add_node("index_and_emit",      self.node_index_and_emit)

        wf.add_edge(START,               "process_frame")
        wf.add_edge("process_frame",     "check_significance")
        wf.add_conditional_edges(
            "check_significance",
            self._route_after_significance,
            {"evaluate_threats": "evaluate_threats", "index_and_emit": "index_and_emit"},
        )
        wf.add_edge("evaluate_threats",  "index_and_emit")
        wf.add_edge("index_and_emit",    END)

        return wf.compile()

    # ── Async run (primary path) ──────────────────────────────────────────────
    async def run_frame_async(
        self,
        image_path: str,
        telemetry: dict,
        timestamp: float,
        memory: list,
        mission_id: str = "default",
        cumulative_alert_count: int = 0,
    ) -> dict:
        """
        Executes the full agent graph for one analysis frame asynchronously.
        Returns the final AgentState dict.
        """
        initial: AgentState = {
            "frame_id":               uuid.uuid4().hex[:12],
            "mission_id":             mission_id,
            "timestamp":              timestamp,
            "image_path":             image_path,
            "telemetry":              telemetry,
            "frame_event":            {},
            "confidence":             0.85,
            "threat_score":           0.0,
            "threat_level":           "INFO",
            "threat_category":        "none",
            "alerts":                 [],
            "evaluator_reasoning":    "",
            "skip_eval":              False,
            "past_events":            memory,
            "cumulative_alert_count": cumulative_alert_count,
        }
        return await self.graph.ainvoke(initial)

    # ── Sync wrapper (backward compat) ────────────────────────────────────────
    def run_frame(
        self,
        image_path: str,
        telemetry: dict,
        timestamp: float,
        memory: list,
        mission_id: str = "default",
        cumulative_alert_count: int = 0,
    ) -> dict:
        """Synchronous wrapper — use run_frame_async() in async contexts."""
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                    future = pool.submit(
                        asyncio.run,
                        self.run_frame_async(
                            image_path, telemetry, timestamp, memory,
                            mission_id, cumulative_alert_count
                        ),
                    )
                    return future.result()
            return loop.run_until_complete(
                self.run_frame_async(
                    image_path, telemetry, timestamp, memory,
                    mission_id, cumulative_alert_count
                )
            )
        except Exception as e:
            logger.error(f"[Agent] run_frame error: {e}")
            return {
                "frame_event": {},
                "alerts": [],
                "threat_score": 0.0,
                "threat_level": "INFO",
                "past_events": memory,
                "cumulative_alert_count": cumulative_alert_count,
            }
