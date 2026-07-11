import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    # App Settings
    PROJECT_NAME: str = "HelpHarbor Customer Support RAG Agent"
    API_V1_STR: str = "/api"
    
    # Model Provider configuration
    # Can be: openai, anthropic, ollama, huggingface
    MODEL_PROVIDER: str = "ollama"
    
    # Ollama Settings
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2"
    OLLAMA_EMBED_MODEL: str = "nomic-embed-text"
    
    # OpenAI Settings
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o-mini"
    
    # Anthropic Settings
    ANTHROPIC_API_KEY: Optional[str] = None
    ANTHROPIC_MODEL: str = "claude-3-5-sonnet-20240620"
    
    # Hugging Face Settings
    HF_API_KEY: Optional[str] = None
    HF_MODEL: str = "meta-llama/Meta-Llama-3-8B-Instruct"
    
    # Storage Settings
    DATABASE_URL: str = "sqlite:///./gigacorp_rag.db"
    VECTOR_STORE_DIR: str = "./data/vector_store"
    
    # Security/Environment
    ENVIRONMENT: str = "local" # local or production
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Search APIs
    TAVILY_API_KEY: Optional[str] = None
    SERPAPI_API_KEY: Optional[str] = None
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
