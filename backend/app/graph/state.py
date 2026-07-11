from typing import TypedDict, List, Dict, Any, Optional

class AgentState(TypedDict):
    # Inputs
    session_id: str
    question: str
    search_web: bool
    
    # State tracking
    history: List[Dict[str, str]] # List of {"role": "user"|"assistant", "content": "..."}
    retrieved_chunks: List[Dict[str, Any]]
    source_document_ids: List[str]
    source_document_names: List[str]
    
    # Outputs
    response: str
    citations: List[Dict[str, Any]]
    accuracy_score: float
    hallucination_score: float
    hallucination_details: List[Dict[str, Any]]
    structured_response: Optional[Dict[str, Any]]
    response_type: str
    
    # Optional debug/internal flags
    error: Optional[str]
