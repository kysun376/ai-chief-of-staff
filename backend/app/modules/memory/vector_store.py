import chromadb
from chromadb.config import Settings as ChromaSettings
from app.config import get_settings

settings = get_settings()

COLLECTIONS = [
    "personal_operating_manual",
    "email_history",
    "meeting_transcripts",
    "signal_archive",
    "task_memory",
]

_client: chromadb.ClientAPI | None = None
_embedder = None


def _get_embedder():
    """Lazy-load sentence-transformers model (downloads ~90MB on first use)."""
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def get_chroma_client() -> chromadb.ClientAPI:
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(
            path=settings.chroma_persist_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        for name in COLLECTIONS:
            _client.get_or_create_collection(name)
    return _client


def embed(texts: list[str]) -> list[list[float]]:
    model = _get_embedder()
    return model.encode(texts, convert_to_numpy=True).tolist()


def upsert_documents(
    collection_name: str,
    documents: list[str],
    metadatas: list[dict],
    ids: list[str],
):
    client = get_chroma_client()
    col = client.get_collection(collection_name)
    embeddings = embed(documents)
    col.upsert(documents=documents, embeddings=embeddings, metadatas=metadatas, ids=ids)


def query_collection(
    collection_name: str,
    query: str,
    user_id: str,
    n_results: int = 5,
) -> list[str]:
    client = get_chroma_client()
    col = client.get_collection(collection_name)
    q_embedding = embed([query])[0]
    results = col.query(
        query_embeddings=[q_embedding],
        n_results=n_results,
        where={"user_id": user_id},
    )
    docs = results.get("documents", [[]])[0]
    return docs


def get_personal_context(user_id: str, query: str, n_results: int = 5) -> str:
    docs = query_collection("personal_operating_manual", query, user_id, n_results)
    return "\n\n".join(docs) if docs else ""


def delete_by_metadata(collection_name: str, user_id: str, extra_filter: dict | None = None):
    client = get_chroma_client()
    col = client.get_collection(collection_name)
    where = {"user_id": user_id}
    if extra_filter:
        where.update(extra_filter)
    results = col.get(where=where)
    if results["ids"]:
        col.delete(ids=results["ids"])
