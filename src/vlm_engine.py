import asyncio
import base64
import logging
import os
import time
from typing import List, Optional

from pydantic import BaseModel, Field

logger = logging.getLogger("AEGIS.VLMEngine")


# ── SecurityEvent Schema ──────────────────────────────────────────────────────
class SecurityEvent(BaseModel):
    object: str = Field(description="Primary entity detected: 'person', 'car', 'truck', 'van', 'dog', 'none'.")
    object_count: int = Field(default=1, description="How many of the primary object are visible.")
    color: str = Field(description="Dominant colour of the object, e.g. 'dark clothing', 'white', or 'unknown'.")
    action: str = Field(description="Present-tense action: 'walking', 'loitering', 'entering', 'running', 'none'.")
    location: str = Field(description="Specific landmark or zone visible: 'main gate', 'parking lot', 'restricted zone'.")
    time: str = Field(description="Video timestamp as MM:SS, e.g. '01:25'.")
    description: str = Field(description="2-3 crisp sentences describing the scene from a security analyst's perspective.")
    confidence: float = Field(default=0.85, ge=0.0, le=1.0, description="Model's self-assessed certainty 0.0–1.0.")
    threat_indicators: List[str] = Field(
        default_factory=list,
        description="Short threat indicator keywords present: e.g. ['loitering', 'restricted area']. Empty if routine."
    )


# ── Deterministic Mock Scenarios ──────────────────────────────────────────────
_MOCK_SCENARIOS = [
    {
        "object": "person", "object_count": 1, "color": "dark clothing",
        "action": "walking", "location": "perimeter fence",
        "description": "A lone individual in dark clothing walking slowly along the perimeter fence. Gait is unhurried; no immediate threat indicators visible.",
        "confidence": 0.91, "threat_indicators": [],
    },
    {
        "object": "car", "object_count": 1, "color": "white",
        "action": "entering", "location": "main gate",
        "description": "A white sedan is entering through the main gate. Licence plate partially visible at this altitude. No erratic behaviour detected.",
        "confidence": 0.88, "threat_indicators": [],
    },
    {
        "object": "none", "object_count": 0, "color": "unknown",
        "action": "none", "location": "parking lot",
        "description": "Parking lot is empty. Ambient lighting is normal and stable. No movement or anomalous heat signatures detected.",
        "confidence": 0.97, "threat_indicators": [],
    },
    {
        "object": "truck", "object_count": 1, "color": "blue",
        "action": "idling", "location": "loading dock",
        "description": "A blue delivery truck is stationary at the loading dock. Engine appears to be idling. Driver not visible from current altitude.",
        "confidence": 0.85, "threat_indicators": [],
    },
    {
        "object": "person", "object_count": 1, "color": "high-vis vest",
        "action": "loitering", "location": "restricted zone",
        "description": "Individual wearing a high-visibility vest loitering near the restricted zone entrance. No visible authorised access tag. Warrants further observation.",
        "confidence": 0.82, "threat_indicators": ["loitering", "restricted area"],
    },
    {
        "object": "dog", "object_count": 1, "color": "brown",
        "action": "running", "location": "open field",
        "description": "A stray brown dog running across the open field at speed. No human handler visible. No threat to secured infrastructure.",
        "confidence": 0.94, "threat_indicators": [],
    },
    {
        "object": "car", "object_count": 1, "color": "black",
        "action": "parked", "location": "visitor lot",
        "description": "A black SUV parked in the visitor lot. No occupants visible. Vehicle is in a designated parking area.",
        "confidence": 0.90, "threat_indicators": [],
    },
    {
        "object": "person", "object_count": 2, "color": "casual clothing",
        "action": "standing", "location": "building entrance",
        "description": "Two individuals in casual clothing standing near the building entrance. Appears to be a routine conversation. No suspicious items visible.",
        "confidence": 0.87, "threat_indicators": [],
    },
    {
        "object": "none", "object_count": 0, "color": "unknown",
        "action": "none", "location": "north corridor",
        "description": "North corridor is clear. All access points appear secured. Ambient lighting normal with no detectable occupancy.",
        "confidence": 0.96, "threat_indicators": [],
    },
    {
        "object": "van", "object_count": 1, "color": "grey",
        "action": "leaving", "location": "service road",
        "description": "A grey van departing via the service road, heading east. Movement speed is within normal range. No anomalous behaviour observed.",
        "confidence": 0.89, "threat_indicators": [],
    },
    {
        "object": "person", "object_count": 1, "color": "black hoodie",
        "action": "running", "location": "restricted zone",
        "description": "Individual in a black hoodie running through the restricted zone at elevated speed. Direction of movement is towards the server building. IMMEDIATE ATTENTION REQUIRED.",
        "confidence": 0.79, "threat_indicators": ["running", "restricted area", "suspicious appearance", "intrusion"],
    },
]


