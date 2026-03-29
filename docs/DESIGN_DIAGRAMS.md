
# AEGIS — System Flowcharts & Design Diagrams

---

## Diagram 1 — End-to-End System Data Flow

```
                     ┌──────────────────────────────────────────────────────────┐
                     │                    AEGIS SYSTEM OVERVIEW                  │
                     └──────────────────────────────────────────────────────────┘

  INPUT LAYER                   PROCESSING LAYER                  OUTPUT LAYER
 ─────────────                 ────────────────────              ─────────────────

  ┌──────────┐                  ┌─────────────────┐              ┌─────────────┐
  │ MP4 Video│ ──── frames ──►  │  VideoProcessor │              │  React HUD  │
  └──────────┘                  │  (OpenCV)       │◄── SSE ────  │  (Port 5173)│
                                 └────────┬────────┘              └──────┬──────┘
  ┌──────────┐                           │                               │
  │ Telemetry│ ─── interpolated ──────►  │ (fused frame + telemetry)    │ User
  │ CSV      │                           ▼                               │ queries
  └──────────┘                  ┌─────────────────┐              ┌──────▼──────┐
                                 │   FastAPI API   │              │  QA Bot     │
                                 │   (Port 8000)   │              │  (RAG)      │
                                 └────────┬────────┘              └──────┬──────┘
                                          │                               │
                                          ▼                               │
                                 ┌─────────────────┐                     │
                                 │  LangGraph DAG  │                     │
                                 │  DronePatrolAgent│                    │
                                 └────────┬────────┘                     │
                                          │                               │
                    ┌─────────────────────┼──────────────────────┐      │
                    │                     │                        │      │
                    ▼                     ▼                        ▼      │
           ┌──────────────┐    ┌──────────────────┐    ┌──────────────┐  │
           │  VLM Engine  │    │  Threat Evaluator│    │  ChromaDB    │◄─┘
           │  (Gemini)    │    │  (LLM + Rules)   │    │  Indexer     │
           │              │    │                  │    │              │
           │SecurityEvent │    │AlertEvaluation   │    │sentryai      │
           │  {object,    │    │  {score,         │    │_frames       │
           │   action,    │    │   level,         │    │sentryai      │
           │   location,  │    │   category,      │    │_alerts       │
           │   description│    │   reasoning,     │    └──────────────┘
           │   confidence}│    │   alerts}        │
           └──────────────┘    └──────────────────┘
```

---

## Diagram 2 — LangGraph Agent State Machine

```
         ╔═══════════════════════════════════════════════════════╗
         ║              LANGGRAPH AGENT — STATE MACHINE          ║
         ╚═══════════════════════════════════════════════════════╝

                              START
                                │
                                │  Initial State:
                                │  { frame_id, mission_id, timestamp,
                                │    image_path, telemetry, past_events,
                                │    cumulative_alert_count }
                                ▼
                    ┌─────────────────────┐
                    │   process_frame     │  ← ASYNC VLM call
                    │                     │
                    │  Input:  JPEG frame │
                    │          telemetry  │
                    │                     │
                    │  Output: SecurityEvent
                    │  { object, color,   │
                    │    action, location,│
                    │    description,     │
                    │    confidence,      │
                    │    threat_indicators}
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ check_significance  │  ← Fast Python check (no LLM)
                    │                     │
                    │  IF object == 'none'│
                    │  AND alerts == 0    │
                    │  THEN skip_eval=True│
                    └──────────┬──────────┘
                               │
              ┌────────────────┴────────────────┐
              │ skip_eval == True               │ skip_eval == False
              │ (~40–60% of frames)             │ (~40–60% of frames)
              ▼                                 ▼
   ┌─────────────────────┐         ┌─────────────────────┐
   │   [FAST PATH]       │         │  evaluate_threats   │  ← ASYNC LLM call
   │   Skip evaluator    │         │                     │
   │   threat_score = 0  │         │  Context:           │
   │   threat_level=INFO │         │  - last 8 events    │
   └──────────┬──────────┘         │  - zone pattern     │
              │                    │    summary          │
              │                    │  - VLM indicators   │
              │                    │                     │
              │                    │  Output:AlertEvaluation
              │                    │  { is_alert: bool,  │
              │                    │    threat_score:    │
              │                    │    0.0–10.0,        │
              │                    │    threat_level:    │
              │                    │    INFO/WARN/CRIT,  │
              │                    │    threat_category, │
              │                    │    alerts: [str],   │
              │                    │    reasoning: str } │
              │                    └──────────┬──────────┘
              │                               │
              └─────────────┬─────────────────┘
                            │
                            ▼
               ┌────────────────────────┐
               │    index_and_emit      │  ← Always runs
               │                       │
               │  1. FrameIndexer.add_frame()
               │     → Write to ChromaDB│
               │     → Dual-write to   │
               │       alerts collection│
               │       if WARNING/CRIT │
               │                       │
               │  2. Append to         │
               │     past_events[-20:] │
               └────────────┬──────────┘
                            │
                           END
                            │
                            └─► SSE payload emitted to React UI
```

