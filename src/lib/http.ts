import { Capacitor, CapacitorHttp } from '@capacitor/core';

export class HttpRequestError extends Error {
  readonly kind: 'network' | 'timeout' | 'cancelled';

  constructor(kind: 'network' | 'timeout' | 'cancelled', message: string) {
    super(message);
    this.name = 'HttpRequestError';
    this.kind = kind;
  }
}

export interface JsonResponse<T> {
  status: number;
  data: T;
  latencyMs: number;
}

function parseBody<T>(data: unknown): T {
  if (typeof data !== 'string') return data as T;
  if (!data) return null as T;
  try {
    return JSON.parse(data) as T;
  } catch {
    return data as T;
  }
}

export async function getJson<T>(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 15_000,
): Promise<JsonResponse<T>> {
  const started = performance.now();

  if (Capacitor.isNativePlatform()) {
    try {
      const response = await CapacitorHttp.get({
        url,
        headers,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      return {
        status: response.status,
        data: parseBody<T>(response.data),
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      throw new HttpRequestError('network', 'The native HTTP request failed.');
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    const text = await response.text();
    return {
      status: response.status,
      data: parseBody<T>(text),
      latencyMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new HttpRequestError('timeout', 'The request timed out.');
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new HttpRequestError('timeout', 'The request timed out.');
    }
    throw new HttpRequestError('network', 'The network request failed.');
  } finally {
    clearTimeout(timer);
  }
}

export async function postJson<T>(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs = 120_000,
  signal?: AbortSignal,
): Promise<JsonResponse<T>> {
  const started = performance.now();
  // CapacitorHttp does not infer the content type from `data`. Without this
  // header Android sends the body incorrectly and Gemini reports
  // "GenerateContentRequest.contents: contents is not specified".
  const requestHeaders = { 'Content-Type': 'application/json', ...headers };
  if (signal?.aborted) throw new HttpRequestError('cancelled', 'The request was cancelled.');

  if (Capacitor.isNativePlatform()) {
    try {
      const response = await CapacitorHttp.post({
        url,
        headers: requestHeaders,
        data: body as Record<string, unknown>,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      return {
        status: response.status,
        data: parseBody<T>(response.data),
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      throw new HttpRequestError('network', 'The native HTTP request failed.');
    }
  }

  if (signal?.aborted) throw new HttpRequestError('cancelled', 'The request was cancelled.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    });
    const text = await response.text();
    return {
      status: response.status,
      data: parseBody<T>(text),
      latencyMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    if ((error instanceof DOMException || error instanceof Error) && error.name === 'AbortError') {
      throw new HttpRequestError(signal?.aborted ? 'cancelled' : 'timeout', signal?.aborted ? 'The request was cancelled.' : 'The request timed out.');
    }
    throw new HttpRequestError('network', 'The network request failed.');
  } finally {
    signal?.removeEventListener('abort', onAbort);
    clearTimeout(timer);
  }
}
