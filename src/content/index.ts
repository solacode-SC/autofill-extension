import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  hasCrossOriginFormAction,
  scanDocumentFields,
  type FillableElement,
  type ScannedField,
} from '../core/matcher';
import {
  canUndoFill,
  fillScannedFields,
  fillSingleElement,
  undoLastFill,
} from '../core/filler';
import { extractHostname, resolveSiteAction } from '../core/rules';
import type { BubbleCoords, Profile, Settings } from '../core/schema';
import type {
  ContentScriptRequest,
  ContentStateResponse,
  PageStatusResponse,
} from '../shared/messages';
import { resolveDarkMode } from '../shared/theme';
import { t } from '../shared/i18n';
import { BubbleWidget } from './bubble/BubbleWidget';
import { buildBubbleCSS } from './bubble/styles';

const HOST_ID = 'autofill-ai-root';

let settings: Settings | null = null;
let activeProfile: Profile | null = null;
let allProfiles: Profile[] = [];
let hasApiKey = false;
let bubbleCoords: BubbleCoords | null = null;
let scannedFields: ScannedField[] = [];
let crossOriginWarning = false;
let isBlockedSite = false;
let effectiveMode: 'ask' | 'auto' | 'manual' | 'never' = 'ask';

let expanded = false;
let askDismissed = false;
let autoFilledOnce = false;
let toastMessage: string | null = null;
let toastTimer: number | null = null;

let shadowRoot: ShadowRoot | null = null;
let styleEl: HTMLStyleElement | null = null;
let reactRoot: ReactDOM.Root | null = null;
let lastFocusedEl: FillableElement | null = null;
let observer: MutationObserver | null = null;
let scanDebounceTimer: number | null = null;

// Direct shortcut fallback listener (Ctrl+Shift+Y / Cmd+Shift+Y, plus Alt+Shift+F)
window.addEventListener(
  'keydown',
  (ev) => {
    const isPrimary =
      (ev.ctrlKey || ev.metaKey) && ev.shiftKey && !ev.altKey && ev.code === 'KeyY';
    const isAltFallback =
      ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && ev.code === 'KeyF';
    if (isPrimary || isAltFallback) {
      ev.preventDefault();
      void toggleBubbleUI();
    }
  },
  true
);

async function toggleBubbleUI() {
  if (!settings) {
    await initContentScript();
  }
  if (!settings || isBlockedSite || effectiveMode === 'never') return;
  expanded = !expanded;
  if (expanded) {
    scannedFields = scanDocumentFields(document, activeProfile, settings, window.location.href);
    crossOriginWarning = hasCrossOriginFormAction(document, window.location.origin);
  }
  renderBubble();
}

// Track last focused editable element outside the bubble for "Insert into focused field"
document.addEventListener(
  'focusin',
  (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target || target.closest(`#${HOST_ID}`)) return;
    const tag = target.tagName.toLowerCase();
    const isEditable =
      tag === 'input' ||
      tag === 'textarea' ||
      target.getAttribute('contenteditable') === 'true' ||
      target.getAttribute('contenteditable') === '';
    if (isEditable) {
      lastFocusedEl = target;
    }
  },
  true
);

function extractPageContext(): string {
  const title = document.title || '';
  const main = (document.querySelector('main, article, [role="main"]') ??
    document.body) as HTMLElement | null;
  const raw = (main?.innerText ?? main?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return `Page Title: ${title}\nURL: ${window.location.origin}${window.location.pathname}\n\n${raw.slice(0, 5500)}`;
}

function showToast(msg: string) {
  toastMessage = msg;
  renderBubble();
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage = null;
    renderBubble();
  }, 5000);
}

