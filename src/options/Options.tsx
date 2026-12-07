import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings as SettingsIcon,
  Sparkles,
  ShieldCheck,
  UserCircle2,
  Database,
  Info,
  Check,
  Loader2,
  KeyRound,
  Globe,
  Sliders,
  Sun,
  Moon,
} from 'lucide-react';
import {
  ensureDefaultProfile,
  getActiveProfileId,
  getApiKey,
  getProfiles,
  getSettings,
  saveApiKey,
  saveProfiles,
  saveSettings,
  setActiveProfileId,
} from '../core/storage';
import type { Profile, Settings } from '../core/schema';
import { detectAIProvider } from '../core/ai/detect';
import { applyThemeAndLocale, resolveDarkMode } from '../shared/theme';
import { t } from '../shared/i18n';
import { BrandLogoMark, PeekingMascot } from '../shared/Mascot';
import { GeneralTab } from './tabs/GeneralTab';
import { AITab } from './tabs/AITab';
import { RulesTab } from './tabs/RulesTab';
import { ProfilesTab } from './tabs/ProfilesTab';
import { DataTab } from './tabs/DataTab';
import { AboutTab } from './tabs/AboutTab';

type TabId = 'profiles' | 'general' | 'ai' | 'rules' | 'data' | 'about';

function computeProfileCompleteness(p: Profile | null): number {
  if (!p) return 0;
  const checks = [
    p.personal.firstName,
    p.personal.lastName,
    p.personal.email,
    p.personal.phone,
    p.address.city,
    p.address.country,
    p.links.linkedin || p.links.github || p.links.website,
    p.summary,
    p.skills.length > 0 ? 'yes' : '',
    p.experience.length > 0 ? 'yes' : '',
  ];
  const filled = checks.filter((v) => v && v.trim().length > 0).length;
  return Math.round((filled / checks.length) * 100);
}

