import streamlit as st
import os
import time

from src.data_simulator import generate_mock_data
from src.video_processor import VideoProcessor
from src.agent.graph import DronePatrolAgent
from src.config import config
from src.qa_bot import QABot

st.set_page_config(page_title="Drone Security AI Agent", layout="wide")

def initialize_system():
    # If the default video doesn't exist, build it
    if not os.path.exists(config.VIDEO_PATH):
         st.sidebar.info("Simulating new video and telemetry...")
         generate_mock_data(config.VIDEO_PATH, config.TELEMETRY_PATH)
         
    if 'agent' not in st.session_state:
        st.session_state.agent = DronePatrolAgent(vlm_provider=config.LLM_PROVIDER)
        st.session_state.qa_bot = QABot(provider=config.LLM_PROVIDER)
        st.session_state.history = []
        st.session_state.active_alerts = []
        
        # Reset DB for fresh patrol
        st.session_state.agent.indexer.reset_collection()

def run_patrol():
    processor = VideoProcessor(config.VIDEO_PATH, config.TELEMETRY_PATH)
    # Get total frames/duration roughly
    # We will simulate 30 seconds of video, processing a frame every 5 seconds
    
    st.session_state.history = []
    st.session_state.active_alerts = []
    
    col1, col2 = st.columns([2, 1])
    
    with col1:
         image_placeholder = st.empty()
         
    with col2:
         st.subheader("Live Telemetry & VLM Stream")
         log_placeholder = st.empty()
         st.subheader("Security Alerts")
         alert_placeholder = st.empty()

    progress_bar = st.progress(0)
    
    for t in range(0, 31, config.FRAME_INTERVAL_SECONDS):
         # Extract
         frame_path = processor.extract_frame(float(t))
         telemetry = processor.get_telemetry(float(t))
         
         if not frame_path:
             break
             
         # UI Update (Feed)
         image_placeholder.image(frame_path, caption=f"Drone Feed at T={t}s", use_column_width=True)
         
         # Process through LangGraph Agent
         st.sidebar.text(f"Processing T={t}s...")
         result = st.session_state.agent.run_frame(frame_path, telemetry, float(t), st.session_state.history)
         
         # Update State
         st.session_state.history = result["past_descriptions"]
         if result["alerts"]:
             st.session_state.active_alerts.extend(result["alerts"])
             
         # UI Update (Logs & Alerts)
         log_placeholder.markdown(f"**T={t}s | {result['telemetry']['zone']}**\n\n> {result['frame_description']}")
         
         if st.session_state.active_alerts:
             alert_text = "\n".join([f"🔴 {a}" for a in st.session_state.active_alerts])
             alert_placeholder.error(alert_text)
         else:
             alert_placeholder.success("✅ Secure. No active alerts.")
             
         st.sidebar.text("Indexed to ChromaDB.")
         progress_bar.progress(min(t / 30.0, 1.0))
         time.sleep(1.0) # Artificial delay for viewer
         
    st.sidebar.success("Patrol Complete.")

def main():
    st.title("🚁 AI Drone Security Analyst")
    st.write("A prototype agent processing live video & telemetry using LangGraph, building a semantic context in ChromaDB.")
    
    initialize_system()
    
    tab1, tab2 = st.tabs(["Live Patrol Feed", "Post-Patrol Analysis (Agent Q&A)"])
    
    with tab1:
        if st.button("Start Patrol Simulation " + ("(MOCK MODE)" if st.session_state.agent.vlm.mock_mode else "")):
            run_patrol()
            
    with tab2:
        st.subheader("Cross-Domain Search & Summarization")
        st.write("Query the ChromaDB indexed events via Natural Language.")
        
        if st.button("Generate Patrol Summary"):
             summary = st.session_state.qa_bot.summarize_patrol(st.session_state.history)
             st.info(summary)
             
        query = st.text_input("Ask the AI a question (e.g., 'Did you see any trucks?'):")
        if st.button("Query Database"):
             if not st.session_state.history:
                  st.warning("Please run a patrol first so I can index data.")
             elif query:
                  answer = st.session_state.qa_bot.ask(query)
                  st.success(answer)

if __name__ == "__main__":
    main()
