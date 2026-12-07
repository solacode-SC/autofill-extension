import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ScannedField } from '../../core/matcher';
import type { BubbleCoords, Profile, Settings } from '../../core/schema';
import type { ChatTurn, RuntimeResponse } from '../../shared/messages';
import {
  buildLocalTailorPrompt,
  rankProfilesLocally,
  type OfferAnalysis,
} from '../../core/ai/offer-matcher';
import { t } from '../../shared/i18n';

export interface BubbleWidgetProps {
  settings: Settings;
  fields: ScannedField[];
  profiles: Profile[];
  activeProfileId: string | null;
  pageUrl: string;
  hasApiKey: boolean;
  canUndo: boolean;
  crossOriginWarning: boolean;
  initialCoords: BubbleCoords | null;
  showAskPrompt: boolean;
  toastMessage: string | null;
  expanded: boolean;
  onToggleExpanded: (next: boolean) => void;
  onSwitchProfile: (profileId: string) => void;
  onDismissAsk: () => void;
  onFillSelected: (enabledIds: Set<string>) => void;
  onApplyAISuggestions: (suggestions: Record<string, string>) => void;
  onUndo: () => void;
  onNeverThisSite: () => void;
  onInsertFocused: (text: string) => boolean;
  onSaveCoords: (coords: BubbleCoords) => void;
  getPageContext: () => string;
}

type BubbleTab = 'fill' | 'match' | 'write' | 'chat';

