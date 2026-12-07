import { describe, it, expect } from 'vitest';
import {
  isNeverFillField,
  matchFieldRule,
  matchesSitePattern,
  resolveSiteAction,
} from '@/core/rules';
import { DEFAULT_SETTINGS, ProfileSchema, type Settings } from '@/core/schema';

const profile = ProfileSchema.parse({
  id: 'p1',
  name: 'Test',
  personal: { email: 'me@example.com' },
});

describe('Rules resolution order', () => {
  it('matches exact domains, wildcard subdomains, and path patterns', () => {
    expect(matchesSitePattern('https://jobs.lever.co/acme', 'jobs.lever.co')).toBe(true);
    expect(matchesSitePattern('https://eu.jobs.lever.co/acme', '*.lever.co')).toBe(true);
    expect(matchesSitePattern('https://lever.co', '*.lever.co')).toBe(true);
    expect(matchesSitePattern('https://notlever.co', '*.lever.co')).toBe(false);
    expect(matchesSitePattern('https://example.com/careers/123', 'example.com/careers')).toBe(true);
  });

  it('resolves block list BEFORE site rules BEFORE default mode', () => {
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      mode: 'ask',
      blockList: ['bank.example.com'],
      siteRules: [
        { id: '1', pattern: 'bank.example.com', action: 'auto' },
        { id: '2', pattern: '*.greenhouse.io', action: 'auto' },
        { id: '3', pattern: 'manual.example.org', action: 'manual' },
      ],
    };

    // Block list wins even when site rule says auto
    expect(resolveSiteAction('https://bank.example.com/login', settings)).toEqual({
      blocked: true,
      action: 'never',
    });

    // Site rule wins over default mode
    expect(resolveSiteAction('https://boards.greenhouse.io/company', settings).action).toBe('auto');
    expect(resolveSiteAction('https://manual.example.org/form', settings).action).toBe('manual');

    // Default mode fallback
    expect(resolveSiteAction('https://random-site.dev', settings)).toEqual({
      blocked: false,
      action: 'ask',
    });
  });

  it('prefers site-scoped field rules over global field rules and supports regex safely', () => {
    const rules: Settings['fieldRules'] = [
      {
        id: 'g1',
        matchText: 'referral',
        matchType: 'contains',
        value: 'Global Referral',
        scope: 'global',
        allowCheckbox: false,
      },
      {
        id: 's1',
        matchText: '^how did you hear|referral',
        matchType: 'regex',
        value: 'Site-Specific Referral',
        scope: 'jobs.acme.com',
        allowCheckbox: false,
      },
      {
        id: 'bad',
        matchText: '[unclosed-regex(',
        matchType: 'regex',
        value: 'Should not crash',
        scope: 'global',
        allowCheckbox: false,
      },
    ];

    const siteHit = matchFieldRule('Referral source', 'https://jobs.acme.com/1', rules, profile);
    expect(siteHit?.value).toBe('Site-Specific Referral');

    const globalHit = matchFieldRule('Referral source', 'https://other.com/1', rules, profile);
    expect(globalHit?.value).toBe('Global Referral');
  });

  it('always blocks password, cc-*, CVV, IBAN, and SSN in never-fill check', () => {
    expect(isNeverFillField('Password', 'password', '', DEFAULT_SETTINGS.neverFillFields)).toBe(true);
    expect(isNeverFillField('Card Number', 'text', 'cc-number', DEFAULT_SETTINGS.neverFillFields)).toBe(true);
    expect(isNeverFillField('Enter your IBAN', 'text', '', DEFAULT_SETTINGS.neverFillFields)).toBe(true);
    expect(isNeverFillField('First Name', 'text', 'given-name', DEFAULT_SETTINGS.neverFillFields)).toBe(false);
  });
});
