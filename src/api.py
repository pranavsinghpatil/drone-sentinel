import asyncio
import base64
import json
import logging
import os
import shutil
import time
import uuid

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from src.agent.graph import DronePatrolAgent
from src.config import config
from src.qa_bot import QABot
from src.video_processor import VideoProcessor

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("AEGIS.API")

# ── FastAPI app ───────────────────────────────────────────────────────────────
app = FastAPI(title="AEGIS // Drone Security AI", version="4.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Reset patrol state on server startup to prevent stale is_patrolling flag."""
    state.is_patrolling = False
    logger.info("[API] Server started — patrol state reset.")

# Mount the data directory for static video serving
app.mount("/api/video", StaticFiles(directory=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))), name="video")

# ── Singletons (no startup crash — both have mock fallbacks) ──────────────────
_agent  = DronePatrolAgent(vlm_provider=config.LLM_PROVIDER)
_qa_bot = QABot(provider=config.LLM_PROVIDER)
logger.info(f"[API] VLM provider: '{config.LLM_PROVIDER}' | AEGIS API ready.")

UPLOAD_DIR = config.UPLOAD_DIR
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ── Mission state ─────────────────────────────────────────────────────────────
class MissionState:
    agent:               DronePatrolAgent = _agent
    qa_bot:              QABot            = _qa_bot
    processor:           VideoProcessor | None = None   # persistent cap lives here
    active_video_path:   str | None = None
    active_telemetry_path: str | None = None
    mission_id:          str = ""
    history:             list = []          # full SecurityEvent list for QA/summary
    active_alerts:       list = []          # strings — for frontend alert count
    is_patrolling:       bool = False
    cumulative_alerts:   int = 0

    def reset(self):
        if self.processor:
            try:
                self.processor.close()
            except Exception:
                pass
        self.processor          = None
        self.history            = []
        self.active_alerts      = []
        self.is_patrolling      = False
        self.cumulative_alerts  = 0


state      = MissionState()
state_lock = asyncio.Lock()


# ── Pydantic schemas ──────────────────────────────────────────────────────────
class QueryRequest(BaseModel):
    query: str


# ── Health ────────────────────────────────────────────────────────────────────
@app.get("/api/health")
def health():
    return {
        "status":        "online",
        "provider":      config.LLM_PROVIDER,
        "is_patrolling": state.is_patrolling,
        "video_loaded":  state.active_video_path is not None,
        "mission_id":    state.mission_id,
    }


# ── Upload endpoints ──────────────────────────────────────────────────────────
@app.post("/api/upload")
async def upload_mission_files(
    video:     UploadFile       = File(..., description="Drone patrol video (MP4/AVI/MOV)"),
    telemetry: UploadFile | None = File(None, description="Optional telemetry CSV"),
):
    if state.is_patrolling:
        return JSONResponse({"error": "Patrol active. Stop it first."}, status_code=409)

    mission_id  = uuid.uuid4().hex[:8].upper()
    mission_dir = os.path.join(UPLOAD_DIR, mission_id)
    os.makedirs(mission_dir, exist_ok=True)

    ext        = os.path.splitext(video.filename or "patrol.mp4")[1] or ".mp4"
    video_path = os.path.join(mission_dir, f"patrol{ext}")
    with open(video_path, "wb") as f:
        shutil.copyfileobj(video.file, f)

    telemetry_path = None
    if telemetry and telemetry.filename:
        telemetry_path = os.path.join(mission_dir, "telemetry.csv")
        with open(telemetry_path, "wb") as f:
            shutil.copyfileobj(telemetry.file, f)

    async with state_lock:
        state.reset()
        state.active_video_path    = video_path
        state.active_telemetry_path = telemetry_path
        state.mission_id           = mission_id
        # Pre-create the persistent processor so first frame is instant
        state.processor = VideoProcessor(
            video_path, telemetry_path,
            jpeg_quality=config.JPEG_QUALITY,
            cache_size=config.FRAME_CACHE_SIZE,
        )

    return {
        "mission_id":        mission_id,
        "video_filename":    video.filename,
        "duration_seconds":  round(state.processor.duration, 2),
        "has_telemetry":     telemetry_path is not None,
        "frame_interval":    config.FRAME_INTERVAL_SECONDS,
        "playback_step":     config.PLAYBACK_STEP_SECONDS,
    }


