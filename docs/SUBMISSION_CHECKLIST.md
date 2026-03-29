# AEGIS — Submission Checklist & Repository Guide

This document maps every FlytBase assignment requirement to its location in this repository.

---

## Submission Checklist

### Code (GitHub Repository)
- [x] **VLM scripts** → `src/vlm_engine.py` (Gemini 1.5 Flash integration + mock scenarios)
- [x] **LangChain / LangGraph agent code** → `src/agent/graph.py`, `src/agent/evaluator.py`, `src/agent/state.py`
- [x] **Context management implementation** → `src/indexer.py` (ChromaDB), `src/qa_bot.py` (RAG)
- [x] **Test scripts** → `tests/test_api.py`

### Documentation
- [x] **README File (setup + design decisions + AI tools)** → `README.md`
- [x] **Feature Spec** → `docs/FEATURE_SPEC.md`
- [x] **Design Artifacts / Flowcharts** → `docs/DESIGN_DIAGRAMS.md`
- [x] **Architecture Deep-Dive** → `docs/ARCHITECTURE.md`
- [x] **Testing Documentation** → `docs/TESTING_STRATEGY.md`
- [x] **Technical Report** → `docs/REPORT.md`
- [x] **API Documentation** → `API_DOCUMENTATION.md`

### Bonus Features
- [x] **Follow-up QA Bot** (Bonus: "Add an agent capability to answer follow-up questions about the video") → `PatrolAIChat.tsx` + `src/qa_bot.py`
- [x] **Mission Summary / Debrief** → `MissionSummary.tsx` + `QABot.summarize_patrol()`
- [x] **Visual Search Results** → Return thumbnails alongside RAG citations in chat.
- [x] **Mission Gallery / Timeline** → Real-time index scrolling in `/api/qa/gallery`
- [x] **Temporal Loitering Detection** → Uncovers "reconnaissance" behaviors using vector metadata over elapsed time gaps.

---

## Quick Reference — Where Is What?

| Assignment Requirement | File/Location |
|---|---|
| Process drone telemetry + video frames | `src/video_processor.py` |
| Identify objects/events with context | `src/vlm_engine.py` + `src/agent/graph.py::node_process_frame` |
| Generate real-time alerts | `src/agent/evaluator.py` + `src/api.py` (SSE stream) |
| Cross-domain indexing (database/search) | `src/indexer.py` (ChromaDB) |
| Feature spec (agent value + requirements) | `docs/FEATURE_SPEC.md` |
| Architecture design / flowcharts | `docs/DESIGN_DIAGRAMS.md`, `docs/ARCHITECTURE.md` |
| Test cases | `tests/test_api.py`, `docs/TESTING_STRATEGY.md` |
| AI tools documentation | `README.md § 4 — AI Tools Used` |
| Report (assumptions, tool justifications, improvements) | `docs/REPORT.md` |
| One-click launch | `run_all.ps1` |

---

## Adding FlytBase as Repo Contributor

1. Go to your GitHub repository settings
2. Settings → Collaborators → Add people
3. Add: `assignments@flytbase.com`
4. Set permission: **Read** access

---

## Expected Output Examples (from assignment PDF)

| Expected Sample | Where AEGIS Produces It |
|---|---|
| *"Blue Ford F150 spotted at garage, 12:00."* | `EventStream` in the UI; indexed in `sentryai_frames` with full metadata |
| *"Person loitering at main gate, 00:01."* | WARNING alert card in UI; mirrored to `sentryai_alerts`; visible in `PatrolAIChat` |
| *Indexed frames queryable by time or object* | Ask in Patrol AI Chat: `"show all truck events"` → ChromaDB RAG query returns cited timestamps |

---

*Submission Guide — AEGIS v4.2*  
*FlytBase AI Engineer Assignment, March 2026*
