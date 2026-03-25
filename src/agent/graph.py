from langgraph.graph import StateGraph, START, END
from src.agent.state import AgentState
from src.vlm_engine import VLMEngine
from src.agent.evaluator import Evaluator
from src.indexer import FrameIndexer

class DronePatrolAgent:
    def __init__(self, vlm_provider="google"):
        self.vlm = VLMEngine(provider=vlm_provider)
        self.evaluator = Evaluator()
        self.indexer = FrameIndexer()
        self.graph = self._build_graph()

    def node_process_frame(self, state: AgentState) -> AgentState:
        """Calls the VLM to get the frame description."""
        desc = self.vlm.describe_frame(state["image_path"], state["telemetry"])
        state["frame_description"] = desc
        return state

    def node_evaluate_rules(self, state: AgentState) -> AgentState:
         """Checks descriptions for security alerts."""
         alerts = self.evaluator.evaluate(state["frame_description"], state["telemetry"])
         state["alerts"] = alerts
         return state

    def node_index_data(self, state: AgentState) -> AgentState:
         """Stores the description and telemetry into ChromaDB."""
         self.indexer.add_frame(
             timestamp=state["timestamp"],
             description=state["frame_description"],
             telemetry=state["telemetry"]
         )
         state["past_descriptions"].append(state["frame_description"])
         return state

    def _build_graph(self):
        workflow = StateGraph(AgentState)
        
        # Add Nodes
        workflow.add_node("process_frame", self.node_process_frame)
        workflow.add_node("evaluate_rules", self.node_evaluate_rules)
        workflow.add_node("index_data", self.node_index_data)
        
        # Define Edges
        workflow.add_edge(START, "process_frame")
        workflow.add_edge("process_frame", "evaluate_rules")
        workflow.add_edge("evaluate_rules", "index_data")
        workflow.add_edge("index_data", END)
        
        return workflow.compile()

    def run_frame(self, image_path: str, telemetry: dict, timestamp: float, memory: list):
        """Executes the agent graph for a single frame."""
        initial_state = AgentState(
            timestamp=timestamp,
            telemetry=telemetry,
            image_path=image_path,
            frame_description="",
            alerts=[],
            past_descriptions=memory
        )
        final_state = self.graph.invoke(initial_state)
        return final_state
