import {
  AUTOCOMPLETE_MAP,
  CONSENT_CHECKBOX_KEYWORDS,
  COUNTRY_ALIASES,
  DEGREE_ALIASES,
  FIELD_KEYWORDS,
  GENDER_ALIASES,
  MONTH_NAMES,
  normalizeText,
} from './keywords';
import { isNeverFillField, matchFieldRule } from './rules';
import { getProfileValueByPath, type Profile, type Settings } from './schema';

export type FillableElement =
  | HTMLInputElement
  | HTMLTextAreaElement
  | HTMLSelectElement
  | HTMLElement;

export type MatchSource = 'field-rule' | 'keyword' | 'custom-profile' | 'ai' | 'none';

export interface ScannedField {
  fieldId: string;
  element: FillableElement;
  tagName: string;
  inputType: string;
  label: string;
  placeholder: string;
  name: string;
  id: string;
  autocomplete: string;
  nearbyText: string;
  matchedPath: string | null;
  suggestedValue: string | null;
  confidence: number;
  source: MatchSource;
  enabled: boolean;
  isTextarea: boolean;
  isContentEditable: boolean;
  options?: string[];
  allowCheckbox?: boolean;
}

export const CONFIDENCE_THRESHOLD = 0.45;

const SKIPPED_INPUT_TYPES = new Set([
  'hidden',
  'password',
  'submit',
  'button',
  'reset',
  'image',
  'file',
  'range',
  'color',
]);

const HONEYPOT_PATTERNS = [
  'honeypot',
  'hp_field',
  'bot_trap',
  'botcheck',
  'confirm_email_hp',
  'leave_blank',
];

function isElementVisible(el: HTMLElement): boolean {
  if (el.hidden) return false;
  if (el.getAttribute('aria-hidden') === 'true' && el.tabIndex === -1) return false;

  const style = el.ownerDocument.defaultView?.getComputedStyle?.(el);
  if (style) {
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (parseFloat(style.opacity || '1') === 0) return false;
    const left = parseFloat(style.left || '0');
    const top = parseFloat(style.top || '0');
    if (
      (style.position === 'absolute' || style.position === 'fixed') &&
      (left <= -999 || top <= -999)
    ) {
      return false;
    }
  }

  // Check zero-size in real browser environments (in jsdom, all rects default to 0x0)
  const rect = el.getBoundingClientRect();
  const isJsdom =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (!isJsdom && rect.width === 0 && rect.height === 0) {
    return false;
  }

  return true;
}

function isHoneypot(el: HTMLElement): boolean {
  const nameId = `${el.getAttribute('name') ?? ''} ${el.id ?? ''}`.toLowerCase();
  if (HONEYPOT_PATTERNS.some((p) => nameId.includes(p))) return true;
  if (el.tabIndex === -1 && el.getAttribute('aria-hidden') === 'true') return true;
  if (el.style.left && parseInt(el.style.left, 10) <= -999) return true;
  if (el.style.position === 'absolute' && el.style.opacity === '0') return true;
  return false;
}

export function extractLabelText(el: HTMLElement): string {
  const doc = el.ownerDocument;
  const parts: string[] = [];

  // 1. aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    for (const refId of labelledBy.split(/\s+/)) {
      const ref = doc.getElementById(refId);
      if (ref?.textContent) parts.push(ref.textContent.trim());
    }
  }

  // 2. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) parts.push(ariaLabel.trim());

  // 3. label[for="id"]
  if (el.id) {
    try {
      const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(el.id) : el.id;
      const root = el.getRootNode() as Document | ShadowRoot;
      const label = root.querySelector?.(`label[for="${escapedId}"]`);
      if (label?.textContent) parts.push(label.textContent.trim());
    } catch {
      // Ignore invalid selector
    }
  }

  // 4. Wrapping <label>
  const wrappingLabel = el.closest('label');
  if (wrappingLabel) {
    const clone = wrappingLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach((n) => n.remove());
    const txt = clone.textContent?.trim();
    if (txt) parts.push(txt);
  }

  return [...new Set(parts.filter(Boolean))].join(' ');
}

