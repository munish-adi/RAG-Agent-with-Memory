from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional

class ModelProvider(ABC):
    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Returns the name of the provider."""
        pass

    @abstractmethod
    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
        """Generates a completion from a text prompt, optionally with system instructions and chat history."""
        pass

    @abstractmethod
    def embed(self, texts: List[str]) -> List[List[float]]:
        """Generates embeddings for a list of texts."""
        pass
