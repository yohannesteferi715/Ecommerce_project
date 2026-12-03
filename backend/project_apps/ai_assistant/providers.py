"""
AI Provider Abstraction (Gemini + LangChain)
============================================
Centralizes ChatGoogleGenerativeAI and GoogleGenerativeAIEmbeddings configuration
using environment-driven Django settings, strict timeouts, error classification,
and safe message extraction without leaking secrets.
"""

from __future__ import annotations

import logging
import math
from typing import Any

from django.conf import settings

from project_apps.ai_assistant.exceptions import (
    AIProviderError,
    AIProviderQuotaError,
    AIProviderTimeoutError,
    MalformedModelResponseError,
)

logger = logging.getLogger(__name__)


def classify_provider_exception(exc: Exception) -> AIProviderError:
    """Normalize upstream Gemini / HTTP exceptions into domain-safe provider errors."""
    if isinstance(exc, AIProviderError):
        return exc

    msg = str(exc or "").lower()
    exc_name = type(exc).__name__.lower()

    if (
        "timeout" in msg
        or "timed out" in msg
        or "deadline" in msg
        or "timeout" in exc_name
    ):
        return AIProviderTimeoutError(
            "The AI assistant took too long to respond. Please try again."
        )

    if (
        "429" in msg
        or "quota" in msg
        or "resource_exhausted" in msg
        or "resourceexhausted" in exc_name
        or "rate limit" in msg
    ):
        return AIProviderQuotaError(
            "The AI service is currently at capacity. Please retry shortly."
        )

    if (
        "api_key_invalid" in msg
        or "api key not valid" in msg
        or "invalid_argument" in msg
    ):
        logger.error("Gemini API key was rejected as invalid. Check GEMINI_API_KEY in .env.")
        return AIProviderError(
            "The AI service credentials need attention (invalid Gemini API key configured on the server)."
        )

    return AIProviderError(
        "Unable to reach the AI assistant service right now. Please try again later."
    )


def is_valid_gemini_key_format(api_key: str) -> bool:
    cleaned = (api_key or "").strip().strip('"').strip("'")
    return (cleaned.startswith("AIza") or cleaned.startswith("AQ.")) and len(cleaned) >= 25


def get_gemini_api_key() -> str:
    api_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip().strip('"').strip("'")
    if not api_key:
        raise AIProviderError("Gemini API credentials are not configured.")
    return api_key


def get_chat_model(*, temperature: float = 0.2, timeout: int | None = None):
    """Build a configured LangChain ChatGoogleGenerativeAI instance."""
    from langchain_google_genai import ChatGoogleGenerativeAI

    api_key = get_gemini_api_key()
    model_name = getattr(settings, "GEMINI_LLM_MODEL", "gemini-3.5-flash-lite")
    req_timeout = int(
        timeout if timeout is not None else getattr(settings, "AI_REQUEST_TIMEOUT", 30)
    )

    kwargs: dict[str, Any] = {
        "model": model_name,
        "api_key": api_key,
        "request_timeout": req_timeout,
        "retries": 1,
    }
    if not str(model_name).lower().startswith("gemini-3.5"):
        kwargs["temperature"] = temperature

    return ChatGoogleGenerativeAI(**kwargs)


def get_embedding_model():
    """Build a configured LangChain GoogleGenerativeAIEmbeddings instance."""
    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    api_key = get_gemini_api_key()
    model_name = getattr(settings, "GEMINI_EMBEDDING_MODEL", "gemini-embedding-2")
    target_dim = int(getattr(settings, "GEMINI_EMBEDDING_DIMENSION", 768) or 768)
    return GoogleGenerativeAIEmbeddings(
        model=model_name,
        api_key=api_key,
        output_dimensionality=target_dim,
    )


def _normalize_vector_length(vector: list[float], target_dim: int) -> list[float]:
    """Ensure embedding dimensionality matches Neon pgvector column dimension and normalize L2 norm."""
    if not isinstance(vector, list) or not vector:
        raise MalformedModelResponseError("Embedding provider returned an empty vector.")

    vec = [float(x) for x in vector]
    if len(vec) != target_dim:
        raise MalformedModelResponseError(
            f"Unexpected embedding dimension {len(vec)}; expected {target_dim}."
        )

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


EMBED_BATCH_SIZE = 64