---

## Diagram 3 — ChromaDB Cross-Domain Indexing Flow

```
  ╔═══════════════════════════════════════════════════════════════╗
  ║           CROSS-DOMAIN INDEXING — FUSION PIPELINE            ║
  ╚═══════════════════════════════════════════════════════════════╝

  Visual Domain               Telemetry Domain
  ─────────────               ────────────────
  ┌──────────────┐            ┌─────────────────────────────┐
  │ JPEG Frame   │            │ Telemetry (interpolated)    │
  │ T = 25.0s    │            │ timestamp:  25.0            │
  └──────┬───────┘            │ zone:       Sector-7G       │
         │                    │ altitude:   142.3m          │
         │ VLM Analysis       │ latitude:   34.0522         │
         ▼                    │ longitude: -118.2437        │
  ┌──────────────┐            └──────────────┬──────────────┘
  │SecurityEvent │                           │
  │ object: person              ┌────────────┘
  │ color: high-vis vest        │
  │ action: loitering           │  FUSION
  │ location: restricted zone   ▼
  │ description: "Individual   ┌──────────────────────────────────────────┐
  │  wearing high-vis vest     │  FUSION DOCUMENT (embedded as vector)    │
  │  loitering..."             │                                          │
  │ confidence: 0.82           │  "At 00:25 in zone Sector-7G,            │
  │ threat_indicators:         │   altitude 142m, a high-vis vest person  │
  │  [loitering,restricted]    │   was observed loitering at restricted   │
  └──────────────┘             │   zone entrance. Individual wearing      │
                               │   high-visibility vest loitering near    │
                               │   the restricted zone entrance. No       │
                               │   visible authorised access tag."        │
  AlertEvaluation              │                                          │
  ─────────────                └────────────────────┬─────────────────────┘
  score: 6.5                                        │
  level: WARNING                                    │ + METADATA (15 fields)
  category: loitering                               │   frame_id, mission_id,
  reasoning: "Recurring person                      │   timestamp, zone, altitude,
   in restricted zone"                              │   object, action, threat_score,
                                                    │   threat_level, confidence ...
                                                    ▼
                                         ┌─────────────────────┐
                                         │  ChromaDB           │
                                         │  sentryai_frames    │
                                         │  collection         │
                                         │                     │
                                         │  + sentryai_alerts  │
                                         │  (WARNING/CRITICAL  │
                                         │   events mirrored)  │
                                         └──────────┬──────────┘
                                                    │
                                                    ▼ RETRIEVAL
                                         ┌─────────────────────┐
                                         │  Semantic Search    │
                                         │  + MMR dedup        │
                                         │  + Metadata filter  │
                                         └──────────┬──────────┘
                                                    │
                                                    ▼
                                         ┌─────────────────────┐
                                         │  QA Bot LLM         │
                                         │  → Cited Answer     │
                                         └─────────────────────┘
```

---

## Diagram 4 — Alert Severity Decision Tree

```
                              New Security Event
                                     │
                              ┌──────┴──────┐
                              │object='none'│
                              │AND no alerts│
                              └──────┬──────┘
                          YES │      │ NO
                              │      │
                              ▼      ▼
                    ┌─────────┐    Check action keywords
                    │ score=0 │         │
                    │ INFO    │    ┌────┴────────────────────────┐
                    └─────────┘    │                             │
                                  running/fleeing          loitering/idling
                                  (+4.5)                   (+3.0)
                                   │                            │
                                  Check location               Check location
                                   │                            │
                              restricted?                 restricted?
                              (+3.5)                      (+3.5)
                                   │                            │
                              Count VLM                    Count recurrence
                              indicators (+1 each)         (+1.5 per prior)
                                   │                            │
                              ┌────┴───────────────────────────┘
                              │
                              ▼
                        Final score = sum of all modifiers
                              │
              ┌───────────────┼───────────────┐
              │               │               │
           0–3.9           4.0–6.9           7.0–10.0
              │               │               │
           ┌──┴──┐         ┌──┴──┐         ┌──┴──┐
           │INFO │         │WARN │         │CRIT │
           │ Log │         │Alert│         │Alert│
           │ only│         │     │         │+   │
           └─────┘         └─────┘         │Fast │
                                           │Alert│
                                           │Queue│
                                           └─────┘
```

---

*Design Artifacts — AEGIS v4.2*  
*FlytBase AI Engineer Assignment, March 2026*
