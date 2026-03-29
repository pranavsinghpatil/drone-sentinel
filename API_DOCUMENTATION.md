# AEGIS Drone Security API Documentation

## Base URL
```
http://localhost:8000
```

## Authentication
Currently, the API does not require authentication. CORS is enabled for all origins.

---

## Endpoints

### Health Check
**GET** `/api/health`

Returns the current system status and configuration.

**Response:**
```json
{
  "status": "online",
  "provider": "openrouter",
  "is_patrolling": false,
  "video_loaded": true,
  "mission_id": "AUTO_abc123"
}
```

---

### Upload Video
**POST** `/api/upload`

Upload a drone patrol video file for analysis.

**Request:**
- Content-Type: `multipart/form-data`
- Body: `video` (file) - MP4, AVI, or MOV format

**Response:**
```json
{
  "status": "uploaded",
  "mission_id": "UPLOAD_xyz789",
  "filename": "patrol.mp4",
  "duration_seconds": 120.5
}
```

**Error Response:**
```json
{
  "status": "error",
  "reason": "Invalid file format"
}
```

---

### Start Patrol Stream
**GET** `/api/patrol/start`

Starts a real-time patrol analysis stream using Server-Sent Events (SSE).

**Headers:**
- `Accept: text/event-stream`

**SSE Events:**
Each event contains a JSON payload with the following structure:

```json
{
  "timestamp": 5.0,
  "duration": 120.5,
  "telemetry": {
    "latitude": 19.0760,
    "longitude": 72.8777,
    "altitude": 50.0,
    "zone": "Sector A"
  },
  "frame_base64": "/9j/4AAQSkZJRgABAQ...",
  "is_secure": true,
  "is_analysis": true,
  "description": "Vehicle detected near entrance",
  "threat_score": 3.5,
  "threat_level": "WARNING",
  "threat_category": "vehicle_detection",
  "confidence": 0.92,
  "new_alerts": [],
  "evidence_frame": "/9j/4AAQSkZJRgABAQ..."
}
```

**Final Event (when patrol completes):**
```json
{
  "status": "completed",
  "total_frames": 24,
  "total_alerts": 3
}
```

---

### Stop Patrol
**POST** `/api/patrol/stop`

Stops the current patrol mission.

**Response:**
```json
{
  "status": "stopping"
}
```

---

### Ask Question (RAG Query)
**POST** `/api/qa/ask`

Query the patrol history using natural language. Uses RAG (Retrieval Augmented Generation) over indexed events.

**Request:**
```json
{
  "query": "Did you see any trucks?"
}
```

**Response:**
```json
{
  "answer": "Yes, I detected 2 trucks during the patrol. One was near the main entrance at T+45s, and another in the parking lot at T+120s."
}
```

---

### Get Mission Summary
**GET** `/api/qa/summary`

Returns an AI-generated summary of the current/last patrol mission.

**Response:**
```json
{
  "summary": "Mission completed successfully. 24 frames analyzed over 120 seconds. 3 alerts triggered: 2 vehicles detected in restricted zones, 1 person loitering near entrance. Overall threat level: MODERATE."
}
```

---

### Upload Sample Data
**POST** `/api/upload/sample`

Auto-generates and loads sample patrol data for testing.

**Response:**
```json
{
  "status": "sample_loaded",
  "mission_id": "SAMPLE_abc123",
  "video_path": "data/basecamp.mp4"
}
```

---

## Data Models

### Telemetry
```typescript
{
  latitude: number;      // GPS latitude
  longitude: number;   // GPS longitude
  altitude: number;    // meters above ground
  zone: string;         // sector identifier
}
```

### Security Event
```typescript
{
  id: string;
  type: 'INFO' | 'EVENT' | 'ALERT';
  camera: string;      // Drone ID (e.g., "DRONE-01")
  timestamp: string;   // Formatted time (e.g., "T+5.0s")
  message: string;     // Human-readable description
  metadata?: {
    object?: string;
    object_count?: number;
    action?: string;
    confidence?: number;
    threat_score?: number;
    threat_level?: string;
  };
  evidence_frame?: string;  // Base64 encoded image (for alerts)
}
```

### Threat Levels
- `INFO` - Routine observation
- `WARNING` - Event detected, requires monitoring
- `ELEVATED` - Suspicious activity, review recommended
- `CRITICAL` - Immediate threat, action required

---

## Error Handling

All errors follow this format:
```json
{
  "status": "error",
  "reason": "Description of what went wrong"
}
```

Common HTTP status codes:
- `200` - Success
- `422` - Validation error (missing/invalid parameters)
- `500` - Internal server error

---

## Frontend Integration Example

```javascript
// Connect to patrol stream
const es = new EventSource('http://localhost:8000/api/patrol/start');

es.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  // Update live feed
  if (data.frame_base64) {
    document.getElementById('feed').src = `data:image/jpeg;base64,${data.frame_base64}`;
  }
  
  // Handle alerts
  if (data.new_alerts?.length > 0) {
    showAlert(data.description, data.evidence_frame);
  }
};

// Query patrol history
const response = await fetch('http://localhost:8000/api/qa/ask', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: 'Any suspicious activity?' })
});
const { answer } = await response.json();
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `LLM_PROVIDER` | AI provider (gemini/openai/openrouter/mock) | `mock` |
| `GEMINI_API_KEY` | Google Gemini API key | - |
| `OPENAI_API_KEY` | OpenAI API key | - |
| `OPENROUTER_API_KEY` | OpenRouter API key | - |
| `FRAME_INTERVAL_SECONDS` | VLM analysis interval | `5` |
| `PLAYBACK_STEP_SECONDS` | Video playback speed | `0.5` |
| `UPLOAD_DIR` | Video upload directory | `data/uploads` |
| `CHROMA_DB_DIR` | Vector database path | `./chroma_db` |

---

## Architecture Overview

```
┌─────────────────┐     SSE Stream      ┌─────────────────┐
│   React UI      │ ◄──────────────────► │   FastAPI       │
│                 │   Base64 Frames     │   Backend       │
└─────────────────┘                     └────────┬────────┘
                                               │
                          ┌────────────────────┼────────────────────┐
                          │                    │                    │
                    ┌─────▼─────┐       ┌─────▼─────┐       ┌──────▼──────┐
                    │  VLM      │       │ Evaluator │       │  ChromaDB   │
                    │ Engine    │       │  Rules    │       │  Indexer    │
                    │ (Gemini)  │       │  Engine   │       │  (RAG)      │
                    └───────────┘       └───────────┘       └─────────────┘
```

---

**Version:** 4.0.0  
**Last Updated:** 2026-03-27  
**Author:** AEGIS Development Team
