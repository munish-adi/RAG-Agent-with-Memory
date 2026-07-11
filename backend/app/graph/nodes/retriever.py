from typing import Dict, Any, List
from app.graph.state import AgentState
from app.storage.vector import retrieve_context
from app.providers import get_provider
from app.core.config import settings
import logging
import requests
import re
import urllib.parse
import os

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
            
        context_prompt = (
            f"Given the conversation history and the user's latest question, rewrite the question into a standalone query for database search.\n"
            f"If the question doesn't require search or is simple, leave it as is.\n\n"
            f"History:\n{history_str}\n"
            f"User's Question: {question}\n\n"
            f"Standalone search query (be concise, do not explain):"
        )
        
        try:
            rewritten = provider.generate(context_prompt).strip()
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
    warning = None
    if search_web:
        try:
            web_chunks = web_search(search_query)
            chunks = web_chunks + chunks
        except Exception as e:
            logger.warning(f"Web search execution failed: {e}")
            warning = "Web search is currently unavailable (API key missing or network error)."
        
    logger.info(f"Retrieved {len(chunks)} context chunks.")
    
    return {
        "retrieved_chunks": chunks,
        "error": warning
    }

def web_search(query: str) -> List[Dict[str, Any]]:
    """
    Search external web using real search providers (Tavily or SerpAPI) based on configuration.
    On failure/empty results, returns empty list and logs warning - never fabricates content.
    """
    tavily_key = settings.TAVILY_API_KEY or os.getenv("TAVILY_API_KEY")
    serpapi_key = settings.SERPAPI_API_KEY or os.getenv("SERPAPI_API_KEY")
    
    if tavily_key:
        logger.info("Executing Tavily Web Search")
        url = "https://api.tavily.com/search"
        payload = {
            "api_key": tavily_key,
            "query": query,
            "max_results": 3,
            "search_depth": "light"
        }
        response = requests.post(url, json=payload, timeout=8)
        response.raise_for_status()
        data = response.json()
        results = []
        for item in data.get("results", []):
            results.append({
                "text": item.get("content", ""),
                "score": item.get("score", 0.8),
                "source": f"Web (Tavily: {item.get('title', 'Result')})",
                "section": "Web Search Result",
                "lines": "n/a",
                "origin": "web_search",
            })
        return results
        
    elif serpapi_key:
        logger.info("Executing SerpAPI Web Search")
        url = "https://serpapi.com/search.json"
        params = {
            "q": query,
            "api_key": serpapi_key,
            "engine": "google",
            "num": 3
        }
        response = requests.get(url, params=params, timeout=8)
        response.raise_for_status()
        data = response.json()
        results = []
        organic_results = data.get("organic_results", [])
        for item in organic_results[:3]:
            results.append({
                "text": item.get("snippet", ""),
                "score": 0.8,
                "source": f"Web (SerpAPI: {item.get('title', 'Result')})",
                "section": "Web Search Result",
                "lines": "n/a",
                "origin": "web_search",
            })
        return results
        
    else:
        logger.warning("No search API key configured (Tavily or SerpAPI).")
        raise ValueError("Web search API keys are not configured.")
