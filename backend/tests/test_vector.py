import pytest
from app.storage.vector import parse_and_chunk_markdown, ProviderEmbeddings
from langchain_core.documents import Document

class MockProvider:
    @property
    def provider_name(self) -> str:
        return "mock"

    def embed(self, texts: list[str]) -> list[list[float]]:
        # Return 128-dimensional mock embeddings
        return [[0.1] * 128 for _ in texts]

def test_parse_and_chunk_markdown():
    markdown_text = """# Section A
This is line 2 of Section A.
This is line 3 of Section A.

## Section B
1. Item 1 of Section B [Line 7]
2. Item 2 of Section B [Line 8]
"""
    documents = parse_and_chunk_markdown(markdown_text, "test.md")
    
    assert len(documents) >= 2
    # First chunk should belong to Section A
    assert documents[0].metadata["section"] == "Section A"
    assert documents[0].metadata["source"] == "test.md"
    assert "Section A" in documents[0].page_content or "line 2" in documents[0].page_content
    
    # Check that lines count is correct
    lines_meta = documents[0].metadata["lines"]
    assert "-" in lines_meta

def test_provider_embeddings():
    provider = MockProvider()
    wrapper = ProviderEmbeddings(provider)
    
    docs_emb = wrapper.embed_documents(["hello", "world"])
    assert len(docs_emb) == 2
    assert len(docs_emb[0]) == 128
    
    query_emb = wrapper.embed_query("hello")
    assert len(query_emb) == 128
    assert query_emb[0] == 0.1
