# GigaCorp Customer Support RAG Agent

A production-ready customer support chatbot for **GigaCorp** featuring a local knowledge base (RAG), persistent and temporary session options, and real-time **Factual Consistency Auditing** (LLM-as-judge scoring). It allows recruiters and developers to test, verify, and inspect sources, accuracy metrics, and hallucination checks in a high-fidelity visual dashboard.

![GigaCorp Dashboard UI Placeholder](docs/dashboard_placeholder.png)

---

## 1. System Architecture

The application is structured as a decoupled three-tier system: React Frontend, FastAPI Backend, and a LangGraph Orchestration Layer to manage conversation flow.

### Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (React / Vite)"]
        UI[Chat UI Dashboard]
        Upload[Document Upload Modal]
        Scores[Accuracy / Hallucination Panels]
    end

    subgraph API["Backend API (FastAPI)"]
        Chat[/POST /api/chat/]
        Ingest[/POST /api/documents/]
        Session[/POST /api/sessions/]
    end

    subgraph Orchestration["LangGraph Orchestration Layer"]
        Router[Query Context Rewriter]
        Retriever[Retriever Node]
        Generator[Generation Node]
        Scorer[LLM-as-Judge Scoring Node]
    end

    subgraph Models["Model Providers (Pluggable)"]
        OpenAI[OpenAI API Client]
        Anthropic[Anthropic API Client]
        Ollama[Ollama Local REST client]
        HF[Hugging Face Inference API / Pipeline]
    end

    subgraph Storage["Storage Layer"]
        VectorDB[(Vector Store: FAISS)]
        RelDB[(SQLite: chats, sessions, history)]
        TempStore[(In-Memory FAISS: Temp Vector Index)]
    end

    UI --> Chat
    Upload --> Ingest
    Chat --> Router
    Router --> Retriever
    Retriever --> VectorDB
    Retriever --> TempStore
    Retriever --> Generator
    Generator --> Models
    Generator --> Scorer
    Scorer --> Chat
    Session --> RelDB
    Ingest --> TempStore
    Ingest --> VectorDB
    Ingest --> RelDB
```

### Flow Walkthrough

1. **User Action:** The user starts a session, toggles its type (Permanent vs. Temporary), and submits a chat request.
2. **Context Resolution:** The backend session manager retrieves past dialogue turns from SQLite. The **Query Context Rewriter** node uses the selected LLM to resolve pronouns (e.g. converting "how do I return it?" to "how do I return a GigaCorp product?").
3. **Retrieval:** The **Retriever** node queries the corresponding vector database. It searches both the session-specific temporary index (in-memory) and the global GigaCorp FAQ base (FAISS stored on disk).
4. **Generation:** The **Generator** node receives the top `k` chunks and issues an instruction-tuned prompt. The model writes a response adding inline `[Chunk X]` citation tags to mark claims.
5. **Auditing (LLM-as-Judge):** The **Scorer** node breaks down the generated answer claim-by-claim, audits it against the retrieved text, and returns an **Accuracy Score** and a **Hallucination Score** with detailed claim-level audit explanations.
6. **Delivery:** The backend maps `[Chunk X]` inline citation tokens to precise line numbers, writes the message and scores to SQLite, and returns a structured JSON payload to the React frontend.

---

## 2. Quickstart Guide

Get the project running locally in under 10 minutes.

### Prerequisites
- Python 3.10+
- Node.js 18+ & npm
- [Ollama](https://ollama.com/) (recommended for local open-source models)

### Step 1: Clone the Repository
```bash
git clone <repository-url>
cd gigacorp-rag-agent
```

### Step 2: Set Up the Backend
1. Create a virtual environment and activate it:
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Set up environment variables:
   ```bash
   cp ../.env.example .env
   ```
4. Run the FastAPI backend:
   ```bash
   python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   *Note: On startup, the backend automatically ingests `backend/data/gigacorp_faq.md` into the local FAISS index.*

### Step 3: Set Up the Frontend
1. Open a new terminal window:
   ```bash
   cd frontend
   npm install
   ```
2. Run the Vite development server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

---

## 3. Environment Variables Reference

Define all variables inside `backend/.env`.

| Variable Name | Purpose | Providers | Required / Optional | Default Value |
| :--- | :--- | :--- | :--- | :--- |
| `MODEL_PROVIDER` | Decides which model orchestrates agents (`ollama`, `openai`, `anthropic`, `huggingface`) | All | **Required** | `ollama` |
| `OLLAMA_BASE_URL` | Endpoint url for the local Ollama instance | Ollama | Optional (Local) | `http://localhost:11434` |
| `OLLAMA_MODEL` | LLM used for text generation & auditing | Ollama | Optional (Local) | `llama3` |
| `OLLAMA_EMBED_MODEL` | Model used to generate embeddings | Ollama | Optional (Local) | `nomic-embed-text` |
| `OPENAI_API_KEY` | Authentication key for OpenAI cloud APIs | OpenAI | Required for OpenAI | *None* |
| `OPENAI_MODEL` | Target GPT model version | OpenAI | Optional | `gpt-4o-mini` |
| `ANTHROPIC_API_KEY` | Authentication key for Anthropic APIs | Anthropic | Required for Anthropic | *None* |
| `ANTHROPIC_MODEL` | Target Claude model version | Anthropic | Optional | `claude-3-5-sonnet-20240620` |
| `HF_API_KEY` | Authentication token for Inference APIs | HuggingFace | Optional | *None* |
| `HF_MODEL` | Target Hugging Face Instruct model | HuggingFace | Required if local weights offline | `meta-llama/Meta-Llama-3-8B-Instruct` |
| `DATABASE_URL` | Connection string for DB | SQLite/Postgres | Optional | `sqlite:///./gigacorp_rag.db` |
| `VECTOR_STORE_DIR` | Directory to save FAISS files | FAISS | Optional | `./data/vector_store` |
| `PERSISTENT_STORAGE_DISABLED` | Toggle to disable persistent saving on ephemeral servers | All | Optional | `false` |

