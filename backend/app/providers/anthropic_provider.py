from typing import List, Dict, Any, Optional
from app.providers.base import ModelProvider
from app.core.config import settings

class AnthropicProvider(ModelProvider):
    def __init__(self):
        try:
            from anthropic import Anthropic
            api_key = settings.ANTHROPIC_API_KEY
            if not api_key:
                import os
                api_key = os.getenv("ANTHROPIC_API_KEY")
            self.client = Anthropic(api_key=api_key)
            self.model = settings.ANTHROPIC_MODEL
        except ImportError:
            raise RuntimeError("anthropic package not installed. Run pip install anthropic.")

    @property
    def provider_name(self) -> str:
        return "anthropic"

    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
        messages = []
        if history:
            for turn in history:
                messages.append({"role": turn["role"], "content": turn["content"]})
        
        messages.append({"role": "user", "content": prompt})
        
        kwargs = {
            "model": self.model,
            "max_tokens": 4096,
            "messages": messages,
            "temperature": 0.0
        }
        if system_prompt:
            kwargs["system"] = system_prompt
            
        response = self.client.messages.create(**kwargs)
        from anthropic.types import TextBlock
        text_block = next((block for block in response.content if isinstance(block, TextBlock)), None)
        if text_block is None:
            raise RuntimeError("Anthropic response contained no text block.")
        return text_block.text

    def embed(self, texts: List[str]) -> List[List[float]]:
        # Anthropic does not provide its own embedding models.
        # Fall back to OpenAI if key is available, or use a local mini-lm embedder as standard fallback.
        if settings.OPENAI_API_KEY:
            try:
                from app.providers.openai_provider import OpenAIProvider
                return OpenAIProvider().embed(texts)
            except Exception:
                pass
        
        # Local fallback using sentence-transformers
        try:
            from sentence_transformers import SentenceTransformer
            model = SentenceTransformer('all-MiniLM-L6-v2')
            embeddings = model.encode(texts)
            return [emb.tolist() for emb in embeddings]
        except Exception as e:
            raise RuntimeError(f"No embeddings provider available for Anthropic fallback: {e}")
