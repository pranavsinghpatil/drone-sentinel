# 🚁 AI Drone Security Analyst - FlytBase Assignment

This repository contains an advanced, production-ready prototype of an AI Drone Security Analyst. Instead of a flat script, this submission leverages a combination of cutting-edge agentic workflows, scalable vector databases, and multi-modal models to create a robust security monitoring system.

## 🌟 Key Features
*   **Agentic LangGraph Workflow**: Processes telemetry & frames sequentially with distinct evaluation and indexing nodes.
*   **VLM Integration**: Option to process raw video frames using multi-modal LLMs (Gemini Pro Vision / GPT-4o-mini). Includes a fail-safe mocking engine for reviewers testing without API keys.
*   **Cross-Domain Semantic Indexing**: Uses **ChromaDB** to index all VLM descriptions into a persistent vector database. This allows for natural language querying over historical patrol events (e.g., *"Did you see any trucks?"*).
*   **Real-time Alerting API**: Rule-engine driven from the VLM output that flags significant security breaches (like loitering or unauthorized vehicles).
*   **Streamlit UI**: Complete with video feed, live log viewing, instantaneous alerts, and a RAG Q&A Chatbot for post-patrol reports.

---

## 🏗️ Architecture Design

```mermaid
graph TD
    A[Simulated Drone Data] -->|Video Frame & Temp| B(Video Processor)
    B --> C{Agent State Graph}
    C -->|Extract| D[VLM Engine]
    D -.->|Prompt + Image| E[Gemini/OpenAI API]
    E -.->|Frame Description| D
    D --> F[Evaluator Rule Engine]
    F -->|Identifies Threats| G(Alerts Queue)
    F --> H[ChromaDB Indexer]
    H -->|Semantic Embedding| I[(Vector DB)]
    
    J[Streamlit Dashboard] --> C
    J -->|Natural Language Query| K[QA Bot RAG]
    K --> I
```

### Design Decisions
1.  **LangGraph**: Chosen over standard LangChain sequential chains to manage the state of the patrol effectively. LangGraph handles cyclic graphs and allows for "memory" (historical frame descriptions) to be passed down correctly avoiding hallucination and context-bloat.
2.  **ChromaDB**: The Cross-Domain requirement mentioned "indexing video frame-by-frame". A SQL db with raw text search is brittle. ChromaDB enables *semantic* search using dense vector embeddings, making it drastically more resilient to arbitrary question phrasing.
3.  **Streamlit**: Chosen for the frontend as it allows rapid integration with pandas, charts, and LangChain chat interfaces for immediate presentation.

---

## 🛠️ Environment Setup & Execution

### 1. Requirements
Ensure you have Python 3.10+ installed.

```bash
# Clone the repository
git clone https://github.com/pranavsinghpatil/InterDrone.git
cd InterDrone

# Set up a virtual environment (optional but recommended)
python -m venv venv
# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Environment Variables
Create a `.env` file from the example:
```bash
cp .env.example .env
```
To test with actual VLM analysis, add your `GEMINI_API_KEY` (or `OPENAI_API_KEY` and change `LLM_PROVIDER=openai`).
> **Note:** If no API key is provided, the `vlm_engine.py` automatically falls back to a deterministic Mocking Agent to guarantee you can review the architecture and indexing logic without incurring API costs.

### 3. Run the Dashboard
```bash
streamlit run app.py
```
*Note: Upon first run, the system will automatically generate a mock 30-second drone patrol video (`data/patrol_video.mp4`) and synchronized `telemetry.csv`.*

### 4. Run the Test Suite (QA)
The QA tests focus on evaluating the deterministic alert logic and the vector database query behavior.
```bash
pytest tests/
```

---

## 🤖 AI Tools Used During Development
Using AI dramatically improved the development speed:
*   **Claude/GPT/Gemini**: Brainstormed the advanced strategy to pivot from a simple script to using LangGraph and ChromaDB. Assisted in generating the boilerplate LangGraph State and Node logic, ensuring correct syntactical wiring between the agent steps.
*   **Cursor/Windsurf (Simulated)**: Provided inline auto-completion for Pydantic models and rapidly generated the Python Pytest assertions by highlighting the `Evaluator` class and requesting test coverage scenarios.
*   **Mermaid Generator AI**: Translated the mental architecture into the structured markdown diagram seen above within seconds.

---

## 📦 Contact & Submission Details
This repository was developed to showcase an enterprise-vision approach to the FlytBase AI Drone Assignment. Please refer to the attached `REPORT.pdf` for a detailed analysis of findings, assumptions, and scalability assessments.