function extractNearbyText(el: HTMLElement): string {
  const texts: string[] = [];
  const prev = el.previousElementSibling;
  if (prev && prev.textContent && prev.textContent.trim().length <= 80) {
    texts.push(prev.textContent.trim());
  }
  const parent = el.parentElement;
  if (parent) {
    const prevParent = parent.previousElementSibling;
    if (
      prevParent &&
      ['LABEL', 'SPAN', 'P', 'DIV', 'DT', 'TH', 'LEGEND'].includes(prevParent.tagName) &&
      prevParent.textContent &&
      prevParent.textContent.trim().length <= 80
    ) {
      texts.push(prevParent.textContent.trim());
    }
    const fieldset = el.closest('fieldset');
    const legend = fieldset?.querySelector('legend');
    if (legend?.textContent) {
      texts.push(legend.textContent.trim());
    }
  }
  return texts.join(' ');
}

function collectElementsRecursive(root: Document | ShadowRoot, out: FillableElement[]): void {
  const selector =
    'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="combobox"]';
  const nodes = root.querySelectorAll(selector);
  nodes.forEach((node) => {
    const el = node as HTMLElement;
    if (el.closest('#autofill-ai-root')) return;
    out.push(el);
  });

  // Open shadow roots
  const all = root.querySelectorAll('*');
  all.forEach((node) => {
    if (node.id === 'autofill-ai-root') return;
    if (node.shadowRoot) {
      collectElementsRecursive(node.shadowRoot, out);
    }
  });

  // Same-origin iframes
  const iframes = root.querySelectorAll('iframe');
  iframes.forEach((iframe) => {
    try {
      const iframeDoc = iframe.contentDocument;
      if (iframeDoc) {
        collectElementsRecursive(iframeDoc, out);
      }
    } catch {
      // Cross-origin iframe; safely ignore
    }
  });
}

function parseDateParts(dob: string): { year: string; month: string; day: string } | null {
  const trimmed = dob.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(trimmed);
  if (m) {
    return {
      year: m[1]!,
      month: m[2]!.padStart(2, '0'),
      day: m[3]!.padStart(2, '0'),
    };
  }
  // DD/MM/YYYY or DD-MM-YYYY
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(trimmed);
  if (m) {
    return {
      day: m[1]!.padStart(2, '0'),
      month: m[2]!.padStart(2, '0'),
      year: m[3]!,
    };
  }
  return null;
}

function parsePhoneParts(phone: string): { countryCode: string; local: string } {
  const trimmed = phone.trim();
  if (!trimmed) return { countryCode: '', local: '' };
  const match = /^(\+\d{1,3})[\s\-().]*(.+)$/.exec(trimmed);
  if (match) {
    return {
      countryCode: match[1]!,
      local: match[2]!.trim(),
    };
  }
  return { countryCode: '', local: trimmed };
}

function resolveVirtualProfileValue(profile: Profile, path: string): string {
  if (path === 'date.day' || path === 'date.month' || path === 'date.year') {
    const parts = parseDateParts(profile.personal.dateOfBirth);
    if (!parts) return '';
    if (path === 'date.day') return parts.day;
    if (path === 'date.month') return parts.month;
    return parts.year;
  }
  if (path === 'phone.countryCode') {
    return parsePhoneParts(profile.personal.phone).countryCode;
  }
  if (path === 'phone.local') {
    return parsePhoneParts(profile.personal.phone).local;
  }
  return getProfileValueByPath(profile, path);
}

function matchAliasGroup(
  candidate: string,
  target: string,
  aliasMap: Record<string, string[]>
): boolean {
  const normCand = normalizeText(candidate);
  const normTarget = normalizeText(target);
  if (!normCand || !normTarget) return false;
  if (normCand === normTarget) return true;

  for (const aliases of Object.values(aliasMap)) {
    const normAliases = aliases.map(normalizeText);
    if (normAliases.includes(normTarget) && normAliases.includes(normCand)) {
      return true;
    }
  }
  return false;
}

