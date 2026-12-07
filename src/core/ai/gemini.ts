import {
  AIError,
  type AIContentBlock,
  type AIGenerateOptions,
  type AIGenerateResult,
  type AIMessage,
  type AIProvider,
} from './provider';

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

function mapParts(content: string | AIContentBlock[]): GeminiPart[] {
  if (typeof content === 'string') return [{ text: content }];
  return content.map((block): GeminiPart => {
    if (block.type === 'document') {
      return {
        inline_data: {
          mime_type: block.mediaType,
          data: block.data,
        },
      };
    }
    return { text: block.text };
  });
}

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey.trim();
  }

  async generate(messages: AIMessage[], options: AIGenerateOptions): Promise<AIGenerateResult> {
    if (!this.apiKey) {
      throw new AIError('NO_API_KEY', 'No Google Gemini API key configured.');
    }

    const model = options.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 35_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...(options.system
            ? { system_instruction: { parts: [{ text: options.system }] } }
            : {}),
          contents: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: mapParts(m.content),
          })),
          generationConfig: {
            maxOutputTokens: options.maxTokens ?? 2048,
            temperature: options.temperature ?? 0.2,
          },
        }),
      });

      if (!response.ok) {
        let apiMsg = '';
        try {
          const errJson = (await response.json()) as { error?: { message?: string } };
          apiMsg = errJson.error?.message ?? '';
        } catch {
          // Ignore
        }
        if (response.status === 400 || response.status === 401 || response.status === 403) {
          if (/api key/i.test(apiMsg) || response.status === 401 || response.status === 403) {
            throw new AIError(
              'INVALID_KEY',
              'Your Google Gemini API key was rejected. Check it in Settings → AI.'
            );
          }
        }
        if (response.status === 429) {
          throw new AIError('RATE_LIMIT', 'Gemini API rate limit reached (429). Try again soon.');
        }
        throw new AIError(
          'UNKNOWN',
          apiMsg
            ? `Gemini API error (${response.status}): ${apiMsg}`
            : `Gemini API returned status ${response.status}.`
        );
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('\n')
          .trim() ?? '';

      return { text };
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new AIError('TIMEOUT', `Request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      }
      throw new AIError('NETWORK', 'Network error reaching generativelanguage.googleapis.com.');
    } finally {
      clearTimeout(timer);
    }
  }
}
