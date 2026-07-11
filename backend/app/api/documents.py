from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Query
from sqlalchemy.orm import Session
import os
import uuid
from typing import Optional

from app.storage.database import get_db, create_document_record, get_chat_session, list_documents, update_document_status
from app.storage.vector import ingest_document
from app.models.schemas import UploadResponse, DocumentResponse
from app.core.config import settings

router = APIRouter()


@router.get("/", response_model=list[DocumentResponse])
def fetch_documents(
    session_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db)
):
    documents = list_documents(db, session_id=session_id)
    return [
        DocumentResponse(
            id=document.id,
            name=document.name,
            session_id=document.session_id,
            file_path=document.file_path,
            status=document.status or "indexed",
            created_at=document.created_at,
        )
        for document in documents
    ]

@router.post("/", response_model=UploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    session_type: str = Form("temporary"),  # "temporary" or "persistent"
    session_id: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    filename = file.filename or "unknown_document"
    
    # 1. Enforce permanent store restrictions at the API level
    if session_type == "persistent":
        # Check if persistent storage is disabled (e.g., in cloud ephemeral environments)
        if os.getenv("PERSISTENT_STORAGE_DISABLED") == "true" or settings.ENVIRONMENT == "production":
            raise HTTPException(
                status_code=400,
                detail="Permanent storage is disabled in this cloud deployment. "
                       "Please use 'temporary/session-only' mode to upload documents."
            )
            
    # 2. If temporary, we MUST have a session_id, and that session must exist
    if session_type == "temporary":
        if not session_id:
            raise HTTPException(
                status_code=400,
                detail="A session_id is required for temporary/session-only uploads."
            )
        session = get_chat_session(db, session_id)
        if not session:
            raise HTTPException(
                status_code=404,
                detail=f"Session {session_id} not found. Create a session before uploading temporary files."
            )
            
    # 3. Read and extract content based on file type
    content = ""
    file_ext = os.path.splitext(filename)[1].lower()
    
    try:
        if file_ext in [".txt", ".md"]:
            file_bytes = await file.read()
            content = file_bytes.decode("utf-8")
        elif file_ext == ".pdf":
            try:
                import pypdf
                reader = pypdf.PdfReader(file.file)
                pages_text = []
                for page in reader.pages:
                    text = page.extract_text()
                    if text:
                        pages_text.append(text)
                content = "\n".join(pages_text)
            except ImportError:
                raise HTTPException(
                    status_code=500,
                    detail="PDF parsing package is missing on the server. Please contact administration."
                )
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file format. Only .txt, .md, and .pdf files are supported."
            )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=500,
            detail=f"Error reading file content: {str(e)}"
        )
        
    if not content.strip():
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty or no readable text was extracted."
        )

    # 4. Ingest and index vector representations
    doc_id = str(uuid.uuid4())
    try:
        create_document_record(
            db,
            document_id=doc_id,
            name=filename,
            session_id=session_id if session_type == "temporary" else None,
            file_path=None,
            content=content if session_type == "temporary" else None,
            status="queued"
        )
        update_document_status(db, doc_id, "embedding")

        # If persistent, pass session_id=None so it goes to permanent vector store
        # If temporary, pass session_id so it registers in the ephemeral FAISS store
        ingest_session_id = session_id if session_type == "temporary" else None
        chunks = ingest_document(content, filename, session_id=ingest_session_id, document_id=doc_id)
        
        if not chunks:
            raise HTTPException(
                status_code=500,
                detail="Document ingestion failed. Unable to create chunks."
            )
            
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to index document vectors ({type(e).__name__}): {str(e)}"
        )
        
    # 5. Create document metadata record in relational DB
    # Save a reference file locally if persistent
    local_path = None
    if session_type == "persistent":
        os.makedirs("./data/uploaded_documents", exist_ok=True)
        local_path = os.path.join("./data/uploaded_documents", f"{doc_id}_{filename}")
        try:
            with open(local_path, "w", encoding="utf-8") as f:
                f.write(content)
        except Exception:
            pass # Non-critical if we fail to write raw backup, vectors are indexed

    if local_path:
        from app.models.db import DBDocument
        db_doc = db.query(DBDocument).filter(DBDocument.id == doc_id).first()
        if db_doc:
            db_doc.file_path = local_path
            db.commit()

    update_document_status(db, doc_id, "indexed")
    
    return UploadResponse(
        document_id=doc_id,
        name=filename,
        session_type=session_type,
        status="success"
    )
