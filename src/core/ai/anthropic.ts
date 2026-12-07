import {
  AIError,
  type AIContentBlock,
  type AIGenerateOptions,
  type AIGenerateResult,
  type AIMessage,
  type AIProvider,
} from './provider';

const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

interface AnthropicContentBlock {
  type: 'text' | 'document';
  text?: string;
  source?: {
    type: 'base64';
    media_type: 'application/pdf';
    data: string;
  };
}

function mapBlocks(content: string | AIContentBlock[]): string | AnthropicContentBlock[] {
  if (typeof content === 'string') return content;
  return content.map((block): AnthropicContentBlock => {
    if (block.type === 'document') {
      return {
        type: 'document',
        source: {
          type: 'base64',
          media_type: block.mediaType,
          data: block.data,
        },
      };
    }
    return { type: 'text', text: block.text };
  });
}

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey.trim();
  }

  async generate(messages: AIMessage[], options: AIGenerateOptions): Promise<AIGenerateResult> {
    if (!this.apiKey) {
      throw new AIError(
        'NO_API_KEY',
        'No Anthropic API key configured. Add your key in AutoFill AI Settings → AI.'
      );
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 35_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(ANTHROPIC_ENDPOINT, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: options.model || 'claude-sonnet-4-20250514',
          max_tokens: options.maxTokens ?? 2048,
          temperature: options.temperature ?? 0.2,
          ...(options.system ? { system: options.system } : {}),
          messages: messages.map((m) => ({
            role: m.role,
            content: mapBlocks(m.content),
          })),
        }),
      });

      if (!response.ok) {
        let apiMsg = '';
        try {
          const errJson = (await response.json()) as { error?: { message?: string } };
          apiMsg = errJson.error?.message ?? '';
        } catch {
          // Ignore body parse error
        }

        if (response.status === 401 || response.status === 403) {
          throw new AIError(
            'INVALID_KEY',
            'Your Anthropic API key was rejected (401/403). Please verify it in Settings → AI.'
          );
        }
        if (response.status === 429) {
          throw new AIError(
            'RATE_LIMIT',
            'Anthropic API rate limit reached (429). Wait a moment and try again.'
          );
        }
        if (response.status === 408 || response.status === 504) {
          throw new AIError('TIMEOUT', 'The AI request timed out. Please try again.');
        }
        throw new AIError(
          'UNKNOWN',
          apiMsg
            ? `Anthropic API error (${response.status}): ${apiMsg}`
            : `Anthropic API returned status ${response.status}.`
        );
      }

      const data = (await response.json()) as {
        content?: Array<{ type: string; text?: string }>;
      };

      const text = (data.content ?? [])
        .filter((b) => b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text!)
        .join('\n')
        .trim();

      return { text };
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new AIError(
          'TIMEOUT',
          `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`
        );
      }
      throw new AIError(
        'NETWORK',
        'Network error reaching api.anthropic.com. Check your internet connection.'
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
