import requests
from functools import lru_cache
from typing import List, Dict, Any, Optional
from app.providers.base import ModelProvider
from app.core.config import settings

class OllamaProvider(ModelProvider):
    def __init__(self):
        self.base_url = settings.OLLAMA_BASE_URL
        self.model = settings.OLLAMA_MODEL
        self.embed_model = settings.OLLAMA_EMBED_MODEL

    @property
    def provider_name(self) -> str:
        return "ollama"

    @lru_cache(maxsize=1)
    def _available_models(self) -> List[str]:
        url = f"{self.base_url}/api/tags"
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        payload = response.json()
        models = payload.get("models", []) if isinstance(payload, dict) else []
        names: List[str] = []
        for model in models:
            if isinstance(model, dict) and model.get("name"):
                names.append(str(model["name"]))
        return names

    def _resolve_generation_model(self) -> str:
        available_models = self._available_models()
        configured_model = self.model

        if configured_model in available_models:
            return configured_model

        preferred_fallbacks = [
            "llama3.2",
            "llama3.1",
            "llama3",
            "mistral",
            "qwen2.5",
            "gemma2",
        ]

        for candidate in preferred_fallbacks:
            if any(model == candidate or model.startswith(f"{candidate}:") for model in available_models):
                return candidate

        installed_non_embedding = [
            model for model in available_models
            if not model.startswith(self.embed_model)
        ]
        if installed_non_embedding:
            return installed_non_embedding[0]

        available = ", ".join(available_models) if available_models else "none"
        raise RuntimeError(
            "No Ollama chat model is installed. "
            f"Configured model '{configured_model}' is unavailable. "
            f"Installed models: {available}. "
            f"Pull a chat model such as 'ollama pull {configured_model}' or set OLLAMA_MODEL to one of the installed models."
        )

    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        if history:
            for turn in history:
                messages.append({"role": turn["role"], "content": turn["content"]})
        
        messages.append({"role": "user", "content": prompt})
        model = self._resolve_generation_model()
        
        url = f"{self.base_url}/api/chat"
        payload = {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": 0.0
            }
        }
        
        try:
            response = requests.post(url, json=payload, timeout=60)
            response.raise_for_status()
            res_json = response.json()
            return res_json.get("message", {}).get("content", "")
        except Exception as e:
            raise RuntimeError(f"Failed to generate text from Ollama at {url} with model '{model}': {e}")

    def embed(self, texts: List[str]) -> List[List[float]]:
        # Use newer /api/embed or fallback to /api/embeddings for Ollama
        url = f"{self.base_url}/api/embed"
        payload = {
            "model": self.embed_model,
            "input": texts
        }
        
        try:
            response = requests.post(url, json=payload, timeout=30)
            if response.status_code == 200:
                return response.json().get("embeddings", [])
        except Exception:
            pass
        
        # Fallback to older /api/embeddings (which only embeds one prompt at a time)
        url = f"{self.base_url}/api/embeddings"
        embeddings = []
        for text in texts:
            payload = {
                "model": self.embed_model,
                "prompt": text
            }
            try:
                response = requests.post(url, json=payload, timeout=30)
                response.raise_for_status()
                embeddings.append(response.json().get("embedding", []))
            except Exception as e:
                raise RuntimeError(f"Failed to generate embeddings from Ollama at {url}: {e}")
        return embeddings
