import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Settings as SettingsIcon,
  Undo2,
  AlertTriangle,
  ShieldBan,
  User,
  CheckCircle2,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import {
  ensureDefaultProfile,
  getActiveProfileId,
  getProfiles,
  getSettings,
  setActiveProfileId,
} from '../core/storage';
import type { Profile, Settings, SiteAction } from '../core/schema';
import type { PageStatusResponse } from '../shared/messages';
import { applyThemeAndLocale } from '../shared/theme';
import { t } from '../shared/i18n';
import { BrandLogoMark, PeekingMascot } from '../shared/Mascot';

export function Popup() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveId] = useState<string>('');
  const [pageStatus, setPageStatus] = useState<PageStatusResponse | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        await ensureDefaultProfile();
        const [s, profs, actId] = await Promise.all([
          getSettings(),
          getProfiles(),
          getActiveProfileId(),
        ]);
        if (!mounted) return;
        setSettings(s);
        applyThemeAndLocale(s);
        setProfiles(profs);
        setActiveId(actId ?? profs[0]?.id ?? '');

        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const tab = tabs[0];
        if (tab?.id && tab.url && /^https?:|^file:/i.test(tab.url)) {
          setTabId(tab.id);
          try {
            const resp = (await chrome.tabs.sendMessage(tab.id, {
              type: 'POPUP_GET_PAGE_STATUS',
            })) as PageStatusResponse | undefined;
            if (mounted && resp?.ok) {
              setPageStatus(resp);
            }
          } catch {
            if (mounted) setPageError('reload');
          }
        } else {
          if (mounted) setPageError('unsupported');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const lang = settings?.language ?? 'en';
  const copy = t(lang);

  async function handleProfileChange(nextId: string) {
    setActiveId(nextId);
    await setActiveProfileId(nextId);
    if (tabId) {
      chrome.tabs.sendMessage(tabId, { type: 'REFRESH_STATE' }).catch(() => {});
    }
  }

  async function handleFillPage() {
    if (!tabId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const resp = (await chrome.tabs.sendMessage(tabId, {
        type: 'POPUP_FILL_PAGE',
      })) as { ok: boolean; filledCount?: number; error?: string } | undefined;
      if (resp?.ok) {
        setFeedback(copy.bubble.filledToast(resp.filledCount ?? 0));
        const status = (await chrome.tabs.sendMessage(tabId, {
          type: 'POPUP_GET_PAGE_STATUS',
        })) as PageStatusResponse | undefined;
        if (status?.ok) setPageStatus(status);
      }
    } catch {
      setPageError('reload');
    } finally {
      setBusy(false);
    }
  }

  async function ensureContentScriptInjected(targetTabId: number): Promise<boolean> {
    try {
      const files = chrome.runtime.getManifest().content_scripts?.[0]?.js ?? [];
      if (files.length === 0) return false;
      await chrome.scripting.executeScript({
        target: { tabId: targetTabId },
        files,
      });
      await new Promise((r) => setTimeout(r, 250));
      return true;
    } catch {
      return false;
    }
  }

  async function handleOpenBubble() {
    if (!tabId) return;
    setBusy(true);
    try {
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_BUBBLE' });
      } catch {
        const injected = await ensureContentScriptInjected(tabId);
        if (!injected) {
          setPageError('reload');
          return;
        }
        await chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_BUBBLE' });
      }
      window.close();
    } catch {
      setPageError('reload');
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (!tabId) return;
    setBusy(true);
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'POPUP_UNDO_FILL' });
      const status = (await chrome.tabs.sendMessage(tabId, {
        type: 'POPUP_GET_PAGE_STATUS',
      })) as PageStatusResponse | undefined;
      if (status?.ok) setPageStatus(status);
      setFeedback('Restored previous values');
    } finally {
      setBusy(false);
    }
  }

  async function handleSiteRuleChange(action: SiteAction) {
    if (!pageStatus?.hostname) return;
    await chrome.runtime.sendMessage({
      type: 'UPDATE_SITE_RULE',
      hostname: pageStatus.hostname,
      action,
    });
    setPageStatus((prev) =>
      prev ? { ...prev, effectiveMode: action, isBlocked: action === 'never' } : prev
    );
    if (tabId) {
      chrome.tabs.sendMessage(tabId, { type: 'REFRESH_STATE' }).catch(() => {});
    }
  }

  if (loading) {
    return (
      <div className="neo-canvas flex h-[360px] items-center justify-center text-ink">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="neo-canvas flex min-h-[380px] flex-col justify-between p-3.5 text-ink">
      {/* Top compact cream navbar */}
      <div className="neo-card-sm mb-2 flex items-center justify-between bg-[#fafbef] px-3 py-2 dark:bg-surface-card">
        <div className="flex items-center gap-2">
          <BrandLogoMark className="h-7 w-7" />
          <div>
            <h1 className="text-sm font-extrabold leading-tight text-emerald-600 dark:text-emerald-400">
              {copy.appName}
            </h1>
            <p className="max-w-[170px] truncate text-[10px] font-semibold text-ink-muted">
              {pageStatus?.hostname || 'Browser page'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => chrome.runtime.openOptionsPage()}
          className="neo-btn bg-white p-1.5 text-ink dark:bg-surface-muted"
          title={copy.popup.openSettings}
          aria-label={copy.popup.openSettings}
        >
          <SettingsIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Main Card with Peeking Mascot */}
      <div className="relative pt-9">
        <div className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2">
          <PeekingMascot className="h-12 w-24" />
        </div>

        <div className="neo-card relative z-20 space-y-3 p-3.5">
          {/* Active Profile Box */}
          <div className="rounded-xl border-2 border-zinc-900/15 bg-surface-muted/70 p-2.5 dark:border-white/15">
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-ink-muted">
              <User className="h-3.5 w-3.5" />
              {copy.popup.activeProfile}
            </label>
            <select
              value={activeProfileId}
              onChange={(e) => handleProfileChange(e.target.value)}
              className="neo-input w-full px-2.5 py-1.5 text-xs font-bold"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.personal.email ? `(${p.personal.email})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Page Status & Fill CTA */}
          {pageError === 'unsupported' ? (
            <div className="rounded-xl border-2 border-dashed border-zinc-900/20 bg-surface-muted p-3 text-xs font-medium text-ink-muted">
              {copy.popup.unsupportedPage}
            </div>
          ) : pageError === 'reload' ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy || !tabId}
                onClick={handleOpenBubble}
                className="neo-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs"
              >
                <MessageSquare className="h-4 w-4" />
                Open Floating Bubble on This Tab
              </button>
              <div className="rounded-xl border-2 border-dashed border-zinc-900/20 bg-surface-muted p-2.5 text-[11px] font-medium text-ink-muted">
                If this tab was open before reloading the extension, click above or refresh the tab
                once.
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pageStatus?.crossOriginWarning && (
                <div className="flex items-start gap-2 rounded-xl border-2 border-amber-500 bg-amber-100 p-2 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{copy.popup.crossOriginWarn}</span>
                </div>
              )}

              {pageStatus?.isBlocked ? (
                <div className="flex items-center gap-2 rounded-xl border-2 border-zinc-900/20 bg-surface-muted p-2.5 text-xs font-semibold text-ink-muted">
                  <ShieldBan className="h-4 w-4 shrink-0" />
                  <span>{copy.popup.blockedSite}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={busy || !pageStatus || pageStatus.fillableCount === 0}
                    onClick={handleFillPage}
                    className="neo-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {copy.popup.fillPage}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleOpenBubble}
                    className="neo-btn flex w-full items-center justify-center gap-2 bg-[#eef2ff] px-4 py-2 text-xs text-indigo-900 dark:bg-surface-muted dark:text-ink"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Open Floating Bubble (Fill / Match / AI)
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <span
                      className="inline-block h-2 w-2 rounded-full border border-zinc-900"
                      style={{
                        backgroundColor:
                          pageStatus && pageStatus.fillableCount > 0 ? '#4ade80' : '#cbd5e1',
                      }}
                    />
                    <span>
                      {pageStatus && pageStatus.fillableCount > 0
                        ? copy.popup.fieldsDetected(pageStatus.fillableCount)
                        : copy.popup.noFields}
                    </span>
                  </div>

                  {pageStatus?.canUndo && (
                    <button
                      type="button"
                      onClick={handleUndo}
                      className="neo-btn flex w-full items-center justify-center gap-1.5 bg-[#fef3c7] px-3 py-1.5 text-xs text-zinc-900"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      {copy.popup.undoFill}
                    </button>
                  )}
                </div>
              )}

              {feedback && (
                <div className="flex items-center gap-1.5 rounded-xl border-2 border-emerald-600 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{feedback}</span>
                </div>
              )}

              {/* Site Rule Chunky Pills */}
              {pageStatus?.hostname && (
                <div className="pt-1">
                  <div className="mb-1.5 text-[11px] font-bold text-ink-muted">
                    {copy.popup.siteBehavior}:{' '}
                    <span className="text-ink">{pageStatus.hostname}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['ask', 'auto', 'manual', 'never'] as SiteAction[]).map((action) => {
                      const active = pageStatus.effectiveMode === action;
                      return (
                        <button
                          key={action}
                          type="button"
                          onClick={() => handleSiteRuleChange(action)}
                          className={`rounded-xl border-2 px-1.5 py-1.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-zinc-900 bg-[#e9f59d] text-zinc-900 shadow-[2px_2px_0_#18181b]'
                              : 'border-zinc-900/15 bg-surface-muted text-ink-muted hover:border-zinc-900 dark:border-white/15'
                          }`}
                        >
                          {copy.modes[action]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between px-1 text-[11px] font-semibold text-ink-muted">
        <span>{settings?.shortcut ?? 'Ctrl+Shift+Y'}</span>
        <button
          type="button"
          onClick={() => chrome.runtime.openOptionsPage()}
          className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          {copy.popup.openSettings} →
        </button>
      </div>
    </div>
  );
}