export function matchSelectOption(
  select: HTMLSelectElement,
  targetValue: string,
  path: string | null
): string | null {
  const normTarget = normalizeText(targetValue);
  if (!normTarget) return null;

  const options = Array.from(select.options).filter((o) => !o.disabled && o.value !== '');
  if (options.length === 0) return null;

  // 1. Exact value or text match
  for (const opt of options) {
    if (normalizeText(opt.value) === normTarget || normalizeText(opt.text) === normTarget) {
      return opt.value;
    }
  }

  // 2. Domain-specific alias matching (month, country, gender, degree)
  if (path === 'date.month') {
    const monthNum = parseInt(targetValue, 10);
    const aliases = MONTH_NAMES[monthNum];
    if (aliases) {
      const normAliases = aliases.map(normalizeText);
      for (const opt of options) {
        if (
          normAliases.includes(normalizeText(opt.value)) ||
          normAliases.includes(normalizeText(opt.text))
        ) {
          return opt.value;
        }
      }
    }
  }

  if (path === 'date.day') {
    const dayNum = String(parseInt(targetValue, 10));
    for (const opt of options) {
      if (
        String(parseInt(opt.value, 10)) === dayNum ||
        String(parseInt(opt.text, 10)) === dayNum
      ) {
        return opt.value;
      }
    }
  }

  if (path === 'address.country' || path === 'personal.nationality') {
    for (const opt of options) {
      if (
        matchAliasGroup(opt.value, targetValue, COUNTRY_ALIASES) ||
        matchAliasGroup(opt.text, targetValue, COUNTRY_ALIASES)
      ) {
        return opt.value;
      }
    }
  }

  if (path === 'personal.gender') {
    for (const opt of options) {
      if (
        matchAliasGroup(opt.value, targetValue, GENDER_ALIASES) ||
        matchAliasGroup(opt.text, targetValue, GENDER_ALIASES)
      ) {
        return opt.value;
      }
    }
  }

  if (path === 'education.0.degree') {
    for (const opt of options) {
      if (
        matchAliasGroup(opt.value, targetValue, DEGREE_ALIASES) ||
        matchAliasGroup(opt.text, targetValue, DEGREE_ALIASES)
      ) {
        return opt.value;
      }
    }
  }

  // 3. Partial contains match
  for (const opt of options) {
    const normText = normalizeText(opt.text);
    const normVal = normalizeText(opt.value);
    if (
      (normText.length >= 3 && (normText.includes(normTarget) || normTarget.includes(normText))) ||
      (normVal.length >= 3 && (normVal.includes(normTarget) || normTarget.includes(normVal)))
    ) {
      return opt.value;
    }
  }

  return null;
}

function isConsentCheckbox(metaText: string): boolean {
  const norm = normalizeText(metaText);
  return CONSENT_CHECKBOX_KEYWORDS.some((kw) => norm.includes(normalizeText(kw)));
}

function scoreKeywordMatch(haystack: string, keyword: string): 'exact' | 'token' | 'partial' | 'none' {
  if (!haystack || !keyword) return 'none';
  if (haystack === keyword) return 'exact';
  const paddedHay = ` ${haystack} `;
  const paddedKw = ` ${keyword} `;
  if (paddedHay.includes(paddedKw)) return 'token';
  if (keyword.length >= 4 && haystack.includes(keyword)) return 'partial';
  return 'none';
}

interface ScoreCandidate {
  path: string;
  score: number;
}

