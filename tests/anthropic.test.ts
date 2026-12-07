import { describe, it, expect, vi, afterEach } from 'vitest';
import { AnthropicProvider } from '@/core/ai/anthropic';
import { AIError } from '@/core/ai/provider';

describe('AnthropicProvider error handling & security', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws NO_API_KEY when key is empty', async () => {
    const provider = new AnthropicProvider('   ');
    await expect(
      provider.generate([{ role: 'user', content: 'hi' }], { model: 'claude-sonnet-4-20250514' })
    ).rejects.toMatchObject({ code: 'NO_API_KEY' });
  });

  it('maps 401 to INVALID_KEY without leaking the API key', async () => {
    const secret = 'sk-ant-super-secret-value';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'invalid x-api-key' } }),
      })
    );

    const provider = new AnthropicProvider(secret);
    try {
      await provider.generate([{ role: 'user', content: 'hi' }], {
        model: 'claude-sonnet-4-20250514',
      });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AIError);
      expect((err as AIError).code).toBe('INVALID_KEY');
      expect((err as AIError).message).not.toContain(secret);
    }
  });

  it('maps 429 to RATE_LIMIT and network failures to NETWORK', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'rate limit' } }),
      })
    );
    const provider = new AnthropicProvider('sk-ant-test');
    await expect(
      provider.generate([{ role: 'user', content: 'hi' }], { model: 'claude-sonnet-4-20250514' })
    ).rejects.toMatchObject({ code: 'RATE_LIMIT' });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(
      provider.generate([{ role: 'user', content: 'hi' }], { model: 'claude-sonnet-4-20250514' })
    ).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
