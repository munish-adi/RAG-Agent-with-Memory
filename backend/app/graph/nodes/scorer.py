import json
import re
from typing import Dict, Any, List
from app.graph.state import AgentState
from app.providers import get_provider
import logging

logger = logging.getLogger(__name__)

def clean_json_string(raw_str: str) -> str:
    """Extracts the first valid JSON block from a string."""
    # Find outer brackets
    match = re.search(r'(\{.*\}|\[.*\])', raw_str, re.DOTALL)
    if match:
        return match.group(1)
    return raw_str

def scorer_node(state: AgentState) -> Dict[str, Any]:
    """
    LangGraph scoring node. Runs LLM-as-judge to check the generated answer
    against the retrieved source chunks, identifying any hallucinated claims.
    """
    logger.info("Executing Scorer Node")
    answer = state.get("response", "")
    chunks = state.get("retrieved_chunks", [])
    
    # If the response is the default error/empty response, scores are neutral
    if not chunks or "couldn't find any information" in answer or "error occurred" in answer:
        return {
            "accuracy_score": 1.0,
            "hallucination_score": 0.0,
            "hallucination_details": []
        }
        
    provider = get_provider()
    
    # 1. Build context reference for the judge model
    context_str = ""
    for idx, chunk in enumerate(chunks):
        context_str += f"Source Chunk {idx+1} (Source: {chunk['source']}, Section: {chunk['section']}, Lines: {chunk['lines']}):\n{chunk['text']}\n\n"
        
    system_prompt = (
        "You are an expert AI Factual Consistency Auditor. Your task is to perform a rigorous claim-by-claim "
        "audit of an Assistant's response against the provided Ground Truth Context Chunks.\n"
        "Instructions:\n"
        "1. Break down the Assistant's response into distinct factual sentences/claims.\n"
        "2. For each claim, determine its support status against the Ground Truth Context:\n"
        "   - 'supported': The claim is fully backed by the context.\n"
        "   - 'partially_supported': The claim is mostly backed, but adds unverified minor details or exaggerations.\n"
        "   - 'unsupported': The claim is not mentioned or cannot be verified from the context.\n"
        "   - 'contradicted': The claim directly conflicts with information in the context.\n"
        "3. For any claim that is NOT fully 'supported', identify the closest source match text and explain the issue.\n"
        "4. Output your analysis ONLY as a valid JSON object matching the schema below. Do not include any other text.\n\n"
        "JSON SCHEMA:\n"
        "{\n"
        "  \"claims\": [\n"
        "    {\n"
        "      \"claim\": \"the text of the sentence/claim from the response\",\n"
        "      \"status\": \"supported | partially_supported | unsupported | contradicted\",\n"
        "      \"closest_source_match\": \"the matching sentence or phrase from the Ground Truth Context, or 'None'\",\n"
        "      \"explanation\": \"one sentence explaining why the claim is unsupported/contradicted/partially supported, or 'Claim is fully supported'\"\n"
        "    }\n"
        "  ]\n"
        "}"
    )
    
    prompt = (
        f"Ground Truth Context Chunks:\n{context_str}\n"
        f"Assistant's Response:\n{answer}\n\n"
        f"Factual Audit JSON Response:"
    )
    
    # Defaults in case of parsing failures
    accuracy_score = 0.5
    hallucination_score = 0.5
    hallucination_details = []
    
    try:
        raw_judge_output = provider.generate(prompt, system_prompt=system_prompt).strip()
        cleaned_json = clean_json_string(raw_judge_output)
        
        # Parse JSON output from LLM
        audit_data = json.loads(cleaned_json)
        claims = audit_data.get("claims", [])
        
        if claims:
            total_claims = len(claims)
            unsupported_count = 0
            contradicted_count = 0
            partially_supported_count = 0
            supported_count = 0
            
            for c in claims:
                status = c.get("status", "supported").lower()
                claim_text = c.get("claim", "")
                
                # Check status and build hallucination details
                if status in ["unsupported", "contradicted", "partially_supported"]:
                    issue = "unsupported"
                    if status == "contradicted":
                        issue = "contradicted"
                        contradicted_count += 1
                    elif status == "partially_supported":
                        issue = "partially supported"
                        partially_supported_count += 1
                    else:
                        unsupported_count += 1
                        
                    hallucination_details.append({
                        "claim": claim_text,
                        "issue": issue,
                        "closest_source_match": c.get("closest_source_match", "None"),
                        "explanation": c.get("explanation", "")
                    })
                else:
                    supported_count += 1
                    
            # Calculate Scores
            # contradicted counts as full penalty (1.0)
            # unsupported counts as full penalty (1.0)
            # partially_supported counts as half penalty (0.5)
            penalty_points = contradicted_count + unsupported_count + (0.5 * partially_supported_count)
            hallucination_score = round(penalty_points / total_claims, 2)
            accuracy_score = round(1.0 - hallucination_score, 2)
            
            # Bound scores
            hallucination_score = max(0.0, min(1.0, hallucination_score))
            accuracy_score = max(0.0, min(1.0, accuracy_score))
            
            logger.info(f"Scoring completed. Accuracy: {accuracy_score}, Hallucination: {hallucination_score}, Issues flagged: {len(hallucination_details)}")
        else:
            logger.warning("Judge returned empty claims list. Defaulting scores.")
            
    except Exception as e:
        logger.error(f"Error during LLM-as-judge scoring: {e}. Raw output: {raw_judge_output if 'raw_judge_output' in locals() else 'None'}")
        # Default to a safe check: if there is an error, check if the answer contains any citations
        # if not, hallucination score might be slightly elevated.
        if len(state.get("citations", [])) > 0:
            accuracy_score = 0.8
            hallucination_score = 0.2
        else:
            accuracy_score = 0.5
            hallucination_score = 0.5
            
    return {
        "accuracy_score": accuracy_score,
        "hallucination_score": hallucination_score,
        "hallucination_details": hallucination_details
    }
