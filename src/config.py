import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

class Config:
    # Model Configurations
    # We default to google-genai for fast, efficient multi-modal processing.
    # Alternatives: "openai" with model "gpt-4o-mini"
    LLM_PROVIDER = os.getenv("LLM_PROVIDER", "google") 
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
    
    # Video source
    VIDEO_PATH = os.getenv("VIDEO_PATH", "data/patrol_video.mp4")
    TELEMETRY_PATH = os.getenv("TELEMETRY_PATH", "data/telemetry.csv")
    
    # Vector DB
    CHROMA_DB_DIR = os.getenv("CHROMA_DB_DIR", "./chroma_db")
    
    # Processing settings
    # Extract 1 frame every 5 seconds to reduce API costs during simulation
    FRAME_INTERVAL_SECONDS = int(os.getenv("FRAME_INTERVAL_SECONDS", 5))

config = Config()
