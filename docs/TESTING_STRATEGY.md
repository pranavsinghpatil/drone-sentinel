# AEGIS — Testing Documentation

## 1. Overview & Testing Philosophy

Testing an AI system has a unique challenge: the **VLM and evaluator LLM are non-deterministic**. Two identical frames can produce slightly different descriptions. Our testing strategy handles this by separating:

1. **Deterministic layers** (VideoProcessor, FrameIndexer, API endpoints, rule-based evaluator) → standard unit/integration Pytest
2. **Non-deterministic layers** (VLM, LLM evaluator) → tested via **mock mode** + **schema validation** (Pydantic enforces output contracts even when content varies)

---

## 2. Running Tests

```bash
# From the repository root
pytest tests/ -v

# Run with coverage report
pytest tests/ -v --tb=short

# Run only a specific test class
pytest tests/test_api.py::TestFrameIndexer -v
```

---

## 3. Test Cases by Module

### 3.1 API Endpoints (`TestHealthEndpoint`, `TestUploadEndpoint`, `TestQAEndpoints`)

| Test Case | Input | Expected Output | Validates |
|---|---|---|---|
| `test_health_check_returns_online_status` | GET /api/health | `{"status": "online", "provider": ..., "is_patrolling": false, "video_loaded": false}` | API alive, schema correct |
| `test_upload_video_file_success` | POST /api/upload with .mp4 file | 200 with `mission_id`, `duration_seconds` | File accepted, mission created |
| `test_upload_without_file_fails` | POST /api/upload (no body) | 422 Validation Error | Schema enforcement |
| `test_ask_question_without_mission` | POST /api/qa/ask (no history) | 200, answer contains "No patrol data available" | Graceful empty-state handling |
| `test_ask_question_with_query` | POST /api/qa/ask (with mock history) | 200, `answer` key present | QA pipeline executes |
| `test_get_summary_without_mission` | GET /api/qa/summary | 200, `summary` key present | Summary endpoint alive |

### 3.2 VLM Engine (`TestVLMEngine`)

| Test Case | Input | Expected Output | Validates |
|---|---|---|---|
| `test_vlm_engine_mock_mode_initialization` | No GEMINI_API_KEY in env | `engine._mock_mode == True` | API key detection works |
| `test_vlm_engine_mock_describe_frame` | Mock mode + dummy telemetry dict | dict with `object`, `description`, `confidence` keys | Mock output schema matches production |

### 3.3 Threat Evaluator (`TestEvaluator`)

| Test Case | Input | Expected Output | Validates |
|---|---|---|---|
| `test_evaluator_mock_mode` | `Evaluator(provider="google")` | Object instantiated without crash | Initialization resilience |
| `test_evaluator_scoring` | Person loitering at restricted gate + mock mode | `AlertEvaluation` with `threat_score >= 0`, `threat_level in [INFO, WARNING, CRITICAL]` | Rule-based fallback schema |

### 3.4 Frame Indexer — ChromaDB (`TestFrameIndexer`)

| Test Case | Input | Expected Output | Validates |
|---|---|---|---|
| `test_indexer_initialization` | `FrameIndexer(db_dir=tmpdir)` | `_frames_col` and `_alerts_col` not None | ChromaDB collections created |
| `test_indexer_add_and_search` | Add truck at gate → search "white truck" | `len(results) > 0`, result description contains "truck" | Write + semantic search round-trip |

### 3.5 Integration (`TestIntegration`)

| Test Case | Input | Expected Output | Validates |
|---|---|---|---|
| `test_patrol_stop_flow` | POST /api/patrol/stop | `{"status": "stopping"}` | Stop endpoint functional |
| `test_patrol_reset_flow` | POST /api/patrol/reset | `{"status": "reset", "is_patrolling": false}` | State reset works |

---

## 4. Manual Verification Scenarios

### Scenario A — Empty Scene (INFO Fast-Path)
1. Start patrol.
2. The VLM scenario `"Parking lot is empty. No movement detected."` fires.
3. **Expected in UI:** No alert card. Intel stream shows INFO-level gray entry.
4. **Expected in logs:** `[Indexer] ✓ INFO | none @ parking lot [00:10]`
5. **Validates:** `check_significance` fast-path correctly skips evaluator.

### Scenario B — Loitering Detection (WARNING)
1. Start patrol, wait for `T+25s` analysis frame.
2. Mock VLM scenario: "Individual wearing high-visibility vest loitering near restricted zone entrance."
3. **Expected in UI:** Warning badge, orange event card with threat score 6.5.
4. **Expected:** `evaluator_reasoning` field reads: "Rule-based: action=loitering, loc=restricted zone entrance, recurrence=0, indicators=2."
5. **Validates:** Loitering rule scoring (3.0 for action + 3.5 for restricted zone + 2 indicators = match).

### Scenario C — CRITICAL Escalation (Running + Restricted Zone)
1. Mock VLM scenario at T+55s: "Person in black hoodie running through restricted zone."
2. **Expected in UI:** Red CRITICAL alert card, evidence frame thumbnail, red badge on header.
3. **Expected threat score:** ≥ 9.0 (4.5 running + 3.5 restricted zone + suspicious indicators).
4. **Validates:** CRITICAL threshold (7.0+) and alert dispatch to `sentryai_alerts` collection.

### Scenario D — Semantic QA (RAG Round-Trip)
1. After patrol completes, ask: `"Was there anyone in the restricted zone?"`
2. **Expected:** Response cites specific timestamps (e.g., "At 00:25, a person in a high-vis vest...") from indexed frames.
3. **Also test:** `"Show me all truck events"` → should only return vehicle-related events.
4. **Validates:** ChromaDB semantic search + MMR deduplication + LLM citing.

### Scenario E — No API Key (Full Mock Mode)
1. Remove `GEMINI_API_KEY` from `.env` and restart backend.
2. Start patrol.
3. **Expected:** System runs identically to live mode — VLM mock scenarios cycle, rule-based evaluator scores, debrief generates.
4. **Validates:** All three fallback layers (VLM mock, rule-based evaluator, mock debrief template).

---

## 5. AI Component Testing Approach

### Pydantic Schema Enforcement (LLM Output Contracts)
The VLM uses `with_structured_output(SecurityEvent)` — if the LLM returns malformed JSON or missing fields, Pydantic raises a validation error, which triggers the retry-with-backoff mechanism and ultimately the mock fallback. This is tested indirectly by:
- Setting `retry_attempts=1` and pointing to an invalid API key → confirm mock activates.

### Prompt Regression Testing
Key security prompts are locked in `vlm_engine.py._SYSTEM_PROMPT` and `evaluator.py._SYSTEM_PROMPT`. If the prompt is edited, test cases in Scenario B and C implicitly validate correct scoring behavior.

---

## 6. Known Limitations & Mitigations

| Limitation | Mitigation |
|---|---|
| VLM non-determinism (different output per run) | Pydantic schema validation + mock fallback guarantees schema compliance |
| ChromaDB collection state between tests | Tests use `tempfile.TemporaryDirectory()` → isolated, fresh DB per test |
| SSE streaming tests (async) | Integration tests call stop/reset endpoints synchronously; full SSE stream tested manually (Scenario A-E) |
| OpenCV dependency (cv2) | `VideoProcessor` throws `RuntimeError` for invalid video paths, caught cleanly in API |

---

*Testing Documentation — AEGIS v4.2*  
*FlytBase AI Engineer Assignment, March 2026*
