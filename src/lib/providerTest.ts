import type { ProviderId } from '@/config/providers';
import { getJson, HttpRequestError } from './http';
import { truncate } from './format';

export type TestErrorCode =
  | 'invalid_key'
  | 'rate_limited'
  | 'network'
  | 'timeout'
  | 'server'
  | 'unknown';

export type ProviderTestResult =
  | { ok: true; latencyMs: number }
  | { ok: false; code: TestErrorCode; detail?: string };

interface ProviderErrorBody {
  error?: {
    message?: string;
    status?: string;
    code?: number | string;
    type?: string;
  };
  message?: string;
}

function readProviderMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const body = data as ProviderErrorBody;
  const message = body.error?.message ?? body.message;
  if (!message || typeof message !== 'string') return undefined;
  return truncate(message.replace(/\s+/g, ' ').trim(), 180);
}

function classifyStatus(status: number, data: unknown): TestErrorCode {
  if (status === 401 || status === 403) return 'invalid_key';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  if (status === 400) {
    const message = readProviderMessage(data)?.toLowerCase() ?? '';
    if (message.includes('api key') || message.includes('api_key')) return 'invalid_key';
    return 'invalid_key';
  }
  return 'unknown';
}

export async function testProviderKey(
  provider: ProviderId,
  apiKey: string,
): Promise<ProviderTestResult> {
  const key = apiKey.trim();
  if (!key) return { ok: false, code: 'unknown' };

  const headers: Record<string, string> = { Accept: 'application/json' };

  let url: string;
  switch (provider) {
    case 'gemini':
      url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1';
      headers['x-goog-api-key'] = key;
      break;
    case 'openrouter':
      url = 'https://openrouter.ai/api/v1/key';
      headers.Authorization = `Bearer ${key}`;
      headers['X-Title'] = 'JH SlideCraft';
      break;
    case 'deepseek':
      url = 'https://api.deepseek.com/models';
      headers.Authorization = `Bearer ${key}`;
      break;
  }

  try {
    const response = await getJson<unknown>(url, headers);
    if (response.status >= 200 && response.status < 300) {
      return { ok: true, latencyMs: response.latencyMs };
    }
    return {
      ok: false,
      code: classifyStatus(response.status, response.data),
      detail: readProviderMessage(response.data),
    };
  } catch (error) {
    if (error instanceof HttpRequestError) {
      return { ok: false, code: error.kind === 'cancelled' ? 'unknown' : error.kind };
    }
    return { ok: false, code: 'unknown' };
  }
}
