from app.providers.base import ModelProvider
from app.core.config import settings

def get_provider() -> ModelProvider:
    provider = settings.MODEL_PROVIDER.lower()
    if provider == "openai":
        from app.providers.openai_provider import OpenAIProvider
        return OpenAIProvider()
    elif provider == "anthropic":
        from app.providers.anthropic_provider import AnthropicProvider
        return AnthropicProvider()
    elif provider == "ollama":
        from app.providers.ollama_provider import OllamaProvider
        return OllamaProvider()
    elif provider == "huggingface":
        from app.providers.hf_provider import HuggingFaceProvider
        return HuggingFaceProvider()
    else:
        raise ValueError(f"Unknown model provider: {settings.MODEL_PROVIDER}")