def embed_texts(
    texts: list[str],
    *,
    embeddings_client: Any = None,
    task_type: str = "RETRIEVAL_DOCUMENT",
) -> list[list[float]]:
    """Generate normalized embeddings for a list of strings via LangChain Gemini embeddings."""
    if not texts:
        return []

    client = embeddings_client or get_embedding_model()
    target_dim = int(getattr(settings, "GEMINI_EMBEDDING_DIMENSION", 768) or 768)

    vectors: list[list[float]] = []
    try:
        for start in range(0, len(texts), EMBED_BATCH_SIZE):
            batch = texts[start : start + EMBED_BATCH_SIZE]
            try:
                batch_vectors = client.embed_documents(
                    batch,
                    task_type=task_type,
                    output_dimensionality=target_dim,
                )
            except TypeError:
                # Support simpler signatures or mock objects cleanly
                try:
                    batch_vectors = client.embed_documents(
                        batch,
                        output_dimensionality=target_dim,
                    )
                except TypeError:
                    batch_vectors = client.embed_documents(batch)

            if not isinstance(batch_vectors, list) or len(batch_vectors) != len(batch):
                raise MalformedModelResponseError(
                    "Embedding provider returned an unexpected number of vectors."
                )
            vectors.extend(batch_vectors)
    except AIProviderError:
        raise
    except Exception as exc:
        logger.warning("Embedding generation failed (%s)", type(exc).__name__)
        raise classify_provider_exception(exc) from exc

    return [_normalize_vector_length(v, target_dim) for v in vectors]


def embed_query(query_text: str, *, embeddings_client: Any = None) -> list[float]:
    """Generate normalized query embedding for pgvector cosine similarity search."""
    cleaned = (query_text or "").strip()
    if not cleaned:
        raise AIProviderError("Query text cannot be empty for embedding generation.")

    client = embeddings_client or get_embedding_model()
    target_dim = int(getattr(settings, "GEMINI_EMBEDDING_DIMENSION", 768) or 768)

    try:
        try:
            vec = client.embed_query(
                cleaned,
                task_type="RETRIEVAL_QUERY",
                output_dimensionality=target_dim,
            )
        except TypeError:
            try:
                vec = client.embed_query(
                    cleaned,
                    output_dimensionality=target_dim,
                )
            except TypeError:
                vec = client.embed_query(cleaned)
    except Exception as exc:
        logger.warning("Query embedding failed (%s)", type(exc).__name__)
        raise classify_provider_exception(exc) from exc

    return _normalize_vector_length(vec, target_dim)


def extract_text_from_ai_message(message: Any) -> str:
    """
    Safely extract plain text from a LangChain AIMessage or raw string.
    Handles structured Gemini content block lists and rejects malformed payloads.
    """
    if message is None:
        raise MalformedModelResponseError("Model returned an empty response.")

    if isinstance(message, str):
        text = message.strip()
        if not text:
            raise MalformedModelResponseError("Model returned blank text.")
        return text

    content = getattr(message, "content", None)
    if isinstance(content, str):
        text = content.strip()
        if not text:
            raise MalformedModelResponseError("Model returned blank text content.")
        return text

    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str) and item.strip():
                parts.append(item.strip())
            elif isinstance(item, dict) and item.get("type") == "text":
                val = str(item.get("text") or "").strip()
                if val:
                    parts.append(val)
        joined = "\n".join(parts).strip()
        if not joined:
            raise MalformedModelResponseError("Model returned empty structured content.")
        return joined

    raise MalformedModelResponseError(
        f"Unsupported model response type: {type(message).__name__}"
    )


def verify_gemini_connection() -> dict[str, Any]:
    """
    Perform a minimal live check against Gemini chat & embedding endpoints.
    Never returns or logs secrets.
    """
    api_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip().strip('"').strip("'")
    key_format_valid = is_valid_gemini_key_format(api_key)
    result: dict[str, Any] = {
        "configured": bool(api_key),
        "key_format_valid": key_format_valid,
        "llm_model": getattr(settings, "GEMINI_LLM_MODEL", "gemini-3.5-flash-lite"),
        "embedding_model": getattr(settings, "GEMINI_EMBEDDING_MODEL", "gemini-embedding-2"),
        "embedding_dimension": int(getattr(settings, "GEMINI_EMBEDDING_DIMENSION", 768) or 768),
        "llm_connected": False,
        "embedding_connected": False,
        "error": None,
    }
    if not api_key:
        result["error"] = "GEMINI_API_KEY is not set."
        return result

    try:
        llm = get_chat_model(temperature=0.0, timeout=15)
        reply = llm.invoke("Reply with the single word OK.")
        _ = extract_text_from_ai_message(reply)
        result["llm_connected"] = True
    except Exception as exc:
        result["error"] = str(classify_provider_exception(exc))
        return result

    try:
        vec = embed_query("store return policy health check")
        result["embedding_connected"] = len(vec) == result["embedding_dimension"]
    except Exception as exc:
        result["error"] = str(classify_provider_exception(exc))

    return result