export function Options() {
  const [tab, setTab] = useState<TabId>('profiles');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveId] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [savedVisible, setSavedVisible] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  const flashSaved = useCallback(() => {
    setSavedVisible(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedVisible(false), 2000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      await ensureDefaultProfile();
      const [s, profs, actId, key] = await Promise.all([
        getSettings(),
        getProfiles(),
        getActiveProfileId(),
        getApiKey(),
      ]);
      setSettings(s);
      applyThemeAndLocale(s);
      setProfiles(profs);
      setActiveId(actId ?? profs[0]?.id ?? null);
      setApiKey(key);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSettingsChange(next: Settings) {
    setSettings(next);
    applyThemeAndLocale(next);
    await saveSettings(next);
    flashSaved();
  }

  async function handleApiKeyChange(nextKey: string) {
    setApiKey(nextKey);
    await saveApiKey(nextKey);
    flashSaved();
  }

  async function handleProfilesChange(next: Profile[]) {
    setProfiles(next);
    await saveProfiles(next);
    flashSaved();
  }

  async function handleActiveProfileChange(id: string) {
    setActiveId(id);
    await setActiveProfileId(id);
    flashSaved();
  }

  function handleQuickThemeToggle() {
    if (!settings) return;
    const isCurrentlyDark = resolveDarkMode(settings.theme);
    handleSettingsChange({ ...settings, theme: isCurrentlyDark ? 'light' : 'dark' });
  }

  if (loading || !settings) {
    return (
      <div className="neo-canvas flex min-h-screen items-center justify-center text-ink">
        <div className="neo-card flex items-center gap-3 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
          <span className="text-sm font-bold">Loading AutoFill AI...</span>
        </div>
      </div>
    );
  }

  const copy = t(settings.language);
  const isDark = resolveDarkMode(settings.theme);
  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;
  const completeness = computeProfileCompleteness(activeProfile);
  const hasKey = apiKey.trim().length > 0;
  const detectedAI = detectAIProvider(apiKey, settings.ai.provider, settings.ai.baseUrl);
  const totalRules = settings.siteRules.length + settings.fieldRules.length;

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'profiles', label: copy.tabs.profiles, icon: <UserCircle2 className="h-4 w-4" /> },
    { id: 'general', label: copy.tabs.general, icon: <SettingsIcon className="h-4 w-4" /> },
    { id: 'ai', label: copy.tabs.ai, icon: <Sparkles className="h-4 w-4" /> },
    { id: 'rules', label: copy.tabs.rules, icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'data', label: copy.tabs.data, icon: <Database className="h-4 w-4" /> },
    { id: 'about', label: copy.tabs.about, icon: <Info className="h-4 w-4" /> },
  ];

  const hangingTags: Array<{
    label: string;
    bg: string;
    tilt: string;
    targetTab: TabId;
  }> = [
    {
      label: `✦ Mode: ${copy.modes[settings.mode]}`,
      bg: '#fde2e4',
      tilt: '-rotate-2',
      targetTab: 'general',
    },
    {
      label: `👤 ${profiles.length} Profile${profiles.length === 1 ? '' : 's'}`,
      bg: '#dcfce7',
      tilt: 'rotate-1',
      targetTab: 'profiles',
    },
    {
      label: `🌍 ${settings.language.toUpperCase()} Ready`,
      bg: '#dbeafe',
      tilt: '-rotate-1',
      targetTab: 'general',
    },
    {
      label: '🛡 Local-First',
      bg: '#fef3c7',
      tilt: 'rotate-2',
      targetTab: 'data',
    },
    {
      label: `⚡ ${totalRules} Rule${totalRules === 1 ? '' : 's'}`,
      bg: '#ecfccb',
      tilt: '-rotate-2',
      targetTab: 'rules',
    },
    {
      label: hasKey ? `🤖 ${detectedAI.label}` : '🔑 Add AI Key',
      bg: '#ede9fe',
      tilt: 'rotate-1',
      targetTab: 'ai',
    },
  ];

  return (
    <div className="neo-canvas min-h-screen text-ink">
      {/* Full-Width Fixed Top Header */}
      <header className="fixed inset-x-0 top-0 z-40 border-b-2 border-surface-border bg-surface-card/95 shadow-[0_3px_0_var(--af-shadow)] backdrop-blur-md">
        <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark className="h-9 w-9 shrink-0" />
            <h1 className="text-lg font-extrabold tracking-tight text-accent">
              {copy.appName}
            </h1>
          </div>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Settings sections"
          >
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'neo-card-sm bg-accent-soft text-accent'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleQuickThemeToggle}
              className="neo-btn bg-surface-card p-2 text-ink"
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setTab('ai')}
              className="neo-btn flex items-center gap-2 bg-surface-card px-3.5 py-2 text-xs text-ink"
            >
              {savedVisible ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">{copy.saved}!</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5 text-accent" />
                  <span>{hasKey ? detectedAI.label : 'Connect AI'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile scrollable nav bar */}
        <nav className="flex gap-1 overflow-x-auto border-t border-surface-border/20 px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  active ? 'neo-card-sm bg-accent-soft text-accent' : 'text-ink-muted'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Hanging Pastel Status Pills — physically pinned to the header bottom border */}
        <div className="pointer-events-none absolute inset-x-0 top-full hidden md:block">
          <div className="mx-auto flex max-w-7xl items-start justify-around px-10">
            {hangingTags.map((tag) => (
              <button
                key={tag.label}
                type="button"
                onClick={() => setTab(tag.targetTab)}
                className="pointer-events-auto group relative flex flex-col items-center"
              >
                {/* Pin dot sitting directly on the header bottom border */}
                <span className="-mt-[6px] h-2.5 w-2.5 rounded-full border border-white bg-zinc-900 dark:border-slate-900 dark:bg-slate-200" />
                {/* String hanging straight down from the pin */}
                <span className="h-4 w-[2px] bg-zinc-900 dark:bg-slate-300" />
                {/* Tilted pastel tag */}
                <span
                  className={`neo-pill -mt-0.5 px-3.5 py-0.5 text-xs text-zinc-900 transition-transform group-hover:scale-105 ${tag.tilt}`}
                  style={{ backgroundColor: tag.bg }}
                >
                  {tag.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Full-Page Content Area (offset for fixed header + hanging pills) */}
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-32 sm:px-8 md:pt-36">
        {/* Main 2-Column Full-Page Workspace */}
        <div className="grid items-start gap-7 lg:grid-cols-[320px_1fr]">
          {/* Left Sticky Action Card with Peeking Mascot */}
          <aside className="lg:sticky lg:top-36">
            <div className="relative pt-11">
              <div className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2">
                <PeekingMascot className="h-16 w-28" />
              </div>

              <div className="neo-card relative z-20 space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">Fill Responsibly</span>
                  <button
                    type="button"
                    onClick={() => setTab('general')}
                    className="rounded-lg p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                    aria-label="General settings"
                  >
                    <SettingsIcon className="h-4 w-4" />
                  </button>
                </div>

                {/* Active Profile Selector */}
                <div className="rounded-2xl border-2 border-surface-border/20 bg-surface-muted/70 p-3">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                    Active Profile
                  </div>
                  <select
                    value={activeProfile?.id ?? ''}
                    onChange={(e) => handleActiveProfileChange(e.target.value)}
                    className="neo-input w-full px-3 py-2 text-sm font-bold"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
                    <span className="truncate pr-2">
                      {activeProfile?.personal.email || 'No email set yet'}
                    </span>
                    <span className="font-extrabold text-accent">{completeness}%</span>
                  </div>
                </div>

                {/* 3 Pastel Stat Mini-Cards */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="neo-card-sm flex flex-col items-center p-2.5 text-center">
                    <span
                      className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-900 text-zinc-900"
                      style={{ backgroundColor: '#fde2e4' }}
                    >
                      <UserCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[10px] font-semibold text-ink-muted">Profile</span>
                    <span className="text-sm font-extrabold">{completeness}%</span>
                  </div>

                  <div className="neo-card-sm flex flex-col items-center p-2.5 text-center">
                    <span
                      className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-900 text-zinc-900"
                      style={{ backgroundColor: '#ede9fe' }}
                    >
                      <Sliders className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[10px] font-semibold text-ink-muted">Rules</span>
                    <span className="text-sm font-extrabold">{totalRules}</span>
                  </div>

                  <div className="neo-card-sm flex flex-col items-center p-2.5 text-center">
                    <span
                      className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-900 text-zinc-900"
                      style={{ backgroundColor: '#dcfce7' }}
                    >
                      <Globe className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[10px] font-semibold text-ink-muted">Lang</span>
                    <span className="text-sm font-extrabold uppercase">{settings.language}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTab(hasKey ? 'profiles' : 'ai')}
                  className="neo-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  {hasKey ? 'Manage Profiles & CV' : 'Connect Any AI Key'}
                </button>

                <p className="text-center text-[11px] font-medium text-ink-muted">
                  Local-first · Zero telemetry · Manifest V3
                </p>
              </div>
            </div>
          </aside>

          {/* Right Main Content Card */}
          <main className="neo-card min-w-0 overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-surface-border bg-accent-soft px-6 py-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-accent">
                {navItems.find((n) => n.id === tab)?.icon}
                <span>{navItems.find((n) => n.id === tab)?.label}</span>
              </div>
              <span className="rounded-full border-2 border-surface-border bg-surface-card px-2.5 py-0.5 text-[11px] font-bold text-ink">
                v1.0.0
              </span>
            </div>

            <div className="p-5 sm:p-7">
              {tab === 'general' && (
                <GeneralTab settings={settings} onChange={handleSettingsChange} />
              )}
              {tab === 'ai' && (
                <AITab
                  settings={settings}
                  apiKey={apiKey}
                  onSettingsChange={handleSettingsChange}
                  onApiKeyChange={handleApiKeyChange}
                />
              )}
              {tab === 'rules' && (
                <RulesTab
                  settings={settings}
                  activeProfile={activeProfile}
                  onChange={handleSettingsChange}
                />
              )}
              {tab === 'profiles' && (
                <ProfilesTab
                  profiles={profiles}
                  activeProfileId={activeProfileId}
                  hasApiKey={hasKey}
                  onProfilesChange={handleProfilesChange}
                  onActiveProfileChange={handleActiveProfileChange}
                />
              )}
              {tab === 'data' && <DataTab onReloadAll={loadAll} />}
              {tab === 'about' && <AboutTab />}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
