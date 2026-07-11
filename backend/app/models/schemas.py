from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

class Citation(BaseModel):
    source: str
    section: str
    lines: str
    text: str

class HallucinationDetail(BaseModel):
    claim: str
    issue: str # unsupported | contradicted | partially supported
    closest_source_match: str
    explanation: str

class ChatResponse(BaseModel):
    id: str
    answer: str
    citations: List[Citation] = []
    accuracy_score: float = 0.0
    hallucination_score: float = 0.0
    hallucination_details: List[HallucinationDetail] = []

class MessageRequest(BaseModel):
    message: str
    session_id: str

class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    citations: Optional[List[Citation]] = None
    accuracy_score: Optional[float] = None
    hallucination_score: Optional[float] = None
    hallucination_details: Optional[List[HallucinationDetail]] = None
    created_at: datetime

class SessionCreate(BaseModel):
    id: Optional[str] = None
    name: str
    session_type: str = "persistent" # persistent or temporary

class SessionResponse(BaseModel):
    id: str
    name: str
    session_type: str
    created_at: datetime
    messages: List[MessageResponse] = []

class UploadResponse(BaseModel):
    document_id: str
    name: str
    session_type: str
    status: str

class DocumentResponse(BaseModel):
    id: str
    name: str
    session_id: Optional[str] = None
    file_path: Optional[str] = None
    created_at: datetime

class ProviderUpdateRequest(BaseModel):
    model_provider: str

class ProviderInfoResponse(BaseModel):
    model_provider: str
    available_providers: List[str]