---

## 4. API Key Configuration Walkthrough

### Using OpenAI (gpt-4o-mini)
1. Go to [platform.openai.com](https://platform.openai.com/) and log in.
2. Navigate to **API Keys** in the sidebar.
3. Click **Create new secret key**, name it `GigaCorp RAG`, and click Create.
4. Copy the key and paste it into `backend/.env`:
   ```env
   MODEL_PROVIDER=openai
   OPENAI_API_KEY=sk-proj-YOUR_API_KEY_HERE
   ```
5. Restart your FastAPI backend server.

### Using Anthropic (Claude-3.5-Sonnet)
1. Go to [console.anthropic.com](https://console.anthropic.com/) and log in.
2. Select the **API Keys** tab.
3. Click **Create Key**, copy the secret key.
4. Paste it into `backend/.env`:
   ```env
   MODEL_PROVIDER=anthropic
   ANTHROPIC_API_KEY=sk-ant-YOUR_API_KEY_HERE
   ```
5. Restart your FastAPI backend server.

### Using Hugging Face (Inference Endpoint)
1. Go to [huggingface.co](https://huggingface.co/) and navigate to **Settings** -> **Access Tokens**.
2. Click **New token**, choose role **Read**, and copy the token value.
3. Paste it into `backend/.env`:
   ```env
   MODEL_PROVIDER=huggingface
   HF_API_KEY=hf_YOUR_TOKEN_HERE
   ```
4. Restart your FastAPI backend server.

---

## 5. Switching Model Providers

Switching models requires **zero code changes**:

1. Open `backend/.env`.
2. Edit `MODEL_PROVIDER` to your choice: `openai`, `anthropic`, `ollama`, or `huggingface`.
3. If using local Ollama, ensure Ollama is running and you have pulled the required models:
   ```bash
   ollama pull llama3
   ollama pull nomic-embed-text
   ```
4. Restart the FastAPI server. The startup handler automatically hooks into the selected model provider for text generation, embeddings, and judge evaluation.

---

## 6. Running with Docker

Orchestrate the entire application with one command.

```bash
docker-compose up --build
```
- Access the frontend dashboard at `http://localhost:3000`.
- Access FastAPI swagger documentation at `http://localhost:8000/docs`.

---

## 7. Deployment Instructions

### Ephemeral Cloud Hosting (e.g. Render Free Tier)
1. Set up two separate services on Render:
   - **Backend:** A Web Service from your repository subdirectory `/backend`. Configure start command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
   - **Frontend:** A Static Site pointing to your `/frontend` directory, setting build command to `npm install && npm run build` and publish directory to `dist`.
2. Set Environment Variables on Backend Render:
   - `MODEL_PROVIDER=openai` (or `huggingface`)
   - `OPENAI_API_KEY=...`
   - `PERSISTENT_STORAGE_DISABLED=true` (Disables permanent database/vector writing).
3. Set Environment Variable on Frontend Render:
   - `VITE_API_BASE_URL=https://your-render-backend-url.onrender.com/api`

> [!WARNING]
> Because Render free tier services run on ephemeral, non-persistent filesystems, any files stored inside the containers are destroyed on spin-down. Setting `PERSISTENT_STORAGE_DISABLED=true` forces the API to reject permanent document uploads with a user-friendly error message, ensuring users are directed to "temporary session mode" which keeps files safely in-memory for the duration of the chat session.

---

## 8. Running the Test Suite

We use `pytest` for automated test suites. Run tests from the `backend/` directory:

```bash
cd backend
PYTHONPATH=.. .venv/bin/pytest tests/
```

---

## 9. Scalability & Production Readiness

Transitioning the demo to a production-grade system requires:
1. **SQLite to Postgres:** Swap connection strings in SQLAlchemy. Change `DATABASE_URL` in environment from `sqlite:///...` to `postgresql://user:pass@host:port/dbname`. No schema or model code rewrites are required since the app employs declarative ORM models.
2. **FAISS to Cloud Vector Database:** Replace local FAISS indexes with standard vector providers like **Pinecone**, **Qdrant**, or **Chroma Server** by swapping out the initialization calls in `backend/app/storage/vector.py` for cloud-hosted indices.
3. **Stateless Horizontal Scaling:** The FastAPI app is stateless except for the in-memory temporary vector store dictionaries (`temp_vector_stores` registry). To scale horizontally, externalize these ephemeral stores to a shared cluster such as **Redis** or database collection namespaces, allowing multiple FastAPI nodes to access the same temporary session databases.
4. **Rate Limiting & Cost Management:** Deploy standard token counters (using `tiktoken`) on LLM gateway endpoints, and set up API rate limits via FastAPI middlewares or Nginx reverse proxies to throttle commercial model usage.