function scoreFieldAgainstProfile(signals: {
  autocomplete: string;
  inputType: string;
  nameId: string;
  label: string;
  placeholder: string;
  nearbyText: string;
  profile: Profile | null;
}): ScoreCandidate | null {
  const normAc = signals.autocomplete.toLowerCase().trim();
  const normNameId = normalizeText(signals.nameId);
  const normLabel = normalizeText(signals.label);
  const normPlaceholder = normalizeText(signals.placeholder);
  const normNearby = normalizeText(signals.nearbyText);

  let best: ScoreCandidate | null = null;

  // 1. Check custom profile fields
  if (signals.profile?.custom.length) {
    for (const c of signals.profile.custom) {
      const kw = normalizeText(c.label || c.key);
      if (!kw) continue;
      let score = 0;
      if (scoreKeywordMatch(normLabel, kw) !== 'none') score += 0.65;
      if (scoreKeywordMatch(normNameId, kw) !== 'none') score += 0.55;
      if (scoreKeywordMatch(normPlaceholder, kw) !== 'none') score += 0.4;
      if (score > (best?.score ?? 0)) {
        best = { path: `custom.${c.key}`, score: Math.min(1, score) };
      }
    }
  }

  // 2. Score standard dictionary entries
  for (const entry of FIELD_KEYWORDS) {
    let score = 0;

    // Autocomplete attribute (highest signal weight)
    if (normAc && AUTOCOMPLETE_MAP[normAc] === entry.path) {
      score += 0.65;
    }

    // Input type
    if (entry.inputTypes?.includes(signals.inputType)) {
      score += 0.3;
    }

    let bestNameScore = 0;
    let bestLabelScore = 0;
    let bestPlaceholderScore = 0;
    let bestNearbyScore = 0;

    for (const rawKw of entry.keywords) {
      const kw = normalizeText(rawKw);
      if (!kw) continue;

      const nm = scoreKeywordMatch(normNameId, kw);
      if (nm === 'exact') bestNameScore = Math.max(bestNameScore, 0.48);
      else if (nm === 'token') bestNameScore = Math.max(bestNameScore, 0.4);
      else if (nm === 'partial') bestNameScore = Math.max(bestNameScore, 0.25);

      const lb = scoreKeywordMatch(normLabel, kw);
      if (lb === 'exact') bestLabelScore = Math.max(bestLabelScore, 0.52);
      else if (lb === 'token') bestLabelScore = Math.max(bestLabelScore, 0.44);
      else if (lb === 'partial') bestLabelScore = Math.max(bestLabelScore, 0.26);

      const ph = scoreKeywordMatch(normPlaceholder, kw);
      if (ph === 'exact') bestPlaceholderScore = Math.max(bestPlaceholderScore, 0.34);
      else if (ph === 'token') bestPlaceholderScore = Math.max(bestPlaceholderScore, 0.28);
      else if (ph === 'partial') bestPlaceholderScore = Math.max(bestPlaceholderScore, 0.16);

      const nb = scoreKeywordMatch(normNearby, kw);
      if (nb === 'exact' || nb === 'token') bestNearbyScore = Math.max(bestNearbyScore, 0.18);
    }

    score += bestNameScore + bestLabelScore + bestPlaceholderScore + bestNearbyScore;

    // Disambiguate "nom" (French) — if "prenom" is also present, prefer firstName
    if (
      entry.path === 'personal.lastName' &&
      (normLabel.includes('prenom') || normNameId.includes('prenom') || normNameId.includes('first'))
    ) {
      score -= 0.45;
    }

    // Disambiguate fullName vs firstName/lastName
    if (
      entry.path === 'personal.fullName' &&
      (normLabel.includes('first') ||
        normLabel.includes('last') ||
        normLabel.includes('prenom') ||
        normLabel.includes('الاول') ||
        normLabel.includes('الاخير') ||
        normLabel.includes('العائلي'))
    ) {
      score -= 0.35;
    }

    // Disambiguate phone country code vs full phone
    if (
      entry.path === 'personal.phone' &&
      (normLabel.includes('code') ||
        normNameId.includes('countrycode') ||
        normNameId.includes('country_code') ||
        normNameId.includes('indicatif'))
    ) {
      score -= 0.35;
    }

    const clamped = Math.max(0, Math.min(1, Number(score.toFixed(2))));
    if (clamped > (best?.score ?? 0)) {
      best = { path: entry.path, score: clamped };
    }
  }

  return best;
}

