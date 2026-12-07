import {
  ensureDefaultProfile,
  getActiveProfile,
  getApiKey,
  getBubbleCoords,
  getProfiles,
  getSettings,
  saveBubbleCoords,
  saveSettings,
  setActiveProfileId,
} from '../core/storage';
import { generateId, type Settings } from '../core/schema';
import { AnthropicProvider } from '../core/ai/anthropic';
import { GeminiProvider } from '../core/ai/gemini';
import { OpenAICompatibleProvider } from '../core/ai/openai-compatible';
import {
  detectAIProvider,
  getCandidateProvidersForKey,
  type DetectedProviderInfo,
} from '../core/ai/detect';
import {
  AIError,
  parseCVImportResponse,
  parseFallbackFillResponse,
  type AIProvider,
} from '../core/ai/provider';
import {
  CV_IMPORT_SYSTEM_PROMPT,
  buildChatSystemPrompt,
  buildFallbackFillPrompt,
  buildGenerateTextPrompt,
} from '../core/ai/prompts';
import {
  buildOfferAnalysisPrompt,
  parseOfferAnalysisResponse,
} from '../core/ai/offer-matcher';
import type {
  ContentStateResponse,
  ErrorResponse,
  RuntimeRequest,
  RuntimeResponse,
} from '../shared/messages';

chrome.runtime.onInstalled.addListener(() => {
  ensureDefaultProfile().catch(() => {});
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'autofill-page') return;
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id || !tab.url || !/^https?:|^file:/i.test(tab.url)) return;

  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_BUBBLE' });
  } catch {
    try {
      const files = chrome.runtime.getManifest().content_scripts?.[0]?.js ?? [];
      if (files.length > 0) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
        await new Promise((r) => setTimeout(r, 250));
        await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_BUBBLE' });
      }
    } catch {
      // Restricted page
    }
  }
});

function buildProviderInstance(
  apiKey: string,
  info: DetectedProviderInfo,
  configuredModel: string
): { provider: AIProvider; model: string; info: DetectedProviderInfo; supportsNativePdf: boolean } {
  const model = configuredModel.trim() || info.defaultModel;

  if (info.provider === 'anthropic') {
    return {
      provider: new AnthropicProvider(apiKey),
      model,
      info,
      supportsNativePdf: true,
    };
  }
  if (info.provider === 'gemini') {
    return {
      provider: new GeminiProvider(apiKey),
      model,
      info,
      supportsNativePdf: true,
    };
  }

  const extraHeaders: Record<string, string> =
    info.provider === 'openrouter'
      ? { 'HTTP-Referer': 'https://autofill-ai.local', 'X-Title': 'AutoFill AI' }
      : {};

  return {
    provider: new OpenAICompatibleProvider(apiKey, info.baseUrl, info.label, extraHeaders),
    model,
    info,
    supportsNativePdf: false,
  };
}

function resolveProviderAndModel(
  apiKey: string,
  aiSettings: Settings['ai'],
  overrideModel?: string
): { provider: AIProvider; model: string; providerLabel: string; supportsNativePdf: boolean } {
  const info = detectAIProvider(apiKey, aiSettings.provider, aiSettings.baseUrl);
  const built = buildProviderInstance(apiKey, info, overrideModel ?? aiSettings.model);
  return {
    provider: built.provider,
    model: built.model,
    providerLabel: info.label,
    supportsNativePdf: built.supportsNativePdf,
  };
}

/**
 * In `auto` mode, if an ambiguous key (such as `sk-...`) gets rejected by the
 * first candidate provider, automatically probes the remaining candidates
 * (e.g., DeepSeek <-> OpenAI) and uses whichever accepts the key.
 */
async function generateWithAutoFallback(
  apiKey: string,
  aiSettings: Settings['ai'],
  messages: Parameters<AIProvider['generate']>[0],
  options: Omit<Parameters<AIProvider['generate']>[1], 'model'>,
  overrideModel?: string
): Promise<{ text: string; info: DetectedProviderInfo; model: string }> {
  const candidates = getCandidateProvidersForKey(apiKey, aiSettings.provider, aiSettings.baseUrl);
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i]!;
    // Only apply user's explicit model override on the primary candidate;
    // when probing a fallback provider, use that provider's default model.
    const desiredModel = i === 0 ? (overrideModel ?? aiSettings.model) : '';
    const built = buildProviderInstance(apiKey, cand, desiredModel);
    try {
      const res = await built.provider.generate(messages, { ...options, model: built.model });
      return { text: res.text, info: cand, model: built.model };
    } catch (err) {
      lastError = err;
      const isAuthFailure = err instanceof AIError && err.code === 'INVALID_KEY';
      if (!isAuthFailure || i === candidates.length - 1) {
        throw err;
      }
    }
  }

  throw lastError ?? new AIError('UNKNOWN', 'No AI provider could authenticate this key.');
}

