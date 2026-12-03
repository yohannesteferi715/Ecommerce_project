"""
Knowledge Base Document Ingestion & Processing Pipeline
======================================================
Supports PDF, TXT, Markdown, and Manual FAQ entries.
Uses LangChain document loaders and RecursiveCharacterTextSplitter,
normalizes text, detects duplicate uploads, versions chunks cleanly
when updated, and stores Gemini embeddings in Neon pgvector.
"""

from __future__ import annotations

import hashlib
import logging
import os
import re
import tempfile
from pathlib import Path
from typing import Any

from django.conf import settings
from django.db import transaction

from project_apps.ai_assistant.exceptions import (
    AIProviderError,
    DocumentProcessingError,
    DocumentValidationError,
    DuplicateDocumentError,
)
from project_apps.ai_assistant.models import DocumentChunk, KnowledgeDocument
from project_apps.ai_assistant.providers import embed_texts

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md", ".markdown"}
EXTENSION_TO_DOC_TYPE = {
    ".pdf": KnowledgeDocument.DocumentType.PDF,
    ".txt": KnowledgeDocument.DocumentType.TXT,
    ".md": KnowledgeDocument.DocumentType.MARKDOWN,
    ".markdown": KnowledgeDocument.DocumentType.MARKDOWN,
}


def compute_content_hash(text: str) -> str:
    normalized = re.sub(r"\s+", " ", (text or "").strip())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def normalize_extracted_text(text: str) -> str:
    """
    Clean and normalize extracted document text without stripping meaningful
    numbers, dates, URLs, prices, or policy details.
    """
    if not text:
        return ""
    # Remove NUL bytes and non-printable control characters except newline/tab
    cleaned = text.replace("\x00", "")
    cleaned = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
    # Normalize line endings and collapse excessive spaces/newlines
    cleaned = cleaned.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.split("\n")]
    normalized_lines: list[str] = []
    blank_run = 0
    for line in lines:
        if not line:
            blank_run += 1
            if blank_run <= 2:
                normalized_lines.append("")
        else:
            blank_run = 0
            normalized_lines.append(line)
    return "\n".join(normalized_lines).strip()


def sanitize_chunk_for_prompt(text: str) -> str:
    """
    Neutralize common prompt-injection delimiters so retrieved knowledge base text
    cannot impersonate system/developer messages during prompt assembly.
    """
    if not text:
        return ""
    sanitized = text.replace("</retrieved_source>", "[/retrieved_source]")
    sanitized = sanitized.replace("<retrieved_source", "[retrieved_source")
    sanitized = re.sub(r"<\s*/?\s*system\s*>", "[system-tag]", sanitized, flags=re.IGNORECASE)
    return sanitized


