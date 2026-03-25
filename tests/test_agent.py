import pytest
from src.agent.evaluator import Evaluator
from src.indexer import FrameIndexer

def test_evaluator_triggers_truck_alert():
    evaluator = Evaluator()
    desc = "A blue truck is parked aggressively at the main gate."
    tel = {"zone": "Main Gate"}
    alerts = evaluator.evaluate(desc, tel)
    
    assert len(alerts) == 1
    assert "blue truck" in alerts[0].lower()

def test_evaluator_triggers_loitering_alert():
    evaluator = Evaluator()
    desc = "A person is loitering in the shadows."
    tel = {"zone": "Perimeter A"}
    alerts = evaluator.evaluate(desc, tel)
    
    assert len(alerts) == 1
    assert "loitering" in alerts[0].lower()

def test_evaluator_ignores_normal_activity():
    evaluator = Evaluator()
    desc = "A dog is running across the green field."
    tel = {"zone": "Inner Lawn"}
    alerts = evaluator.evaluate(desc, tel)
    
    assert len(alerts) == 0

def test_chroma_indexer():
    indexer = FrameIndexer(db_dir="./tests_chroma_db")
    indexer.reset_collection()
    
    indexer.add_frame(1.0, "Blue truck arrives.", {"altitude": 10, "zone": "Gate"})
    indexer.add_frame(5.0, "Person loitering detected.", {"altitude": 12, "zone": "Fence"})
    
    # QA Cross-Domain Requirement: "Show all truck events"
    results = indexer.search_frames("truck events", n_results=1)
    
    assert len(results) == 1
    assert "Blue truck" in results[0]["description"]