class VLMEngine:
    """
    AEGIS Vision-Language Model Engine — Production Grade.

    Features:
    - Async-first: describe_frame_async uses llm.ainvoke() for non-blocking I/O.
    - Retry with exponential backoff before falling back to mock.
    - Richer SecurityEvent schema with confidence + threat_indicators.
    - Deterministic, realistic mock scenarios when no API key is available.
    - Synchronous describe_frame() wraps async for backward compatibility.
    """

    _SYSTEM_PROMPT = (
        "You are SentryAI, an elite Autonomous Drone Security Intelligence System operating "
        "in PERIMETER SURVEILLANCE mode. You receive aerial JPEG frames captured by a patrol drone. "
        "Analyse each frame with the precision of a trained security analyst.\n\n"
        "ANALYSIS PROTOCOL:\n"
        "1. Identify ALL entities (persons, vehicles, animals) visible in the frame.\n"
        "2. For the PRIMARY entity (most security-relevant), extract all structured fields.\n"
        "3. Judge their action from a security standpoint: are they loitering, rushing, in a restricted area?\n"
        "4. Set `confidence` to your certainty (0.0–1.0) — lower if the frame is blurry or occluded.\n"
        "5. Populate `threat_indicators` ONLY if genuine indicators exist: "
        "['loitering', 'restricted area', 'forced entry', 'running', 'abandoned object', 'unlit vehicle', 'intrusion'].\n"
        "6. Keep `description` factual, professional, and exactly 2–3 sentences.\n"
        "7. If the scene is entirely clear, set object='none', action='none', threat_indicators=[].\n\n"
        "You must output valid JSON matching the provided schema. Do not add commentary outside the schema."
    )

    def __init__(self, provider: str = "google", retry_attempts: int = 3, retry_base_delay: float = 1.0):
        self.provider = provider
        self._mock_mode = False
        self._mock_idx = 0
        self.llm = None
        self._retry_attempts = retry_attempts
        self._retry_base_delay = retry_base_delay

        api_env = "GEMINI_API_KEY" if provider == "google" else "OPENAI_API_KEY" if provider == "openai" else "OPENROUTER_API_KEY"
        api_key = os.getenv(api_env, "").strip()

        if not api_key:
            logger.warning(f"[VLM] {api_env} not set → MOCK MODE activated.")
            self._mock_mode = True
            return

        try:
            if provider == "google":
                from langchain_google_genai import ChatGoogleGenerativeAI
                self.llm = ChatGoogleGenerativeAI(
                    model="gemini-1.5-flash",
                    google_api_key=api_key,
                    temperature=0.1,
                ).with_structured_output(SecurityEvent)
            elif provider == "openai":
                from langchain_openai import ChatOpenAI
                self.llm = ChatOpenAI(
                    model="gpt-4o", api_key=api_key, temperature=0.1
                ).with_structured_output(SecurityEvent)
            elif provider == "openrouter":
                # OpenRouter uses OpenAI-compatible API with custom base URL
                from langchain_openai import ChatOpenAI
                from src.config import config
                self.llm = ChatOpenAI(
                    model=config.OPENROUTER_VLM_MODEL,
                    api_key=api_key,
                    base_url="https://openrouter.ai/api/v1",
                    temperature=0.1,
                    default_headers={
                        "HTTP-Referer": "https://aegis-security.ai",
                        "X-Title": "AEGIS Drone Security System"
                    }
                ).with_structured_output(SecurityEvent)
                logger.info(f"[VLM] OpenRouter initialized with model: {config.OPENROUTER_VLM_MODEL}")
            else:
                raise ValueError(f"Unsupported provider: '{provider}'. Use 'google', 'openai', or 'openrouter'.")
            logger.info(f"[VLM] Provider '{provider}' initialised.")
        except Exception as e:
            logger.warning(f"[VLM] Init failed ({e}) → MOCK MODE.")
            self._mock_mode = True

    # ── Mock ──────────────────────────────────────────────────────────────────
    def _mock_describe(self, telemetry: dict) -> dict:
        ts = float(telemetry.get("timestamp", 0))
        mm, ss = int(ts // 60), int(ts % 60)
        scenario = _MOCK_SCENARIOS[self._mock_idx % len(_MOCK_SCENARIOS)].copy()
        self._mock_idx += 1
        scenario["time"] = f"{mm:02d}:{ss:02d}"
        return scenario

    # ── Image encoder ─────────────────────────────────────────────────────────
    @staticmethod
    def _encode_image(image_path: str) -> str:
        with open(image_path, "rb") as f:
            return base64.b64encode(f.read()).decode("utf-8")

    # ── Prompt builder ────────────────────────────────────────────────────────
    def _build_messages(self, image_path: str, telemetry: dict):
        from langchain_core.messages import SystemMessage, HumanMessage

        b64 = self._encode_image(image_path)
        ts = float(telemetry.get("timestamp", 0))
        mm, ss = int(ts // 60), int(ts % 60)

        prompt_text = (
            f"FRAME CONTEXT:\n"
            f"  Timestamp : {mm:02d}:{ss:02d} ({ts:.1f}s into patrol)\n"
            f"  Altitude  : {telemetry.get('altitude', '?')}m AGL\n"
            f"  Zone      : {telemetry.get('zone', 'Unknown')}\n"
            f"  Position  : {telemetry.get('latitude', '?')}°N, {telemetry.get('longitude', '?')}°W\n\n"
            "Analyse this aerial frame and extract the structured SecurityEvent."
        )

        image_payload = (
            {"type": "image_url", "image_url": f"data:image/jpeg;base64,{b64}"}
            if self.provider == "google"
            else {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}
        )

        return [
            SystemMessage(content=self._SYSTEM_PROMPT),
            HumanMessage(content=[{"type": "text", "text": prompt_text}, image_payload]),
        ]

    # ── Async main entry (preferred path) ─────────────────────────────────────
    async def describe_frame_async(self, image_path: str, telemetry: dict) -> dict:
        """
        Non-blocking VLM call with exponential-backoff retry.
        Falls back to mock on persistent failure.
        """
        if self._mock_mode:
            # Simulate minimal async latency
            await asyncio.sleep(0)
            return self._mock_describe(telemetry)

        messages = self._build_messages(image_path, telemetry)

        for attempt in range(1, self._retry_attempts + 1):
            try:
                result: SecurityEvent = await self.llm.ainvoke(messages)
                ts = float(telemetry.get("timestamp", 0))
                mm, ss = int(ts // 60), int(ts % 60)
                result.time = f"{mm:02d}:{ss:02d}"
                return result.model_dump()
            except Exception as e:
                delay = self._retry_base_delay * (2 ** (attempt - 1))
                logger.warning(f"[VLM] Attempt {attempt}/{self._retry_attempts} failed: {e}. Retrying in {delay}s…")
                if attempt < self._retry_attempts:
                    await asyncio.sleep(delay)

        logger.error("[VLM] All retry attempts exhausted → MOCK MODE for remainder of patrol.")
        self._mock_mode = True
        return self._mock_describe(telemetry)

    # ── Sync wrapper (backward compat) ────────────────────────────────────────
    def describe_frame(self, image_path: str, telemetry: dict) -> dict:
        """Synchronous wrapper around describe_frame_async."""
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                # Inside an async context (e.g., FastAPI event loop)
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                    future = pool.submit(asyncio.run, self.describe_frame_async(image_path, telemetry))
                    return future.result()
            else:
                return loop.run_until_complete(self.describe_frame_async(image_path, telemetry))
        except Exception:
            return self._mock_describe(telemetry)
