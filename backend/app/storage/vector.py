import os
import re
from functools import lru_cache
from typing import List, Dict, Any, Optional
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from app.providers import get_provider
from app.core.config import settings

class ProviderEmbeddings(Embeddings):
    def __init__(self, provider):
        self.provider = provider

    @staticmethod
    def _local_embed(texts: List[str]) -> List[List[float]]:
        model = get_local_embedding_model()
        embeddings = model.encode(texts)
        return [embedding.tolist() for embedding in embeddings]

    @staticmethod
    def _validate_embeddings(texts: List[str], embeddings: Any) -> List[List[float]]:
        if not isinstance(embeddings, list):
            raise ValueError("Embedding provider returned an invalid response shape.")
        if len(embeddings) != len(texts):
            raise ValueError("Embedding provider returned the wrong number of vectors.")

        normalized: List[List[float]] = []
        for embedding in embeddings:
            if not isinstance(embedding, list):
                raise ValueError("Embedding provider returned a non-vector embedding.")
            normalized.append([float(value) for value in embedding])

        return normalized

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        try:
            embeddings = self.provider.embed(texts)
            return self._validate_embeddings(texts, embeddings)
        except Exception:
            return self._local_embed(texts)

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


@lru_cache(maxsize=1)
def get_local_embedding_model():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer("all-MiniLM-L6-v2")

# Global in-memory registry for temporary vector indexes
# Mapping: session_id -> FAISS index
temp_vector_stores: Dict[str, FAISS] = {}

# Keep track of permanent index in memory or reload it
permanent_vector_store: Optional[FAISS] = None

def get_embeddings_wrapper():
    provider = get_provider()
    return ProviderEmbeddings(provider)

def parse_and_chunk_markdown(content: str, filename: str) -> List[Document]:
    """
    Parses markdown content, extracts sections based on headers,
    and returns a list of Document objects with precise line-number metadata.
    """
    lines = content.splitlines()
    chunks = []
    
    current_section = "General"
    current_section_line_start = 1
    
    # Simple chunking strategy: split by headings, and within headings split by paragraphs or numbered items
    # keeping track of exact lines.
    
    chunk_buffer = []
    chunk_start_line = 1
    
    for idx, line in enumerate(lines):
        line_num = idx + 1
        
        # Check if line is a header
        header_match = re.match(r'^(#{1,6})\s+(.*)$', line)
        if header_match:
            # Save existing chunk buffer before switching sections
            if chunk_buffer:
                chunk_text = "\n".join(chunk_buffer).strip()
                if chunk_text:
                    chunks.append(Document(
                        page_content=chunk_text,
                        metadata={
                            "source": filename,
                            "section": current_section,
                            "lines": f"{chunk_start_line}-{line_num-1}"
                        }
                    ))
                chunk_buffer = []
            
            # Update section information
            current_section = header_match.group(2).strip()
            current_section_line_start = line_num
            chunk_start_line = line_num
            chunk_buffer.append(line)
        else:
            # If line is blank and we have a paragraph accumulated, or if we exceed 10 lines, split
            if line.strip() == "" and len(chunk_buffer) >= 4:
                chunk_text = "\n".join(chunk_buffer).strip()
                if chunk_text:
                    chunks.append(Document(
                        page_content=chunk_text,
                        metadata={
                            "source": filename,
                            "section": current_section,
                            "lines": f"{chunk_start_line}-{line_num}"
                        }
                    ))
                chunk_buffer = []
                chunk_start_line = line_num + 1
            else:
                if not chunk_buffer:
                    chunk_start_line = line_num
                chunk_buffer.append(line)
                
                # Enforce a maximum chunk size of ~10 lines to keep citations narrow
                if len(chunk_buffer) >= 10:
                    chunk_text = "\n".join(chunk_buffer).strip()
                    if chunk_text:
                        chunks.append(Document(
                            page_content=chunk_text,
                            metadata={
                                "source": filename,
                                "section": current_section,
                                "lines": f"{chunk_start_line}-{line_num}"
                            }
                        ))
                    chunk_buffer = []
                    chunk_start_line = line_num + 1

    # Add trailing chunk
    if chunk_buffer:
        chunk_text = "\n".join(chunk_buffer).strip()
        if chunk_text:
            chunks.append(Document(
                page_content=chunk_text,
                metadata={
                    "source": filename,
                    "section": current_section,
                    "lines": f"{chunk_start_line}-{len(lines)}"
                }
            ))
            
    return chunks

