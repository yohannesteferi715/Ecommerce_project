export interface ParsedApiError {
  fieldErrors: Record<string, string>;
  generalError: string | null;
}

/**
 * Extracts DRF serializer field errors and top-level error messages from an RTK Query error.
 */
export function parseApiError(
  err: unknown,
  fallbackMessage: string,
  fieldMap: Record<string, string> = {},
): ParsedApiError {
  if (typeof err !== 'object' || err === null || !('data' in err)) {
    return { fieldErrors: {}, generalError: fallbackMessage };
  }

  const errorData = (err as { data: unknown }).data;
  if (typeof errorData === 'string' && errorData.trim()) {
    return { fieldErrors: {}, generalError: errorData };
  }
  if (typeof errorData !== 'object' || errorData === null) {
    return { fieldErrors: {}, generalError: fallbackMessage };
  }

  const fieldErrors: Record<string, string> = {};
  const generalMessages: string[] = [];

  for (const [key, val] of Object.entries(errorData as Record<string, unknown>)) {
    const message = Array.isArray(val)
      ? val.map(String).join(' ')
      : typeof val === 'string'
      ? val
      : 'Invalid input';

    if (key in fieldMap) {
      fieldErrors[fieldMap[key]] = message;
    } else {
      generalMessages.push(message);
    }
  }

  return {
    fieldErrors,
    generalError:
      generalMessages.length > 0
        ? generalMessages.join(' ')
        : Object.keys(fieldErrors).length === 0
        ? fallbackMessage
        : null,
  };
}
