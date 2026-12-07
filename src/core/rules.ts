import { normalizeText } from './keywords';
import {
  getProfileValueByPath,
  type FieldRule,
  type Profile,
  type Settings,
  type SiteAction,
} from './schema';

export function extractHostname(urlOrHost: string): string {
  try {
    if (urlOrHost.includes('://')) {
      return new URL(urlOrHost).hostname.toLowerCase();
    }
    return urlOrHost.split('/')[0]?.toLowerCase() ?? '';
  } catch {
    return urlOrHost.toLowerCase();
  }
}

/**
 * Matches a site URL or hostname against a user pattern.
 * Supports:
 * - "global" or "*"
 * - Wildcard domains: "*.example.com" (also matches "example.com")
 * - Exact domain: "jobs.lever.co"
 * - Substring URL match: "example.com/careers"
 */
export function matchesSitePattern(urlOrHost: string, pattern: string): boolean {
  const cleanPattern = pattern.trim().toLowerCase();
  if (!cleanPattern) return false;
  if (cleanPattern === 'global' || cleanPattern === '*') return true;

  const host = extractHostname(urlOrHost);
  const full = urlOrHost.toLowerCase();

  if (cleanPattern.startsWith('*.')) {
    const suffix = cleanPattern.slice(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }

  if (cleanPattern.includes('*')) {
    const escaped = cleanPattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    try {
      const re = new RegExp(`^${escaped}$`, 'i');
      return re.test(host) || re.test(full);
    } catch {
      return false;
    }
  }

  if (cleanPattern.includes('/')) {
    return full.includes(cleanPattern);
  }

  return host === cleanPattern || host.endsWith(`.${cleanPattern}`);
}

export function isSiteBlocked(urlOrHost: string, settings: Settings): boolean {
  for (const blocked of settings.blockList) {
    if (matchesSitePattern(urlOrHost, blocked)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolution order:
 * 1. Block list (always "never", blocked = true)
 * 2. Site rules (first matching rule wins)
 * 3. Global default mode
 */
export function resolveSiteAction(
  urlOrHost: string,
  settings: Settings
): { blocked: boolean; action: SiteAction; matchedRulePattern?: string } {
  if (isSiteBlocked(urlOrHost, settings)) {
    return { blocked: true, action: 'never' };
  }

  for (const rule of settings.siteRules) {
    if (matchesSitePattern(urlOrHost, rule.pattern)) {
      return {
        blocked: rule.action === 'never',
        action: rule.action,
        matchedRulePattern: rule.pattern,
      };
    }
  }

  return { blocked: false, action: settings.mode };
}

/**
 * Evaluates field rules against a field's combined metadata text.
 * Site-scoped rules take precedence over global rules.
 */
export function matchFieldRule(
  fieldText: string,
  urlOrHost: string,
  rules: FieldRule[],
  profile: Profile | null
): { rule: FieldRule; value: string } | null {
  if (!rules.length) return null;

  const scopedRules = rules.filter(
    (r) => r.scope !== 'global' && r.scope !== '*' && matchesSitePattern(urlOrHost, r.scope)
  );
  const globalRules = rules.filter((r) => r.scope === 'global' || r.scope === '*');
  const ordered = [...scopedRules, ...globalRules];

  const normalizedField = normalizeText(fieldText);

  for (const rule of ordered) {
    let matched = false;
    if (rule.matchType === 'regex') {
      try {
        const re = new RegExp(rule.matchText, 'i');
        matched = re.test(fieldText) || re.test(normalizedField);
      } catch {
        matched = false;
      }
    } else {
      const needle = normalizeText(rule.matchText);
      matched = needle.length > 0 && normalizedField.includes(needle);
    }

    if (matched) {
      let resolvedValue = '';
      if (rule.profilePath && profile) {
        resolvedValue = getProfileValueByPath(profile, rule.profilePath);
      }
      if (!resolvedValue && rule.value !== undefined) {
        resolvedValue = rule.value;
      }
      if (resolvedValue !== '') {
        return { rule, value: resolvedValue };
      }
    }
  }

  return null;
}

const HARD_BLOCKED_AUTOCOMPLETE = new Set([
  'current-password',
  'new-password',
  'one-time-code',
  'cc-name',
  'cc-given-name',
  'cc-additional-name',
  'cc-family-name',
  'cc-number',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
  'cc-csc',
  'cc-type',
]);

/**
 * Security check: never fill password, payment card, CVV, IBAN, SSN, or any
 * user-configured neverFillFields keyword.
 */
export function isNeverFillField(
  combinedMetadata: string,
  inputType: string,
  autocomplete: string,
  neverFillFields: string[]
): boolean {
  const typeLower = inputType.toLowerCase();
  if (typeLower === 'password' || typeLower === 'hidden') return true;

  const acLower = autocomplete.toLowerCase().trim();
  if (acLower && HARD_BLOCKED_AUTOCOMPLETE.has(acLower)) return true;

  const normalizedMeta = normalizeText(combinedMetadata);
  if (!normalizedMeta) return false;

  for (const term of neverFillFields) {
    const clean = normalizeText(term);
    if (!clean) continue;
    // Use token-boundary check for very short terms (like "pin", "cvv", "ssn", "cin", "nir")
    if (clean.length <= 4) {
      const tokens = normalizedMeta.split(' ');
      if (tokens.includes(clean)) return true;
    } else if (normalizedMeta.includes(clean)) {
      return true;
    }
  }

  return false;
}