def ingest_document(content: str, filename: str, session_id: Optional[str] = None, document_id: Optional[str] = None) -> List[Document]:
    """
    Ingests, chunks, and indexes a document.
    If session_id is provided, index into temporary session store, else into permanent store.
    """
    global permanent_vector_store
    
    # 1. Chunk document
    documents = parse_and_chunk_markdown(content, filename)
    if not documents:
        return []

    documents = [
        Document(
            page_content=document.page_content,
            metadata={
                **document.metadata,
                "document_id": document_id,
                "session_id": session_id,
            },
        )
        for document in documents
    ]
        
    embeddings = get_embeddings_wrapper()
    
    # 2. Index documents
    if session_id:
        # Temporary/Session-Only Mode
        if session_id in temp_vector_stores:
            temp_vector_stores[session_id].add_documents(documents)
        else:
            temp_vector_stores[session_id] = FAISS.from_documents(documents, embeddings)
    else:
        # Permanent Mode
        os.makedirs(settings.VECTOR_STORE_DIR, exist_ok=True)
        path = os.path.join(settings.VECTOR_STORE_DIR, "permanent_faiss")
        
        if permanent_vector_store is not None:
            permanent_vector_store.add_documents(documents)
            permanent_vector_store.save_local(path)
        else:
            if os.path.exists(path):
                # Load existing and merge
                try:
                    permanent_vector_store = FAISS.load_local(path, embeddings, allow_dangerous_deserialization=True)
                    permanent_vector_store.add_documents(documents)
                except Exception:
                    # If corrupt or model changed, overwrite
                    permanent_vector_store = FAISS.from_documents(documents, embeddings)
            else:
                permanent_vector_store = FAISS.from_documents(documents, embeddings)
            
            permanent_vector_store.save_local(path)
            
    return documents

def retrieve_context(query: str, session_id: Optional[str] = None, k: int = 4, document_ids: Optional[List[str]] = None, document_names: Optional[List[str]] = None) -> List[Dict[str, Any]]:
    """
    Retrieves relevant chunks from either the session index, the permanent index, or both.
    """
    global permanent_vector_store
    embeddings = get_embeddings_wrapper()
    
    retrieved_docs = []
    candidate_limit = max(k * 6, 20)
    allowed_document_ids = set(document_ids or [])
    allowed_document_names = {name.lower() for name in (document_names or [])}

    def allowed_document(doc: Document) -> bool:
        if not allowed_document_ids:
            if not allowed_document_names:
                return True
        doc_id = doc.metadata.get("document_id")
        source_name = str(doc.metadata.get("source", "")).lower()
        if doc_id and doc_id in allowed_document_ids:
            return True
        if source_name and source_name in allowed_document_names:
            return True
        return not allowed_document_ids and not allowed_document_names
    
    # 1. Query temporary store if session_id is active
    if session_id and session_id in temp_vector_stores:
        temp_store = temp_vector_stores[session_id]
        results = temp_store.similarity_search_with_relevance_scores(query, k=candidate_limit)
        for doc, score in results:
            if allowed_document(doc):
                retrieved_docs.append((doc, score, "temporary"))
            
    # 2. Query permanent store
    path = os.path.join(settings.VECTOR_STORE_DIR, "permanent_faiss")
    if permanent_vector_store is None and os.path.exists(path):
        try:
            permanent_vector_store = FAISS.load_local(path, embeddings, allow_dangerous_deserialization=True)
        except Exception:
            pass
            
    if permanent_vector_store is not None:
        results = permanent_vector_store.similarity_search_with_relevance_scores(query, k=candidate_limit)
        for doc, score in results:
            if allowed_document(doc):
                retrieved_docs.append((doc, score, "permanent"))
            
    # 3. Sort retrieved chunks by relevance score and return top k
    # Some providers don't bound scores between 0 and 1, but we sort descending
    retrieved_docs.sort(key=lambda x: x[1], reverse=True)
    
    formatted_results = []
    seen_content = set()
    
    for doc, score, origin in retrieved_docs:
        # Deduplicate identical chunks
        if doc.page_content in seen_content:
            continue
        seen_content.add(doc.page_content)
        
        formatted_results.append({
            "text": doc.page_content,
            "score": float(score),
            "source": doc.metadata.get("source", "unknown"),
            "section": doc.metadata.get("section", "unknown"),
            "lines": doc.metadata.get("lines", "unknown"),
            "origin": origin,
            "document_id": doc.metadata.get("document_id"),
        })
        
        if len(formatted_results) >= k:
            break
            
    return formatted_results

def clear_temporary_session(session_id: str):
    """Discards the temporary session index from memory."""
    if session_id in temp_vector_stores:
        del temp_vector_stores[session_id]
