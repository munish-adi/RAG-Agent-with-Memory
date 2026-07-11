from app.providers.base import ModelProvider
from app.providers.openai_provider import OpenAIProvider
from app.providers.anthropic_provider import AnthropicProvider
from app.providers.ollama_provider import OllamaProvider
from app.providers.hf_provider import HuggingFaceProvider
from app.core.config import settings

def get_provider() -> ModelProvider:
    provider = settings.MODEL_PROVIDER.lower()
    if provider == "openai":
        return OpenAIProvider()
    elif provider == "anthropic":
        return AnthropicProvider()
    elif provider == "ollama":
        return OllamaProvider()
    elif provider == "huggingface":
        return HuggingFaceProvider()
    else:
        raise ValueError(f"Unknown model provider: {settings.MODEL_PROVIDER}")
