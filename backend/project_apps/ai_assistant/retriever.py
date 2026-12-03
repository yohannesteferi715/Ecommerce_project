"""
LangChain pgvector Semantic Retriever
=====================================
Retrieves active, ready KnowledgeDocument chunks via Neon pgvector CosineDistance,
applies configurable retrieval limits and similarity thresholds, supports metadata
filtering, and never pads results with low-similarity chunks.
"""

from __future__ import annotations

from typing import Any

from django.conf import settings
from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain_core.documents import Document
from langchain_core.retrievers import BaseRetriever
from pgvector.django import CosineDistance
from pydantic import Field

from project_apps.ai_assistant.models import DocumentChunk, KnowledgeDocument
from project_apps.ai_assistant.providers import embed_query


class PgVectorKnowledgeRetriever(BaseRetriever):
    """LangChain retriever backed by Neon PostgreSQL pgvector similarity search."""

    k: int = Field(default=5)
    similarity_threshold: float = Field(default=0.55)
    category: str | None = Field(default=None)
    document_type: str | None = Field(default=None)
    document_id: str | None = Field(default=None)
    embeddings_client: Any = Field(default=None, exclude=True)

    model_config = {"arbitrary_types_allowed": True}

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun | None = None,
    ) -> list[Document]:
        query_vector = embed_query(query, embeddings_client=self.embeddings_client)

        qs = (
            DocumentChunk.objects.select_related("document")
            .filter(
                document__is_active=True,
                document__processing_status=KnowledgeDocument.ProcessingStatus.READY,
            )
        )

        if self.category:
            qs = qs.filter(category__iexact=self.category.strip())
        if self.document_type:
            qs = qs.filter(document__document_type=self.document_type.strip())
        if self.document_id:
            qs = qs.filter(document_id=self.document_id)

        limit = max(1, min(int(self.k or 5), 25))
        candidates = list(
            qs.annotate(distance=CosineDistance("embedding", query_vector))
            .order_by("distance")[:limit]
        )

        relevant_docs: list[Document] = []
        threshold = float(self.similarity_threshold)
        for chunk in candidates:
            similarity = 1.0 - float(chunk.distance)
            if similarity < threshold:
                continue
            relevant_docs.append(
                Document(
                    page_content=chunk.content,
                    metadata={
                        "chunk_id": str(chunk.id),
                        "chunk_index": chunk.chunk_index,
                        "section_identifier": chunk.section_identifier or f"chunk-{chunk.chunk_index}",
                        "document_id": str(chunk.document_id),
                        "document_title": chunk.document.title,
                        "document_type": chunk.document.document_type,
                        "category": chunk.category,
                        "similarity": round(similarity, 4),
                    },
                )
            )

        return relevant_docs


def build_knowledge_retriever(
    *,
    k: int | None = None,
    similarity_threshold: float | None = None,
    category: str | None = None,
    document_type: str | None = None,
    document_id: str | None = None,
    embeddings_client: Any = None,
) -> PgVectorKnowledgeRetriever:
    resolved_k = int(k if k is not None else getattr(settings, "AI_RETRIEVAL_LIMIT", 5))
    resolved_threshold = float(
        similarity_threshold
        if similarity_threshold is not None
        else getattr(settings, "AI_SIMILARITY_THRESHOLD", 0.55)
    )
    return PgVectorKnowledgeRetriever(
        k=resolved_k,
        similarity_threshold=resolved_threshold,
        category=category,
        document_type=document_type,
        document_id=document_id,
        embeddings_client=embeddings_client,
    )
