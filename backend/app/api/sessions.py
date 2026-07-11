from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import uuid
import json
from typing import List

from app.storage.database import get_db, create_chat_session, get_chat_session, list_chat_sessions, delete_chat_session
from app.models.schemas import SessionCreate, SessionResponse, MessageResponse, Citation, HallucinationDetail
from app.storage.vector import clear_temporary_session

router = APIRouter()

def format_message_response(msg) -> MessageResponse:
    citations = None
    if msg.citations:
        try:
            citations_list = json.loads(msg.citations)
            citations = [Citation(**c) for c in citations_list]
        except Exception:
            citations = []
            
    h_details = None
    if msg.hallucination_details:
        try:
            h_details_list = json.loads(msg.hallucination_details)
            h_details = [HallucinationDetail(**h) for h in h_details_list]
        except Exception:
            h_details = []

    structured_response = None
    if getattr(msg, "structured_response", None):
        try:
            structured_response = json.loads(msg.structured_response)
        except Exception:
            structured_response = None
            
    return MessageResponse(
        id=msg.id,
        role=msg.role,
        content=msg.content,
        citations=citations,
        accuracy_score=msg.accuracy_score,
        hallucination_score=msg.hallucination_score,
        hallucination_details=h_details,
        structured_response=structured_response,
        response_type=getattr(msg, "response_type", "text") or "text",
        error=getattr(msg, "error", None),
        created_at=msg.created_at
    )

@router.post("/", response_model=SessionResponse)
def create_session(session_data: SessionCreate, db: Session = Depends(get_db)):
    session_id = session_data.id or str(uuid.uuid4())
    # Check if session exists
    existing = get_chat_session(db, session_id)
    if existing:
        return SessionResponse(
            id=existing.id,
            name=existing.name,
            session_type=existing.session_type,
            created_at=existing.created_at,
            messages=[format_message_response(m) for m in existing.messages]
        )
        
    db_sess = create_chat_session(
        db, 
        session_id=session_id, 
        name=session_data.name, 
        session_type=session_data.session_type
    )
    return SessionResponse(
        id=db_sess.id,
        name=db_sess.name,
        session_type=db_sess.session_type,
        created_at=db_sess.created_at,
        messages=[]
    )

@router.get("/", response_model=List[SessionResponse])
def list_sessions(db: Session = Depends(get_db)):
    sessions = list_chat_sessions(db)
    res = []
    for s in sessions:
        res.append(SessionResponse(
            id=s.id,
            name=s.name,
            session_type=s.session_type,
            created_at=s.created_at,
            messages=[format_message_response(m) for m in s.messages]
        ))
    return res

@router.get("/{session_id}", response_model=SessionResponse)
def get_session(session_id: str, db: Session = Depends(get_db)):
    s = get_chat_session(db, session_id)
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionResponse(
        id=s.id,
        name=s.name,
        session_type=s.session_type,
        created_at=s.created_at,
        messages=[format_message_response(m) for m in s.messages]
    )

@router.delete("/{session_id}")
def delete_session(session_id: str, db: Session = Depends(get_db)):
    # Clear temporary FAISS index if present
    clear_temporary_session(session_id)
    
    success = delete_chat_session(db, session_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"status": "success", "message": f"Session {session_id} deleted."}