function ensureMount() {
  if (reactRoot) return;
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.setProperty('position', 'fixed', 'important');
  host.style.setProperty('inset', '0', 'important');
  host.style.setProperty('z-index', '2147483647', 'important');
  host.style.setProperty('pointer-events', 'none', 'important');
  host.style.setProperty('display', 'block', 'important');
  host.style.setProperty('visibility', 'visible', 'important');
  host.style.setProperty('opacity', '1', 'important');
  (document.body ?? document.documentElement).appendChild(host);
  shadowRoot = host.attachShadow({ mode: 'open' });
  styleEl = document.createElement('style');
  shadowRoot.appendChild(styleEl);
  const mountNode = document.createElement('div');
  shadowRoot.appendChild(mountNode);
  reactRoot = ReactDOM.createRoot(mountNode);
}

function unmountBubble() {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();
  shadowRoot = null;
  styleEl = null;
}

function performFill(enabledIds?: Set<string>): number {
  const targets = enabledIds
    ? scannedFields.map((f) => ({ ...f, enabled: enabledIds.has(f.fieldId) }))
    : scannedFields;
  const count = fillScannedFields(targets);
  if (count > 0 && settings) {
    askDismissed = true;
    showToast(t(settings.language).bubble.filledToast(count));
  }
  renderBubble();
  return count;
}

function applyAISuggestions(suggestions: Record<string, string>) {
  let count = 0;
  for (const [fieldId, val] of Object.entries(suggestions)) {
    const fld = scannedFields.find((f) => f.fieldId === fieldId);
    if (fld && val.trim()) {
      fillSingleElement(fld.element, val.trim());
      count++;
    }
  }
  if (count > 0 && settings) {
    showToast(t(settings.language).bubble.filledToast(count));
  }
  renderBubble();
}

function renderBubble() {
  if (!settings || isBlockedSite || effectiveMode === 'never') {
    unmountBubble();
    return;
  }

  const fillableCount = scannedFields.filter(
    (f) => f.suggestedValue !== null && f.suggestedValue !== ''
  ).length;

  const shouldShow =
    settings.alwaysShowBubble || fillableCount >= 2 || expanded || toastMessage !== null;

  if (!shouldShow) {
    unmountBubble();
    return;
  }

  ensureMount();
  if (styleEl) {
    styleEl.textContent = buildBubbleCSS(settings.accent, resolveDarkMode(settings.theme));
  }

  const showAskPrompt =
    effectiveMode === 'ask' && !askDismissed && !expanded && fillableCount >= 2;

  reactRoot?.render(
    React.createElement(BubbleWidget, {
      settings,
      fields: scannedFields,
      profiles: allProfiles,
      activeProfileId: activeProfile?.id ?? null,
      pageUrl: window.location.href,
      hasApiKey,
      canUndo: canUndoFill(),
      crossOriginWarning,
      initialCoords: bubbleCoords,
      showAskPrompt,
      toastMessage,
      expanded,
      onToggleExpanded: (next: boolean) => {
        expanded = next;
        renderBubble();
      },
      onSwitchProfile: async (profileId: string) => {
        const nextProf = allProfiles.find((p) => p.id === profileId);
        if (!nextProf) return;
        activeProfile = nextProf;
        await chrome.runtime.sendMessage({ type: 'SET_ACTIVE_PROFILE', profileId });
        rescan();
      },
      onDismissAsk: () => {
        askDismissed = true;
        renderBubble();
      },
      onFillSelected: (ids: Set<string>) => performFill(ids),
      onApplyAISuggestions: applyAISuggestions,
      onUndo: () => {
        undoLastFill();
        toastMessage = null;
        renderBubble();
      },
      onNeverThisSite: async () => {
        const hostname = extractHostname(window.location.href);
        await chrome.runtime.sendMessage({
          type: 'UPDATE_SITE_RULE',
          hostname,
          action: 'never',
        });
        isBlockedSite = true;
        effectiveMode = 'never';
        unmountBubble();
      },
      onInsertFocused: (text: string) => {
        if (!lastFocusedEl || !lastFocusedEl.isConnected) return false;
        fillSingleElement(lastFocusedEl, text);
        return true;
      },
      onSaveCoords: (nextCoords: BubbleCoords) => {
        bubbleCoords = nextCoords;
        chrome.runtime
          .sendMessage({ type: 'SAVE_BUBBLE_COORDS', coords: nextCoords })
          .catch(() => {});
      },
      getPageContext: extractPageContext,
    })
  );
}

