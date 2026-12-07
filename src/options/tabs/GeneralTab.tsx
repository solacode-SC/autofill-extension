import React from 'react';
import { Keyboard, Palette, Globe, Sparkles, Layout } from 'lucide-react';
import type { FillMode, Settings } from '../../core/schema';
import { ACCENT_PRESETS } from '../../shared/theme';

interface GeneralTabProps {
  settings: Settings;
  onChange: (next: Settings) => void;
}

export function GeneralTab({ settings, onChange }: GeneralTabProps) {
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    onChange({ ...settings, [key]: value });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">General</h2>
        <p className="text-sm text-ink-muted">
          Configure how AutoFill AI behaves on pages, its appearance, and interface language.
        </p>
      </div>

      {/* Default Fill Mode */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 font-medium">
          <Sparkles className="h-4 w-4 text-accent" />
          <h3>Default Fill Mode</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              {
                id: 'ask',
                title: 'Ask first',
                desc: 'Shows a gentle prompt in the bubble before filling.',
              },
              {
                id: 'auto',
                title: 'Auto-fill',
                desc: 'Fills detected forms automatically with a quick Undo toast.',
              },
              {
                id: 'manual',
                title: 'Manual only',
                desc: 'Waits for your click or keyboard shortcut.',
              },
            ] as Array<{ id: FillMode; title: string; desc: string }>
          ).map((opt) => {
            const active = settings.mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('mode', opt.id)}
                className={`rounded-2xl border p-4 text-start transition ${
                  active
                    ? 'border-accent bg-accent-soft'
                    : 'border-surface-border bg-surface hover:border-accent/50'
                }`}
              >
                <div className="text-sm font-semibold">{opt.title}</div>
                <div className="mt-1 text-xs text-ink-muted">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme & Accent */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-5">
        <div className="flex items-center gap-2 font-medium">
          <Palette className="h-4 w-4 text-accent" />
          <h3>Appearance</h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">Theme</label>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1">
              {(['light', 'dark', 'system'] as Settings['theme'][]).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => update('theme', th)}
                  className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                    settings.theme === th
                      ? 'bg-surface-card text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">Accent Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.name}
                  onClick={() => update('accent', preset.value)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    settings.accent === preset.value
                      ? 'scale-110 border-ink'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset.value }}
                  aria-label={preset.name}
                />
              ))}
              <input
                type="color"
                value={settings.accent}
                onChange={(e) => update('accent', e.target.value)}
                className="h-7 w-9 cursor-pointer rounded-lg border border-surface-border bg-transparent p-0.5"
                title="Custom accent color"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Language & Bubble */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-medium">
          <Globe className="h-4 w-4 text-accent" />
          <h3>Language & Bubble</h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              Interface Language
            </label>
            <select
              value={settings.language}
              onChange={(e) => update('language', e.target.value as Settings['language'])}
              className="w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              Default Bubble Position
            </label>
            <select
              value={settings.bubblePosition}
              onChange={(e) =>
                update('bubblePosition', e.target.value as Settings['bubblePosition'])
              }
              className="w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-surface-border bg-surface p-3.5">
          <div className="flex items-center gap-2.5">
            <Layout className="h-4 w-4 text-ink-muted" />
            <div>
              <div className="text-sm font-medium">Always show floating bubble</div>
              <div className="text-xs text-ink-muted">
                Show the bubble even when fewer than 2 fillable fields are detected.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.alwaysShowBubble}
            onChange={(e) => update('alwaysShowBubble', e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>
      </section>

      {/* Shortcut */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-accent" />
            <div>
              <div className="text-sm font-medium">Keyboard Shortcut</div>
              <div className="text-xs text-ink-muted">
                Toggle the assistant or trigger autofill on the active page.
              </div>
            </div>
          </div>
          <kbd className="rounded-xl border border-surface-border bg-surface-muted px-3 py-1.5 font-mono text-xs font-semibold">
            {settings.shortcut}
          </kbd>
        </div>
        <p className="mt-3 text-xs text-ink-muted">
          You can customize Chrome extension shortcuts anytime at{' '}
          <code className="rounded bg-surface-muted px-1.5 py-0.5">
            chrome://extensions/shortcuts
          </code>
          .
        </p>
      </section>
    </div>
  );
}
