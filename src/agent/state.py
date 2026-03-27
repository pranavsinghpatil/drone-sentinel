from typing import TypedDict, List, Optional


class AgentState(TypedDict):
    """
    State for a single analysis frame through the DronePatrolAgent graph.

    Lifecycle:
        api.py feeds initial state → graph runs nodes → final state returned to SSE emitter
    """

    # ── Frame identity ────────────────────────────────────────────────────────
    frame_id: str           # UUID hex — unique per analysis frame
    mission_id: str         # Mission UUID — used for per-mission indexing
    timestamp: float        # Seconds elapsed in the video
    image_path: str         # Path to the extracted JPEG frame

    # ── Sensor context ────────────────────────────────────────────────────────
    telemetry: dict         # altitude, latitude, longitude, zone, timestamp

    # ── VLM outputs ───────────────────────────────────────────────────────────
    frame_event: dict       # Structured SecurityEvent (object, action, location, …)
    confidence: float       # VLM self-assessed certainty 0.0–1.0

    # ── Threat assessment ─────────────────────────────────────────────────────
    threat_score: float     # Evaluator threat score 0.0–10.0
    threat_level: str       # "INFO" | "WARNING" | "CRITICAL"
    threat_category: str    # "none" | "loitering" | "intrusion" | "vehicle_anomaly" | "suspicious_action"
    alerts: List[str]       # Human-readable alert messages for this frame
    evaluator_reasoning: str  # Brief chain-of-thought from evaluator

    # ── Routing flags ─────────────────────────────────────────────────────────
    skip_eval: bool         # True → bypass evaluator (scene clear, no prior alerts)

    # ── Session memory ────────────────────────────────────────────────────────
    past_events: List[dict]         # Full history of SecurityEvent dicts this mission
    cumulative_alert_count: int     # Running total — used for routing and reporting
