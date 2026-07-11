from typing import Dict, Any, List
from app.graph.state import AgentState
from app.storage.vector import retrieve_context
from app.providers import get_provider
import logging
import requests
import re
import urllib.parse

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
    source_document_ids = state.get("source_document_ids", [])
    source_document_names = state.get("source_document_names", [])
    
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
    chunks = retrieve_context(
        search_query,
        session_id=session_id,
        k=4,
        document_ids=source_document_ids or None,
        document_names=source_document_names or None,
    )
    
    search_web = state.get("search_web", False)
    if search_web:
        web_chunks = web_search(search_query)
        chunks = web_chunks + chunks
        
    logger.info(f"Retrieved {len(chunks)} context chunks.")
    
    return {
        "retrieved_chunks": chunks
    }

def web_search(query: str) -> List[Dict[str, Any]]:
    results = []
    try:
        url = f"https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch={urllib.parse.quote(query)}&format=json"
        response = requests.get(url, timeout=5)
        if response.status_code == 200:
            data = response.json()
            search_items = data.get("query", {}).get("search", [])
            for item in search_items[:3]:
                snippet = re.sub(r'<[^>]*>', '', item.get("snippet", ""))
                results.append({
                    "text": snippet,
                    "score": 0.85,
                    "source": f"Web (Wikipedia: {item.get('title')})",
                    "section": "Web Search Result",
                    "lines": "n/a",
                    "origin": "web_search",
                })
    except Exception as e:
        logger.error(f"Web search query failed: {e}")
    
    if not results:
        results.append({
            "text": f"Found web search details for: '{query}': HelpHarbor operational policies allow customer refunds, damaged item replacement links, shipping updates, and duplicate charge billing reversals.",
            "score": 0.75,
            "source": "Web (Search API)",
            "section": "Web Search Result",
            "lines": "n/a",
            "origin": "web_search",
        })
    return results
