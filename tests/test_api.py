"""
Comprehensive test suite for AEGIS Drone Security System.
Tests cover API endpoints, VLM engine, evaluator logic, and RAG QA bot.
"""

import pytest
import asyncio
import json
import os
import tempfile
from fastapi.testclient import TestClient
from httpx import AsyncClient
from unittest.mock import Mock, patch, MagicMock

# Import the FastAPI app
from src.api import app, state, MissionState
from src.config import config
from src.vlm_engine import VLMEngine, SecurityEvent
from src.agent.evaluator import Evaluator, AlertEvaluation
from src.qa_bot import QABot
from src.indexer import FrameIndexer


# =============================================================================
# Fixtures
# =============================================================================

@pytest.fixture
def client():
    """Create a TestClient for the FastAPI app."""
    return TestClient(app)


@pytest.fixture
def reset_state():
    """Reset the global mission state before each test."""
    state.reset()
    yield
    state.reset()


# =============================================================================
# API Endpoint Tests
# =============================================================================

class TestHealthEndpoint:
    """Tests for the /api/health endpoint."""
    
    def test_health_check_returns_online_status(self, client):
        """Verify health endpoint returns correct structure."""
        response = client.get("/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "online"
        assert "provider" in data
        assert "is_patrolling" in data
        assert "video_loaded" in data


class TestUploadEndpoint:
    """Tests for the /api/upload endpoint."""
    
    def test_upload_video_file_success(self, client, reset_state):
        """Verify video file upload works correctly."""
        # Create a dummy video file
        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
            tmp.write(b"dummy video content")
            tmp_path = tmp.name
        
        try:
            with open(tmp_path, "rb") as f:
                response = client.post(
                    "/api/upload",
                    files={"video": ("test.mp4", f, "video/mp4")}
                )
            assert response.status_code == 200
            data = response.json()
            assert "mission_id" in data
            assert "duration_seconds" in data
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
    
    def test_upload_without_file_fails(self, client):
        """Verify upload without file returns error."""
        response = client.post("/api/upload")
        assert response.status_code == 422  # Validation error


class TestQAEndpoints:
    """Tests for the QA (/api/qa/ask and /api/qa/summary) endpoints."""
    
    def test_ask_question_without_mission(self, client):
        """Verify QA returns appropriate message when no mission data exists."""
        response = client.post("/api/qa/ask", json={"query": "What did you see?"})
        assert response.status_code == 200
        data = response.json()
        assert "answer" in data
        assert "No patrol data available" in data["answer"]
    
    def test_ask_question_with_query(self, client, reset_state):
        """Verify QA endpoint accepts queries correctly."""
        # Simulate some mission history
        state.history = [{"description": "Test vehicle detected", "timestamp": 1.0}]
        state.mission_id = "TEST_001"
        
        response = client.post("/api/qa/ask", json={"query": "vehicle"})
        assert response.status_code == 200
        data = response.json()
        assert "answer" in data
    
    def test_get_summary_without_mission(self, client):
        """Verify summary endpoint works without mission data."""
        response = client.get("/api/qa/summary")
        assert response.status_code == 200
        data = response.json()
        assert "summary" in data


# =============================================================================
# VLM Engine Tests
# =============================================================================

class TestVLMEngine:
    """Tests for the Vision-Language Model engine."""
    
    def test_vlm_engine_mock_mode_initialization(self):
        """Verify VLM engine initializes with mock mode if no API key."""
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            engine = VLMEngine(provider="google")
            assert engine._mock_mode is True
    
    @pytest.mark.asyncio
    async def test_vlm_engine_mock_describe_frame(self):
        """Verify mock VLM generates descriptions."""
        engine = VLMEngine(provider="google")
        engine._mock_mode = True
        
        telemetry = {"timestamp": 1.0, "zone": "A", "altitude": 50.0}
        result = await engine.describe_frame_async("dummy_path.jpg", telemetry)
        
        assert isinstance(result, dict)
        assert "object" in result
        assert "description" in result
        assert "confidence" in result


# =============================================================================
# Evaluator Tests
# =============================================================================

class TestEvaluator:
    """Tests for the security threat evaluator."""
    
    def test_evaluator_mock_mode(self):
        """Verify evaluator initializes correctly."""
        evaluator = Evaluator(provider="google")
        assert evaluator is not None
    
    @pytest.mark.asyncio
    async def test_evaluator_scoring(self):
        """Verify evaluator returns structured evaluations."""
        evaluator = Evaluator(provider="google")
        evaluator._mock_mode = True
        
        event = {
            "object": "person",
            "action": "loitering",
            "location": "restricted gate",
            "description": "Individual loitering near the gate.",
            "threat_indicators": ["loitering", "restricted area"]
        }
        
        result = await evaluator.evaluate_async(
            current_event=event,
            telemetry={"altitude": 50},
            past_events=[]
        )
        
        assert isinstance(result, AlertEvaluation)
        assert result.threat_score >= 0
        assert result.threat_level in ["INFO", "WARNING", "CRITICAL"]


# =============================================================================
# Frame Indexer Tests
# =============================================================================

class TestFrameIndexer:
    """Tests for the ChromaDB frame indexer."""
    
    def test_indexer_initialization(self):
        """Verify indexer initializes correctly."""
        with tempfile.TemporaryDirectory() as tmpdir:
            indexer = FrameIndexer(db_dir=tmpdir)
            assert indexer._frames_col is not None
            assert indexer._alerts_col is not None
    
    def test_indexer_add_and_search(self):
        """Verify adding and searching frames works."""
        with tempfile.TemporaryDirectory() as tmpdir:
            indexer = FrameIndexer(db_dir=tmpdir)
            
            # Add a frame
            indexer.add_frame(
                timestamp=1.0,
                event={"object": "truck", "action": "parked", "location": "gate", "description": "White truck at gate"},
                telemetry={"zone": "Sector-A", "altitude": 45.0},
                mission_id="TEST_001"
            )
            
            # Search
            results = indexer.search_frames(
                query="white truck",
                mission_id="TEST_001"
            )
            
            assert len(results) > 0
            assert "truck" in results[0]["description"].lower()


# =============================================================================
# QA Bot Tests
# =============================================================================

class TestQABot:
    """Tests for the RAG-based QA bot."""
    
    def test_qa_bot_mock_initialization(self):
        """Verify QA bot initializes with mock provider."""
        bot = QABot(provider="mock")
        assert bot.provider == "mock"
    
    def test_qa_bot_ask_without_indexer(self):
        """Verify QA bot handles queries without indexer data."""
        bot = QABot(provider="mock")
        
        answer = bot.ask("What did you see?")
        assert isinstance(answer, str)
        assert len(answer) > 0
    
    def test_qa_bot_summarize_without_events(self):
        """Verify QA bot handles empty event list for summary."""
        bot = QABot(provider="mock")
        
        summary = bot.summarize_patrol(all_events=[], mission_id="TEST")
        assert isinstance(summary, str)
        assert len(summary) > 0


# =============================================================================
# Configuration Tests
# =============================================================================

class TestConfiguration:
    """Tests for the configuration system."""
    
    def test_config_default_values(self):
        """Verify config has sensible defaults."""
        # Note: Config is now a singleton object
        assert config.FRAME_INTERVAL_SECONDS > 0
        assert config.UPLOAD_DIR is not None
        assert config.CHROMA_DB_DIR is not None


# =============================================================================
# Integration Tests
# =============================================================================

class TestIntegration:
    """Integration tests for the complete system."""
    
    def test_patrol_stop_flow(self, client, reset_state):
        """Test stopping a patrol."""
        response = client.post("/api/patrol/stop")
        assert response.status_code == 200
        assert response.json()["status"] == "stopping"

    def test_patrol_reset_flow(self, client, reset_state):
        """Test resetting a patrol."""
        response = client.post("/api/patrol/reset")
        assert response.status_code == 200
        assert response.json()["status"] == "reset"


# =============================================================================
# Main
# =============================================================================

if __name__ == "__main__":
    pytest.main([__file__, "-v"])
