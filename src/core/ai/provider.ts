import {
  AIFallbackResponseSchema,
  ProfileSchema,
  generateId,
  type AIFallbackResponse,
  type Profile,
} from '../schema';

export type AIContentBlock =
  | { type: 'text'; text: string }
  | { type: 'document'; mediaType: 'application/pdf'; data: string };

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string | AIContentBlock[];
}

export interface AIGenerateOptions {
  model: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface AIGenerateResult {
  text: string;
}

export interface AIProvider {
  readonly name: string;
  generate(messages: AIMessage[], options: AIGenerateOptions): Promise<AIGenerateResult>;
}

export type AIErrorCode =
  | 'NO_API_KEY'
  | 'INVALID_KEY'
  | 'RATE_LIMIT'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'PARSE_ERROR'
  | 'UNKNOWN';

export class AIError extends Error {
  readonly code: AIErrorCode;

  constructor(code: AIErrorCode, message: string) {
    super(message);
    this.name = 'AIError';
    this.code = code;
  }
}

/**
 * Extracts a JSON object from an LLM response, stripping optional markdown code
 * fences or surrounding prose.
 */
export function extractJsonFromAIResponse(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AIError('PARSE_ERROR', 'The AI returned an empty response. Please try again.');
  }

  // 1. Direct JSON parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue to extraction
  }

  // 2. Markdown ```json ... ``` fence
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Continue
    }
  }

  // 3. First balanced-looking {...} slice
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    } catch {
      // Fall through
    }
  }

  throw new AIError(
    'PARSE_ERROR',
    'Could not parse valid JSON from the AI response. Please retry.'
  );
}

function coerceString(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  return '';
}

function coerceStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map(coerceString).filter(Boolean);
}

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

/**
 * Validates and normalizes AI-extracted CV JSON into a strict Profile.
 */
export function parseCVImportResponse(rawText: string, fallbackName = 'Imported CV'): Profile {
  const raw = extractJsonFromAIResponse(rawText);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AIError('PARSE_ERROR', 'AI response did not contain a profile JSON object.');
  }

  const root = raw as Record<string, unknown>;
  const personal = asObj(root.personal);
  const address = asObj(root.address);
  const links = asObj(root.links);

  const education = Array.isArray(root.education)
    ? root.education.map((item) => {
        const o = asObj(item);
        return {
          school: coerceString(o.school),
          degree: coerceString(o.degree),
          field: coerceString(o.field),
          start: coerceString(o.start),
          end: coerceString(o.end),
          description: coerceString(o.description),
        };
      })
    : [];

  const experience = Array.isArray(root.experience)
    ? root.experience.map((item) => {
        const o = asObj(item);
        return {
          company: coerceString(o.company),
          title: coerceString(o.title),
          start: coerceString(o.start),
          end: coerceString(o.end),
          current: Boolean(o.current),
          description: coerceString(o.description),
        };
      })
    : [];

  const languages = Array.isArray(root.languages)
    ? root.languages.map((item) => {
        const o = asObj(item);
        return {
          name: coerceString(o.name),
          level: coerceString(o.level),
        };
      })
    : [];

  const projects = Array.isArray(root.projects)
    ? root.projects.map((item) => {
        const o = asObj(item);
        return {
          name: coerceString(o.name),
          description: coerceString(o.description),
          url: coerceString(o.url),
        };
      })
    : [];

  const custom = Array.isArray(root.custom)
    ? root.custom.map((item) => {
        const o = asObj(item);
        return {
          key: coerceString(o.key),
          label: coerceString(o.label),
          value: coerceString(o.value),
        };
      })
    : [];

  const fullName = coerceString(personal.fullName);
  const firstName = coerceString(personal.firstName);
  const lastName = coerceString(personal.lastName);
  const derivedName =
    coerceString(root.name) ||
    fullName ||
    [firstName, lastName].filter(Boolean).join(' ') ||
    fallbackName;

  const candidate = {
    id: generateId('prof'),
    name: derivedName,
    personal: {
      firstName,
      lastName,
      fullName,
      email: coerceString(personal.email),
      phone: coerceString(personal.phone),
      dateOfBirth: coerceString(personal.dateOfBirth),
      nationality: coerceString(personal.nationality),
      gender: coerceString(personal.gender),
    },
    address: {
      line1: coerceString(address.line1),
      line2: coerceString(address.line2),
      city: coerceString(address.city),
      region: coerceString(address.region),
      postalCode: coerceString(address.postalCode),
      country: coerceString(address.country),
    },
    links: {
      github: coerceString(links.github),
      linkedin: coerceString(links.linkedin),
      portfolio: coerceString(links.portfolio),
      website: coerceString(links.website),
      other: coerceStringArray(links.other),
    },
    education,
    experience,
    skills: coerceStringArray(root.skills),
    languages,
    projects,
    summary: coerceString(root.summary),
    custom,
  };

  const parsed = ProfileSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new AIError(
      'PARSE_ERROR',
      `Profile validation failed: ${parsed.error.issues[0]?.message ?? 'unknown error'}`
    );
  }
  return parsed.data;
}

/**
 * Validates AI fallback fill JSON `{ fieldId: value | null }`.
 */
export function parseFallbackFillResponse(rawText: string): AIFallbackResponse {
  const raw = extractJsonFromAIResponse(rawText);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AIError('PARSE_ERROR', 'AI fallback response must be a JSON object.');
  }

  // Coerce non-string/non-null values safely to null or string
  const sanitized: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null || v === undefined) {
      sanitized[k] = null;
    } else if (typeof v === 'string') {
      sanitized[k] = v.trim() || null;
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      sanitized[k] = String(v);
    } else {
      sanitized[k] = null;
    }
  }

  const parsed = AIFallbackResponseSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new AIError('PARSE_ERROR', 'AI fallback suggestions failed schema validation.');
  }
  return parsed.data;
}
