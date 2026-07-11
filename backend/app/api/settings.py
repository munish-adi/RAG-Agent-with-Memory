from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.models.schemas import ProviderInfoResponse, ProviderUpdateRequest

router = APIRouter()

AVAILABLE_PROVIDERS = ["ollama", "openai", "anthropic", "huggingface"]


@router.get("/provider", response_model=ProviderInfoResponse)
def get_provider_settings():
    return ProviderInfoResponse(
        model_provider=settings.MODEL_PROVIDER,
        available_providers=AVAILABLE_PROVIDERS,
    )


@router.put("/provider", response_model=ProviderInfoResponse)
def update_provider_settings(payload: ProviderUpdateRequest):
    provider = payload.model_provider.lower().strip()
    if provider not in AVAILABLE_PROVIDERS:
        raise HTTPException(status_code=400, detail=f"Unsupported provider: {payload.model_provider}")

    settings.MODEL_PROVIDER = provider
    return ProviderInfoResponse(
        model_provider=settings.MODEL_PROVIDER,
        available_providers=AVAILABLE_PROVIDERS,
    )