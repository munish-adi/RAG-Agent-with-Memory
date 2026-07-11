from typing import TypedDict, List, Dict, Any, Optional

class AgentState(TypedDict):
    # Inputs
    session_id: str
    question: str
    
    # State tracking
    history: List[Dict[str, str]] # List of {"role": "user"|"assistant", "content": "..."}
    retrieved_chunks: List[Dict[str, Any]]
    
    # Outputs
    response: str
    citations: List[Dict[str, Any]]
    accuracy_score: float
    hallucination_score: float
    hallucination_details: List[Dict[str, Any]]
    
    # Optional debug/internal flags
    error: Optional[str]
