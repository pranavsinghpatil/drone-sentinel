import asyncio
import logging
import os
from typing import List, Dict, Optional

from pydantic import BaseModel, Field

logger = logging.getLogger("AEGIS.Evaluator")


# ── Output schema ─────────────────────────────────────────────────────────────
class AlertEvaluation(BaseModel):
    is_alert: bool = Field(description="True if the current event constitutes a security alert.")
    threat_score: float = Field(
        default=0.0, ge=0.0, le=10.0,
        description="Numeric threat severity 0.0–10.0."
    )
    threat_level: str = Field(
        default="INFO",
        description="'INFO' (score 0-3.9) | 'WARNING' (4.0-6.9) | 'CRITICAL' (7.0-10.0)."
    )
    threat_category: str = Field(
        default="none",
        description="One of: 'none' | 'loitering' | 'intrusion' | 'vehicle_anomaly' | 'suspicious_action' | 'perimeter_breach'."
    )
    alerts: List[str] = Field(
        default_factory=list,
        description="Human-readable alert messages. Prefix CRITICAL with [CRITICAL], WARNING with [WARNING]."
    )
    reasoning: str = Field(
        default="",
        description="One-sentence chain-of-thought explaining the scoring decision."
    )


# ── Deterministic rule-based fallback ─────────────────────────────────────────
def _rule_based_evaluate(current_event: Dict, past_events: List[Dict]) -> AlertEvaluation:
    """
    Fast deterministic evaluator — used when LLM is unavailable.
    Scores based on action keywords, location keywords, and recurrence.
    """
    obj    = current_event.get("object", "none").lower()
    action = current_event.get("action", "none").lower()
    loc    = current_event.get("location", "").lower()
    indicators = [i.lower() for i in current_event.get("threat_indicators", [])]

    if obj == "none":
        return AlertEvaluation(is_alert=False, threat_score=0.0, threat_level="INFO",
                               threat_category="none", reasoning="Scene clear.")

    score = 0.0
    category = "none"
    messages = []

    # Action scoring
    if action in ("loitering", "idling"):
        score += 3.0; category = "loitering"
    if action in ("running", "fleeing"):
        score += 4.5; category = "suspicious_action"
    if action in ("entering", "leaving") and "gate" not in loc:
        score += 1.5

    # Location scoring
    if "restricted" in loc:
        score += 3.5; category = "intrusion" if score > 3 else category
    if "perimeter" in loc or "fence" in loc:
        score += 1.5

    # Threat indicators from VLM
    score += len(indicators) * 1.0

    # Recurrence bonus — same object in same location in last 5 frames
    recent = past_events[-5:]
    recurrence = sum(
        1 for e in recent
        if e.get("object", "").lower() == obj and e.get("location", "").lower() == loc
    )
    score += recurrence * 1.5
    if recurrence >= 2:
        category = "loitering"

    score = min(score, 10.0)
    is_alert = score >= 4.0

    if score >= 7.0:
        level = "CRITICAL"
        messages.append(f"[CRITICAL] {obj.title()} detected in {loc} with score {score:.1f}/10.")
    elif score >= 4.0:
        level = "WARNING"
        messages.append(f"[WARNING] Suspicious {obj} {action} at {loc}.")
    else:
        level = "INFO"

    return AlertEvaluation(
        is_alert=is_alert, threat_score=round(score, 2), threat_level=level,
        threat_category=category, alerts=messages,
        reasoning=f"Rule-based: action={action}, loc={loc}, recurrence={recurrence}, indicators={len(indicators)}."
    )


