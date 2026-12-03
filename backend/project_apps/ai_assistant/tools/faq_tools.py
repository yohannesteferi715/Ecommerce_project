"""
LangChain Knowledge Base Policy & FAQ Search Tool
=================================================
Independent LangChain StructuredTool adapter wrapping `PgVectorKnowledgeRetriever`
so the unified assistant (as well as dedicated FAQ workflows) can query active
Neon pgvector store policy chunks and return verified source metadata.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, ConfigDict, Field

from project_apps.ai_assistant.document_processing import sanitize_chunk_for_prompt
from project_apps.ai_assistant.retriever import build_knowledge_retriever


class PolicySearchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(
        ...,
        min_length=2,
        max_length=500,
        description="Search query describing the store policy, shipping, payment, return, warranty, or FAQ topic.",
    )
    category: str | None = Field(
        default=None,
        max_length=100,
        description="Optional policy category filter such as returns, shipping, payments, warranty, privacy, or general.",
    )


@dataclass
class PolicyToolExecutionRecorder:
    """Tracks sanitized retrieval tool execution summaries and verified Neon source citations."""

    executions: list[dict[str, Any]] = field(default_factory=list)
    sources_by_chunk: dict[str, dict[str, Any]] = field(default_factory=dict)

    def add_sources(self, docs) -> list[dict[str, Any]]:
        added: list[dict[str, Any]] = []
        for doc in docs:
            meta = doc.metadata or {}
            chunk_id = str(meta.get("chunk_id") or "")
            if not chunk_id:
                continue
            ref_num = len(self.sources_by_chunk) + 1
            if chunk_id in self.sources_by_chunk:
                added.append(self.sources_by_chunk[chunk_id])
                continue
            excerpt = doc.page_content[:260].strip()
            if len(doc.page_content) > 260:
                excerpt += "..."
            source_entry = {
                "ref_id": f"S{ref_num}",
                "document_id": str(meta.get("document_id", "")),
                "title": str(meta.get("document_title", "")),
                "section_identifier": str(meta.get("section_identifier", f"chunk-{meta.get('chunk_index', ref_num)}")),
                "chunk_id": chunk_id,
                "category": str(meta.get("category", "general")),
                "similarity": meta.get("similarity"),
                "excerpt": excerpt,
            }
            self.sources_by_chunk[chunk_id] = source_entry
            added.append(source_entry)
        return added

    def record(
        self,
        *,
        query: str,
        status: str,
        duration_ms: int,
        summary: str,
    ) -> None:
        self.executions.append(
            {
                "tool_name": "search_store_policies",
                "label": "Searching store policies & FAQs...",
                "arguments": {"query": query[:80]},
                "status": status,
                "duration_ms": duration_ms,
                "summary": summary[:200],
            }
        )

    def get_sources(self) -> list[dict[str, Any]]:
        return list(self.sources_by_chunk.values())


def build_faq_policy_tool(
    *,
    recorder: PolicyToolExecutionRecorder | None = None,
    embeddings_client: Any = None,
) -> StructuredTool:
    active_recorder = recorder if recorder is not None else PolicyToolExecutionRecorder()

    def run_policy_search(query: str, category: str | None = None) -> dict[str, Any]:
        t0 = time.monotonic()
        try:
            retriever = build_knowledge_retriever(
                category=category,
                embeddings_client=embeddings_client,
            )
            docs = retriever.invoke(query)
            duration_ms = int((time.monotonic() - t0) * 1000)
            if not docs:
                active_recorder.record(
                    query=query,
                    status="not_found",
                    duration_ms=duration_ms,
                    summary="No policy excerpts matched above similarity threshold.",
                )
                return {
                    "found": False,
                    "excerpts": [],
                    "message": "No relevant policy or FAQ documents were found for that topic.",
                }

            sources = active_recorder.add_sources(docs)
            excerpts = [
                {
                    "category": src["category"],
                    "text": sanitize_chunk_for_prompt(doc.page_content),
                }
                for src, doc in zip(sources, docs)
            ]
            active_recorder.record(
                query=query,
                status="success",
                duration_ms=duration_ms,
                summary=f"Retrieved {len(excerpts)} policy excerpt(s).",
            )
            return {
                "found": True,
                "count": len(excerpts),
                "excerpts": excerpts,
            }
        except Exception:
            duration_ms = int((time.monotonic() - t0) * 1000)
            active_recorder.record(
                query=query,
                status="error",
                duration_ms=duration_ms,
                summary="Policy lookup encountered a temporary error.",
            )
            return {
                "found": False,
                "excerpts": [],
                "error": "Unable to search store policy documents right now.",
            }

    return StructuredTool.from_function(
        func=run_policy_search,
        name="search_store_policies",
        description=(
            "Search YoShop's official store policies, FAQs, return rules, shipping timelines, "
            "warranty terms, and payment guides using vector semantic search."
        ),
        args_schema=PolicySearchInput,
    )
