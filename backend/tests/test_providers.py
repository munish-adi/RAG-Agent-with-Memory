import pytest
from app.providers import get_provider
from app.providers.ollama_provider import OllamaProvider
from app.providers.base import ModelProvider
from app.core.config import settings

def test_get_provider_ollama(monkeypatch):
    monkeypatch.setattr(settings, "MODEL_PROVIDER", "ollama")
    provider = get_provider()
    assert isinstance(provider, OllamaProvider)
    assert provider.provider_name == "ollama"

def test_provider_interface():
    # Verify OllamaProvider subclasses ModelProvider
    assert issubclass(OllamaProvider, ModelProvider)


def test_ollama_provider_uses_installed_chat_model(monkeypatch):
    monkeypatch.setattr(settings, "MODEL_PROVIDER", "ollama")
    monkeypatch.setattr(settings, "OLLAMA_MODEL", "llama3")

    provider = OllamaProvider()

    def fake_get(url, timeout):
        class Response:
            def raise_for_status(self):
                return None

            def json(self):
                return {
                    "models": [
                        {"name": "nomic-embed-text:latest"},
                        {"name": "llama3.2:latest"},
                    ]
                }

        return Response()

    monkeypatch.setattr("app.providers.ollama_provider.requests.get", fake_get)

    assert provider._resolve_generation_model() == "llama3.2"


def test_ollama_provider_errors_when_no_chat_model_installed(monkeypatch):
    monkeypatch.setattr(settings, "MODEL_PROVIDER", "ollama")
    monkeypatch.setattr(settings, "OLLAMA_MODEL", "llama3")

    provider = OllamaProvider()

    def fake_get(url, timeout):
        class Response:
            def raise_for_status(self):
                return None

            def json(self):
                return {"models": [{"name": "nomic-embed-text:latest"}]}

        return Response()

    monkeypatch.setattr("app.providers.ollama_provider.requests.get", fake_get)

    with pytest.raises(RuntimeError, match="No Ollama chat model is installed"):
        provider._resolve_generation_model()