export function BubbleWidget({
  settings,
  fields,
  profiles,
  activeProfileId,
  pageUrl,
  hasApiKey,
  canUndo,
  crossOriginWarning,
  initialCoords,
  showAskPrompt,
  toastMessage,
  expanded,
  onToggleExpanded,
  onSwitchProfile,
  onDismissAsk,
  onFillSelected,
  onApplyAISuggestions,
  onUndo,
  onNeverThisSite,
  onInsertFocused,
  onSaveCoords,
  getPageContext,
}: BubbleWidgetProps) {
  const copy = t(settings.language);
  const isRtl = settings.language === 'ar';

  const [activeTab, setActiveTab] = useState<BubbleTab>('fill');
  const [enabledIds, setEnabledIds] = useState<Set<string>>(
    () => new Set(fields.filter((f) => f.enabled).map((f) => f.fieldId))
  );

  // Sync enabledIds when scanned fields change
  useEffect(() => {
    setEnabledIds(new Set(fields.filter((f) => f.enabled).map((f) => f.fieldId)));
  }, [fields]);

  // Drag position state
  const [coords, setCoords] = useState<BubbleCoords | null>(initialCoords);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // AI Fallback Fill state
  const [aiFillLoading, setAiFillLoading] = useState(false);
  const [aiFillError, setAiFillError] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, string>>({});
  const [aiChecked, setAiChecked] = useState<Set<string>>(new Set());

  // Write tab state
  const [writeKind, setWriteKind] = useState<'cover-letter' | 'custom'>('cover-letter');
  const [writePrompt, setWritePrompt] = useState('');
  const [writeTone, setWriteTone] = useState<Settings['ai']['tone']>(settings.ai.tone);
  const [writeLang, setWriteLang] = useState<Settings['ai']['letterLanguage']>(
    settings.ai.letterLanguage
  );
  const [writeOutput, setWriteOutput] = useState('');
  const [writeLoading, setWriteLoading] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [insertNotice, setInsertNotice] = useState<string | null>(null);

  // Chat tab state
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Offer Match & Optimizer tab state (auto based on opened window)
  const [offerAnalysis, setOfferAnalysis] = useState<OfferAnalysis | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const lastAnalyzedUrlRef = useRef<string>('');

  // Instant zero-latency local profile ranking against the opened window
  const localMatch = useMemo(() => {
    const ctx = getPageContext();
    const { ranked } = rankProfilesLocally(profiles, ctx);
    const top = ranked[0];
    const bestProf =
      profiles.find((p) => p.id === top?.profileId) ?? profiles[0] ?? null;
    const localPrompt = bestProf
      ? buildLocalTailorPrompt(bestProf, document.title, ctx, top?.missingKeywords ?? [])
      : '';
    return { ranked, top, localPrompt };
  }, [profiles, getPageContext]);

  const runDeepOfferAnalysis = useCallback(async () => {
    if (!hasApiKey || profiles.length === 0) return;
    setOfferLoading(true);
    setOfferError(null);
    lastAnalyzedUrlRef.current = pageUrl;
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'AI_ANALYZE_OFFER',
        pageContext: getPageContext(),
      })) as RuntimeResponse<{ analysis: OfferAnalysis }>;

      if (!resp.ok) {
        setOfferError(resp.error);
        return;
      }
      setOfferAnalysis(resp.analysis);
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Offer analysis failed.');
    } finally {
      setOfferLoading(false);
    }
  }, [hasApiKey, profiles.length, pageUrl, getPageContext]);

  // Auto-analyze the opened window whenever the user opens the Match tab on a new page
  useEffect(() => {
    if (
      expanded &&
      activeTab === 'match' &&
      hasApiKey &&
      settings.ai.sendPageContext &&
      lastAnalyzedUrlRef.current !== pageUrl &&
      !offerLoading
    ) {
      runDeepOfferAnalysis();
    }
  }, [
    expanded,
    activeTab,
    hasApiKey,
    settings.ai.sendPageContext,
    pageUrl,
    offerLoading,
    runDeepOfferAnalysis,
  ]);

  // Keyboard Escape to close panel
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded, onToggleExpanded]);

  const fillableFields = fields.filter((f) => f.suggestedValue !== null && f.suggestedValue !== '');
  const unmatchedFields = fields.filter((f) => f.suggestedValue === null || f.suggestedValue === '');

  function handlePointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('button[data-nodrag="true"]')) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.moved = true;
      }
      const nextX = Math.max(8, Math.min(window.innerWidth - 64, dragRef.current.origX + dx));
      const nextY = Math.max(8, Math.min(window.innerHeight - 64, dragRef.current.origY + dy));
      setCoords({ x: nextX, y: nextY });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (dragRef.current?.moved && wrapRef.current) {
        const finalRect = wrapRef.current.getBoundingClientRect();
        onSaveCoords({ x: finalRect.left, y: finalRect.top });
      }
      setTimeout(() => {
        dragRef.current = null;
      }, 0);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  async function handleAskAIFallback() {
    if (unmatchedFields.length === 0) return;
    setAiFillLoading(true);
    setAiFillError(null);
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'AI_FALLBACK_FILL',
        fields: unmatchedFields.slice(0, 15).map((f) => ({
          fieldId: f.fieldId,
          label: f.label,
          placeholder: f.placeholder,
          name: f.name,
          inputType: f.inputType,
          isTextarea: f.isTextarea,
          options: f.options,
        })),
        pageContext: settings.ai.sendPageContext ? getPageContext() : undefined,
      })) as RuntimeResponse<{ suggestions: Record<string, string | null> }>;

      if (!resp.ok) {
        setAiFillError(resp.error);
        return;
      }

      const valid: Record<string, string> = {};
      for (const [k, v] of Object.entries(resp.suggestions)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          valid[k] = v.trim();
        }
      }
      setAiSuggestions(valid);
      setAiChecked(new Set(Object.keys(valid)));
      if (Object.keys(valid).length === 0) {
        setAiFillError('AI did not find enough facts in your profile to answer these fields.');
      }
    } catch (err) {
      setAiFillError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setAiFillLoading(false);
    }
  }

  async function handleGenerateWrite() {
    setWriteLoading(true);
    setWriteError(null);
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'AI_GENERATE_TEXT',
        kind: writeKind,
        prompt:
          writePrompt.trim() ||
          (writeKind === 'cover-letter'
            ? 'Write a tailored cover letter for this role based on my profile.'
            : 'Write a concise professional response.'),
        pageContext: settings.ai.sendPageContext ? getPageContext() : undefined,
        tone: writeTone,
        language: writeLang,
      })) as RuntimeResponse<{ text: string }>;

      if (!resp.ok) {
        setWriteError(resp.error);
        return;
      }
      setWriteOutput(resp.text);
    } catch (err) {
      setWriteError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setWriteLoading(false);
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;
    const nextHistory: ChatTurn[] = [...chatHistory, { role: 'user', content: trimmed }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'AI_CHAT',
        messages: nextHistory,
        pageContext: settings.ai.sendPageContext ? getPageContext() : undefined,
      })) as RuntimeResponse<{ reply: string }>;

      if (!resp.ok) {
        setChatError(resp.error);
        return;
      }
      setChatHistory([...nextHistory, { role: 'assistant', content: resp.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setChatLoading(false);
    }
  }

  function handleCopy(text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedFlag(true);
    setTimeout(() => setCopiedFlag(false), 1400);
  }

  function handleInsert(text: string) {
    const ok = onInsertFocused(text);
    setInsertNotice(ok ? 'Inserted!' : 'Click a text field on the page first.');
    setTimeout(() => setInsertNotice(null), 2000);
  }

  const posStyle: React.CSSProperties = coords
    ? {
        left: `${Math.max(8, Math.min(coords.x, window.innerWidth - (expanded ? 380 : 68)))}px`,
        top: `${Math.max(8, Math.min(coords.y, window.innerHeight - (expanded ? 540 : 68)))}px`,
      }
    : settings.bubblePosition === 'bottom-left'
      ? { left: '20px', bottom: '20px' }
      : { right: '20px', bottom: '20px' };

  return (
    <div ref={wrapRef} className="af-wrap" style={posStyle} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Auto-fill Toast */}
      {toastMessage && !expanded && (
        <div className="af-card af-toast" role="status" aria-live="polite">
          <span>{toastMessage}</span>
          {canUndo && (
            <button type="button" className="af-btn" onClick={onUndo}>
              {copy.bubble.undo}
            </button>
          )}
        </div>
      )}

      {/* Ask Mode Gentle Prompt */}
      {showAskPrompt && !expanded && (
        <div className="af-card af-prompt" role="dialog" aria-label="AutoFill AI prompt">
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
            {copy.bubble.askTitle(fillableFields.length)}
          </div>
          {crossOriginWarning && (
            <div className="af-warn" style={{ marginBottom: 8 }}>
              {copy.popup.crossOriginWarn}
            </div>
          )}
          <div className="af-row">
            <button
              type="button"
              className="af-btn af-btn-primary"
              onClick={() => onFillSelected(enabledIds)}
            >
              {copy.bubble.fill}
            </button>
            <button type="button" className="af-btn" onClick={onDismissAsk}>
              {copy.bubble.skip}
            </button>
            <button type="button" className="af-btn-ghost" onClick={onNeverThisSite}>
              {copy.bubble.neverSite}
            </button>
          </div>
        </div>
      )}

      {/* Expanded Panel */}
      {expanded && (
        <div className="af-card af-panel" role="dialog" aria-label="AutoFill AI panel">
          <div className="af-header" onPointerDown={handlePointerDown}>
            <div className="af-title">
              <span className="af-dot">✦</span>
              <span>{copy.appName}</span>
            </div>
            <button
              type="button"
              data-nodrag="true"
              className="af-btn-ghost"
              onClick={() => onToggleExpanded(false)}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="af-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'fill'}
              className={`af-tab ${activeTab === 'fill' ? 'active' : ''}`}
              onClick={() => setActiveTab('fill')}
            >
              {copy.bubble.tabFill} ({fillableFields.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'match'}
              className={`af-tab ${activeTab === 'match' ? 'active' : ''}`}
              onClick={() => setActiveTab('match')}
            >
              Match {offerAnalysis ? `${offerAnalysis.overallScore}%` : localMatch.top ? `${localMatch.top.score}%` : ''}
            </button>
            {settings.ai.allowCoverLetter && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'write'}
                className={`af-tab ${activeTab === 'write' ? 'active' : ''}`}
                onClick={() => setActiveTab('write')}
              >
                {copy.bubble.tabWrite}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              className={`af-tab ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              {copy.bubble.tabChat}
            </button>
          </div>

          <div className="af-body">
            {crossOriginWarning && <div className="af-warn">{copy.popup.crossOriginWarn}</div>}

            {/* TAB 1: FILL */}
            {activeTab === 'fill' && (
              <>
                <div className="af-row" style={{ justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="af-btn af-btn-primary"
                    disabled={enabledIds.size === 0}
                    onClick={() => onFillSelected(enabledIds)}
                  >
                    {copy.bubble.fill} ({enabledIds.size})
                  </button>
                  {canUndo && (
                    <button type="button" className="af-btn" onClick={onUndo}>
                      {copy.bubble.undo}
                    </button>
                  )}
                </div>

                {fillableFields.length === 0 ? (
                  <div className="af-note">{copy.popup.noFields}</div>
                ) : (
                  fillableFields.map((f) => {
                    const checked = enabledIds.has(f.fieldId);
                    return (
                      <label key={f.fieldId} className="af-field-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = new Set(enabledIds);
                            if (e.target.checked) next.add(f.fieldId);
                            else next.delete(f.fieldId);
                            setEnabledIds(next);
                          }}
                        />
                        <div className="af-field-meta">
                          <div className="af-field-label">{f.label}</div>
                          <div className="af-field-val">{f.suggestedValue}</div>
                        </div>
                        <span className="af-conf">{Math.round(f.confidence * 100)}%</span>
                      </label>
                    );
                  })
                )}

                {/* AI Fallback for Unmatched Fields */}
                {unmatchedFields.length > 0 && settings.ai.useForUnmatched && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(148,163,184,0.2)',
                      paddingTop: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div className="af-note">
                      {unmatchedFields.length} unmatched field(s).{' '}
                      <strong>{copy.bubble.whatIsSent}</strong> Active profile + field labels
                      {settings.ai.sendPageContext ? ' + visible page text' : ''}.
                    </div>
                    <button
                      type="button"
                      className="af-btn"
                      disabled={aiFillLoading || !hasApiKey}
                      onClick={handleAskAIFallback}
                    >
                      {aiFillLoading
                        ? 'Asking AI...'
                        : hasApiKey
                          ? copy.bubble.aiFillUnmatched
                          : 'Add API key in Settings to use AI'}
                    </button>
                    {aiFillError && <div className="af-err">{aiFillError}</div>}

                    {Object.keys(aiSuggestions).length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {Object.entries(aiSuggestions).map(([fid, val]) => {
                          const fld = unmatchedFields.find((u) => u.fieldId === fid);
                          return (
                            <label key={fid} className="af-field-row">
                              <input
                                type="checkbox"
                                checked={aiChecked.has(fid)}
                                onChange={(e) => {
                                  const next = new Set(aiChecked);
                                  if (e.target.checked) next.add(fid);
                                  else next.delete(fid);
                                  setAiChecked(next);
                                }}
                              />
                              <div className="af-field-meta">
                                <div className="af-field-label">{fld?.label ?? fid}</div>
                                <div className="af-field-val">{val}</div>
                              </div>
                              <span className="af-conf">AI</span>
                            </label>
                          );
                        })}
                        <button
                          type="button"
                          className="af-btn af-btn-primary"
                          onClick={() => {
                            const approved: Record<string, string> = {};
                            for (const fid of aiChecked) {
                              if (aiSuggestions[fid]) approved[fid] = aiSuggestions[fid]!;
                            }
                            onApplyAISuggestions(approved);
                            setAiSuggestions({});
                          }}
                        >
                          {copy.bubble.applyAi} ({aiChecked.size})
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: OFFER MATCH & CV OPTIMIZER (AUTO BASED ON OPENED WINDOW) */}
            {activeTab === 'match' && (
              <>
                <div
                  className="af-field-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                >
                  <div className="af-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.7 }}>
                        OPENED OFFER MATCH
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>
                        {offerAnalysis?.offerTitle || document.title || 'Current Page'}
                      </div>
                    </div>
                    <span
                      className="af-conf"
                      style={{ fontSize: 13, padding: '4px 10px', background: '#dcfce7' }}
                    >
                      {offerAnalysis?.overallScore ?? localMatch.top?.score ?? 0}%
                    </span>
                  </div>

                  <div className="af-row" style={{ justifyContent: 'space-between' }}>
                    <span className="af-note">
                      Best profile:{' '}
                      <strong>
                        {offerAnalysis?.bestProfileName ?? localMatch.top?.profileName ?? 'None'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      className="af-btn"
                      disabled={offerLoading || !hasApiKey}
                      onClick={runDeepOfferAnalysis}
                      style={{ padding: '4px 9px', fontSize: 11 }}
                    >
                      {offerLoading ? 'Analyzing...' : offerAnalysis ? '↻ Re-analyze' : '✦ Deep AI'}
                    </button>
                  </div>
                </div>

                {offerError && <div className="af-err">{offerError}</div>}

                {/* Ranked Profiles */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 800 }}>RANKED PROFILES</div>
                  {(offerAnalysis?.rankedProfiles.length
                    ? offerAnalysis.rankedProfiles
                    : localMatch.ranked.map((r) => ({
                        profileId: r.profileId,
                        profileName: r.profileName,
                        score: r.score,
                        reason:
                          r.matchedKeywords.length > 0
                            ? `Matches: ${r.matchedKeywords.slice(0, 4).join(', ')}`
                            : 'Local profile score',
                      }))
                  ).map((rp, idx) => {
                    const isCurrent = rp.profileId === activeProfileId;
                    return (
                      <div key={rp.profileId} className="af-field-row">
                        <div className="af-field-meta">
                          <div className="af-field-label">
                            #{idx + 1} {rp.profileName} {isCurrent ? '(Active)' : ''}
                          </div>
                          {rp.reason && <div className="af-field-val">{rp.reason}</div>}
                        </div>
                        <span className="af-conf">{rp.score}%</span>
                        {!isCurrent && (
                          <button
                            type="button"
                            className="af-btn"
                            style={{ padding: '3px 7px', fontSize: 10 }}
                            onClick={() => onSwitchProfile(rp.profileId)}
                          >
                            Use
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Missing Keywords */}
                {(offerAnalysis?.missingKeywords.length ||
                  (localMatch.top?.missingKeywords.length ?? 0) > 0) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>MISSING KEYWORDS</div>
                    <div className="af-row">
                      {(offerAnalysis?.missingKeywords.length
                        ? offerAnalysis.missingKeywords
                        : localMatch.top?.missingKeywords ?? []
                      ).map((kw) => (
                        <span
                          key={kw}
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: '#ffe4e6',
                            color: '#9f1239',
                            border: '1.5px solid #18181b',
                          }}
                        >
                          + {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Must Update / Change Checklist */}
                {offerAnalysis && offerAnalysis.mustUpdate.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>WHAT TO UPDATE / CHANGE</div>
                    {offerAnalysis.mustUpdate.map((item, i) => (
                      <div
                        key={i}
                        className="af-field-row"
                        style={{ flexDirection: 'column', alignItems: 'stretch', gap: 3 }}
                      >
                        <div className="af-row" style={{ justifyContent: 'space-between' }}>
                          <strong style={{ fontSize: 11 }}>{item.section}</strong>
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              padding: '1px 6px',
                              borderRadius: 999,
                              border: '1px solid #18181b',
                              background:
                                item.priority === 'high'
                                  ? '#ffe4e6'
                                  : item.priority === 'medium'
                                    ? '#fef3c7'
                                    : '#eef2ff',
                              color: '#18181b',
                            }}
                          >
                            {item.priority}
                          </span>
                        </div>
                        {item.currentIssue && (
                          <div className="af-note">Issue: {item.currentIssue}</div>
                        )}
                        <div style={{ fontSize: 11, fontWeight: 600 }}>
                          → {item.suggestedChange}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Ready-to-Copy Tailor Prompt */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="af-row" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, fontWeight: 800 }}>
                      COPYABLE TAILOR PROMPT
                    </span>
                    <button
                      type="button"
                      className="af-btn af-btn-primary"
                      style={{ padding: '4px 10px', fontSize: 11 }}
                      onClick={() => {
                        const textToCopy =
                          offerAnalysis?.tailorPrompt || localMatch.localPrompt;
                        navigator.clipboard?.writeText(textToCopy).catch(() => {});
                        setPromptCopied(true);
                        setTimeout(() => setPromptCopied(false), 1600);
                      }}
                    >
                      {promptCopied ? 'Copied ✓' : 'Copy Prompt'}
                    </button>
                  </div>
                  <textarea
                    className="af-textarea"
                    rows={5}
                    readOnly
                    value={offerAnalysis?.tailorPrompt || localMatch.localPrompt}
                  />
                  <div className="af-note">
                    Paste this prompt into any AI to get an ATS-optimized CV &amp; bullets tailored
                    to this exact offer.
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: WRITE */}
            {activeTab === 'write' && (
              <>
                <div className="af-row">
                  <select
                    className="af-select"
                    style={{ flex: 1 }}
                    value={writeKind}
                    onChange={(e) => setWriteKind(e.target.value as 'cover-letter' | 'custom')}
                  >
                    <option value="cover-letter">Cover Letter</option>
                    <option value="custom">Custom Response</option>
                  </select>
                  <select
                    className="af-select"
                    style={{ flex: 1 }}
                    value={writeTone}
                    onChange={(e) => setWriteTone(e.target.value as Settings['ai']['tone'])}
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="concise">Concise</option>
                    <option value="enthusiastic">Enthusiastic</option>
                  </select>
                  <select
                    className="af-select"
                    style={{ width: 82 }}
                    value={writeLang}
                    onChange={(e) =>
                      setWriteLang(e.target.value as Settings['ai']['letterLanguage'])
                    }
                  >
                    <option value="auto">Auto</option>
                    <option value="en">EN</option>
                    <option value="fr">FR</option>
                    <option value="ar">AR</option>
                  </select>
                </div>

                <textarea
                  className="af-textarea"
                  rows={2}
                  value={writePrompt}
                  onChange={(e) => setWritePrompt(e.target.value)}
                  placeholder="Optional instructions (e.g. emphasize React & leadership, keep under 150 words)..."
                />

                <div className="af-note">
                  <strong>{copy.bubble.whatIsSent}</strong> Active profile
                  {settings.ai.sendPageContext ? ' + job description from this page' : ''}.
                </div>

                <button
                  type="button"
                  className="af-btn af-btn-primary"
                  disabled={writeLoading || !hasApiKey}
                  onClick={handleGenerateWrite}
                >
                  {writeLoading
                    ? 'Generating...'
                    : writeOutput
                      ? copy.bubble.regenerate
                      : copy.bubble.generate}
                </button>

                {!hasApiKey && (
                  <div className="af-note">Add your Anthropic API key in Settings → AI.</div>
                )}
                {writeError && <div className="af-err">{writeError}</div>}

                {writeOutput && (
                  <>
                    <textarea
                      className="af-textarea"
                      rows={7}
                      value={writeOutput}
                      onChange={(e) => setWriteOutput(e.target.value)}
                    />
                    <div className="af-row">
                      <button
                        type="button"
                        className="af-btn"
                        onClick={() => handleCopy(writeOutput)}
                      >
                        {copiedFlag ? copy.bubble.copied : copy.bubble.copy}
                      </button>
                      <button
                        type="button"
                        className="af-btn af-btn-primary"
                        onClick={() => handleInsert(writeOutput)}
                      >
                        {copy.bubble.insertFocused}
                      </button>
                    </div>
                    {insertNotice && <div className="af-note">{insertNotice}</div>}
                  </>
                )}
              </>
            )}

            {/* TAB 3: CHAT */}
            {activeTab === 'chat' && (
              <>
                <div className="af-note">
                  <strong>{copy.bubble.whatIsSent}</strong> Chat message + active profile
                  {settings.ai.sendPageContext ? ' + visible page context' : ''}.
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 140 }}>
                  {chatHistory.length === 0 && (
                    <div className="af-note">
                      Ask anything about tailoring your answers, summarizing your experience, or
                      drafting responses for this application.
                    </div>
                  )}
                  {chatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`af-chat-msg ${
                        msg.role === 'user' ? 'af-chat-user' : 'af-chat-ai'
                      }`}
                    >
                      <div>{msg.content}</div>
                      {msg.role === 'assistant' && (
                        <div className="af-row" style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="af-btn-ghost"
                            onClick={() => handleCopy(msg.content)}
                          >
                            {copy.bubble.copy}
                          </button>
                          <button
                            type="button"
                            className="af-btn-ghost"
                            onClick={() => handleInsert(msg.content)}
                          >
                            {copy.bubble.insertFocused}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {chatLoading && <div className="af-note">Thinking...</div>}
                  {chatError && <div className="af-err">{chatError}</div>}
                </div>

                <form onSubmit={handleSendChat} className="af-row">
                  <input
                    type="text"
                    className="af-input"
                    style={{ flex: 1 }}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask AutoFill AI..."
                    disabled={!hasApiKey || chatLoading}
                  />
                  <button
                    type="submit"
                    className="af-btn af-btn-primary"
                    disabled={!hasApiKey || chatLoading || !chatInput.trim()}
                  >
                    Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Collapsed Floating Action Button */}
      <button
        type="button"
        className="af-fab"
        onPointerDown={handlePointerDown}
        onClick={() => {
          if (dragRef.current?.moved) return;
          onToggleExpanded(!expanded);
        }}
        aria-label={`AutoFill AI (${fillableFields.length} fields detected)`}
        title="AutoFill AI"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
            fill="currentColor"
          />
        </svg>
        {fillableFields.length > 0 && <span className="af-badge">{fillableFields.length}</span>}
      </button>
    </div>
  );
}
