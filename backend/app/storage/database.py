from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.core.config import settings
from app.models.db import Base, DBSession, DBMessage, DBDocument
import os
import json
import uuid

engine = create_engine(
    settings.DATABASE_URL, 
    connect_args={"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Session DB Helpers
def create_chat_session(db: Session, session_id: str, name: str, session_type: str = "persistent") -> DBSession:
    db_sess = DBSession(id=session_id, name=name, session_type=session_type)
    db.add(db_sess)
    db.commit()
    db.refresh(db_sess)
    return db_sess

def get_chat_session(db: Session, session_id: str) -> DBSession:
    return db.query(DBSession).filter(DBSession.id == session_id).first()

def list_chat_sessions(db: Session) -> list[DBSession]:
    return db.query(DBSession).order_by(DBSession.created_at.desc()).all()

def delete_chat_session(db: Session, session_id: str):
    db_sess = get_chat_session(db, session_id)
    if db_sess:
        db.delete(db_sess)
        db.commit()
        return True
    return False

# Message DB Helpers
def create_chat_message(
    db: Session, 
    session_id: str, 
    role: str, 
    content: str, 
    citations: list = None,
    accuracy_score: float = None,
    hallucination_score: float = None,
    hallucination_details: list = None
) -> DBMessage:
    msg_id = str(uuid.uuid4())
    citations_str = json.dumps(citations) if citations is not None else None
    h_details_str = json.dumps(hallucination_details) if hallucination_details is not None else None
    
    db_msg = DBMessage(
        id=msg_id,
        session_id=session_id,
        role=role,
        content=content,
        citations=citations_str,
        accuracy_score=accuracy_score,
        hallucination_score=hallucination_score,
        hallucination_details=h_details_str
    )
    db.add(db_msg)
    db.commit()
    db.refresh(db_msg)
    return db_msg

def get_session_messages(db: Session, session_id: str) -> list[DBMessage]:
    return db.query(DBMessage).filter(DBMessage.session_id == session_id).order_by(DBMessage.created_at.asc()).all()

# Document DB Helpers
def create_document_record(db: Session, document_id: str, name: str, session_id: str = None, file_path: str = None, content: str = None) -> DBDocument:
    db_doc = DBDocument(
        id=document_id,
        session_id=session_id,
        name=name,
        file_path=file_path,
        content=content
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    return db_doc

def get_session_documents(db: Session, session_id: str = None) -> list[DBDocument]:
    # If session_id is None, fetch global documents
    return db.query(DBDocument).filter(DBDocument.session_id == session_id).all()

def list_documents(db: Session, session_id: str = None) -> list[DBDocument]:
    query = db.query(DBDocument)
    if session_id is not None:
        query = query.filter(DBDocument.session_id == session_id)
    return query.order_by(DBDocument.created_at.desc()).all()
