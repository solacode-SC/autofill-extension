import React from 'react';
import { ShieldCheck, Sparkles, Lock, Globe } from 'lucide-react';

export function AboutTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">About AutoFill AI</h2>
        <p className="text-sm text-ink-muted">Version 1.0.0 — Manifest V3</p>
      </div>

      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
          >
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-semibold">AutoFill AI</h3>
            <p className="text-xs text-ink-muted">
              Privacy-first form autofill, CV import, and AI writing assistant.
            </p>
          </div>
        </div>

        <div className="grid gap-3 pt-2 sm:grid-cols-3">
          <div className="neo-card-sm bg-[#ffd6e0]/40 p-3.5 dark:bg-surface">
            <Lock className="mb-2 h-4 w-4 text-zinc-900 dark:text-accent" />
            <div className="text-xs font-bold">Local-first storage</div>
            <p className="mt-1 text-xs text-ink-muted">
              Profiles and your API key live only in <code>chrome.storage.local</code>.
            </p>
          </div>
          <div className="neo-card-sm bg-[#d7f3d0]/45 p-3.5 dark:bg-surface">
            <ShieldCheck className="mb-2 h-4 w-4 text-zinc-900 dark:text-accent" />
            <div className="text-xs font-bold">Zero telemetry</div>
            <p className="mt-1 text-xs text-ink-muted">
              No analytics, no third-party servers. Only talks to your configured AI API when you
              ask.
            </p>
          </div>
          <div className="neo-card-sm bg-[#bfefff]/45 p-3.5 dark:bg-surface">
            <Globe className="mb-2 h-4 w-4 text-zinc-900 dark:text-accent" />
            <div className="text-xs font-bold">Multilingual</div>
            <p className="mt-1 text-xs text-ink-muted">
              Detects forms in English, French, and Arabic (with full RTL support).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
