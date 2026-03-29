# 🚁 AEGIS — Autonomous Drone Security Analyst

[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-green.svg)](https://fastapi.tiangolo.com/)
[![React + Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61dafb.svg)](https://react.dev/)
[![ChromaDB](https://img.shields.io/badge/Vector%20DB-ChromaDB-orange.svg)](https://www.trychroma.com/)
[![LangGraph](https://img.shields.io/badge/Orchestration-LangGraph-red.svg)](https://github.com/langchain-ai/langgraph)

> **AEGIS** is a production-grade Drone Security Analyst Agent built for the FlytBase AI Engineer Assignment. It processes live drone telemetry + video frames using a multi-modal Agentic pipeline, persists all observations in a vector database for semantic search, and surfaces everything through an industrial-grade Tactical Command Terminal UI.

---

## Table of Contents
1. [Feature Spec](#1-feature-spec)
2. [System Architecture](#2-system-architecture)
3. [Cross-Domain Indexing](#3-cross-domain-indexing)
4. [AI Tools Used](#4-ai-tools-used)
5. [Environment Setup](#5-environment-setup)
6. [Running the Project](#6-running-the-project)
7. [Testing](#7-testing)
8. [Design Decisions](#8-design-decisions)
9. [Docs & Report](#9-docs--report)

---

## 1. Feature Spec

### Agent Value Proposition
AEGIS enhances property security by providing **continuous, tireless, AI-driven surveillance** that no human operator could sustain. Instead of reviewing hours of footage after an incident, property owners get **real-time threat alerts** with visual evidence, and can ask natural-language questions about patrol history at any time — e.g., *"How many times did a white car enter the gate today?"*

### Key Requirements
1. **Real-time Multi-modal Analysis**: Process simulated drone video frame-by-frame fused with GPS/altitude telemetry to generate structured security events using a Vision-Language Model.
2. **Automated Threat Scoring**: A LangGraph-orchestrated evaluator scores each event (0–10) against threat taxonomies — loitering, intrusion, perimeter breach — and triggers graded alerts (INFO / WARNING / CRITICAL).
3. **Queryable Mission Memory**: Every frame analysis is indexed into ChromaDB (vector database) with metadata, enabling semantic search queries like *"Show all trucks at the loading dock"* via a RAG-powered chat interface.

---

## 2. System Architecture

### High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          AEGIS SYSTEM ARCHITECTURE                          │
└─────────────────────────────────────────────────────────────────────────────┘

 ┌──────────────┐    Video (MP4/AVI)    ┌──────────────────┐
 │  Drone Video │ ──────────────────►  │  VideoProcessor  │
 │    (Input)   │                       │  (src/video_     │
 └──────────────┘                       │   processor.py)  │
                                        └────────┬─────────┘
 ┌──────────────┐    Telemetry CSV               │ JPEG Frame + Interpolated
 │  Telemetry   │ ──────────────────►            │ GPS/Altitude/Zone
 │  (CSV/Synth) │                                ▼
 └──────────────┘                      ┌──────────────────┐
                                       │  FastAPI SSE     │
                                       │  Backend         │
                                       │  (src/api.py)    │
                                       └────────┬─────────┘
                                                │
                                  ┌─────────────┴──────────────┐
                                  │      LangGraph Agent       │
                                  │    (src/agent/graph.py)    │
                                  └─────────────┬──────────────┘
                                                │
                    ┌───────────────────────────┼───────────────────────────┐
                    │                           │                           │
                    ▼                           ▼                           ▼
         ┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐
         │   VLM Engine    │        │  Threat          │        │  Frame Indexer  │
         │ (vlm_engine.py) │        │  Evaluator       │        │  (indexer.py)   │
         │                 │        │  (evaluator.py)  │        │                 │
         │ Gemini/GPT-4o   │        │                  │        │  ChromaDB       │
         │ → SecurityEvent │        │ Threat Score 0-10│        │  Vector Store   │
         └────────┬────────┘        │ Level: INFO/WARN │        └────────┬────────┘
                  │                 │ /CRITICAL        │                 │
                  │                 └─────────────┬────┘                 │
                  └───────────────────────────────┘                      │
                                        │                                 │
                                        ▼                                 ▼
                              ┌──────────────────┐             ┌──────────────────┐
                              │  SSE Stream      │             │  QA Bot (RAG)    │
                              │  to React UI     │             │  (qa_bot.py)     │
                              └────────┬─────────┘             └────────┬─────────┘
                                       │                                 │
                                       ▼                                 ▼
                              ┌──────────────────────────────────────────────────┐
                              │           React Tactical HUD Frontend            │
                              │           (frontend/src/)                        │
                              │                                                  │
                              │  ┌─────────┐ ┌──────────┐ ┌────────────────┐   │
                              │  │Live Feed│ │Intel     │ │ Patrol AI Chat │   │
                              │  │HUD+Map  │ │Stream    │ │ (RAG powered)  │   │
                              │  └─────────┘ └──────────┘ └────────────────┘   │
                              └──────────────────────────────────────────────────┘
```

### LangGraph Agent — State Machine

```
        START
          │
          ▼
   [process_frame]  ◄── Async VLM call (describe_frame_async)
          │              Produces: SecurityEvent { object, action,
          │              location, threat_indicators, confidence }
          ▼
 [check_significance] ◄── Fast pre-filter
          │              IF object == 'none' AND no prior alerts → skip
          │
     ┌────┴────┐
     │         │
     ▼         ▼
[skip_eval] [evaluate_threats] ◄── LLM scoring with context:
     │              │               - Last 8 events (temporal memory)
     │              │               - Zone pattern summary (loitering)
     │              │               - VLM threat indicators
     │              │               Produces: AlertEvaluation { score, level,
     │              │               category, reasoning, alerts }
     └────┬────┘
          │
          ▼
   [index_and_emit] ◄── Writes to ChromaDB + appends to mission history
          │
          ▼
         END → SSE event emitted to frontend
```

---

## 3. Cross-Domain Indexing

The cross-domain requirement is satisfied through **multi-modal telemetry fusion** before embedding:

### What Gets Indexed (per frame)
Every analysis frame fuses **visual data + numerical telemetry** into a single semantic document:

```
"At 01:25 in zone Sector-7G, altitude 142m,
 a dark clothing person was observed loitering at restricted zone entrance.
 Individual wearing high-vis vest near restricted zone. No visible access tag."
```

This document (along with 15+ metadata fields: zone, GPS, altitude, threat_score, object, action, etc.) is embedded using ChromaDB's `DefaultEmbeddingFunction` and stored persistently.

### Collections
- **`sentryai_frames`** — Every analysis frame (semantic search for QA)
- **`sentryai_alerts`** — WARNING/CRITICAL events only (fast alert retrieval)

### Retrieval (RAG Pipeline)
1. Query text → vector embedding
2. Semantic similarity search (top-K results)
3. Optional metadata WHERE filter (object, zone, threat_level)
4. MMR deduplication (Jaccard similarity threshold to remove near-duplicates)
5. Results → LLM context → cited natural language answer

**Example queries that work:**
- *"Was there any person running near the restricted zone?"*
- *"Show all vehicles at the loading dock"*
- *"What happened between minute 2 and 5?"*

---

## 4. AI Tools Used

| Tool | How It Was Used | Impact |
|------|----------------|--------|
| **Antigravity (Claude)** | Full codebase generation: FastAPI backend, LangGraph agent, ChromaDB indexer, React UI | ~90% of code generated; engineer reviewed, customized, and integrated |
| **Gemini 1.5 Flash** | VLM for frame analysis — converts JPEG frames to structured `SecurityEvent` JSON | Core perception layer |
| **Gemini 2.0 Flash** | Threat evaluation and QA bot reasoning, structured output via LangChain | Intelligence/reasoning layer |
| **Lovable.dev** | Scaffolding the React/Vite frontend with Tailwind and shadcn/ui | UI component generation |
| **LangChain LCEL** | Provider-agnostic LLM chaining with structured output validation | Ensures Pydantic schema compliance across all LLM providers |
| **LangGraph** | Agentic DAG orchestration (VLM → Evaluator → Indexer) | Enables conditional routing, async execution, stateful mission memory |

**How AI accelerated the build:**
- The LangGraph agent pipeline (graph.py + state.py) was designed conversationally with Claude and generated in ~20 minutes vs. an estimated 2-3 days manually.
- ChromaDB integration with MMR deduplication was a novel requirement; Antigravity researched and implemented the Jaccard-based similarity filter.
- The SSE-to-React data binding pipeline was iteratively refined with Claude — the async playback throttle and frame caching were suggested by the AI.

---

## 5. Environment Setup

### Prerequisites
- **Python 3.10+**
- **Node.js 18+**  
- **Git**

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/pranavsinghpatil/InterDrone.git
cd InterDrone

# 2. Install backend dependencies
pip install -r requirements.txt

# 3. Install frontend dependencies
cd frontend
npm install
cd ..
```

### Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Edit `.env`:
```env
# Choose your provider: "google" | "openai" | "openrouter"
LLM_PROVIDER=google

# Add your API key for the chosen provider
GEMINI_API_KEY=your_gemini_key_here
# OPENAI_API_KEY=
# OPENROUTER_API_KEY=

# Processing settings (optional — defaults are sensible)
FRAME_INTERVAL_SECONDS=5      # How often VLM analyzes a frame
PLAYBACK_STEP_SECONDS=0.25    # Video playback speed (SSE cadence)
```

> **⚠️ No API Key?** The system fully works in **Mock Mode** — the VLM uses 11 realistic pre-defined security scenarios, the evaluator uses deterministic rule-based scoring, and the QA bot uses a template-based debrief. No cost, no registration needed.

---

## 6. Running the Project

### Option A — One-Click (Windows PowerShell)
```powershell
.\run_all.ps1
```

### Option B — Manual (two terminals)

**Terminal 1 — Backend:**
```bash
uvicorn src.api:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

### First-Time Usage
1. The dashboard loads. If no video is uploaded, click **"Load Sample Mission"** — this auto-loads `data/basecamp.mp4`.
2. Click **"START PATROL"** — the SSE stream begins, frames are analyzed, and events populate the Intel Stream.
3. After the patrol completes, use the **Patrol AI Chat** to query mission memory.

---

## 7. Testing

### Run the Test Suite
```bash
pytest tests/ -v
```

### Test Coverage
| Test Class | What Is Tested |
|---|---|
| `TestHealthEndpoint` | API online status, response schema |
| `TestUploadEndpoint` | Video upload, validation, error handling |
| `TestQAEndpoints` | RAG query, empty-mission fallback, summary generation |
| `TestVLMEngine` | Mock mode, async describe_frame, output schema |
| `TestEvaluator` | Rule-based scoring, threat level thresholds, alert generation |
| `TestFrameIndexer` | ChromaDB initialization, add_frame + search_frames, collection reset |
| `TestIntegration` | Stop/reset patrol lifecycle flows |

### Manual Verification Scenarios

**Scenario 1 — Loitering Detection:**
- Load sample mission, start patrol.
- At ~T+30s, the mock VLM scenario `"person in high-vis vest loitering near restricted zone"` triggers.
- **Expected:** WARN event in Intel Stream, threat score 6.5+.

**Scenario 2 — Escalation (Running + Restricted Zone):**
- At ~T+55s, the scenario `"black hoodie person running through restricted zone"` triggers.
- **Expected:** CRITICAL alert, threat score 9.0+, red evidence card in UI.

**Scenario 3 — RAG Semantic Query:**
- After patrol, ask AI: *"Where was the person in the high-vis vest?"*
- **Expected:** Cited response with timestamp and location.

### What Was Added (Extended Scope)
1. **Visual Search Results:** The chat interface now returns thumbnails of the matched frames from the patrol history whenever an operator queries the vector database.
2. **Mission Timeline Gallery:** A "Mission Timeline" view was added to the frontend, allowing operators to scroll through every indexed frame and its metadata.
3. **Temporal Loitering Detection:** The database was leveraged to detect entities that appear at different timestamps in the same zone without being continuous (via re-identification approximation).

---

## 8. Design Decisions

### Why SSE over WebSockets?
SSE is unidirectional (server → client) which maps perfectly to a live patrol stream. WebSockets add bidirectional overhead not needed for frame delivery. SSE reconnects automatically on drop — critical for a drone monitoring system.

### Why ChromaDB over Pinecone/Weaviate?
ChromaDB runs fully **locally/embedded** with zero cloud dependency. For a prototype that needs to work offline and in demo environments without API costs, a local persistent vector store is the right choice.

### Why LangGraph over a simple chain?
The evaluation step is **conditionally skipped** (~60% of clear frames) via `check_significance`. A simple LCEL chain would always call the evaluator. LangGraph's conditional routing eliminates redundant LLM calls, which cuts API costs and latency by roughly 60%.

### Why Gemini Flash over GPT-4o?
Gemini Flash has a generous free tier, native multi-modal image input without base64 workarounds, and lower latency per call. GPT-4o is also supported via the same LangChain abstraction for users who prefer OpenAI.

---

## 9. Docs & Report

| Document | Location | Description |
|---|---|---|
| **Technical Report** | `docs/REPORT.md` | Approach, assumptions, tool justifications, what could be improved |
| **Architecture Deep-Dive** | `docs/ARCHITECTURE.md` | LangGraph topology, cross-domain indexing, RAG pipeline |
| **Testing Strategy** | `docs/TESTING_STRATEGY.md` | AI reliability challenges, mock engine, verification protocols |
| **Feature Spec** | This README § 1 | Agent value + 3 key requirements |
| **API Documentation** | `API_DOCUMENTATION.md` | Full REST + SSE endpoint spec with examples |

---

**Engineer:** Pranav Patil  
**Assignment:** FlytBase AI Engineer — Drone Security Analyst Agent  
**System Version:** AEGIS v4.2 — Production-Ready Prototype
