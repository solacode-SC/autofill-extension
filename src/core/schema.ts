import { z } from 'zod';

export const PersonalSchema = z.object({
  firstName: z.string().default(''),
  lastName: z.string().default(''),
  fullName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  dateOfBirth: z.string().default(''),
  nationality: z.string().default(''),
  gender: z.string().default(''),
});

export const AddressSchema = z.object({
  line1: z.string().default(''),
  line2: z.string().default(''),
  city: z.string().default(''),
  region: z.string().default(''),
  postalCode: z.string().default(''),
  country: z.string().default(''),
});

export const LinksSchema = z.object({
  github: z.string().default(''),
  linkedin: z.string().default(''),
  portfolio: z.string().default(''),
  website: z.string().default(''),
  other: z.array(z.string()).default([]),
});

export const EducationItemSchema = z.object({
  school: z.string().default(''),
  degree: z.string().default(''),
  field: z.string().default(''),
  start: z.string().default(''),
  end: z.string().default(''),
  description: z.string().default(''),
});

export const ExperienceItemSchema = z.object({
  company: z.string().default(''),
  title: z.string().default(''),
  start: z.string().default(''),
  end: z.string().default(''),
  current: z.boolean().default(false),
  description: z.string().default(''),
});

export const LanguageItemSchema = z.object({
  name: z.string().default(''),
  level: z.string().default(''),
});

export const ProjectItemSchema = z.object({
  name: z.string().default(''),
  description: z.string().default(''),
  url: z.string().default(''),
});

export const CustomFieldSchema = z.object({
  key: z.string().default(''),
  label: z.string().default(''),
  value: z.string().default(''),
});

export const ProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  personal: PersonalSchema.default({}),
  address: AddressSchema.default({}),
  links: LinksSchema.default({}),
  education: z.array(EducationItemSchema).default([]),
  experience: z.array(ExperienceItemSchema).default([]),
  skills: z.array(z.string()).default([]),
  languages: z.array(LanguageItemSchema).default([]),
  projects: z.array(ProjectItemSchema).default([]),
  summary: z.string().default(''),
  custom: z.array(CustomFieldSchema).default([]),
});

export type Profile = z.infer<typeof ProfileSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type ExperienceItem = z.infer<typeof ExperienceItemSchema>;
export type LanguageItem = z.infer<typeof LanguageItemSchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type CustomField = z.infer<typeof CustomFieldSchema>;

export const FillModeSchema = z.enum(['ask', 'auto', 'manual']);
export type FillMode = z.infer<typeof FillModeSchema>;

export const SiteActionSchema = z.enum(['auto', 'ask', 'manual', 'never']);
export type SiteAction = z.infer<typeof SiteActionSchema>;

export const SiteRuleSchema = z.object({
  id: z.string().min(1),
  pattern: z.string().min(1),
  action: SiteActionSchema,
});
export type SiteRule = z.infer<typeof SiteRuleSchema>;

export const FieldRuleSchema = z.object({
  id: z.string().min(1),
  matchText: z.string().min(1),
  matchType: z.enum(['contains', 'regex']).default('contains'),
  value: z.string().optional(),
  profilePath: z.string().optional(),
  scope: z.string().default('global'),
  allowCheckbox: z.boolean().default(false),
});
export type FieldRule = z.infer<typeof FieldRuleSchema>;

export const DEFAULT_NEVER_FILL_FIELDS = [
  'password',
  'passwd',
  'passcode',
  'pin',
  'card',
  'credit card',
  'debit card',
  'cc-number',
  'cvv',
  'cvc',
  'csc',
  'iban',
  'bic',
  'swift',
  'routing number',
  'bank account',
  'ssn',
  'social security',
  'national id',
  'passport',
  'tax id',
  'tin',
  'cin',
  'nir',
  'mot de passe',
  'carte bancaire',
  'كلمة المرور',
  'رقم البطاقة',
];

export const AISettingsSchema = z.object({
  provider: z
    .enum([
      'auto',
      'anthropic',
      'openai',
      'deepseek',
      'gemini',
      'openrouter',
      'groq',
      'xai',
      'mistral',
      'custom',
    ])
    .default('auto'),
  baseUrl: z.string().default(''),
  model: z.string().default(''),
  useForUnmatched: z.boolean().default(true),
  allowCoverLetter: z.boolean().default(true),
  sendPageContext: z.boolean().default(true),
  tone: z.enum(['professional', 'friendly', 'concise', 'enthusiastic']).default('professional'),
  letterLanguage: z.enum(['auto', 'en', 'fr', 'ar']).default('auto'),
});
export type AISettings = z.infer<typeof AISettingsSchema>;

/**
 * Settings stored in chrome.storage.sync.
 * Note: The AI API key is NEVER included here; it lives exclusively in chrome.storage.local.
 */
