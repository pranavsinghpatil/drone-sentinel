# AEGIS — System Architecture Deep-Dive

## 1. Architectural Philosophy

AEGIS separates **Perception** (what does the drone see?), **Reasoning** (is this a threat?), **Memory** (what has happened before?), and **Interface** (how does an operator understand this?) into distinct layers with clean interfaces. This allows any layer to be upgraded independently — e.g., swapping Gemini for a local PaliGemma without touching the evaluator or UI.

---

## 2. Full Component Map

```
d:\Interayou\
├── src/
│   ├── api.py              ← FastAPI + SSE stream + mission state
│   ├── config.py           ← Env-driven configuration (dotenv)
│   ├── video_processor.py  ← OpenCV frame extraction + telemetry interpolation
│   ├── vlm_engine.py       ← VLM abstraction (Gemini/OpenAI/OpenRouter/Mock)
│   ├── indexer.py          ← ChromaDB write + hybrid semantic search
│   ├── qa_bot.py           ← RAG QA + mission debrief generation
│   └── agent/
│       ├── state.py        ← AgentState TypedDict
│       ├── graph.py        ← LangGraph DAG (compile + run)
│       └── evaluator.py    ← Threat scoring (LLM + rule-based fallback)
├── frontend/src/
│   ├── hooks/
│   │   └── useAegisBackend.ts   ← SSE consumer + state management
│   └── components/sentry/
│       ├── LiveFeed.tsx          ← Video frame + VLM overlay
│       ├── DroneMap.tsx          ← Leaflet map + drone position
│       ├── EventStream.tsx       ← Intel stream (auto-scroll)
│       ├── PatrolAIChat.tsx      ← RAG chat + system logs
│       ├── DetectionDetails.tsx  ← Expandable event cards
│       ├── HeaderBar.tsx         ← Mission status + controls
│       └── MissionSummary.tsx    ← Post-mission debrief modal
├── data/
│   ├── basecamp.mp4        ← Sample patrol video
│   └── uploads/            ← User-uploaded mission files
├── chroma_db/              ← Persistent vector store (gitignored)
└── tests/
    └── test_api.py         ← Pytest suite
```

---

## 3. The LangGraph Agent in Detail

### State Schema (`src/agent/state.py`)
```python
class AgentState(TypedDict):
    frame_id: str
    mission_id: str
    timestamp: float
    image_path: str
    telemetry: dict           # altitude, lat, lon, zone
    frame_event: dict         # SecurityEvent output from VLM
    confidence: float
    threat_score: float       # 0.0–10.0
    threat_level: str         # INFO | WARNING | CRITICAL
    threat_category: str      # none | loitering | intrusion | ...
    alerts: List[str]
    evaluator_reasoning: str  # One-sentence chain-of-thought
    skip_eval: bool           # Set by check_significance
    past_events: List[dict]   # Rolling last-20 window
    cumulative_alert_count: int
```

### Node 1: `process_frame`
- Calls `VLMEngine.describe_frame_async(image_path, telemetry)`
- VLM sees: frame JPEG (base64) + timestamp, altitude, zone, GPS in the human message
- Returns: Pydantic `SecurityEvent` validated and converted to dict
- **Async:** Uses `ainvoke()` — never blocks the FastAPI event loop

### Node 2: `check_significance`
- Fast Python evaluation — no LLM call
- Logic: if `object == 'none'` AND `cumulative_alert_count == 0` → set `skip_eval = True`
- Eliminates evaluator call for empty-scene frames (typically 40–60% of patrol)

### Node 3: `evaluate_threats` (conditional)
- Builds context prompt: last 8 events + current event + zone pattern summary
- Calls `Evaluator.evaluate_async()` → returns `AlertEvaluation`
- Zone pattern taken from indexer: "Person seen 4× in Sector-7G (first: T+45s, last: T+90s, span: 45s)"
- **Fallback:** `_rule_based_evaluate()` fires on any LLM failure — keyword scoring + recurrence bonus

### Node 4: `index_and_emit`
- Calls `FrameIndexer.add_frame()` → writes to both `sentryai_frames` and (if WARNING/CRITICAL) `sentryai_alerts` collections
- Appends `SecurityEvent` to `state["past_events"]` (capped at last 20)

### Routing
```
check_significance ──► skip_eval == True  ──► index_and_emit
                   └─► skip_eval == False ──► evaluate_threats ──► index_and_emit
```

---

## 4. Cross-Domain Indexing — Schema

