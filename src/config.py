import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ── LLM Provider ──────────────────────────────────────────────────────────
    # "google"      → Gemini 2.0 Flash  (requires GEMINI_API_KEY)
    # "openai"      → GPT-4o            (requires OPENAI_API_KEY)
    # "openrouter"  → Various models via OpenRouter (requires OPENROUTER_API_KEY)
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "google")

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")

    # ── OpenRouter Configuration ───────────────────────────────────────────────
    OPENROUTER_VLM_MODEL: str = os.getenv("OPENROUTER_VLM_MODEL", "google/gemini-2.0-flash-exp:free")
    OPENROUTER_LLM_MODEL: str = os.getenv("OPENROUTER_LLM_MODEL", "meta-llama/llama-3.3-70b-instruct:free")
    OPENROUTER_EVAL_MODEL: str = os.getenv("OPENROUTER_EVAL_MODEL", "google/gemini-2.0-flash-exp:free")
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "data/uploads")
    CHROMA_DB_DIR: str = os.getenv("CHROMA_DB_DIR", "./chroma_db")

    # ── Processing ────────────────────────────────────────────────────────────
    # VLM analysis interval — run AI every N seconds of video time
    FRAME_INTERVAL_SECONDS: int = int(os.getenv("FRAME_INTERVAL_SECONDS", 5))
    # Playback step — visual frames streamed to UI (smaller = smoother)
    PLAYBACK_STEP_SECONDS: float = float(os.getenv("PLAYBACK_STEP_SECONDS", 0.25))
    # JPEG quality for SSE frame payload (85 = 35% smaller than 95, imperceptible diff)
    JPEG_QUALITY: int = int(os.getenv("JPEG_QUALITY", 85))
    # LRU frame cache size (number of unique timestamps to hold in memory)
    FRAME_CACHE_SIZE: int = int(os.getenv("FRAME_CACHE_SIZE", 16))

    # ── VLM Reliability ───────────────────────────────────────────────────────
    VLM_RETRY_ATTEMPTS: int = int(os.getenv("VLM_RETRY_ATTEMPTS", 3))
    VLM_RETRY_BASE_DELAY: float = float(os.getenv("VLM_RETRY_BASE_DELAY", 1.0))

    # ── Threat Scoring ────────────────────────────────────────────────────────
    THREAT_CRITICAL_THRESHOLD: float = float(os.getenv("THREAT_CRITICAL_THRESHOLD", 7.0))
    THREAT_WARNING_THRESHOLD: float = float(os.getenv("THREAT_WARNING_THRESHOLD", 4.0))

    # ── RAG / Vector Store ────────────────────────────────────────────────────
    # Max number of RAG results to retrieve
    RAG_TOP_K: int = int(os.getenv("RAG_TOP_K", 8))
    # MMR deduplication threshold (cosine distance; lower = stricter dedup)
    MMR_DISTANCE_THRESHOLD: float = float(os.getenv("MMR_DISTANCE_THRESHOLD", 0.08))
    # Max characters of context to pass to QA LLM
    MAX_CONTEXT_CHARS: int = int(os.getenv("MAX_CONTEXT_CHARS", 3500))


config = Config()