class Evaluator:
    """
    AEGIS Threat Intelligence Engine.

    Features:
    - Async-first: evaluate_async() is non-blocking
    - Structured threat taxonomy with numeric scoring (0–10)
    - Temporal recurrence detection via pattern summary from indexer
    - LLM skip optimisation: bypasses calls for clearly benign frames
    - Hard deterministic fallback on any LLM failure
    """

    _SYSTEM_PROMPT = (
        "You are the Threat Intelligence Engine for SentryAI. "
        "Analyse the CURRENT event in the context of RECENT mission history and assign a threat score.\n\n"
        "THREAT TAXONOMY (score guide):\n"
        "  0.0–1.9  ROUTINE   — authorised personnel, normal traffic, clear scene.\n"
        "  2.0–3.9  LOW       — unusual but non-threatening: unlit parked vehicle, unknown animal.\n"
        "  4.0–6.9  WARNING   — loitering person/vehicle in sensitive area, unidentified object.\n"
        "  7.0–8.9  HIGH      — restricted zone access without authorisation, running near perimeter.\n"
        "  9.0–10.0 CRITICAL  — forced entry, active perimeter breach, multiple indicators.\n\n"
        "DETECTION RULES:\n"
        "  Loitering (person/vehicle same zone 3+ consecutive frames) → +3–5 points\n"
        "  Restricted zone presence (person) → +3.5 points\n"
        "  Running / erratic movement → +4 points\n"
        "  Repeat appearance of same entity after gap → +2 points\n"
        "  Multiple threat indicators stacking → +1 per indicator\n\n"
        "Output structured JSON. Include a brief 'reasoning' field (one sentence). "
        "If no threat, return is_alert=false, threat_score<4.0, alerts=[]."
    )

    def __init__(self, provider: str = "google"):
        self.provider = provider
        self._mock_mode = False
        self.llm = None

        api_env = "GEMINI_API_KEY" if provider == "google" else "OPENAI_API_KEY" if provider == "openai" else "OPENROUTER_API_KEY"
        api_key = os.getenv(api_env, "").strip()

        if not api_key:
            logger.warning("[Evaluator] No API key → rule-based fallback mode.")
            self._mock_mode = True
            return

        try:
            if provider == "google":
                from langchain_google_genai import ChatGoogleGenerativeAI
                self.llm = ChatGoogleGenerativeAI(
                    model="gemini-2.0-flash",
                    google_api_key=api_key,
                    temperature=0.0,
                ).with_structured_output(AlertEvaluation)
            elif provider == "openai":
                from langchain_openai import ChatOpenAI
                self.llm = ChatOpenAI(
                    model="gpt-4o", api_key=api_key, temperature=0.0
                ).with_structured_output(AlertEvaluation)
            elif provider == "openrouter":
                from langchain_openai import ChatOpenAI
                from src.config import config
                self.llm = ChatOpenAI(
                    model=config.OPENROUTER_EVAL_MODEL,
                    api_key=api_key,
                    base_url="https://openrouter.ai/api/v1",
                    temperature=0.0,
                    default_headers={
                        "HTTP-Referer": "https://aegis-security.ai",
                        "X-Title": "AEGIS Drone Security System"
                    }
                ).with_structured_output(AlertEvaluation)
                logger.info(f"[Evaluator] OpenRouter initialized with model: {config.OPENROUTER_EVAL_MODEL}")
            else:
                raise ValueError(f"Unsupported provider: {provider}")
            logger.info(f"[Evaluator] LLM evaluator ready ({provider}).")
        except Exception as e:
            logger.warning(f"[Evaluator] Init failed ({e}) → rule-based fallback.")
            self._mock_mode = True

    def _build_prompt(
        self,
        current_event: Dict,
        telemetry: dict,
        past_events: List[Dict],
        pattern_summary: Optional[str] = None,
    ) -> str:
        recent = past_events[-8:] if past_events else []
        history_str = "\n".join(
            f"  [{e.get('time', '?')}] {e.get('color','?')} {e.get('object','?')} | "
            f"{e.get('action','?')} @ {e.get('location','?')}"
            for e in recent
        ) or "  (no prior events)"

        pattern_str = f"\nZONE PATTERN: {pattern_summary}" if pattern_summary else ""

        return (
            f"RECENT HISTORY (last {len(recent)} events):\n{history_str}{pattern_str}\n\n"
            f"CURRENT EVENT:\n"
            f"  Time     : {current_event.get('time', '?')}\n"
            f"  Object   : {current_event.get('color', '?')} {current_event.get('object', '?')} "
            f"(×{current_event.get('object_count', 1)})\n"
            f"  Action   : {current_event.get('action', '?')}\n"
            f"  Location : {current_event.get('location', '?')}\n"
            f"  Altitude : {telemetry.get('altitude', '?')}m\n"
            f"  VLM Indicators: {current_event.get('threat_indicators', [])}\n"
            f"  Description: {current_event.get('description', '')}\n\n"
            "Score this event. Return structured AlertEvaluation."
        )

    # ── Async main entry ──────────────────────────────────────────────────────
    async def evaluate_async(
        self,
        current_event: Dict,
        telemetry: dict,
        past_events: List[Dict],
        pattern_summary: Optional[str] = None,
    ) -> AlertEvaluation:
        """
        Non-blocking threat evaluation.
        Skips LLM call on clearly benign events (object='none' with no history),
        falls back to deterministic engine on any failure.
        """
        obj = current_event.get("object", "none").lower()

        # Fast-path: skip evaluator if scene is empty and no prior alerts
        prior_alerts = sum(1 for e in past_events[-5:] if e.get("action", "none") != "none")
        if obj == "none" and prior_alerts == 0:
            return AlertEvaluation(
                is_alert=False, threat_score=0.0, threat_level="INFO",
                threat_category="none", reasoning="Fast-path: scene clear and no recent history."
            )

        if self._mock_mode or self.llm is None:
            await asyncio.sleep(0)
            return _rule_based_evaluate(current_event, past_events)

        from langchain_core.messages import SystemMessage, HumanMessage
        prompt = self._build_prompt(current_event, telemetry, past_events, pattern_summary)
        msgs = [SystemMessage(content=self._SYSTEM_PROMPT), HumanMessage(content=prompt)]

        try:
            result: AlertEvaluation = await self.llm.ainvoke(msgs)
            return result
        except Exception as e:
            logger.warning(f"[Evaluator] LLM call failed ({e}) → rule-based fallback.")
            self._mock_mode = True
            return _rule_based_evaluate(current_event, past_events)

    # ── Sync wrapper (backward compat) ────────────────────────────────────────
    def evaluate(
        self,
        current_event: Dict,
        telemetry: dict,
        past_events: List[Dict],
        pattern_summary: Optional[str] = None,
    ) -> List[str]:
        """Legacy synchronous interface — returns list of alert strings."""
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                    future = pool.submit(
                        asyncio.run,
                        self.evaluate_async(current_event, telemetry, past_events, pattern_summary),
                    )
                    result = future.result()
            else:
                result = loop.run_until_complete(
                    self.evaluate_async(current_event, telemetry, past_events, pattern_summary)
                )
        except Exception as e:
            logger.error(f"[Evaluator] Sync wrapper error: {e}")
            result = _rule_based_evaluate(current_event, past_events)
        return result.alerts