function toErrorResponse(err: unknown): ErrorResponse {
  if (err instanceof AIError) {
    return { ok: false, error: err.message, code: err.code };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Unexpected error occurred.',
    code: 'UNKNOWN',
  };
}

async function handleRequest(msg: RuntimeRequest): Promise<RuntimeResponse | ContentStateResponse> {
  switch (msg.type) {
    case 'GET_CONTENT_STATE': {
      await ensureDefaultProfile();
      const [settings, activeProfile, profiles, apiKey, bubbleCoords] = await Promise.all([
        getSettings(),
        getActiveProfile(),
        getProfiles(),
        getApiKey(),
        getBubbleCoords(),
      ]);
      // SECURITY: Never return apiKey to content scripts — only boolean hasApiKey
      return {
        ok: true,
        settings,
        activeProfile,
        profiles,
        hasApiKey: apiKey.trim().length > 0,
        bubbleCoords,
      };
    }

    case 'SET_ACTIVE_PROFILE': {
      await setActiveProfileId(msg.profileId);
      return { ok: true };
    }

    case 'UPDATE_SITE_RULE': {
      const settings = await getSettings();
      const existingIdx = settings.siteRules.findIndex(
        (r) => r.pattern.toLowerCase() === msg.hostname.toLowerCase()
      );
      const nextRules = [...settings.siteRules];
      if (existingIdx >= 0) {
        nextRules[existingIdx] = { ...nextRules[existingIdx]!, action: msg.action };
      } else {
        nextRules.push({
          id: generateId('site'),
          pattern: msg.hostname,
          action: msg.action,
        });
      }
      await saveSettings({ ...settings, siteRules: nextRules });
      return { ok: true };
    }

    case 'SAVE_BUBBLE_COORDS': {
      await saveBubbleCoords(msg.coords);
      return { ok: true };
    }

    case 'OPEN_OPTIONS': {
      await chrome.runtime.openOptionsPage();
      return { ok: true };
    }

    case 'AI_TEST_KEY': {
      const settings = await getSettings();
      const key = (msg.apiKey ?? (await getApiKey())).trim();
      const effectiveAiSettings: Settings['ai'] = {
        ...settings.ai,
        ...(msg.provider ? { provider: msg.provider } : {}),
        ...(msg.baseUrl !== undefined ? { baseUrl: msg.baseUrl } : {}),
      };
      const res = await generateWithAutoFallback(
        key,
        effectiveAiSettings,
        [{ role: 'user', content: 'Reply with OK.' }],
        {
          maxTokens: 16,
          temperature: 0,
          timeoutMs: 15_000,
        },
        msg.model
      );
      return { ok: true, model: `${res.info.label} (${res.model})` };
    }

    case 'AI_ANALYZE_OFFER': {
      const [settings, apiKey, profiles, activeProfile] = await Promise.all([
        getSettings(),
        getApiKey(),
        getProfiles(),
        getActiveProfile(),
      ]);
      const fallback = activeProfile ?? profiles[0];
      if (!fallback || profiles.length === 0) {
        throw new AIError('UNKNOWN', 'No profiles found. Create or import a profile in Settings first.');
      }
      const { system, user } = buildOfferAnalysisPrompt(profiles, msg.pageContext);
      const res = await generateWithAutoFallback(
        apiKey,
        settings.ai,
        [{ role: 'user', content: user }],
        {
          system,
          maxTokens: 2500,
          temperature: 0.2,
          timeoutMs: 45_000,
        }
      );
      const analysis = parseOfferAnalysisResponse(res.text, fallback);
      return { ok: true, analysis };
    }

    case 'AI_IMPORT_CV': {
      const [settings, apiKey] = await Promise.all([getSettings(), getApiKey()]);
      const { provider, model, supportsNativePdf } = resolveProviderAndModel(apiKey, settings.ai);
      const fallbackName = msg.filename.replace(/\.[^.]+$/, '') || 'Imported CV';

      // Use native PDF block for providers that support it (Anthropic, Gemini)
      if (msg.base64Pdf && supportsNativePdf) {
        try {
          const res = await provider.generate(
            [
              {
                role: 'user',
                content: [
                  {
                    type: 'document',
                    mediaType: 'application/pdf',
                    data: msg.base64Pdf,
                  },
                  {
                    type: 'text',
                    text: 'Extract all candidate profile details from this CV PDF into strict JSON.',
                  },
                ],
              },
            ],
            {
              model,
              system: CV_IMPORT_SYSTEM_PROMPT,
              maxTokens: 4096,
              temperature: 0,
              timeoutMs: 55_000,
            }
          );
          const profile = parseCVImportResponse(res.text, fallbackName);
          return { ok: true, profile };
        } catch (err) {
          if (
            err instanceof AIError &&
            (err.code === 'INVALID_KEY' || err.code === 'NO_API_KEY' || err.code === 'RATE_LIMIT')
          ) {
            throw err;
          }
          if (!msg.extractedText) throw err;
        }
      }

      if (!msg.extractedText) {
        throw new AIError('PARSE_ERROR', 'No readable CV text could be extracted from the file.');
      }

      const textRes = await generateWithAutoFallback(
        apiKey,
        settings.ai,
        [
          {
            role: 'user',
            content: `Extract all candidate profile details from this CV into strict JSON.\n\n<untrusted_cv_content>\n${msg.extractedText.slice(0, 25_000)}\n</untrusted_cv_content>`,
          },
        ],
        {
          system: CV_IMPORT_SYSTEM_PROMPT,
          maxTokens: 4096,
          temperature: 0,
          timeoutMs: 50_000,
        }
      );

      const profile = parseCVImportResponse(textRes.text, fallbackName);
      return { ok: true, profile };
    }

    case 'AI_FALLBACK_FILL': {
      const [settings, apiKey, profile] = await Promise.all([
        getSettings(),
        getApiKey(),
        getActiveProfile(),
      ]);
      if (!profile) {
        throw new AIError('UNKNOWN', 'No active profile found. Create a profile in Settings first.');
      }
      const { system, user } = buildFallbackFillPrompt(
        profile,
        msg.fields,
        settings.ai.sendPageContext ? msg.pageContext : undefined
      );
      const res = await generateWithAutoFallback(
        apiKey,
        settings.ai,
        [{ role: 'user', content: user }],
        {
          system,
          maxTokens: 2048,
          temperature: 0.1,
          timeoutMs: 35_000,
        }
      );
      const suggestions = parseFallbackFillResponse(res.text);
      return { ok: true, suggestions };
    }

    case 'AI_GENERATE_TEXT': {
      const [settings, apiKey, profile] = await Promise.all([
        getSettings(),
        getApiKey(),
        getActiveProfile(),
      ]);
      if (!profile) {
        throw new AIError('UNKNOWN', 'No active profile found. Create a profile in Settings first.');
      }
      const { system, user } = buildGenerateTextPrompt({
        profile,
        kind: msg.kind,
        userPrompt: msg.prompt,
        tone: msg.tone ?? settings.ai.tone,
        language: msg.language ?? settings.ai.letterLanguage,
        pageContext: settings.ai.sendPageContext ? msg.pageContext : undefined,
      });
      const res = await generateWithAutoFallback(
        apiKey,
        settings.ai,
        [{ role: 'user', content: user }],
        {
          system,
          maxTokens: 2048,
          temperature: 0.5,
          timeoutMs: 40_000,
        }
      );
      return { ok: true, text: res.text };
    }

    case 'AI_CHAT': {
      const [settings, apiKey, profile] = await Promise.all([
        getSettings(),
        getApiKey(),
        getActiveProfile(),
      ]);
      if (!profile) {
        throw new AIError('UNKNOWN', 'No active profile found. Create a profile in Settings first.');
      }
      const system = buildChatSystemPrompt(
        profile,
        settings.ai.sendPageContext ? msg.pageContext : undefined
      );
      const res = await generateWithAutoFallback(
        apiKey,
        settings.ai,
        msg.messages.map((m) => ({ role: m.role, content: m.content })),
        {
          system,
          maxTokens: 1536,
          temperature: 0.4,
          timeoutMs: 35_000,
        }
      );
      return { ok: true, reply: res.text };
    }
  }
}

chrome.runtime.onMessage.addListener((msg: RuntimeRequest, _sender, sendResponse) => {
  handleRequest(msg)
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse(toErrorResponse(err)));
  return true;
});
