from src.indexer import FrameIndexer
import os

class QABot:
    def __init__(self, provider="google"):
        self.provider = provider
        self.indexer = FrameIndexer()
        self.api_key = os.getenv("GEMINI_API_KEY") if provider == "google" else os.getenv("OPENAI_API_KEY")
        
        if not self.api_key:
             self.mock_mode = True
        else:
             self.mock_mode = False
             if provider == "google":
                 from langchain_google_genai import ChatGoogleGenerativeAI
                 self.llm = ChatGoogleGenerativeAI(model="gemini-1.5-flash", google_api_key=self.api_key)
             elif provider == "openai":
                 from langchain_openai import ChatOpenAI
                 self.llm = ChatOpenAI(model="gpt-4o-mini", api_key=self.api_key)

    def ask(self, query: str) -> str:
        """Uses Retrieval-Augmented Generation to answer questions about the video."""
        # Retrieve relevant frames from vector db
        results = self.indexer.search_frames(query, n_results=3)
        
        if not results:
             return "I haven't observed anything related to that in my logs yet."
             
        # Format context
        context_str = "\n".join([f"At T={r['timestamp']}s in zone '{r['zone']}': {r['description']}" for r in results])
        
        if self.mock_mode:
             return f"[MOCK MODE RAG] Based on historical data:\n\n{context_str}"

        # Real LLM Call
        prompt = f"""
        You are a Drone Security Analyst AI answering questions about a recent patrol.
        Use the following retrieved frame logs to answer the user's question concisely.

        Context from logs:
        {context_str}

        User Question: {query}
        Answer:
        """
        
        response = self.llm.invoke(prompt)
        return response.content

    def summarize_patrol(self, all_descriptions: list) -> str:
        """Bonus requirement: Generates a brief summary of the entire patrol."""
        if not all_descriptions:
            return "No patrol data available to summarize."
            
        if self.mock_mode:
            return "[MOCK MODE] Patrol completed. Detected vehicles entering gate and one loitering person at edge of property. No action taken."
            
        context = " | ".join(all_descriptions)
        
        prompt = f"""
        Summarize the following drone patrol log in 2-3 sentences max. Focus only on the notable events and overall security status.
        Logs: {context}
        """
        response = self.llm.invoke(prompt)
        return response.content
