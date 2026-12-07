import React, { useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { Settings } from '../../core/schema';
import type { RuntimeResponse } from '../../shared/messages';
import { detectAIProvider } from '../../core/ai/detect';

interface AITabProps {
  settings: Settings;
  apiKey: string;
  onSettingsChange: (next: Settings) => void;
  onApiKeyChange: (key: string) => void;
}

export function AITab({ settings, apiKey, onSettingsChange, onApiKeyChange }: AITabProps) {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const detected = detectAIProvider(apiKey, settings.ai.provider, settings.ai.baseUrl);
  const effectiveModel = settings.ai.model.trim() || detected.defaultModel;

  function updateAI<K extends keyof Settings['ai']>(key: K, value: Settings['ai'][K]) {
    onSettingsChange({
      ...settings,
      ai: { ...settings.ai, [key]: value },
    });
  }

  async function handleTestKey() {
    setTesting(true);
    setTestResult(null);
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'AI_TEST_KEY',
        apiKey: apiKey.trim(),
        model: effectiveModel,
        provider: settings.ai.provider,
        baseUrl: settings.ai.baseUrl,
      })) as RuntimeResponse<{ model?: string }>;
      if (resp.ok) {
        setTestResult({
          ok: true,
          message: `Connected to ${resp.model ?? detected.label}.`,
        });
      } else {
        setTestResult({ ok: false, message: resp.error });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to test API key.',
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold">AI Assistant</h2>
        <p className="text-sm text-ink-muted">
          Paste any AI API key (OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, xAI, or custom)
          — AutoFill AI detects your provider automatically.
        </p>
      </div>

      {/* API Key & Auto-Detection */}
      <section className="neo-card-sm space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <KeyRound className="h-4 w-4 text-accent" />
            <h3>API Key & Auto-Detection</h3>
          </div>
          {apiKey.trim() && (
            <span className="neo-pill inline-flex items-center gap-1.5 bg-accent-soft px-3 py-1 text-xs text-ink">
              <Wand2 className="h-3.5 w-3.5" />
              {settings.ai.provider === 'auto' ? `Auto-detected: ${detected.label}` : detected.label}
            </span>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-ink-muted">
            API Key (paste any provider key)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => {
                  setTestResult(null);
                  onApiKeyChange(e.target.value);
                }}
                placeholder="sk-... / sk-ant-... / AIza... / gsk_... / sk-or-... / xai-..."
                autoComplete="off"
                spellCheck={false}
                className="neo-input w-full py-2 pl-3 pr-10 font-mono text-sm"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute inset-y-0 right-2.5 flex items-center text-ink-muted hover:text-ink"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="button"
              disabled={testing || !apiKey.trim()}
              onClick={handleTestKey}
              className="neo-btn-primary flex items-center gap-2 px-4 py-2 text-sm"
            >
              {testing && <Loader2 className="h-4 w-4 animate-spin" />}
              Test key
            </button>
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">
            Stored exclusively in <code>chrome.storage.local</code>, never synced, never exported,
            and never accessible to web pages or content scripts.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-muted">Provider</label>
            <select
              value={settings.ai.provider}
              onChange={(e) => {
                const nextProv = e.target.value as Settings['ai']['provider'];
                onSettingsChange({
                  ...settings,
                  ai: { ...settings.ai, provider: nextProv, model: '' },
                });
              }}
              className="neo-input w-full px-3 py-2 text-sm font-medium"
            >
              <option value="auto">Auto-detect from API key (Recommended)</option>
              <option value="deepseek">DeepSeek</option>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="gemini">Google Gemini</option>
              <option value="openrouter">OpenRouter</option>
              <option value="groq">Groq</option>
              <option value="xai">xAI (Grok)</option>
              <option value="mistral">Mistral AI</option>
              <option value="custom">Custom OpenAI-Compatible Endpoint</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-muted">
              Model (leave blank for auto: <code>{detected.defaultModel}</code>)
            </label>
            <input
              type="text"
              list="af-models"
              value={settings.ai.model}
              onChange={(e) => updateAI('model', e.target.value)}
              placeholder={detected.defaultModel}
              className="neo-input w-full px-3 py-2 text-sm"
            />
            <datalist id="af-models">
              {detected.suggestedModels.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>

        {settings.ai.provider === 'custom' && (
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-muted">
              Custom OpenAI-Compatible Chat Completions URL
            </label>
            <input
              type="url"
              value={settings.ai.baseUrl}
              onChange={(e) => updateAI('baseUrl', e.target.value)}
              placeholder="https://api.deepseek.com/v1/chat/completions"
              className="neo-input w-full px-3 py-2 font-mono text-xs"
            />
          </div>
        )}

        {testResult && (
          <div
            className={`flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-xs font-bold ${
              testResult.ok
                ? 'border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-600 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}
      </section>

      {/* AI Feature Toggles */}
      <section className="neo-card-sm space-y-3 p-5">
        <div className="mb-1 flex items-center gap-2 font-bold">
          <Sparkles className="h-4 w-4 text-accent" />
          <h3>Capabilities & Writing Style</h3>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-surface-border/30 bg-surface-muted/50 p-3.5">
          <div>
            <div className="text-sm font-bold">Use AI for unmatched & open-ended fields</div>
            <div className="text-xs text-ink-muted">
              Suggest answers for fields below confidence threshold or essay questions (always asks
              for your approval first).
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.ai.useForUnmatched}
            onChange={(e) => updateAI('useForUnmatched', e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-surface-border/30 bg-surface-muted/50 p-3.5">
          <div>
            <div className="text-sm font-bold">Enable Cover Letter & Write tab</div>
            <div className="text-xs text-ink-muted">
              Draft tailored cover letters and custom responses directly in the floating bubble.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.ai.allowCoverLetter}
            onChange={(e) => updateAI('allowCoverLetter', e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-surface-border/30 bg-surface-muted/50 p-3.5">
          <div>
            <div className="text-sm font-bold">Include page job description as context</div>
            <div className="text-xs text-ink-muted">
              Sends visible job/page text alongside your profile when drafting letters or answering
              open-ended questions.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.ai.sendPageContext}
            onChange={(e) => updateAI('sendPageContext', e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>

        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-muted">Default Tone</label>
            <select
              value={settings.ai.tone}
              onChange={(e) => updateAI('tone', e.target.value as Settings['ai']['tone'])}
              className="neo-input w-full px-3 py-2 text-sm"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
              <option value="enthusiastic">Enthusiastic</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-muted">
              Writing Language
            </label>
            <select
              value={settings.ai.letterLanguage}
              onChange={(e) =>
                updateAI('letterLanguage', e.target.value as Settings['ai']['letterLanguage'])
              }
              className="neo-input w-full px-3 py-2 text-sm"
            >
              <option value="auto">Auto (match page)</option>
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="ar">العربية</option>
            </select>
          </div>
        </div>
      </section>

      {/* Privacy Notice */}
      <section className="neo-card-sm bg-accent-soft/60 p-4">
        <div className="flex items-start gap-2.5 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div className="space-y-1">
            <div className="font-bold text-ink">What is sent to the AI API?</div>
            <p className="text-ink-muted">
              Only the minimum data required for the action you trigger: your CV file (for CV
              import), or your active profile + unmatched field labels (+ visible page text only if
              enabled above). All requests run inside the background service worker directly to your
              detected provider.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
