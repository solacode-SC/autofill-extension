export type AIProviderId =
  | 'auto'
  | 'anthropic'
  | 'openai'
  | 'deepseek'
  | 'gemini'
  | 'openrouter'
  | 'groq'
  | 'xai'
  | 'mistral'
  | 'custom';

export type ResolvedAIProvider = Exclude<AIProviderId, 'auto'>;

export interface DetectedProviderInfo {
  provider: ResolvedAIProvider;
  label: string;
  defaultModel: string;
  suggestedModels: string[];
  baseUrl: string;
}

export const PROVIDER_CATALOG: Record<ResolvedAIProvider, DetectedProviderInfo> = {
  anthropic: {
    provider: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultModel: 'claude-sonnet-4-20250514',
    suggestedModels: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-20250219',
      'claude-3-5-haiku-20241022',
    ],
    baseUrl: 'https://api.anthropic.com/v1/messages',
  },
  deepseek: {
    provider: 'deepseek',
    label: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    baseUrl: 'https://api.deepseek.com/v1/chat/completions',
  },
  openai: {
    provider: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    baseUrl: 'https://api.openai.com/v1/chat/completions',
  },
  gemini: {
    provider: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  },
  openrouter: {
    provider: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: [
      'openai/gpt-4o-mini',
      'deepseek/deepseek-chat',
      'anthropic/claude-3.5-sonnet',
      'google/gemini-2.5-flash',
    ],
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
  },
  groq: {
    provider: 'groq',
    label: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
  },
  xai: {
    provider: 'xai',
    label: 'xAI (Grok)',
    defaultModel: 'grok-2-latest',
    suggestedModels: ['grok-2-latest', 'grok-3-mini'],
    baseUrl: 'https://api.x.ai/v1/chat/completions',
  },
  mistral: {
    provider: 'mistral',
    label: 'Mistral AI',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-large-latest'],
    baseUrl: 'https://api.mistral.ai/v1/chat/completions',
  },
  custom: {
    provider: 'custom',
    label: 'Custom OpenAI-Compatible',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['deepseek-chat', 'gpt-4o-mini', 'mistral-small-latest'],
    baseUrl: '',
  },
};

/**
 * Automatically detects the most likely AI provider from the API key format.
 * DeepSeek keys use `sk-` + 32 lowercase hex chars (`^sk-[a-f0-9]{32}$`).
 */
export function detectAIProvider(
  apiKey: string,
  configuredProvider: AIProviderId = 'auto',
  customBaseUrl = ''
): DetectedProviderInfo {
  if (configuredProvider !== 'auto') {
    const info = PROVIDER_CATALOG[configuredProvider];
    if (configuredProvider === 'custom' && customBaseUrl.trim()) {
      return { ...info, baseUrl: customBaseUrl.trim() };
    }
    return info;
  }

  const key = apiKey.trim();
  if (customBaseUrl.trim()) {
    return { ...PROVIDER_CATALOG.custom, baseUrl: customBaseUrl.trim() };
  }
  if (key.startsWith('sk-ant-')) return PROVIDER_CATALOG.anthropic;
  if (key.startsWith('sk-or-')) return PROVIDER_CATALOG.openrouter;
  if (key.startsWith('AIza')) return PROVIDER_CATALOG.gemini;
  if (key.startsWith('gsk_')) return PROVIDER_CATALOG.groq;
  if (key.startsWith('xai-')) return PROVIDER_CATALOG.xai;
  // DeepSeek keys are `sk-` followed by 32 hex characters
  if (/^sk-[a-f0-9]{32}$/i.test(key)) return PROVIDER_CATALOG.deepseek;
  if (key.startsWith('sk-')) return PROVIDER_CATALOG.openai;

  return PROVIDER_CATALOG.mistral;
}

/**
 * Returns an ordered list of candidate providers to try in `auto` mode if the
 * primary key prefix is ambiguous (e.g., `sk-...` could be DeepSeek or OpenAI).
 */
export function getCandidateProvidersForKey(
  apiKey: string,
  configuredProvider: AIProviderId = 'auto',
  customBaseUrl = ''
): DetectedProviderInfo[] {
  const primary = detectAIProvider(apiKey, configuredProvider, customBaseUrl);
  if (configuredProvider !== 'auto' || customBaseUrl.trim()) {
    return [primary];
  }

  const key = apiKey.trim();
  // Unambiguous prefixes
  if (
    key.startsWith('sk-ant-') ||
    key.startsWith('sk-or-') ||
    key.startsWith('AIza') ||
    key.startsWith('gsk_') ||
    key.startsWith('xai-') ||
    key.startsWith('sk-proj-')
  ) {
    return [primary];
  }

  // Ambiguous `sk-...` key: try DeepSeek & OpenAI (in most-likely order)
  if (key.startsWith('sk-')) {
    return primary.provider === 'deepseek'
      ? [PROVIDER_CATALOG.deepseek, PROVIDER_CATALOG.openai]
      : [PROVIDER_CATALOG.openai, PROVIDER_CATALOG.deepseek];
  }

  // Unrecognized prefix: try Mistral, DeepSeek, OpenAI, Gemini
  return [
    PROVIDER_CATALOG.mistral,
    PROVIDER_CATALOG.deepseek,
    PROVIDER_CATALOG.openai,
    PROVIDER_CATALOG.gemini,
  ];
}
