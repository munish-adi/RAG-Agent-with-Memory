import pytest
from typing import Optional
from app.graph.workflow import compiled_graph
from app.graph.state import AgentState
from app.core.config import settings

class MockRAGProvider:
    @property
    def provider_name(self) -> str:
        return "mock"

    def embed(self, texts: list[str]) -> list[list[float]]:
        return [[0.1] * 128 for _ in texts]

    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[list] = None) -> str:
        # Check which prompt we are serving
        if "Factual Audit JSON Response" in prompt:
            # Scorer judge response
            return """
            {
              "claims": [
                {
                  "claim": "GigaCorp shipping is free above fifty dollars.",
                  "status": "supported",
                  "closest_source_match": "Standard shipping is free for all orders with a subtotal of $50.00 or more.",
                  "explanation": "Claim is fully supported"
                }
              ]
            }
            """
        elif "User Question: Hi" in prompt or "User Question: hi" in prompt:
            return "Hello! How can I help you today?"
        else:
            # Generator response
            return "GigaCorp shipping is free above fifty dollars [Chunk 1]."

def test_workflow_execution(monkeypatch, tmp_path):
    # Mock settings directory and provider
    monkeypatch.setattr(settings, "MODEL_PROVIDER", "mock")
    monkeypatch.setattr(settings, "VECTOR_STORE_DIR", str(tmp_path / "vector"))
    
    mock_provider = MockRAGProvider()
    
    import app.storage.vector as vector_module
    import app.graph.nodes.retriever as retriever_module
    import app.graph.nodes.generator as generator_module
    import app.graph.nodes.scorer as scorer_module
    import app.providers as prov_module

    monkeypatch.setattr(vector_module, "get_provider", lambda: mock_provider)
    monkeypatch.setattr(retriever_module, "get_provider", lambda: mock_provider)
    monkeypatch.setattr(generator_module, "get_provider", lambda: mock_provider)
    monkeypatch.setattr(scorer_module, "get_provider", lambda: mock_provider)
    monkeypatch.setattr(prov_module, "get_provider", lambda: mock_provider)
    
    # Ingest document into temporary vector index
    from app.storage.vector import ingest_document
    faq_content = """# Shipping Policy
Standard shipping is free for all orders with a subtotal of $50.00 or more.
"""
    ingest_document(faq_content, "gigacorp_faq.md", session_id="test-session")
    
    # Initialize mock state
    initial_state = {
        "session_id": "test-session",
        "question": "is shipping free?",
        "history": [],
        "retrieved_chunks": [],
        "response": "",
        "citations": [],
        "accuracy_score": 0.0,
        "hallucination_score": 0.0,
        "hallucination_details": []
    }
    
    final_state = compiled_graph.invoke(initial_state)
    
    assert final_state["response"] == "GigaCorp shipping is free above fifty dollars [1]."
    assert len(final_state["citations"]) == 1
    assert final_state["citations"][0]["source"] == "gigacorp_faq.md"
    assert "lines" in final_state["citations"][0]
    assert final_state["accuracy_score"] == 1.0
    assert final_state["hallucination_score"] == 0.0
    assert len(final_state["hallucination_details"]) == 0


def test_workflow_greeting_with_weak_matches_uses_llm_only_response(monkeypatch):
    monkeypatch.setattr(settings, "MODEL_PROVIDER", "mock")

    mock_provider = MockRAGProvider()

    import app.graph.nodes.generator as generator_module

    monkeypatch.setattr(generator_module, "get_provider", lambda: mock_provider)

    initial_state = {
        "session_id": "test-session",
        "question": "Hi",
        "search_web": False,
        "history": [],
        "retrieved_chunks": [
            {
                "text": "# Test hello world",
                "score": 0.12,
                "source": "gigacorp_faq.md",
                "section": "Test",
                "lines": "1-1",
                "origin": "permanent",
            }
        ],
        "response": "",
        "citations": [],
        "accuracy_score": 0.0,
        "hallucination_score": 0.0,
        "hallucination_details": []
    }

    final_state = generator_module.generator_node(initial_state)

    assert final_state["response"].startswith("Hello! How can I help you today?")
    assert "generated directly by mock" in final_state["response"]
    assert len(final_state["citations"]) == 1
    assert final_state["citations"][0]["source"] == "mock (LLM-only)"

