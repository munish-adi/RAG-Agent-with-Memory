from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import json

from app.storage.database import get_db, get_chat_session, create_chat_message, get_session_messages
from app.models.schemas import MessageRequest, MessageResponse, Citation, HallucinationDetail
from app.graph.workflow import compiled_graph
from app.api.sessions import format_message_response

router = APIRouter()

@router.post("/", response_model=MessageResponse)
def post_chat_message(request: MessageRequest, db: Session = Depends(get_db)):
    session_id = request.session_id
    user_query = request.message.strip()
    
    if not user_query:
        raise HTTPException(status_code=400, detail="Message content cannot be empty.")
        
    # 1. Verify session exists
    session = get_chat_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    # 2. Retrieve history (excluding current user query)
    db_messages = get_session_messages(db, session_id)
    history = []
    for msg in db_messages:
        history.append({
            "role": msg.role,
            "content": msg.content
        })
        
    # 3. Save User message to SQLite
    create_chat_message(db, session_id=session_id, role="user", content=user_query)
    
    # 4. Invoke LangGraph pipeline
    initial_state = {
        "session_id": session_id,
        "question": user_query,
        "history": history,
        "retrieved_chunks": [],
        "response": "",
        "citations": [],
        "accuracy_score": 0.0,
        "hallucination_score": 0.0,
        "hallucination_details": [],
        "error": None
    }
    
    try:
        final_state = compiled_graph.invoke(initial_state)
    except Exception as e:
        # Save an error response so the UI doesn't hang and the DB stays in sync
        error_msg = f"Graph execution error: {str(e)}"
        db_assistant_msg = create_chat_message(
            db,
            session_id=session_id,
            role="assistant",
            content="I encountered an internal error processing your request. Please try again.",
            accuracy_score=0.0,
            hallucination_score=1.0,
            hallucination_details=[{
                "claim": "Internal execution",
                "issue": "error",
                "closest_source_match": "None",
                "explanation": error_msg
            }]
        )
        return format_message_response(db_assistant_msg)
        
    # 5. Extract results from state
    answer = final_state.get("response", "")
    citations = final_state.get("citations", [])
    accuracy_score = final_state.get("accuracy_score", 0.0)
    hallucination_score = final_state.get("hallucination_score", 0.0)
    hallucination_details = final_state.get("hallucination_details", [])
    
    # 6. Save Assistant response to SQLite
    db_assistant_msg = create_chat_message(
        db,
        session_id=session_id,
        role="assistant",
        content=answer,
        citations=citations,
        accuracy_score=accuracy_score,
        hallucination_score=hallucination_score,
        hallucination_details=hallucination_details
    )
    
    return format_message_response(db_assistant_msg)
