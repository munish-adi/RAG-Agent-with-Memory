from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os
import logging
import datetime

from app.core.config import settings
from app.core.logging import setup_logging
from app.storage.database import init_db, SessionLocal, create_document_record
from app.models.db import DBDocument
from app.storage.vector import ingest_document
from app.api import chat, documents, sessions, settings as settings_api, complaints

# 1. Setup Logging
setup_logging()
logger = logging.getLogger(__name__)

# 2. Initialize database schemas
logger.info("Initializing relational database tables...")
init_db()

# 3. Create FastAPI app
@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- startup ---
    logger.info("Application starting up...")

    # Auto-ingest the built-in FAQ on startup and keep a DB record for source scoping.
    faiss_path = os.path.join(settings.VECTOR_STORE_DIR, "permanent_faiss")
    faq_path = "./data/gigacorp_faq.md"
    faq_doc_id = "builtin-gigacorp-faq"

    if not os.path.exists(faq_path):
        logger.warning(f"Default FAQ file not found at {faq_path}. Startup skipping auto-ingest.")
    else:
        db = SessionLocal()
        try:
            existing_doc = db.query(DBDocument).filter(DBDocument.id == faq_doc_id).first()
            if not existing_doc:
                create_document_record(
                    db,
                    document_id=faq_doc_id,
                    name="gigacorp_faq.md",
                    session_id=None,
                    file_path=faq_path,
                    content=None,
                    status="indexed"
                )

            # Seed default customer complaints
            from app.models.db import DBComplaint
            existing_complaints = db.query(DBComplaint).first()
            if not existing_complaints:
                logger.info("Seeding default complaints into database...")
                now = datetime.datetime.now(datetime.timezone.utc)
                default_complaints = [
                    DBComplaint(
                        id="cmp-1001",
                        customer_name="Maya Chen",
                        issue_summary="Package arrived damaged and support suggested a replacement, but the link expired.",
                        status="Open",
                        priority="Urgent",
                        created_at=now - datetime.timedelta(hours=4)
                    ),
                    DBComplaint(
                        id="cmp-1002",
                        customer_name="Rohit Patel",
                        issue_summary="Refund for cancelled subscription has not been received.",
                        status="Investigating",
                        priority="Normal",
                        created_at=now - datetime.timedelta(hours=27)
                    ),
                    DBComplaint(
                        id="cmp-1003",
                        customer_name="Jessica Alvarez",
                        issue_summary="Unable to change shipping address after checkout.",
                        status="Resolved",
                        priority="Normal",
                        created_at=now - datetime.timedelta(hours=40)
                    ),
                    DBComplaint(
                        id="cmp-1004",
                        customer_name="Daniel Brooks",
                        issue_summary="Customer charged twice for the same annual plan.",
                        status="Open",
                        priority="Urgent",
                        created_at=now - datetime.timedelta(hours=2)
                    ),
                    DBComplaint(
                        id="cmp-1005",
                        customer_name="Sofia Khan",
                        issue_summary="Requesting comparison between starter and pro plans.",
                        status="Investigating",
                        priority="Normal",
                        created_at=now - datetime.timedelta(hours=7)
                    )
                ]
                db.add_all(default_complaints)
                db.commit()
                logger.info("Default complaints seeded successfully.")
        finally:
            db.close()

        if not os.path.exists(faiss_path):
            logger.info("No permanent vector index found. Auto-ingesting HelpHarbor FAQ...")
            try:
                with open(faq_path, "r", encoding="utf-8") as f:
                    content = f.read()
                chunks = ingest_document(content, "gigacorp_faq.md", session_id=None, document_id=faq_doc_id)
                logger.info(f"Auto-ingested {len(chunks)} FAQ chunks successfully.")
            except Exception as e:
                logger.error(f"Failed to auto-ingest FAQ: {e}")
        else:
            logger.info("Permanent vector index loaded from storage.")

    yield
    # --- shutdown (nothing needed) ---

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Customer Support RAG Agent with Factual Consistency Auditing",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# 4. CORS settings
origins = [origin.strip() for origin in settings.ALLOWED_ORIGINS.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 5. Connect routers
app.include_router(chat.router, prefix=f"{settings.API_V1_STR}/chat", tags=["chat"])
app.include_router(documents.router, prefix=f"{settings.API_V1_STR}/documents", tags=["documents"])
app.include_router(sessions.router, prefix=f"{settings.API_V1_STR}/sessions", tags=["sessions"])
app.include_router(settings_api.router, prefix=f"{settings.API_V1_STR}/settings", tags=["settings"])
app.include_router(complaints.router, prefix=f"{settings.API_V1_STR}/complaints", tags=["complaints"])

@app.get("/")
def read_root():
    return {
        "app": settings.PROJECT_NAME,
        "status": "healthy",
        "model_provider": settings.MODEL_PROVIDER
    }
