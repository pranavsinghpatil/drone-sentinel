# 🚁 NEXUS // AI Drone Security Analyst

This repository contains an advanced, production-ready prototype of an AI Drone Security Analyst. Instead of a flat script, this submission leverages a combination of cutting-edge agentic workflows, scalable vector databases, and multi-modal models to create a robust security monitoring system showcased through a **Premium React Glassmorphism Dashboard**.

## 🌟 Key Features
*   **FastAPI Backend & Server-Sent Events (SSE)**: Streams AI insights and frames to the client in real time.
*   **Agentic LangGraph Workflow**: Processes telemetry & frames sequentially with distinct evaluation and indexing nodes.
*   **Cross-Domain Semantic Indexing**: Uses **ChromaDB** to index all VLM descriptions into a persistent vector database. This allows for natural language querying over historical patrol events (e.g., *"Did you see any trucks?"*).
*   **Premium React (Vite) UI/UX**: Overlays live telemetry (HUD), features auto-scrolling terminal logs, animated Security Threat cards, and a sophisticated AI Chat Interface built from ground up.
*   **VLM Integration**: Option to process raw video frames using multi-modal LLMs (Gemini Pro Vision / GPT-4o-mini). Includes a fail-safe mocking engine for reviewers testing without API keys.

---

## 🏗️ Architecture Design

```mermaid
graph TD
    A[Simulated Drone Data] -->|Video Frame & Temp| B(FastAPI Server)
    B --> C{Agent State Graph}
    C -->|Extract| D[VLM Engine]
    D -.->|Prompt + Image| E[Gemini/OpenAI API]
    E -.->|Frame Description| D
    D --> F[Evaluator Rule Engine]
    F -->|Identifies Threats| G(Alerts Queue)
    F --> H[ChromaDB Indexer]
    H -->|Semantic Embedding| I[(Vector DB)]
    
    B -->|Server-Sent Events| J[React/Vite Dashboard]
    J -->|Natural Language Query| K[QA Bot RAG]
    K --> I
```

---

## 🛠️ Environment Setup & Execution

### 1. Requirements
Ensure you have Python 3.10+ and Node.js 18+ installed.

```bash
# Clone the repository
git clone https://github.com/pranavsinghpatil/InterDrone.git
cd InterDrone

# Install Backend dependencies
pip install -r requirements.txt

# Install Frontend dependencies
cd frontend
npm install
cd ..
```

### 2. Environment Variables
Create a `.env` file from the example in the root directory:
```bash
cp .env.example .env
```
To test with actual VLM analysis, add your `GEMINI_API_KEY`.
> **Note:** If no API key is provided, the `vlm_engine.py` automatically falls back to a deterministic Mocking Agent to guarantee you can review the architecture without incurring API costs.

### 3. Run the Backend & Frontend
You need two terminals.

**Terminal 1 (FastAPI Backend)**:
```bash
# from the root folder
uvicorn src.api:app --reload
```
*Note: Upon first run, the system will automatically generate a mock 30-second drone patrol video (`data/patrol_video.mp4`) and synchronized `telemetry.csv`.*

**Terminal 2 (React Frontend)**:
```bash
# from the frontend folder
cd frontend
npm run dev
```
Navigate to the provided localhost URL (usually `http://localhost:5173`) to view the application.

### 4. Run the Test Suite (QA)
The QA tests focus on evaluating the deterministic alert logic and the vector database query behavior.
```bash
pytest tests/
```

---

## 📦 Submission Details
This repository was developed to showcase an enterprise-vision approach to the FlytBase AI Drone Assignment. Please refer to the attached `REPORT.pdf` (or `docs/REPORT.md`) for a detailed analysis of findings, assumptions, and scalability assessments.