@app.post("/api/upload/sample")
async def load_sample_mission():
    """Load the built-in sample mission (basecamp.mp4)."""
    sample_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "data", "basecamp.mp4")
    )
    if not os.path.exists(sample_path):
        return JSONResponse(status_code=404, content={"error": "basecamp.mp4 not found in data/."})

    mission_id = f"SAMPLE_{os.urandom(3).hex().upper()}"

    async with state_lock:
        state.reset()
        state.active_video_path     = sample_path
        state.active_telemetry_path = None
        state.mission_id            = mission_id
        state.processor = VideoProcessor(
            sample_path, None,
            jpeg_quality=config.JPEG_QUALITY,
            cache_size=config.FRAME_CACHE_SIZE,
        )

    return {
        "mission_id":       mission_id,
        "video_filename":   "basecamp.mp4 [SAMPLE]",
        "duration_seconds": round(state.processor.duration, 2),
        "has_telemetry":    False,
        "frame_interval":   config.FRAME_INTERVAL_SECONDS,
        "playback_step":    config.PLAYBACK_STEP_SECONDS,
    }


# ── SSE Patrol Stream ─────────────────────────────────────────────────────────
@app.get("/api/patrol/start")
async def start_patrol(request: Request):
    """
    SSE stream — the AEGIS patrol engine.

    Frame cadence:
      - Playback frames: every PLAYBACK_STEP_SECONDS (default 0.25s)
        → only video + telemetry, no LLM call
      - Analysis frames: every FRAME_INTERVAL_SECONDS (default 5s)
        → full async VLM + evaluator pipeline via DronePatrolAgent.run_frame_async()

    Payload shape:
      Playback frame:  { timestamp, duration, telemetry, frame_base64, is_secure, is_analysis:false }
      Analysis frame:  { …as above…, event, threat_score, threat_level, threat_category,
                         evaluator_reasoning, new_alerts, is_analysis:true }
      Terminal:        { status: "completed" | "error" }
    """
    async with state_lock:
        if state.is_patrolling:
            async def _busy():
                yield {"data": json.dumps({"status": "error", "reason": "already_patrolling"})}
            return EventSourceResponse(_busy())

        if not state.processor:
            # Auto-load sample mission if no video uploaded for immediate UX
            sample_path = os.path.abspath(
                os.path.join(os.path.dirname(__file__), "..", "data", "basecamp.mp4")
            )
            if os.path.exists(sample_path):
                logger.info("[API] No video uploaded. Auto-loading basecamp sample mission...")
                state.reset()
                state.active_video_path = sample_path
                state.mission_id        = f"AUTO_{os.urandom(3).hex().upper()}"
                state.processor         = VideoProcessor(sample_path, None)
            else:
                async def _no_vid():
                    yield {"data": json.dumps({"status": "error", "reason": "no_video_uploaded"})}
                return EventSourceResponse(_no_vid())

        state.is_patrolling     = True
        state.history           = []
        state.active_alerts     = []
        state.cumulative_alerts = 0
        state.agent.indexer.reset_collection()

    processor    = state.processor
    duration     = processor.duration
    mission_id   = state.mission_id
    interval     = float(config.FRAME_INTERVAL_SECONDS)
    playback_step = float(config.PLAYBACK_STEP_SECONDS)

    frame_tmp = os.path.join(UPLOAD_DIR, f"frame_{uuid.uuid4().hex[:8]}.jpg")

    async def event_generator():
        t              = 0.0
        next_analysis  = 0.0
        last_yield     = time.time()

        try:
            while t <= duration:
                # ── Throttle the loop based on playback step ──────────────────
                # We calculate how much we should wait to maintain real-time speed
                now = time.time()
                elapsed_since_yield = now - last_yield
                wait_time = max(0, playback_step - elapsed_since_yield)
                if wait_time > 0:
                    await asyncio.sleep(wait_time)

                if await request.is_disconnected():
                    logger.info("[API] Client disconnected — aborting patrol.")
                    break

                # ── Extract frame (Async avoid blocking) ─────────────────────
                # We use to_thread to keep the event loop free for SSE heartbeats
                try:
                    frame_path = await asyncio.to_thread(processor.extract_frame, t, frame_tmp)
                except Exception as e:
                    logger.error(f"[API] Frame extraction error: {e}")
                    yield {"data": json.dumps({"status": "error", "reason": "extraction_failed", "msg": str(e)})}
                    break

                if not frame_path:
                    logger.warning(f"[API] Frame extraction failed at T+{t:.2f}s — ending stream.")
                    break

                telemetry = processor.get_telemetry(t)

                # ── Analysis frame: run the full async agent pipeline ─────────
                is_analysis = t >= next_analysis
                if is_analysis:
                    try:
                        result = await state.agent.run_frame_async(
                            image_path=frame_path,
                            telemetry=telemetry,
                            timestamp=t,
                            memory=state.history,
                            mission_id=mission_id,
                            cumulative_alert_count=state.cumulative_alerts,
                        )
                        state.history          = result["past_events"]
                        new_alerts             = result.get("alerts", [])
                        state.cumulative_alerts = result.get("cumulative_alert_count", state.cumulative_alerts)
                        state.active_alerts.extend(new_alerts)
                        next_analysis = round(t + interval, 2)
                    except Exception as e:
                        logger.error(f"[API] AI Analysis failure: {e}")
                        result = None
                        new_alerts = []
                else:
                    result    = None
                    new_alerts = []

                # ── Encode frame (Async) ──────────────────────────────────────
                try:
                    def _encode():
                        with open(frame_path, "rb") as f:
                            return base64.b64encode(f.read()).decode("utf-8")
                    frame_b64 = await asyncio.to_thread(_encode)
                except Exception:
                    frame_b64 = None

                # ── Compose SSE payload ───────────────────────────────────────
                base_payload = {
                    "timestamp":    round(t, 2),
                    "duration":     round(duration, 2),
                    "telemetry":    telemetry,
                    "frame_base64": frame_b64,
                    "is_secure":    len(state.active_alerts) == 0,
                    "is_analysis":  is_analysis,
                    "status":       "running",
                }

                if is_analysis and result:
                    event = result.get("frame_event", {})
                    base_payload.update({
                        "event":               event,
                        "description":         event.get("description", "Routine scan - all clear."),
                        "threat_score":        round(result.get("threat_score", 0.0), 2),
                        "threat_level":        result.get("threat_level", "INFO"),
                        "threat_category":     result.get("threat_category", "none"),
                        "evaluator_reasoning": result.get("evaluator_reasoning", ""),
                        "confidence":          round(result.get("confidence", 0.85), 3),
                        "new_alerts":          new_alerts,
                        "evidence_frame":      frame_b64 if new_alerts else None,
                    })
                    logger.info(f"[PATROL] Event: {event.get('description', 'nil')} @ T+{t:.2f}s")

                yield {"data": json.dumps(base_payload)}
                last_yield = time.time()
                t = round(t + playback_step, 2)

        except asyncio.CancelledError:
            logger.info("[API] Patrol stream cancelled by client.")
        except Exception as exc:
            logger.error(f"[API] Patrol stream error: {exc}", exc_info=True)
            try:
                yield {"data": json.dumps({"status": "error", "reason": str(exc)})}
            except:
                pass
        finally:
            state.is_patrolling = False
            if os.path.exists(frame_tmp):
                try:
                    os.remove(frame_tmp)
                except:
                    pass
            logger.info(f"[API] Patrol complete. Frames={len(state.history)} Alerts={len(state.active_alerts)}")
            yield {"data": json.dumps({
                "status":      "completed",
                "total_frames": len(state.history),
                "total_alerts": len(state.active_alerts),
            })}

    return EventSourceResponse(event_generator())


# ── Stop ──────────────────────────────────────────────────────────────────────
@app.post("/api/patrol/stop")
async def stop_patrol():
    async with state_lock:
        state.is_patrolling = False
    return {"status": "stopping"}


@app.post("/api/patrol/reset")
async def reset_patrol():
    """Force-reset patrol state — useful when the frontend reconnects after a crash/stale state."""
    async with state_lock:
        state.is_patrolling = False
        state.active_alerts = []
    return {"status": "reset", "is_patrolling": False}


# ── QA endpoints ──────────────────────────────────────────────────────────────
@app.post("/api/qa/ask")
async def ask_question(req: QueryRequest):
    if not state.history and not state.mission_id:
        return {"answer": "No patrol data available yet. Run a mission first."}
    answer = state.qa_bot.ask(req.query, mission_id=state.mission_id)
    return {"answer": answer}


@app.get("/api/qa/summary")
async def get_summary():
    summary = state.qa_bot.summarize_patrol(
        all_events=state.history,
        mission_id=state.mission_id,
    )
    return {"summary": summary}
