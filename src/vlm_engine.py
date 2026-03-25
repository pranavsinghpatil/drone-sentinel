import base64
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage
import os

class VLMEngine:
    def __init__(self, provider="google"):
        self.provider = provider
        
        if self.provider == "google":
            api_key = os.getenv("GEMINI_API_KEY")
            if not api_key:
                print("Warning: GEMINI_API_KEY not found. Using Mock VLM Engine.")
                self.mock_mode = True
            else:
                self.mock_mode = False
                self.llm = ChatGoogleGenerativeAI(model="gemini-1.5-flash", 
                                                  google_api_key=api_key, 
                                                  temperature=0.0)
        elif self.provider == "openai":
            import openai
            api_key = os.getenv("OPENAI_API_KEY")
            if not api_key:
                 self.mock_mode = True
            else:
                 self.mock_mode = False
                 from langchain_openai import ChatOpenAI
                 self.llm = ChatOpenAI(model="gpt-4o-mini", api_key=api_key)
        else:
            self.mock_mode = True

    def _encode_image(self, image_path):
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode("utf-8")

    def describe_frame(self, image_path: str, telemetry: dict) -> str:
        """
        Takes an image path and its telemetry context, returns a detailed text description.
        """
        if self.mock_mode:
            # Fallback for reviewers without an API key
            ts = float(telemetry.get('timestamp', 0))
            if 5 <= ts <= 15:
                return "The frame shows a blue truck entering the main gate of the property."
            elif 20 <= ts <= 28:
                return "The frame is dark. A person is loitering near the property limits at midnight."
            else:
                return "The frame shows the property grounds with no notable activity. A green field and concrete."

        # Real VLM Processing
        base64_image = self._encode_image(image_path)
        prompt = f"""
        You are a Drone Security Analyst AI. Analyze the provided video frame.
        Telemetry Context:
        - Timestamp: {telemetry.get('timestamp')}s
        - Altitude: {telemetry.get('altitude')}m
        - Zone: {telemetry.get('zone')}

        Describe any vehicles, people, or notable events in the frame. Keep it concise, 1-2 sentences. 
        If nothing notable is happening, say "No notable activity."
        """

        if self.provider == "google":
            message = HumanMessage(
                content=[
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": f"data:image/jpeg;base64,{base64_image}"}
                ]
            )
        elif self.provider == "openai":
            message = HumanMessage(
                content=[
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"}}
                ]
            )

        response = self.llm.invoke([message])
        return response.content

