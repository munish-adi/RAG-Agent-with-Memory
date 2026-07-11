from typing import Dict, Any, List
from app.graph.state import AgentState
from app.storage.vector import retrieve_context
from app.providers import get_provider
import logging

logger = logging.getLogger(__name__)

def retriever_node(state: AgentState) -> Dict[str, Any]:
    """
    LangGraph retriever node. Resolves pronouns/context using history,
    then fetches relevant chunks from the vector database.
    """
    logger.info("Executing Retriever Node")
    question = state.get("question", "")
    history = state.get("history", [])
    session_id = state.get("session_id", "")
    
    search_query = question
    
    # 1. Resolve pronouns / context if there is history
    if len(history) > 0:
        provider = get_provider()
        
        # Build conversational context
        history_str = ""
        for turn in history[-4:]: # Use last 4 turns for context window efficiency
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
            
        system_prompt = (
            "You are a search query rewriter. Your task is to analyze the conversation history "
            "and the user's follow-up question. If the follow-up question contains pronouns "
            "or contextual references to earlier messages (e.g., 'how do I return it?', 'what are their hours?', "
            "'and for tier 2?'), rewrite it into a single, descriptive, standalone query. "
            "If the question is already a standalone search query, return it exactly as-is. "
            "Do not add any greetings, preambles, or explanations. Output ONLY the standalone query."
        )
        
        prompt = (
            f"Conversation History:\n{history_str}\n"
            f"Follow-up Question: {question}\n\n"
            f"Standalone Query:"
        )
        
        try:
            rewritten = provider.generate(prompt, system_prompt=system_prompt).strip()
            # Clean up quotes if model returns them
            if rewritten.startswith('"') and rewritten.endswith('"'):
                rewritten = rewritten[1:-1]
            if rewritten:
                logger.info(f"Rewrote query from '{question}' to '{rewritten}'")
                search_query = rewritten
        except Exception as e:
            logger.error(f"Error during query rewriting: {e}. Falling back to original question.")
            
    # 2. Retrieve chunks from Vector DB (checking both temporary session store and global store)
    chunks = retrieve_context(search_query, session_id=session_id, k=4)
    logger.info(f"Retrieved {len(chunks)} context chunks.")
    
    return {
        "retrieved_chunks": chunks
    }
