import {
  AIError,
  type AIGenerateOptions,
  type AIGenerateResult,
  type AIMessage,
  type AIProvider,
} from './provider';

function flattenMessageText(content: AIMessage['content']): string {
  if (typeof content === 'string') return content;
  return content
    .map((block) => (block.type === 'text' ? block.text : '[PDF document attached]'))
    .join('\n');
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly extraHeaders: Record<string, string>;

  constructor(
    apiKey: string,
    endpoint: string,
    name = 'openai',
    extraHeaders: Record<string, string> = {}
  ) {
    this.apiKey = apiKey.trim();
    this.endpoint = endpoint.trim();
    this.name = name;
    this.extraHeaders = extraHeaders;
  }

  async generate(messages: AIMessage[], options: AIGenerateOptions): Promise<AIGenerateResult> {
    if (!this.apiKey) {
      throw new AIError('NO_API_KEY', 'No API key configured. Add your key in Settings → AI.');
    }
    if (!this.endpoint) {
      throw new AIError('UNKNOWN', 'No API endpoint configured for this provider.');
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 35_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const payloadMessages: Array<{ role: string; content: string }> = [];
    if (options.system) {
      payloadMessages.push({ role: 'system', content: options.system });
    }
    for (const m of messages) {
      payloadMessages.push({ role: m.role, content: flattenMessageText(m.content) });
    }

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
          ...this.extraHeaders,
        },
        body: JSON.stringify({
          model: options.model,
          max_tokens: options.maxTokens ?? 2048,
          temperature: options.temperature ?? 0.2,
          messages: payloadMessages,
        }),
      });

      if (!response.ok) {
        let apiMsg = '';
        try {
          const errJson = (await response.json()) as { error?: { message?: string } };
          apiMsg = errJson.error?.message ?? '';
        } catch {
          // Ignore parse error
        }

        if (response.status === 401 || response.status === 403) {
          throw new AIError(
            'INVALID_KEY',
            `Your ${this.name} API key was rejected (${response.status}). Check it in Settings → AI.`
          );
        }
        if (response.status === 429) {
          throw new AIError('RATE_LIMIT', 'API rate limit reached (429). Please retry shortly.');
        }
        throw new AIError(
          'UNKNOWN',
          apiMsg
            ? `AI API error (${response.status}): ${apiMsg}`
            : `AI API returned status ${response.status}.`
        );
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim() ?? '';
      return { text };
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new AIError('TIMEOUT', `Request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      }
      throw new AIError('NETWORK', `Network error reaching ${this.name} API.`);
    } finally {
      clearTimeout(timer);
    }
  }
}
