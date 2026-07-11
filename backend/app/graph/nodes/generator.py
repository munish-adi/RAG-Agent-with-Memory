import re
from typing import Dict, Any, List
from app.graph.state import AgentState
from app.providers import get_provider
import logging

logger = logging.getLogger(__name__)


def should_use_knowledge_base(question: str, chunks: List[Dict[str, Any]]) -> bool:
    """Return True when we have a strong enough source match to answer from retrieved chunks."""
    if not chunks:
        return False

    casual_question = question.strip().lower()
    if casual_question in {"hi", "hello", "hey", "good morning", "good afternoon", "good evening"}:
        return False

    top_score = max(float(chunk.get("score", 0.0) or 0.0) for chunk in chunks)
    return top_score >= 0.35


def should_return_structured_response(question: str) -> bool:
    lowered = question.lower()
    keywords = ["draft a response", "draft response", "summarize as email", "summarize email", "email draft", "compose email"]
    return any(keyword in lowered for keyword in keywords)


def parse_structured_response(raw_answer: str) -> Dict[str, Any]:
    try:
        import json as _json
        payload = _json.loads(raw_answer)
        if isinstance(payload, dict):
            return payload
    except Exception:
        pass

    return {
        "subject": "Draft Response",
        "body": raw_answer.strip(),
        "sections": []
    }

def generator_node(state: AgentState) -> Dict[str, Any]:
    """
    LangGraph generator node. Answers the user's question using the retrieved chunks,
    and structures the inline citations [Chunk X] into the structured citations output.
    """
    logger.info("Executing Generator Node")
    question = state.get("question", "")
    history = state.get("history", [])
    chunks = state.get("retrieved_chunks", [])
    provider = get_provider()
    
    if not should_use_knowledge_base(question, chunks):
        system_prompt = (
            "You are GigaCorp's official Customer Support Assistant. "
            "Answer the user's question helpfully and conversationally using your general model knowledge. "
            "Keep the response concise and natural."
        )
        prompt = (
            f"User Question: {question}\n\n"
            f"Response:"
        )

        try:
            raw_answer = provider.generate(prompt, system_prompt=system_prompt).strip()
        except Exception as e:
            logger.error(f"Error during response generation: {e}")
            return {
                "response": f"An error occurred while generating a response: {str(e)}",
                "citations": []
            }

        if should_return_structured_response(question):
            structured_response = parse_structured_response(raw_answer)
            response_text = structured_response.get("body") or raw_answer
            disclaimer = (
                f"Note: This response was generated directly by {provider.provider_name} without retrieved source materials. "
                f"Upload relevant files if you want source-grounded answers."
            )
            return {
                "response": f"{response_text}\n\n{disclaimer}" if response_text else disclaimer,
                "citations": [
                    {
                        "source": f"{provider.provider_name} (LLM-only)",
                        "section": "No retrieved source materials",
                        "lines": "n/a",
                        "text": disclaimer,
                    }
                ],
                "structured_response": structured_response,
                "response_type": "structured",
            }

        disclaimer = (
            f"Note: This response was generated directly by {provider.provider_name} without retrieved source materials. "
            f"Upload relevant files if you want source-grounded answers."
        )

        return {
            "response": f"{raw_answer}\n\n{disclaimer}" if raw_answer else disclaimer,
            "citations": [
                {
                    "source": f"{provider.provider_name} (LLM-only)",
                    "section": "No retrieved source materials",
                    "lines": "n/a",
                    "text": disclaimer,
                }
            ],
            "response_type": "text",
        }
    
    # 1. Build retrieved context description
    context_str = ""
    for idx, chunk in enumerate(chunks):
        context_str += (
            f"--- [Chunk {idx + 1}] ---\n"
            f"Source: {chunk['source']}\n"
            f"Section: {chunk['section']}\n"
            f"Lines: {chunk['lines']}\n"
            f"Content: {chunk['text']}\n\n"
        )
        
    system_prompt = (
        "You are GigaCorp's official Customer Support Assistant. Your job is to answer the user's question "
        "ACCURATELY using ONLY the provided knowledge base context chunks. "
        "To cite your sources, append '[Chunk X]' to the end of any claim or sentence that is based on that chunk. "
        "For example: 'Returns are accepted within 30 days [Chunk 1].'\n"
        "Rules:\n"
        "1. Do NOT make up any facts or claims not found in the chunks.\n"
        "2. If the context does not contain enough information to answer the question, state clearly that you "
        "do not have that information in the knowledge base, and do not make up an answer.\n"
        "3. Only use chunks that are relevant. Do not cite chunks that do not back up your claims.\n"
        "4. Keep your answer professional, conversational, and direct."
    )
    
    # Build dialogue history
    history_str = ""
    if history:
        history_str = "Recent Conversation History:\n"
        for turn in history[-4:]:
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
        history_str += "\n"
        
    prompt = (
        f"{history_str}"
        f"Retrieved Knowledge Base Context:\n{context_str}"
        f"User Question: {question}\n\n"
        f"Response (Make sure to include inline citations like '[Chunk X]'):"
    )
    
    try:
        raw_answer = provider.generate(prompt, system_prompt=system_prompt).strip()
    except Exception as e:
        logger.error(f"Error during response generation: {e}")
        return {
            "response": f"An error occurred while generating a response: {str(e)}",
            "citations": []
        }
        
    if should_return_structured_response(question):
        structured_response = parse_structured_response(raw_answer)
        response_text = structured_response.get("body") or raw_answer
        return {
            "response": response_text,
            "citations": [],
            "structured_response": structured_response,
            "response_type": "structured",
        }

    # 2. Extract inline citations and format response
    citations = []
    seen_chunk_indices = set()
    
    # Regex to find [Chunk X]
    matches = re.findall(r'\[Chunk (\d+)\]', raw_answer)
    for match in matches:
        idx = int(match) - 1
        if 0 <= idx < len(chunks):
            seen_chunk_indices.add(idx)
            chunk = chunks[idx]
            
    # Assemble standard citation records
    # We maintain order corresponding to chunk index for UI display consistency
    citation_mapping = {}
    for citation_idx, chunk_idx in enumerate(sorted(list(seen_chunk_indices))):
        chunk = chunks[chunk_idx]
        citation_mapping[chunk_idx + 1] = citation_idx + 1
        citations.append({
            "source": chunk["source"],
            "section": chunk["section"],
            "lines": chunk["lines"],
            "text": chunk["text"]
        })
        
    # 3. Clean up the response formatting from "[Chunk X]" to "[X]" (e.g. "[1]")
    def replace_citation(match):
        chunk_num = int(match.group(1))
        if chunk_num in citation_mapping:
            new_num = citation_mapping[chunk_num]
            return f"[{new_num}]"
        return "" # remove citation if it is invalid/out of range
        
    formatted_answer = re.sub(r'\[Chunk (\d+)\]', replace_citation, raw_answer)
    
    # Clean up multiple whitespaces/formatting that might occur
    formatted_answer = re.sub(r'\s+\[', ' [', formatted_answer)
    
    logger.info(f"Generated answer with {len(citations)} citations.")
    
    return {
        "response": formatted_answer,
        "citations": citations,
        "response_type": "text",
    }
