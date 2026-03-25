import chromadb
from chromadb.utils import embedding_functions
from src.config import config
import os

class FrameIndexer:
    def __init__(self, db_dir=config.CHROMA_DB_DIR):
        os.makedirs(db_dir, exist_ok=True)
        self.client = chromadb.PersistentClient(path=db_dir)
        
        # We use a lightweight embedding model
        # To avoid large local downloads if they don't have torch, we can use the default Chroma miniLM
        # Or an API based embedding if we had a key, but local miniLM is widely compatible
        self.embedding_function = embedding_functions.DefaultEmbeddingFunction()
        
        # Create or get the collection
        self.collection = self.client.get_or_create_collection(
            name="drone_frames",
            embedding_function=self.embedding_function
        )

    def add_frame(self, timestamp: float, description: str, telemetry: dict):
        """
        Stores the resulting VLM description and telemetry into the vector DB for semantic search later.
        """
        # We combine text for better embeddings
        doc_text = f"Time: {timestamp}s. Zone: {telemetry.get('zone', 'Unknown')}. Activity: {description}"
        
        # Add to ChromaDB
        self.collection.add(
            documents=[doc_text],
            metadatas=[{
                "timestamp": timestamp, 
                "altitude": telemetry.get("altitude", 0.0),
                "zone": telemetry.get("zone", "Unknown"),
                "description": description
            }],
            ids=[f"frame_{timestamp}"]
        )
        print(f"[Indexer] Indexed frame at {timestamp}s: '{description}'")

    def search_frames(self, query: str, n_results: int = 5):
        """
        Cross-domain requirement: search through stored frames semantically.
        Example query: "Show me all truck events"
        """
        results = self.collection.query(
            query_texts=[query],
            n_results=n_results
        )
        # Simplify the return format
        formatted_results = []
        if results['metadatas'] and len(results['metadatas'][0]) > 0:
            for meta in results['metadatas'][0]:
                formatted_results.append({
                    "timestamp": meta["timestamp"],
                    "description": meta["description"],
                    "zone": meta["zone"]
                })
        return formatted_results

    def reset_collection(self):
         """Clear collection for a new run"""
         self.client.delete_collection("drone_frames")
         self.collection = self.client.create_collection("drone_frames", embedding_function=self.embedding_function)