### Fusion Document (ChromaDB document field)
```
"At 00:25 in zone Sector-7G, altitude 142.3m,
 a high-vis vest person was observed loitering at restricted zone entrance.
 Individual wearing high-visibility vest loitering near the restricted zone entrance.
 No visible authorised access tag. Warrants further observation."
```

### Metadata Fields (ChromaDB metadata dict)
| Field | Type | Example |
|---|---|---|
| `frame_id` | str | `"abc123def456"` |
| `mission_id` | str | `"SAMPLE_3A2F"` |
| `timestamp` | float | `25.0` |
| `format_time` | str | `"00:25"` |
| `altitude` | float | `142.3` |
| `zone` | str | `"Sector-7G"` |
| `object` | str | `"person"` |
| `object_count` | int | `1` |
| `color` | str | `"high-vis vest"` |
| `action` | str | `"loitering"` |
| `location` | str | `"restricted zone entrance"` |
| `threat_score` | float | `6.5` |
| `threat_level` | str | `"WARNING"` |
| `threat_category` | str | `"loitering"` |
| `confidence` | float | `0.82` |
| `threat_indicators` | str | `"loitering,restricted area"` |

---

## 5. RAG Pipeline

```
User Query: "Were there any vehicles at the loading dock?"
      │
      ▼
[_extract_where_filter]  ─── Keyword match → {"object": {"$eq": "truck"}}
      │
      ▼
[FrameIndexer.search_frames]
      │  query_texts=[query]
      │  n_results=16  (2× RAG_TOP_K for MMR)
      │  where={"object": {"$eq": "truck"}, "mission_id": {"$eq": "..."}}
      │
      ▼
[ChromaDB cosine similarity search]
      │
      ▼
[MMR Deduplication]  ─── Jaccard overlap > threshold → drop near-duplicates
      │
      ▼
[Top-8 distinct results]
      │
      ▼
[_build_context] ─── Format each result as a single line string
      │
      ▼
[LLM prompt] ─── System prompt + memory bank (≤3500 chars) + query
      │
      ▼
[Cited Answer] ─── "At 03:40, a blue truck was idling at the loading dock..."
```

---

## 6. VideoProcessor Design

### Key Design Decisions
- **Persistent VideoCapture**: Opened once in `__init__`, never closed between frames. Each `cap.open()` call in OpenCV takes ~50ms on typical hardware — unacceptable for a 4Hz SSE stream.
- **LRU Frame Cache**: `lru_cache(maxsize=16)` wraps `_read_frame_uncached`. Repeat timestamp requests (from SSE playback loop glitches) hit memory.
- **Telemetry Interpolation**: Binary search (`bisect`) + linear interpolation between nearest CSV rows — smooth lat/lon/altitude curves instead of nearest-neighbour snapping.
- **JPEG Quality 85**: Default OpenCV JPEG quality is 95. Quality 85 gives ~35% smaller payloads with imperceptible quality loss at drone altitude.

---

## 7. SSE Protocol

Each SSE event carries a JSON payload. Two types:

### Playback Frame (every PLAYBACK_STEP_SECONDS = 0.25s)
```json
{
  "timestamp": 5.25,
  "duration": 60.0,
  "telemetry": {"latitude": 34.0526, "longitude": -118.2443, "altitude": 145.2, "zone": "Sector-7G"},
  "frame_base64": "/9j/4AAQ...",
  "is_secure": true,
  "is_analysis": false,
  "status": "running"
}
```

### Analysis Frame (every FRAME_INTERVAL_SECONDS = 5s)
```json
{
  "timestamp": 5.0,
  "duration": 60.0,
  "telemetry": {...},
  "frame_base64": "/9j/4AAQ...",
  "is_secure": false,
  "is_analysis": true,
  "event": {"object": "person", "action": "loitering", "location": "restricted zone", ...},
  "description": "Individual wearing high-vis vest loitering near the restricted zone...",
  "threat_score": 6.5,
  "threat_level": "WARNING",
  "threat_category": "loitering",
  "evaluator_reasoning": "Recurring person in restricted zone, 2 prior appearances.",
  "confidence": 0.82,
  "new_alerts": ["[WARNING] Suspicious person loitering at restricted zone entrance."],
  "evidence_frame": "/9j/4AAQ...",
  "status": "running"
}
```

---

*Architecture Document — AEGIS v4.2*  
*FlytBase AI Engineer Assignment, March 2026*
