export type ProviderId = 'gemini' | 'openrouter' | 'deepseek';

export type ModelBadge = 'free' | 'fast' | 'reasoning' | 'vision';

export interface ModelOption {
  id: string;
  label: string;
  badge?: ModelBadge;
}

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  shortName: string;
  keyUrl: string;
  docsUrl: string;
  defaultModel: string;
  models: ModelOption[];
  vision: 'yes' | 'some' | 'no';
  keyPattern: RegExp;
}

export const PROVIDER_IDS: ProviderId[] = ['gemini', 'openrouter', 'deepseek'];

export const PROVIDERS: Record<ProviderId, ProviderDefinition> = {
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    shortName: 'Gemini',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    defaultModel: 'gemini-3.8-flash',
    vision: 'yes',
    keyPattern: /^AIza[0-9A-Za-z_-]{20,}$/,
    // Real Google AI Studio model IDs, verified December 2026. Since
    // 2026-12-01 the 2.5 series is routed away from itself (2.5-pro →
    // 3.8-flash, 2.5-flash → 3.5-flash-lite), so those old ids are no
    // longer listed. The custom model field in the engine panel still lets
    // users paste any newer ID without an app update.
    models: [
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', badge: 'fast' },
      { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', badge: 'fast' },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', badge: 'reasoning' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', badge: 'free' },
    ],
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    keyUrl: 'https://openrouter.ai/keys',
    docsUrl: 'https://openrouter.ai/docs',
    defaultModel: 'google/gemma-4-31b-it:free',
    vision: 'some',
    keyPattern: /^sk-or-[0-9A-Za-z_-]{12,}$/,
    // Free IDs verified 2026-11-29. OpenRouter rotates this list; the custom
    // model field lets users paste a newer free ID without an app update.
    models: [
      { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B', badge: 'free' },
      { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL', badge: 'vision' },
      { id: 'baidu/ernie-5.5-flash-preview:free', label: 'ERNIE 5.5 Flash', badge: 'fast' },
      { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra', badge: 'reasoning' },
    ],
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    docsUrl: 'https://api-docs.deepseek.com',
    defaultModel: 'deepseek-chat',
    vision: 'no',
    keyPattern: /^sk-[0-9A-Za-z_-]{16,}$/,
    models: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat', badge: 'fast' },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner', badge: 'reasoning' },
    ],
  },
};

export function isProviderId(value: string): value is ProviderId {
  return value === 'gemini' || value === 'openrouter' || value === 'deepseek';
}