export const SettingsSchema = z.object({
  mode: FillModeSchema.default('ask'),
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  accent: z.string().default('#6366f1'),
  language: z.enum(['en', 'fr', 'ar']).default('en'),
  bubblePosition: z.enum(['bottom-right', 'bottom-left']).default('bottom-right'),
  alwaysShowBubble: z.boolean().default(false),
  shortcut: z.string().default('Ctrl+Shift+Y'),
  ai: AISettingsSchema.default({}),
  siteRules: z.array(SiteRuleSchema).default([]),
  fieldRules: z.array(FieldRuleSchema).default([]),
  blockList: z.array(z.string()).default([]),
  neverFillFields: z.array(z.string()).default(DEFAULT_NEVER_FILL_FIELDS),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const BubbleCoordsSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type BubbleCoords = z.infer<typeof BubbleCoordsSchema>;

export const EncryptedPayloadSchema = z.object({
  encrypted: z.literal(true),
  salt: z.string(),
  iv: z.string(),
  ciphertext: z.string(),
});
export type EncryptedPayload = z.infer<typeof EncryptedPayloadSchema>;

export const ExportBundleSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  settings: SettingsSchema,
  profiles: z.array(ProfileSchema),
  activeProfileId: z.string().nullable(),
});
export type ExportBundle = z.infer<typeof ExportBundleSchema>;

export const AIFallbackResponseSchema = z.record(
  z.string(),
  z.union([z.string(), z.null()])
);
export type AIFallbackResponse = z.infer<typeof AIFallbackResponseSchema>;

export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyProfile(name = 'Default Profile'): Profile {
  return ProfileSchema.parse({
    id: generateId('prof'),
    name,
  });
}

/**
 * Resolves a dot-path on a Profile (e.g., "personal.firstName", "address.city",
 * "links.linkedin", "education.0.school", "experience.0.company", "skills", "custom.myKey").
 */
export function getProfileValueByPath(profile: Profile, path: string): string {
  if (!path) return '';

  // Derived virtual paths
  if (path === 'personal.fullName') {
    if (profile.personal.fullName.trim()) return profile.personal.fullName.trim();
    return [profile.personal.firstName, profile.personal.lastName]
      .filter((s) => s.trim().length > 0)
      .join(' ');
  }
  if (path === 'personal.firstName' && !profile.personal.firstName && profile.personal.fullName) {
    return profile.personal.fullName.trim().split(/\s+/)[0] ?? '';
  }
  if (path === 'personal.lastName' && !profile.personal.lastName && profile.personal.fullName) {
    const parts = profile.personal.fullName.trim().split(/\s+/);
    return parts.length > 1 ? parts.slice(1).join(' ') : '';
  }
  if (path === 'skills') {
    return profile.skills.join(', ');
  }
  if (path.startsWith('custom.')) {
    const key = path.slice('custom.'.length).toLowerCase();
    const match = profile.custom.find(
      (c) => c.key.toLowerCase() === key || c.label.toLowerCase() === key
    );
    return match?.value ?? '';
  }
  if (path === 'experience.current.company' || path === 'experience.0.company') {
    const cur = profile.experience.find((e) => e.current) ?? profile.experience[0];
    return cur?.company ?? '';
  }
  if (path === 'experience.current.title' || path === 'experience.0.title') {
    const cur = profile.experience.find((e) => e.current) ?? profile.experience[0];
    return cur?.title ?? '';
  }
  if (path === 'education.0.school') {
    return profile.education[0]?.school ?? '';
  }
  if (path === 'education.0.degree') {
    return profile.education[0]?.degree ?? '';
  }
  if (path === 'education.0.field') {
    return profile.education[0]?.field ?? '';
  }

  const segments = path.split('.');
  let current: unknown = profile;
  for (const seg of segments) {
    if (current == null || typeof current !== 'object') return '';
    if (Array.isArray(current)) {
      const idx = Number(seg);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) return '';
      current = current[idx];
    } else {
      current = (current as Record<string, unknown>)[seg];
    }
  }
  if (typeof current === 'string') return current;
  if (typeof current === 'number' || typeof current === 'boolean') return String(current);
  if (Array.isArray(current)) {
    return current.filter((v): v is string => typeof v === 'string').join(', ');
  }
  return '';
}

export const PROFILE_PATH_OPTIONS: Array<{ path: string; label: string }> = [
  { path: 'personal.firstName', label: 'First Name' },
  { path: 'personal.lastName', label: 'Last Name' },
  { path: 'personal.fullName', label: 'Full Name' },
  { path: 'personal.email', label: 'Email' },
  { path: 'personal.phone', label: 'Phone' },
  { path: 'personal.dateOfBirth', label: 'Date of Birth' },
  { path: 'personal.nationality', label: 'Nationality' },
  { path: 'personal.gender', label: 'Gender' },
  { path: 'address.line1', label: 'Address Line 1' },
  { path: 'address.line2', label: 'Address Line 2' },
  { path: 'address.city', label: 'City' },
  { path: 'address.region', label: 'State / Region' },
  { path: 'address.postalCode', label: 'Postal / ZIP Code' },
  { path: 'address.country', label: 'Country' },
  { path: 'links.linkedin', label: 'LinkedIn URL' },
  { path: 'links.github', label: 'GitHub URL' },
  { path: 'links.portfolio', label: 'Portfolio URL' },
  { path: 'links.website', label: 'Website URL' },
  { path: 'experience.current.company', label: 'Current Company' },
  { path: 'experience.current.title', label: 'Current Job Title' },
  { path: 'education.0.school', label: 'University / School' },
  { path: 'education.0.degree', label: 'Degree' },
  { path: 'education.0.field', label: 'Field of Study' },
  { path: 'skills', label: 'Skills (comma-separated)' },
  { path: 'summary', label: 'Professional Summary' },
];
