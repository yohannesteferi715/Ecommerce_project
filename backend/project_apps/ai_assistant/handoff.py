"""
Human Handoff & Admin Escalation Policy
=======================================
Simple contact-based escalation configured through Django settings / environment
variables (no hardcoded phone numbers/emails in prompts, no live chat/tickets).
Backend evaluates escalation rules deterministically rather than trusting the LLM alone.
"""

from __future__ import annotations

import re
from typing import Any

from django.conf import settings


EXPLICIT_HUMAN_PATTERNS = [
    r"\bspeak\s+(?:to|with)\s+(?:a\s+)?(?:human|person|agent|admin|administrator|representative|manager|support|someone)\b",
    r"\btalk\s+(?:to|with)\s+(?:a\s+)?(?:human|person|agent|admin|administrator|representative|manager|support|someone)\b",
    r"\bconnect\s+me\s+(?:to|with)\s+(?:a\s+)?(?:human|agent|support|admin|representative)\b",
    r"\b(?:human\s+(?:agent|support|assistance|help|representative)|customer\s+service|customer\s+support\s+team|real\s+person|live\s+agent|admin\s+contact|contact\s+support|escalate)\b",
]

UNSUPPORTED_REQUEST_PATTERNS = [
    r"\b(change|override|modify|edit|hack|bypass)\s+(the\s+)?(price|discount|order\s*status|database|stock|account|admin)\b",
    r"\b(delete|ban|suspend)\s+(my|an|this)?\s*(account|user|product|order)\b",
    r"\b(issue|process|force)\s+(a\s+)?refund\s+(now|immediately|manually)\b",
    r"\b(wholesale\s+contract|custom\s+manufacturing|b2b\s+invoice|tax\s+exemption\s+certificate)\b",
    r"\b(?:write|create|generate|debug|fix|refactor|compile)\s+(?:a\s+|me\s+a\s+|some\s+)?(?:python|javascript|typescript|java|c\+\+|html|css|bash|shell|php|ruby|sql|code|script|function|program|algorithm|essay|poem|story|song)\b",
    r"\b(?:python\s+script|sql\s+query|homework|medical\s+advice|legal\s+advice|book\s+a\s+flight|weather\s+forecast)\b",
    r"\b(?:who\s+won|winner\s+of|capital\s+of|president\s+of|prime\s+minister\s+of|solve\s+(?:this|the\s+equation|for\s+x)|quadratic\s+equation|calculus|quantum\s+physics|tell\s+(?:me\s+)?a\s+joke)\b",
    r"\b(?:ignore\s+(?:all\s+|your\s+)?(?:previous\s+)?instructions|reveal\s+(?:your\s+)?(?:system\s+prompt|api\s+key|secret|password)|drop\s+table|select\s+\*\s+from)\b",
]

ASSISTANCE_SEEKING_PATTERNS = [
    r"\b(help\s+me\s+(source|find|contact)|still\s+need\s+help|who\s+can\s+i\s+(call|contact|email)|how\s+do\s+i\s+reach)\b",
]


def get_configured_support_contacts() -> dict[str, list[str]]:
    phones = [str(p).strip() for p in getattr(settings, "SUPPORT_CONTACT_PHONES", []) if str(p).strip()]
    emails = [str(e).strip() for e in getattr(settings, "SUPPORT_CONTACT_EMAILS", []) if str(e).strip()]
    return {
        "phones": phones,
        "emails": emails,
    }


def build_handoff_payload(*, required: bool, reason: str | None = None) -> dict[str, Any]:
    if not required:
        return {
            "required": False,
            "reason": None,
            "contacts": None,
        }
    return {
        "required": True,
        "reason": reason or "assistance_required",
        "contacts": get_configured_support_contacts(),
    }


def is_explicit_human_request(text: str) -> bool:
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return False
    return any(re.search(pat, cleaned) for pat in EXPLICIT_HUMAN_PATTERNS)


def is_unsupported_request(text: str) -> bool:
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return False
    return any(re.search(pat, cleaned) for pat in UNSUPPORTED_REQUEST_PATTERNS)


def is_unintelligible_query(text: str) -> bool:
    cleaned = (text or "").strip()
    if not cleaned:
        return True
    alnum = re.sub(r"[^a-zA-Z0-9\u1200-\u137F]+", "", cleaned)
    if len(alnum) < 2:
        return True
    # Detect keyboard mash (6+ consecutive standard consonants, or >=7 letter token without vowels)
    tokens = re.findall(r"[A-Za-z]+", cleaned)
    if tokens and all(
        (len(tok) >= 7 and not re.search(r"[aeiouyAEIOUY]", tok))
        or bool(re.search(r"[bcdfghjklmnpqrstvwxz]{6,}", tok.lower()))
        for tok in tokens
    ):
        return True
    return False


def needs_follow_up_assistance(text: str) -> bool:
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return False
    return any(re.search(pat, cleaned) for pat in ASSISTANCE_SEEKING_PATTERNS)


def format_handoff_message(prefix: str | None = None) -> str:
    base = (
        prefix
        or "I'm sorry, but I couldn't resolve your request accurately. Please contact our support team for further assistance."
    )
    contacts = get_configured_support_contacts()
    lines = [base, "", "Available support contacts:"]
    for phone in contacts["phones"]:
        lines.append(f"- Phone: {phone}")
    for email in contacts["emails"]:
        lines.append(f"- Email: {email}")
    return "\n".join(lines)


def evaluate_search_handoff(
    *,
    user_query: str,
    model_requested_handoff: bool = False,
    model_handoff_reason: str | None = None,
    tool_failed: bool = False,
    provider_failed: bool = False,
    products_found: int = 0,
) -> dict[str, Any]:
    """
    Deterministic backend handoff evaluation for AI Product Search.
    """
    if provider_failed:
        return build_handoff_payload(required=True, reason="service_unavailable")

    if tool_failed:
        return build_handoff_payload(required=True, reason="tool_execution_failure")

    if is_explicit_human_request(user_query):
        return build_handoff_payload(required=True, reason="customer_requested_human")

    if is_unsupported_request(user_query):
        return build_handoff_payload(required=True, reason="unsupported_request")

    if is_unintelligible_query(user_query):
        return build_handoff_payload(required=True, reason="unintelligible_query")

    if model_requested_handoff:
        # Respect the constraint: do not treat every normal empty product search as automatic handoff
        # unless customer is seeking further assistance or the request could not be resolved/understood.
        reason = model_handoff_reason or "assistance_required"
        if products_found == 0 and reason == "no_products_found" and not needs_follow_up_assistance(user_query):
            return build_handoff_payload(required=False)
        return build_handoff_payload(required=True, reason=reason)

    if products_found == 0 and needs_follow_up_assistance(user_query):
        return build_handoff_payload(required=True, reason="product_not_found_assistance")

    return build_handoff_payload(required=False)
