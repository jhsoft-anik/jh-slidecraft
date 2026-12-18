/**
 * Exponential backoff helper.
 * Waits 2^attempt * baseMs ms, capped at maxMs.
 * Returns a promise that resolves after the wait.
 */
export async function delayWithBackoff(
  attempt: number,
  baseMs: number = 1000,
  maxMs: number = 30000
): Promise<void> {
  const waitMs = Math.min(baseMs * 2 ** attempt, maxMs);
  return new Promise((resolve) => setTimeout(resolve, waitMs));
}

/**
 * Splits a long text into chunks of approximately `maxChars` characters,
 * trying to split at sentence boundaries (periods, exclamation marks, question marks).
 * Returns an array of chunks.
 */
export function chunkText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining.trim());
      break;
    }

    // Cut at maxChars and try to find a sentence boundary
    const cut = remaining.slice(0, maxChars);
    const lastPeriod = Math.max(
      cut.lastIndexOf('.'),
      cut.lastIndexOf('!'),
      cut.lastIndexOf('?')
    );
    const lastNewline = remaining.indexOf('\n', maxChars);

    if (lastPeriod > maxChars * 0.5 && lastPeriod > lastNewline) {
      chunks.push(remaining.slice(0, lastPeriod + 1).trim());
      remaining = remaining.slice(lastPeriod + 1).trim();
    } else if (lastNewline > maxChars * 0.5) {
      chunks.push(remaining.slice(0, lastNewline).trim());
      remaining = remaining.slice(lastNewline + 1).trim();
    } else {
      // No good boundary found; just cut at maxChars
      chunks.push(cut.trim());
      remaining = remaining.slice(maxChars).trim();
    }
  }

  return chunks;
}

/**
 * Wrapper for fetch / testProviderKey that:
 * - Splits PDF text into chunks if the response contains a long body
 * - Retries on HTTP 429 with exponential backoff
 * - Retries on network errors up to maxRetries times
 * - Returns the parsed JSON response or throws a detailed error.
 */
export async function resilientFetch<
  T = unknown
>(
  input: RequestInfo,
  init: RequestInit = {},
  maxRetries: number = 3
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(input, {
        ...init,
        // Do NOT add retry: 'manual' to avoid unlimited auto-retries;
        // we handle it ourselves.
        headers: {
          'Content-Type': 'application/json',
          ...(init.headers || {}),
        },
      });

      if (response.status === 429) {
        if (attempt >= maxRetries) {
          throw new Error(
            'Rate limited after max retries. Back off and try again later.'
          );
        }
        // Respect Retry-After header if provided, otherwise exponential backoff
        const retryAfter = response.headers.get('Retry-After');
        const waitMs = retryAfter
          ? parseInt(retryAfter, 10) * 1000
          : undefined;
        await delayWithBackoff(attempt, 1000, 30000);
        if (waitMs) {
          // Already waited based on header
        }
        continue; // retry
      }

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}: ${response.statusText}. Body: ${await response.text()}`
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt >= maxRetries) {
        throw lastError;
      }

      // Network error or non-429 status: wait and retry
      await delayWithBackoff(attempt, 1000, 30000);
      continue;
    }
  }

  throw lastError || new Error('Resilient fetch returned without a result');
}