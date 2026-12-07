import React, { useState } from 'react';
import {
  Globe,
  Sliders,
  ShieldBan,
  ShieldAlert,
  Plus,
  Trash2,
  FlaskConical,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_NEVER_FILL_FIELDS,
  PROFILE_PATH_OPTIONS,
  generateId,
  type FieldRule,
  type Profile,
  type Settings,
  type SiteAction,
  type SiteRule,
} from '../../core/schema';
import { matchFieldRule } from '../../core/rules';

interface RulesTabProps {
  settings: Settings;
  activeProfile: Profile | null;
  onChange: (next: Settings) => void;
}

export function RulesTab({ settings, activeProfile, onChange }: RulesTabProps) {
  // Site rules form
  const [sitePattern, setSitePattern] = useState('');
  const [siteAction, setSiteAction] = useState<SiteAction>('auto');

  // Field rules form
  const [matchText, setMatchText] = useState('');
  const [matchType, setMatchType] = useState<'contains' | 'regex'>('contains');
  const [ruleSource, setRuleSource] = useState<'static' | 'profile'>('static');
  const [ruleValue, setRuleValue] = useState('');
  const [ruleProfilePath, setRuleProfilePath] = useState('personal.email');
  const [ruleScope, setRuleScope] = useState('global');
  const [allowCheckbox, setAllowCheckbox] = useState(false);

  // Live tester
  const [testLabel, setTestLabel] = useState('');
  const [testUrl, setTestUrl] = useState('https://jobs.example.com/apply');

  // Block list & Never-fill
  const [blockInput, setBlockInput] = useState('');
  const [neverInput, setNeverInput] = useState('');

  function addSiteRule() {
    const clean = sitePattern.trim();
    if (!clean) return;
    const nextRule: SiteRule = { id: generateId('site'), pattern: clean, action: siteAction };
    onChange({ ...settings, siteRules: [...settings.siteRules, nextRule] });
    setSitePattern('');
  }

  function removeSiteRule(id: string) {
    onChange({ ...settings, siteRules: settings.siteRules.filter((r) => r.id !== id) });
  }

  function addFieldRule() {
    const clean = matchText.trim();
    if (!clean) return;
    const nextRule: FieldRule = {
      id: generateId('field'),
      matchText: clean,
      matchType,
      value: ruleSource === 'static' ? ruleValue : undefined,
      profilePath: ruleSource === 'profile' ? ruleProfilePath : undefined,
      scope: ruleScope.trim() || 'global',
      allowCheckbox,
    };
    onChange({ ...settings, fieldRules: [...settings.fieldRules, nextRule] });
    setMatchText('');
    setRuleValue('');
  }

  function removeFieldRule(id: string) {
    onChange({ ...settings, fieldRules: settings.fieldRules.filter((r) => r.id !== id) });
  }

  function addBlockSite() {
    const clean = blockInput.trim();
    if (!clean || settings.blockList.includes(clean)) return;
    onChange({ ...settings, blockList: [...settings.blockList, clean] });
    setBlockInput('');
  }

  function addNeverFill() {
    const clean = neverInput.trim().toLowerCase();
    if (!clean || settings.neverFillFields.includes(clean)) return;
    onChange({ ...settings, neverFillFields: [...settings.neverFillFields, clean] });
    setNeverInput('');
  }

  const liveMatch = testLabel.trim()
    ? matchFieldRule(testLabel, testUrl, settings.fieldRules, activeProfile)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Rules & Safety</h2>
        <p className="text-sm text-ink-muted">
          Resolution order: Block list → Site rules → Field rules → Keyword matcher → AI fallback.
        </p>
      </div>

      {/* Site Rules */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-medium">
          <Globe className="h-4 w-4 text-accent" />
          <h3>Site Rules</h3>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={sitePattern}
            onChange={(e) => setSitePattern(e.target.value)}
            placeholder="e.g. *.greenhouse.io or jobs.lever.co"
            className="min-w-[200px] flex-1 rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
          <select
            value={siteAction}
            onChange={(e) => setSiteAction(e.target.value as SiteAction)}
            className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          >
            <option value="auto">Auto-fill</option>
            <option value="ask">Ask first</option>
            <option value="manual">Manual</option>
            <option value="never">Never</option>
          </select>
          <button
            type="button"
            onClick={addSiteRule}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>

        {settings.siteRules.length === 0 ? (
          <p className="rounded-xl bg-surface-muted p-3 text-xs text-ink-muted">
            No site rules configured yet. All sites use your default mode ({settings.mode}).
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-surface-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs text-ink-muted">
                <tr>
                  <th className="px-3 py-2">Pattern</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="w-12 px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {settings.siteRules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-3 py-2 font-mono text-xs">{rule.pattern}</td>
                    <td className="px-3 py-2 capitalize">{rule.action}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeSiteRule(rule.id)}
                        className="text-ink-muted hover:text-rose-500"
                        aria-label="Delete rule"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Field Rules + Live Tester */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-medium">
          <Sliders className="h-4 w-4 text-accent" />
          <h3>Field Rules</h3>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={matchText}
            onChange={(e) => setMatchText(e.target.value)}
            placeholder="Match label/name (e.g. How did you hear)"
            className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
          <div className="flex gap-2">
            <select
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as 'contains' | 'regex')}
              className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="contains">Contains</option>
              <option value="regex">Regex</option>
            </select>
            <input
              type="text"
              value={ruleScope}
              onChange={(e) => setRuleScope(e.target.value)}
              placeholder="Scope: global or domain"
              className="flex-1 rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <select
            value={ruleSource}
            onChange={(e) => setRuleSource(e.target.value as 'static' | 'profile')}
            className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          >
            <option value="static">Fill with static value</option>
            <option value="profile">Fill from profile field</option>
          </select>

          {ruleSource === 'static' ? (
            <input
              type="text"
              value={ruleValue}
              onChange={(e) => setRuleValue(e.target.value)}
              placeholder="Static value (e.g. LinkedIn)"
              className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
          ) : (
            <select
              value={ruleProfilePath}
              onChange={(e) => setRuleProfilePath(e.target.value)}
              className="rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            >
              {PROFILE_PATH_OPTIONS.map((opt) => (
                <option key={opt.path} value={opt.path}>
                  {opt.label} ({opt.path})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={allowCheckbox}
              onChange={(e) => setAllowCheckbox(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Allow this rule to toggle matching checkboxes
          </label>
          <button
            type="button"
            onClick={addFieldRule}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" /> Add Field Rule
          </button>
        </div>

        {settings.fieldRules.length > 0 && (
          <div className="space-y-2">
            {settings.fieldRules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-surface-border bg-surface px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div>
                    <span className="rounded bg-accent-soft px-1.5 py-0.5 font-medium text-accent">
                      {r.matchType}
                    </span>{' '}
                    <span className="font-mono font-medium">{r.matchText}</span> →{' '}
                    <span className="font-semibold">
                      {r.profilePath ? `{${r.profilePath}}` : `"${r.value ?? ''}"`}
                    </span>
                  </div>
                  <div className="text-ink-muted">Scope: {r.scope}</div>
                </div>
                <button
                  type="button"
                  onClick={() => removeFieldRule(r.id)}
                  className="text-ink-muted hover:text-rose-500"
                  aria-label="Delete field rule"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Live Field Rule Tester */}
        <div className="rounded-xl border border-dashed border-surface-border bg-surface-muted/60 p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <FlaskConical className="h-3.5 w-3.5 text-accent" />
            Live Rule Tester
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={testLabel}
              onChange={(e) => setTestLabel(e.target.value)}
              placeholder="Sample field label or name..."
              className="rounded-lg border border-surface-border bg-surface-card px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent"
            />
            <input
              type="text"
              value={testUrl}
              onChange={(e) => setTestUrl(e.target.value)}
              placeholder="Sample page URL..."
              className="rounded-lg border border-surface-border bg-surface-card px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent"
            />
          </div>
          {testLabel.trim() && (
            <div className="text-xs">
              {liveMatch ? (
                <span className="text-emerald-600 dark:text-emerald-400">
                  Matched rule <code>{liveMatch.rule.matchText}</code> →{' '}
                  <strong>{liveMatch.value}</strong>
                </span>
              ) : (
                <span className="text-ink-muted">
                  No field rule matched (would fall back to keyword matcher).
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Block List */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-medium">
          <ShieldBan className="h-4 w-4 text-accent" />
          <h3>Block List</h3>
        </div>
        <p className="text-xs text-ink-muted">
          AutoFill AI does nothing and hides the bubble on sites matching these domains.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={blockInput}
            onChange={(e) => setBlockInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addBlockSite()}
            placeholder="e.g. bank.example.com or *.gov"
            className="flex-1 rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={addBlockSite}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Block
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {settings.blockList.map((site) => (
            <span
              key={site}
              className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface px-3 py-1 text-xs font-mono"
            >
              {site}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    blockList: settings.blockList.filter((s) => s !== site),
                  })
                }
                className="text-ink-muted hover:text-rose-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Never-Fill Fields */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 text-accent" />
            <h3>Never-Fill Sensitive Keywords</h3>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...settings, neverFillFields: DEFAULT_NEVER_FILL_FIELDS })}
            className="flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset defaults
          </button>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={neverInput}
            onChange={(e) => setNeverInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addNeverFill()}
            placeholder="Add sensitive keyword..."
            className="flex-1 rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={addNeverFill}
            className="rounded-xl border border-surface-border bg-surface px-4 py-2 text-sm font-medium hover:border-accent"
          >
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {settings.neverFillFields.map((kw) => (
            <span
              key={kw}
              className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1 text-xs"
            >
              {kw}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    neverFillFields: settings.neverFillFields.filter((k) => k !== kw),
                  })
                }
                className="text-ink-muted hover:text-rose-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
