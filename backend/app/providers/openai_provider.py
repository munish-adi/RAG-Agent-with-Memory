from typing import List, Dict, Any, Optional
from app.providers.base import ModelProvider
from app.core.config import settings

class OpenAIProvider(ModelProvider):
    def __init__(self):
        try:
            from openai import OpenAI
            api_key = settings.OPENAI_API_KEY
            if not api_key:
                # Fallback to env var directly if not parsed by Pydantic
                import os
                api_key = os.getenv("OPENAI_API_KEY")
            
            self.client = OpenAI(api_key=api_key)
            self.model = settings.OPENAI_MODEL
        except ImportError:
            raise RuntimeError("openai package not installed. Run pip install openai.")

    @property
    def provider_name(self) -> str:
        return "openai"

    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        if history:
            for turn in history:
                messages.append({"role": turn["role"], "content": turn["content"]})
        
        messages.append({"role": "user", "content": prompt})
        
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=0.0
        )
        return response.choices[0].message.content or ""

    def embed(self, texts: List[str]) -> List[List[float]]:
        response = self.client.embeddings.create(
            model="text-embedding-3-small",
            input=texts
        )
        return [item.embedding for item in response.data]