function rescan() {
  if (!settings || isBlockedSite || effectiveMode === 'never') {
    scannedFields = [];
    unmountBubble();
    return;
  }

  scannedFields = scanDocumentFields(document, activeProfile, settings, window.location.href);
  crossOriginWarning = hasCrossOriginFormAction(document, window.location.origin);

  const fillableCount = scannedFields.filter(
    (f) => f.suggestedValue !== null && f.suggestedValue !== ''
  ).length;

  if (effectiveMode === 'auto' && !autoFilledOnce && fillableCount >= 2) {
    autoFilledOnce = true;
    performFill();
    return;
  }

  renderBubble();
}

function startMutationObserver() {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    const relevant = mutations.some((m) => {
      if (m.target instanceof HTMLElement && m.target.closest(`#${HOST_ID}`)) return false;
      return m.addedNodes.length > 0 || m.removedNodes.length > 0;
    });
    if (!relevant) return;

    if (scanDebounceTimer) window.clearTimeout(scanDebounceTimer);
    scanDebounceTimer = window.setTimeout(() => {
      rescan();
    }, 400);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

async function initContentScript() {
  try {
    const resp = (await chrome.runtime.sendMessage({
      type: 'GET_CONTENT_STATE',
    })) as ContentStateResponse | undefined;

    if (!resp?.ok) return;
    settings = resp.settings;
    activeProfile = resp.activeProfile;
    allProfiles = resp.profiles ?? (resp.activeProfile ? [resp.activeProfile] : []);
    hasApiKey = resp.hasApiKey;
    bubbleCoords = resp.bubbleCoords;

    const resolved = resolveSiteAction(window.location.href, settings);
    isBlockedSite = resolved.blocked;
    effectiveMode = resolved.action;

    if (isBlockedSite || effectiveMode === 'never') {
      unmountBubble();
      return;
    }

    rescan();
    startMutationObserver();
  } catch {
    // Extension context invalidated or unavailable
  }
}

chrome.runtime.onMessage.addListener((msg: ContentScriptRequest, _sender, sendResponse) => {
  if (msg.type === 'POPUP_GET_PAGE_STATUS') {
    if (!isBlockedSite && settings) {
      scannedFields = scanDocumentFields(document, activeProfile, settings, window.location.href);
      crossOriginWarning = hasCrossOriginFormAction(document, window.location.origin);
    }
    const fillableCount = scannedFields.filter(
      (f) => f.suggestedValue !== null && f.suggestedValue !== ''
    ).length;
    const response: PageStatusResponse = {
      ok: true,
      hostname: extractHostname(window.location.href),
      fieldCount: scannedFields.length,
      fillableCount,
      canUndo: canUndoFill(),
      isBlocked: isBlockedSite || effectiveMode === 'never',
      effectiveMode,
      crossOriginWarning,
    };
    sendResponse(response);
    return true;
  }

  if (msg.type === 'POPUP_FILL_PAGE') {
    const filledCount = performFill();
    sendResponse({ ok: true, filledCount });
    return true;
  }

  if (msg.type === 'POPUP_UNDO_FILL') {
    const restored = undoLastFill();
    toastMessage = null;
    renderBubble();
    sendResponse({ ok: true, restored });
    return true;
  }

  if (msg.type === 'TOGGLE_BUBBLE') {
    toggleBubbleUI().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'REFRESH_STATE') {
    autoFilledOnce = false;
    askDismissed = false;
    initContentScript().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});

initContentScript();
