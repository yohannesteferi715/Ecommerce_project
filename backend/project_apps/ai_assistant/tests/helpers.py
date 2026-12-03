"""Deterministic mock Gemini LLM and embedding helpers for offline AI tests."""

from __future__ import annotations

import math
from typing import Any

from langchain_core.messages import AIMessage


def make_topic_vector(text: str, dim: int = 768) -> list[float]:
    """
    Create a deterministic 768-d unit vector with high cosine similarity for shared
    domain topics (returns, laptops, shipping, payment, conflict) and low similarity otherwise.
    """
    vec = [0.0] * dim
    lower = (text or "").lower()

    topic_buckets = {
        0: ("return", "refund", "exchange", "days", "window"),
        1: ("laptop", "computer", "electronics", "restocking"),
        2: ("shipping", "delivery", "express", "regional", "carrier"),
        3: ("payment", "chapa", "telebirr", "cbe", "checkout"),
        4: ("warranty", "guarantee", "repair", "defect"),
    }

    matched = False
    for axis, keywords in topic_buckets.items():
        score = sum(1.0 for kw in keywords if kw in lower)
        if score > 0:
            vec[axis] = score
            matched = True

    if not matched:
        # Orthogonal bucket far from policy buckets so similarity falls below threshold
        vec[dim - 1] = 1.0

    # Small secondary bump if both laptop & return appear
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


class DeterministicEmbeddings:
    """Mock GoogleGenerativeAIEmbeddings returning deterministic unit vectors."""

    def __init__(self, dim: int = 768, fail_with: Exception | None = None):
        self.dim = dim
        self.fail_with = fail_with
        self.calls: list[str] = []

    def embed_documents(self, texts: list[str], **kwargs) -> list[list[float]]:
        if self.fail_with:
            raise self.fail_with
        self.calls.extend(texts)
        return [make_topic_vector(t, self.dim) for t in texts]

    def embed_query(self, text: str, **kwargs) -> list[float]:
        if self.fail_with:
            raise self.fail_with
        self.calls.append(text)
        return make_topic_vector(text, self.dim)


class ScriptedChatModel:
    """
    Mock ChatGoogleGenerativeAI supporting both `.invoke(messages)` and `.bind_tools(tools)`.
    Each step in `responses` can be an AIMessage, a callable(messages) -> AIMessage, or an Exception.
    """

    def __init__(self, responses: list[Any]):
        self.responses = list(responses)
        self.invocations: list[list[Any]] = []
        self.bound_tools: list[Any] = []

    def bind_tools(self, tools: list[Any]):
        self.bound_tools = list(tools)
        return self

    def invoke(self, messages: list[Any], **kwargs):
        self.invocations.append(list(messages))
        if not self.responses:
            return AIMessage(content="No scripted response configured.")
        next_item = self.responses.pop(0)
        if isinstance(next_item, Exception):
            raise next_item
        if callable(next_item):
            return next_item(messages)
        return next_item
