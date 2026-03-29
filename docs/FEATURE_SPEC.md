# AEGIS — Feature Specification

**Product:** AEGIS — Autonomous Drone Security Analyst  
**Version:** 1.0 (Prototype)  
**Author:** Pranav Patil  
**Date:** March 2026

---

## 1. Agent Value Proposition

AEGIS enhances property security by giving owners **an always-on AI security analyst** that watches live drone footage 24/7, understands what it sees in human language, and alerts operators the moment a threat materializes — not after a post-incident review 12 hours later.

> *"Blue Ford F150 entered through the west gate twice today at 08:14 and 19:30 — same plate, second visit outside working hours. Flagging as anomalous."*

Traditional CCTV requires humans to watch screens. YOLO-based detection requires manual rule engineering for every edge case. AEGIS uses a Vision-Language Model to reason about security context the way a trained guard would — and unlike a guard, it never gets tired, never gets distracted, and remembers every event from the entire patrol history.

---

## 2. Key Requirements

### Requirement 1 — Real-Time Multi-modal Event Detection
The system shall process drone video frames at configurable intervals (default: every 5 seconds) and fuse them with synchronized telemetry (GPS, altitude, zone) to produce a structured `SecurityEvent` — identifying the primary entity (person, vehicle, animal), their action, their location, and assigning a threat confidence score.

**Acceptance Criteria:**
- Every analysis frame produces a valid `SecurityEvent` with: `object`, `action`, `location`, `description`, `confidence`, `threat_indicators`.
- The system operates in Mock Mode (deterministic scenarios) when no VLM API key is configured.
- Frame extraction latency < 50ms (LRU cache hit path).

---

### Requirement 2 — Graduated Threat Alerting with Temporal Context
The system shall evaluate each security event against a **Threat Taxonomy** (INFO / WARNING / CRITICAL) using both the current event and historical context from the same mission. Loitering (same entity in same zone, multiple frames) shall trigger escalating threat scores over time.

**Acceptance Criteria:**
- `Evaluator` produces a numeric threat score (0.0–10.0) with a one-sentence reasoning string.
- CRITICAL alerts (score ≥ 7.0) are mirrored to a dedicated fast-access `sentryai_alerts` collection in ChromaDB.
- Rule-based fallback fires deterministically on any LLM failure — system never returns an unscored event.
- Loitering detection: same object in same zone for 3+ consecutive frames → minimum +3.0 score modifier.

---

### Requirement 3 — Queryable Mission Memory (Cross-Domain Indexing)
Every analyzed frame shall be persisted in a vector database, indexed by both semantic content and structured metadata (zone, object type, threat level, timestamp). A RAG-powered natural language interface shall allow operators to query patrol history after the mission concludes.

**Acceptance Criteria:**
- Query *"Show all trucks at the gate"* returns only vehicle events matching those terms, with timestamps.
- MMR deduplication ensures no more than 2 near-identical frames appear in any search result set.
- Mission debrief summarizes: frames analyzed, zones covered, unique objects, warning/critical counts, and actionable recommendations.
- Bonus: System answers follow-up questions (e.g., *"What color was the vehicle?"*) by retrieving cited frame evidence from the vector store.

---

## 3. Out of Scope (Prototype Version)

- Live drone hardware integration (prototype uses pre-recorded video)
- Multi-drone swarm coordination (single-stream prototype)
- On-device/edge VLM inference (cloud API only)
- Human identity re-identification across patrol sessions
- Real-world alert dispatch (SMS/Slack/PagerDuty webhooks)

---

*Feature Spec — AEGIS v1.0 Prototype*  
*FlytBase AI Engineer Assignment, March 2026*
