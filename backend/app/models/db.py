from sqlalchemy import Column, String, Text, Float, DateTime, ForeignKey, create_engine
from sqlalchemy.orm import declarative_base, relationship
import datetime

Base = declarative_base()

class DBSession(Base):
    __tablename__ = "sessions"
    
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    session_type = Column(String, default="persistent")  # persistent or temporary
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    messages = relationship("DBMessage", back_populates="session", cascade="all, delete-orphan")
    documents = relationship("DBDocument", back_populates="session", cascade="all, delete-orphan")

class DBMessage(Base):
    __tablename__ = "messages"
    
    id = Column(String, primary_key=True)
    session_id = Column(String, ForeignKey("sessions.id"), nullable=False)
    role = Column(String, nullable=False) # user or assistant
    content = Column(Text, nullable=False)
    citations = Column(Text, nullable=True) # JSON list
    accuracy_score = Column(Float, nullable=True)
    hallucination_score = Column(Float, nullable=True)
    hallucination_details = Column(Text, nullable=True) # JSON list
    structured_response = Column(Text, nullable=True) # JSON list/object payload
    response_type = Column(String, default="text")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    session = relationship("DBSession", back_populates="messages")

class DBDocument(Base):
    __tablename__ = "documents"
    
    id = Column(String, primary_key=True)
    session_id = Column(String, ForeignKey("sessions.id"), nullable=True) # null if permanent/global
    name = Column(String, nullable=False)
    file_path = Column(String, nullable=True)
    content = Column(Text, nullable=True)
    status = Column(String, default="indexed")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    session = relationship("DBSession", back_populates="documents")

class DBComplaint(Base):
    __tablename__ = "complaints"
    
    id = Column(String, primary_key=True)
    customer_name = Column(String, nullable=False)
    issue_summary = Column(Text, nullable=False)
    status = Column(String, default="Open")  # Open, Investigating, Resolved, Pending
    priority = Column(String, default="Normal")  # Urgent, Normal, Low
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