def validate_uploaded_file(uploaded_file) -> tuple[str, str]:
    """
    Validate uploaded file size and extension, returning (document_type, original_filename).
    Raises DocumentValidationError if invalid.
    """
    if uploaded_file is None:
        raise DocumentValidationError("A file is required for file-based document types.")

    original_filename = Path(getattr(uploaded_file, "name", "") or "").name
    ext = Path(original_filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise DocumentValidationError(
            "Unsupported file format. Allowed formats: PDF, TXT, Markdown (.md/.markdown)."
        )

    max_mb = int(getattr(settings, "AI_MAX_UPLOAD_SIZE_MB", 10) or 10)
    max_bytes = max_mb * 1024 * 1024
    file_size = getattr(uploaded_file, "size", None)
    if file_size is not None and file_size <= 0:
        raise DocumentValidationError("Uploaded file is empty.")
    if file_size is not None and file_size > max_bytes:
        raise DocumentValidationError(
            f"Uploaded file exceeds the maximum allowed size of {max_mb} MB."
        )

    return EXTENSION_TO_DOC_TYPE[ext], original_filename


def extract_documents_from_file(uploaded_file, doc_type: str) -> list[dict[str, Any]]:
    """
    Extract cleaned text per page/section using LangChain document loaders.
    Returns list of dicts: [{"text": ..., "page": int|None}]
    """
    from langchain_community.document_loaders import PyPDFLoader, TextLoader

    ext = ".pdf" if doc_type == KnowledgeDocument.DocumentType.PDF else ".txt"
    if doc_type == KnowledgeDocument.DocumentType.MARKDOWN:
        ext = ".md"

    # Rewind uploaded file if previously read
    try:
        uploaded_file.seek(0)
    except Exception:
        pass

    raw_bytes = uploaded_file.read()
    max_mb = int(getattr(settings, "AI_MAX_UPLOAD_SIZE_MB", 10) or 10)
    if not raw_bytes:
        raise DocumentValidationError("Uploaded file contains no readable data.")
    if len(raw_bytes) > max_mb * 1024 * 1024:
        raise DocumentValidationError(
            f"Uploaded file exceeds the maximum allowed size of {max_mb} MB."
        )

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(raw_bytes)
            tmp_path = tmp.name

        if doc_type == KnowledgeDocument.DocumentType.PDF:
            loader = PyPDFLoader(tmp_path)
            loaded_docs = loader.load()
        else:
            loader = TextLoader(tmp_path, encoding="utf-8", autodetect_encoding=True)
            loaded_docs = loader.load()
    except DocumentValidationError:
        raise
    except Exception as exc:
        logger.warning("Document loader failed (%s)", type(exc).__name__)
        raise DocumentProcessingError(
            "Unable to extract text from the uploaded document. Ensure it is valid and unencrypted."
        ) from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

    extracted_segments: list[dict[str, Any]] = []
    for idx, doc in enumerate(loaded_docs, start=1):
        cleaned = normalize_extracted_text(getattr(doc, "page_content", "") or "")
        if cleaned:
            meta = getattr(doc, "metadata", {}) or {}
            page_num = meta.get("page")
            if isinstance(page_num, int):
                page_num = page_num + 1
            else:
                page_num = None if doc_type != KnowledgeDocument.DocumentType.PDF else idx
            extracted_segments.append({"text": cleaned, "page": page_num})

    if not extracted_segments:
        raise DocumentValidationError(
            "No extractable text was found in the uploaded document."
        )

    return extracted_segments


def _detect_heading(text: str) -> str:
    """Extract a short section heading from the first markdown/title line if present."""
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        md_match = re.match(r"^#{1,4}\s+(.+)$", stripped)
        if md_match:
            return md_match.group(1).strip()[:80]
        if len(stripped) <= 72 and stripped.endswith(":"):
            return stripped[:-1].strip()
        break
    return ""


def chunk_segments(
    segments: list[dict[str, Any]],
    *,
    document_title: str,
    document_type: str,
    category: str,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> list[dict[str, Any]]:
    """
    Split extracted text segments into meaningful overlapping chunks via LangChain
    RecursiveCharacterTextSplitter.
    """
    from langchain_core.documents import Document
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    resolved_size = int(chunk_size or getattr(settings, "AI_CHUNK_SIZE", 800) or 800)
    resolved_overlap = int(
        chunk_overlap
        if chunk_overlap is not None
        else getattr(settings, "AI_CHUNK_OVERLAP", 150)
    )
    resolved_overlap = max(0, min(resolved_overlap, max(0, resolved_size - 50)))

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=resolved_size,
        chunk_overlap=resolved_overlap,
        separators=["\n\n", "\n", ". ", "; ", ", ", " ", ""],
    )

    lc_docs = [
        Document(
            page_content=seg["text"],
            metadata={
                "page": seg.get("page"),
                "title": document_title,
                "document_type": document_type,
                "category": category,
            },
        )
        for seg in segments
        if (seg.get("text") or "").strip()
    ]

    split_docs = splitter.split_documents(lc_docs)
    if not split_docs:
        raise DocumentValidationError("Document produced no non-empty text chunks.")

    chunks: list[dict[str, Any]] = []
    for idx, chunk_doc in enumerate(split_docs, start=1):
        text = normalize_extracted_text(chunk_doc.page_content)
        if not text:
            continue
        page = chunk_doc.metadata.get("page")
        heading = _detect_heading(text)
        section_parts = []
        if page:
            section_parts.append(f"Page {page}")
        if heading:
            section_parts.append(heading)
        section_parts.append(f"chunk-{idx}")
        section_identifier = " · ".join(section_parts)[:160]

        chunks.append(
            {
                "chunk_index": idx,
                "section_identifier": section_identifier,
                "content": text,
                "content_hash": compute_content_hash(text),
                "metadata": {
                    "page": page,
                    "heading": heading,
                    "title": document_title,
                    "document_type": document_type,
                    "category": category,
                    "chunk_index": idx,
                },
            }
        )

    if not chunks:
        raise DocumentValidationError("Document produced no valid chunks after cleaning.")

    return chunks


def _ingest_chunks_for_document(
    document: KnowledgeDocument,
    chunks: list[dict[str, Any]],
    *,
    embeddings_client: Any = None,
) -> KnowledgeDocument:
    """
    Embed chunks via Gemini and atomically replace prior version chunks in Neon pgvector.
    Preserves prior chunks if embedding generation fails before the DB transaction.
    """
    texts = [c["content"] for c in chunks]
    try:
        vectors = embed_texts(
            texts,
            embeddings_client=embeddings_client,
            task_type="RETRIEVAL_DOCUMENT",
        )
    except AIProviderError as exc:
        document.processing_status = KnowledgeDocument.ProcessingStatus.FAILED
        document.processing_error = str(exc)[:1000]
        document.save(update_fields=["processing_status", "processing_error", "updated_at"])
        raise DocumentProcessingError(str(exc)) from exc
    except Exception as exc:
        document.processing_status = KnowledgeDocument.ProcessingStatus.FAILED
        document.processing_error = "Failed to generate document embeddings."
        document.save(update_fields=["processing_status", "processing_error", "updated_at"])
        raise DocumentProcessingError("Failed to generate document embeddings.") from exc

    with transaction.atomic():
        # Replace any previous chunks for this document with the new version cleanly
        DocumentChunk.objects.filter(document=document).delete()
        chunk_objects = [
            DocumentChunk(
                document=document,
                version=document.version,
                chunk_index=chunk["chunk_index"],
                section_identifier=chunk["section_identifier"],
                content=chunk["content"],
                content_hash=chunk["content_hash"],
                category=document.category,
                metadata=chunk["metadata"],
                embedding=vector,
            )
            for chunk, vector in zip(chunks, vectors)
        ]
        DocumentChunk.objects.bulk_create(chunk_objects)

        document.processing_status = KnowledgeDocument.ProcessingStatus.READY
        document.processing_error = ""
        document.chunk_count = len(chunk_objects)
        document.save(
            update_fields=[
                "processing_status",
                "processing_error",
                "chunk_count",
                "updated_at",
            ]
        )

    return document


def create_knowledge_document(
    *,
    title: str,
    category: str = "general",
    document_type: str | None = None,
    uploaded_file=None,
    raw_content: str = "",
    is_active: bool = True,
    uploaded_by=None,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
    embeddings_client: Any = None,
) -> KnowledgeDocument:
    """
    Create, validate, extract, deduplicate, chunk, embed, and store a knowledge base document.
    """
    clean_title = (title or "").strip()[:255]
    clean_category = (category or "general").strip().lower()[:100] or "general"

    if not clean_title:
        raise DocumentValidationError("Document title is required.")

    original_filename = ""
    if uploaded_file is not None:
        inferred_type, original_filename = validate_uploaded_file(uploaded_file)
        if document_type and document_type != inferred_type:
            # Allow explicit txt/markdown alignment only if compatible; otherwise validate match
            raise DocumentValidationError(
                f"Uploaded file '{original_filename}' does not match declared type '{document_type}'."
            )
        resolved_type = inferred_type
        segments = extract_documents_from_file(uploaded_file, resolved_type)
        full_text = "\n\n".join(seg["text"] for seg in segments)
    else:
        resolved_type = document_type or KnowledgeDocument.DocumentType.MANUAL_FAQ
        if resolved_type != KnowledgeDocument.DocumentType.MANUAL_FAQ:
            raise DocumentValidationError(
                "A file upload is required for PDF, TXT, and Markdown documents."
            )
        full_text = normalize_extracted_text(raw_content)
        if not full_text:
            raise DocumentValidationError("FAQ or policy content cannot be empty.")
        segments = [{"text": full_text, "page": None}]

    content_hash = compute_content_hash(full_text)
    if (
        KnowledgeDocument.objects.filter(content_hash=content_hash)
        .exclude(processing_status=KnowledgeDocument.ProcessingStatus.FAILED)
        .exists()
    ):
        raise DuplicateDocumentError(
            "An identical knowledge document with the same content already exists."
        )

    failed_existing = KnowledgeDocument.objects.filter(
        content_hash=content_hash,
        processing_status=KnowledgeDocument.ProcessingStatus.FAILED,
    ).first()
    if failed_existing:
        return update_knowledge_document(
            failed_existing,
            title=clean_title,
            category=clean_category,
            raw_content=full_text if uploaded_file is None else None,
            uploaded_file=uploaded_file,
            is_active=is_active,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            embeddings_client=embeddings_client,
        )

    chunks = chunk_segments(
        segments,
        document_title=clean_title,
        document_type=resolved_type,
        category=clean_category,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )

    doc = KnowledgeDocument.objects.create(
        title=clean_title,
        document_type=resolved_type,
        category=clean_category,
        original_filename=original_filename,
        raw_content=full_text,
        content_hash=content_hash,
        version=1,
        is_active=is_active,
        processing_status=KnowledgeDocument.ProcessingStatus.PROCESSING,
        uploaded_by=uploaded_by,
        metadata={"source": "file" if uploaded_file else "manual"},
    )

    return _ingest_chunks_for_document(
        doc,
        chunks,
        embeddings_client=embeddings_client,
    )


def update_knowledge_document(
    document: KnowledgeDocument,
    *,
    title: str | None = None,
    category: str | None = None,
    raw_content: str | None = None,
    uploaded_file=None,
    is_active: bool | None = None,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
    embeddings_client: Any = None,
) -> KnowledgeDocument:
    """
    Update document metadata and/or content.
    When content changes, increments version and replaces old chunks atomically.
    """
    updated_title = (title if title is not None else document.title).strip()[:255]
    if not updated_title:
        raise DocumentValidationError("Document title cannot be empty.")

    updated_category = (
        (category if category is not None else document.category).strip().lower()[:100]
        or "general"
    )
    updated_active = document.is_active if is_active is None else bool(is_active)

    segments: list[dict[str, Any]] | None = None
    new_full_text: str | None = None
    new_doc_type = document.document_type
    new_filename = document.original_filename

    if uploaded_file is not None:
        inferred_type, new_filename = validate_uploaded_file(uploaded_file)
        new_doc_type = inferred_type
        segments = extract_documents_from_file(uploaded_file, inferred_type)
        new_full_text = "\n\n".join(seg["text"] for seg in segments)
    elif raw_content is not None:
        new_full_text = normalize_extracted_text(raw_content)
        if not new_full_text:
            raise DocumentValidationError("Document content cannot be empty.")
        segments = [{"text": new_full_text, "page": None}]

    metadata_changed = (
        updated_title != document.title
        or updated_category != document.category
        or updated_active != document.is_active
    )

    if new_full_text is not None:
        new_hash = compute_content_hash(new_full_text)
        if KnowledgeDocument.objects.filter(content_hash=new_hash).exclude(pk=document.pk).exists():
            raise DuplicateDocumentError(
                "Another knowledge document already has this exact content."
            )

        content_changed = new_hash != document.content_hash
        if content_changed or document.processing_status != KnowledgeDocument.ProcessingStatus.READY:
            chunks = chunk_segments(
                segments or [{"text": new_full_text, "page": None}],
                document_title=updated_title,
                document_type=new_doc_type,
                category=updated_category,
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
            )
            document.title = updated_title
            document.category = updated_category
            document.document_type = new_doc_type
            document.original_filename = new_filename
            document.is_active = updated_active
            document.raw_content = new_full_text
            document.content_hash = new_hash
            if content_changed:
                document.version += 1
            document.processing_status = KnowledgeDocument.ProcessingStatus.PROCESSING
            document.processing_error = ""
            document.save()
            return _ingest_chunks_for_document(
                document,
                chunks,
                embeddings_client=embeddings_client,
            )

    elif document.processing_status != KnowledgeDocument.ProcessingStatus.READY and (document.raw_content or "").strip():
        # Retry indexing from stored text when a previously failed document is retried
        existing_text = normalize_extracted_text(document.raw_content)
        chunks = chunk_segments(
            [{"text": existing_text, "page": None}],
            document_title=updated_title,
            document_type=new_doc_type,
            category=updated_category,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
        )
        document.title = updated_title
        document.category = updated_category
        document.is_active = updated_active
        document.processing_status = KnowledgeDocument.ProcessingStatus.PROCESSING
        document.processing_error = ""
        document.save()
        return _ingest_chunks_for_document(
            document,
            chunks,
            embeddings_client=embeddings_client,
        )

    if metadata_changed:
        document.title = updated_title
        document.category = updated_category
        document.is_active = updated_active
        document.save(update_fields=["title", "category", "is_active", "updated_at"])
        # Keep denormalized chunk category synchronized
        DocumentChunk.objects.filter(document=document).update(category=updated_category)

    return document
