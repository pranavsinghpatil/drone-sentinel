import asyncio
import os
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from src.data_simulator import generate_mock_data
from src.video_processor import VideoProcessor
from src.agent.graph import DronePatrolAgent
from src.config import config
from src.qa_bot import QABot

# Ensure data exists on startup
if not os.path.exists(config.VIDEO_PATH):
    print("Generating mock video data...")
    generate_mock_data(config.VIDEO_PATH, config.TELEMETRY_PATH)

app = FastAPI(title="Drone Security AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow the Vite frontend to connect
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Shared global state for simplicity in a prototype context
class GlobalState:
    agent = DronePatrolAgent(vlm_provider=config.LLM_PROVIDER)
    qa_bot = QABot(provider=config.LLM_PROVIDER)
    history = []
    active_alerts = []
    is_patrolling = False

state = GlobalState()

class QueryRequest(BaseModel):
    query: str

@app.get("/api/patrol/start")
async def start_patrol(request: Request):
    """
    Returns an SSE stream that processes the video frame by frame.
    The Vite frontend connects and receives live JSON updates.
    """
    if state.is_patrolling:
        return {"status": "Already patrolling"}
        
    state.is_patrolling = True
    state.history = []
    state.active_alerts = []
    state.agent.indexer.reset_collection()
    
    processor = VideoProcessor(config.VIDEO_PATH, config.TELEMETRY_PATH)

    async def event_generator():
        try:
            for t in range(0, 31, config.FRAME_INTERVAL_SECONDS):
                if await request.is_disconnected():
                    print("Client disconnected.")
                    break
                    
                frame_path = processor.extract_frame(float(t))
                telemetry = processor.get_telemetry(float(t))
                
                if not frame_path:
                    break
                    
                # Process AI Frame
                result = state.agent.run_frame(frame_path, telemetry, float(t), state.history)
                state.history = result["past_descriptions"]
                
                new_alerts = []
                if result["alerts"]:
                    new_alerts = result["alerts"]
                    state.active_alerts.extend(new_alerts)
                
                # Include the frame image for the visual monitor
                with open(frame_path, "rb") as f:
                    import base64
                    frame_base64 = base64.b64encode(f.read()).decode("utf-8")

                # We yield the result to the client
                payload = {
                    "timestamp": t,
                    "telemetry": telemetry,
                    "description": result["frame_description"],
                    "new_alerts": new_alerts,
                    "frame_base64": frame_base64,
                    "is_secure": len(state.active_alerts) == 0
                }
                
                import json
                yield {"data": json.dumps(payload)}
                
                await asyncio.sleep(1.0) # Control parsing speed for UI visual sync
                
        except Exception as e:
            print(f"Error in SSE stream: {e}")
        finally:
            state.is_patrolling = False
            yield {"data": '{"status": "completed"}'}

    return EventSourceResponse(event_generator())

@app.post("/api/qa/ask")
async def ask_question(req: QueryRequest):
    if not state.history:
        return {"answer": "Please complete a patrol simulation first so I can index data."}
    answer = state.qa_bot.ask(req.query)
    return {"answer": answer}

@app.get("/api/qa/summary")
async def get_summary():
    if not state.history:
         return {"summary": "No data available."}
    summary = state.qa_bot.summarize_patrol(state.history)
    return {"summary": summary}
