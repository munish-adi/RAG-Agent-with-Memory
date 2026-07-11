from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
import logging

from app.core.config import settings
from app.core.logging import setup_logging
from app.storage.database import init_db
from app.storage.vector import ingest_document
from app.api import chat, documents, sessions, settings as settings_api

# 1. Setup Logging
setup_logging()
logger = logging.getLogger(__name__)

# 2. Initialize database schemas
logger.info("Initializing relational database tables...")
init_db()

# 3. Create FastAPI app
app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Customer Support RAG Agent with Factual Consistency Auditing",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# 4. CORS settings
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 5. Connect routers
app.include_router(chat.router, prefix=f"{settings.API_V1_STR}/chat", tags=["chat"])
app.include_router(documents.router, prefix=f"{settings.API_V1_STR}/documents", tags=["documents"])
app.include_router(sessions.router, prefix=f"{settings.API_V1_STR}/sessions", tags=["sessions"])
app.include_router(settings_api.router, prefix=f"{settings.API_V1_STR}/settings", tags=["settings"])

@app.on_event("startup")
def startup_event():
    logger.info("Application starting up...")
    
    # Auto-ingest standard GigaCorp FAQ on startup if vector index doesn't exist
    faiss_path = os.path.join(settings.VECTOR_STORE_DIR, "permanent_faiss")
    if not os.path.exists(faiss_path):
        logger.info("No permanent vector index found. Auto-ingesting GigaCorp FAQ...")
        faq_path = "./data/gigacorp_faq.md"
        if os.path.exists(faq_path):
            try:
                with open(faq_path, "r", encoding="utf-8") as f:
                    content = f.read()
                chunks = ingest_document(content, "gigacorp_faq.md", session_id=None)
                logger.info(f"Auto-ingested {len(chunks)} FAQ chunks successfully.")
            except Exception as e:
                logger.error(f"Failed to auto-ingest FAQ: {e}")
        else:
            logger.warning(f"Default FAQ file not found at {faq_path}. Startup skipping auto-ingest.")
    else:
        logger.info("Permanent vector index loaded from storage.")

@app.get("/")
def read_root():
    return {
        "app": settings.PROJECT_NAME,
        "status": "healthy",
        "model_provider": settings.MODEL_PROVIDER
    }
