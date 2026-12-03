"""Domain exceptions for AI Assistant, Knowledge Base ingestion, and tool execution."""


class AIAssistantError(Exception):
    """Base exception for AI assistant errors."""


class DocumentValidationError(AIAssistantError):
    """Raised when an uploaded document or manual FAQ fails validation."""


class DuplicateDocumentError(AIAssistantError):
    """Raised when an identical document has already been ingested."""


class DocumentProcessingError(AIAssistantError):
    """Raised when text extraction, chunking, or embedding storage fails."""


class AIProviderError(AIAssistantError):
    """Raised when the external LLM or embedding provider fails."""


class AIProviderTimeoutError(AIProviderError):
    """Raised when a Gemini LLM or embedding call times out."""


class AIProviderQuotaError(AIProviderError):
    """Raised when Gemini API quota or rate limits are exceeded."""


class MalformedModelResponseError(AIProviderError):
    """Raised when the LLM returns an empty, invalid, or unparseable response."""