export function scanDocumentFields(
  doc: Document,
  profile: Profile | null,
  settings: Settings,
  pageUrl: string
): ScannedField[] {
  const elements: FillableElement[] = [];
  collectElementsRecursive(doc, elements);

  const results: ScannedField[] = [];
  let idx = 0;

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    const isContentEditable =
      el.getAttribute('contenteditable') === 'true' ||
      el.getAttribute('contenteditable') === '';

    if (el instanceof HTMLInputElement) {
      const t = (el.type || 'text').toLowerCase();
      if (SKIPPED_INPUT_TYPES.has(t)) continue;
      if (el.disabled || el.readOnly) continue;
    } else if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      if (el.disabled) continue;
      if (el instanceof HTMLTextAreaElement && el.readOnly) continue;
    }

    if (!isElementVisible(el) || isHoneypot(el)) continue;

    const inputType =
      el instanceof HTMLInputElement
        ? (el.type || 'text').toLowerCase()
        : tag === 'select'
          ? 'select'
          : tag === 'textarea'
            ? 'textarea'
            : isContentEditable
              ? 'contenteditable'
              : 'text';

    const name = el.getAttribute('name') ?? '';
    const id = el.id ?? '';
    const autocomplete = el.getAttribute('autocomplete') ?? '';
    const placeholder = el.getAttribute('placeholder') ?? '';
    const label = extractLabelText(el);
    const nearbyText = extractNearbyText(el);
    const combinedMeta = `${autocomplete} ${name} ${id} ${label} ${placeholder} ${nearbyText}`;

    // Security check: skip password, card, CVV, IBAN, SSN, and neverFillFields
    if (isNeverFillField(combinedMeta, inputType, autocomplete, settings.neverFillFields)) {
      continue;
    }

    const fieldId = `af_field_${++idx}`;
    const isTextarea = tag === 'textarea' || isContentEditable;
    const options =
      el instanceof HTMLSelectElement
        ? Array.from(el.options)
            .filter((o) => o.value !== '')
            .map((o) => o.text.trim() || o.value)
        : undefined;

    // 1. Check Field Rules (highest priority after blocklist/site rules)
    const ruleHit = matchFieldRule(combinedMeta, pageUrl, settings.fieldRules, profile);
    if (ruleHit) {
      // Checkboxes: only allow if rule explicitly enables allowCheckbox
      if (inputType === 'checkbox' && !ruleHit.rule.allowCheckbox && isConsentCheckbox(combinedMeta)) {
        continue;
      }

      let resolvedValue: string | null = ruleHit.value;
      if (el instanceof HTMLSelectElement) {
        resolvedValue = matchSelectOption(el, ruleHit.value, ruleHit.rule.profilePath ?? null);
      }

      results.push({
        fieldId,
        element: el,
        tagName: tag,
        inputType,
        label: label || placeholder || name || id || 'Field',
        placeholder,
        name,
        id,
        autocomplete,
        nearbyText,
        matchedPath: ruleHit.rule.profilePath ?? `rule:${ruleHit.rule.matchText}`,
        suggestedValue: resolvedValue,
        confidence: 1,
        source: 'field-rule',
        enabled: resolvedValue !== null && resolvedValue !== '',
        isTextarea,
        isContentEditable,
        options,
        allowCheckbox: ruleHit.rule.allowCheckbox,
      });
      continue;
    }

    // Never auto-check consent/terms checkboxes
    if (inputType === 'checkbox' && isConsentCheckbox(combinedMeta)) {
      continue;
    }

    // 2. Score against EN/FR/AR keyword dictionary + autocomplete + inputType
    const candidate = scoreFieldAgainstProfile({
      autocomplete,
      inputType,
      nameId: `${name} ${id}`,
      label,
      placeholder,
      nearbyText,
      profile,
    });

    if (candidate && candidate.score >= CONFIDENCE_THRESHOLD && profile) {
      let val = resolveVirtualProfileValue(profile, candidate.path);

      // Handle <input type="date"> format normalization to YYYY-MM-DD
      if (inputType === 'date' && val) {
        const parts = parseDateParts(val);
        if (parts) val = `${parts.year}-${parts.month}-${parts.day}`;
      }

      // Handle <select> option matching
      let suggested: string | null = val || null;
      if (el instanceof HTMLSelectElement && val) {
        suggested = matchSelectOption(el, val, candidate.path);
      }

      // Handle radio buttons: only mark enabled if this radio option matches profile value
      if (inputType === 'radio' && el instanceof HTMLInputElement) {
        const radioLabel = `${el.value} ${label}`;
        const matchesRadio =
          val &&
          (normalizeText(el.value) === normalizeText(val) ||
            matchAliasGroup(radioLabel, val, GENDER_ALIASES));
        if (!matchesRadio) {
          continue;
        }
        suggested = el.value;
      }

      const source: MatchSource = candidate.path.startsWith('custom.')
        ? 'custom-profile'
        : 'keyword';

      results.push({
        fieldId,
        element: el,
        tagName: tag,
        inputType,
        label: label || placeholder || name || id || candidate.path,
        placeholder,
        name,
        id,
        autocomplete,
        nearbyText,
        matchedPath: candidate.path,
        suggestedValue: suggested,
        confidence: candidate.score,
        source,
        enabled: Boolean(suggested),
        isTextarea,
        isContentEditable,
        options,
      });
    } else {
      // Unmatched field (below threshold) — candidate for optional AI fallback
      if (inputType === 'radio' || inputType === 'checkbox') continue;
      results.push({
        fieldId,
        element: el,
        tagName: tag,
        inputType,
        label: label || placeholder || name || id || 'Unmatched field',
        placeholder,
        name,
        id,
        autocomplete,
        nearbyText,
        matchedPath: null,
        suggestedValue: null,
        confidence: candidate?.score ?? 0,
        source: 'none',
        enabled: false,
        isTextarea,
        isContentEditable,
        options,
      });
    }
  }

  return results;
}

/**
 * Safety check: returns true if any form on the page posts to a different origin.
 */
export function hasCrossOriginFormAction(doc: Document, pageOrigin: string): boolean {
  const forms = Array.from(doc.querySelectorAll('form'));
  for (const form of forms) {
    const rawAction = form.getAttribute('action');
    if (!rawAction || rawAction.trim() === '' || rawAction.startsWith('#')) continue;
    try {
      const resolved = new URL(rawAction, pageOrigin);
      if (resolved.origin !== 'null' && resolved.origin !== pageOrigin) {
        return true;
      }
    } catch {
      // Ignore malformed URLs
    }
  }
  return false;
}
