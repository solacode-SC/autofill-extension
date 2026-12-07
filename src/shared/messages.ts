import type { BubbleCoords, Profile, Settings, SiteAction } from '../core/schema';

export interface UnmatchedFieldDescriptor {
  fieldId: string;
  label: string;
  placeholder: string;
  name: string;
  inputType: string;
  isTextarea: boolean;
  options?: string[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type RuntimeRequest =
  | { type: 'GET_CONTENT_STATE' }
  | { type: 'SET_ACTIVE_PROFILE'; profileId: string }
  | { type: 'UPDATE_SITE_RULE'; hostname: string; action: SiteAction }
  | { type: 'SAVE_BUBBLE_COORDS'; coords: BubbleCoords | null }
  | { type: 'OPEN_OPTIONS'; tab?: string }
  | {
      type: 'AI_TEST_KEY';
      apiKey?: string;
      model?: string;
      provider?: Settings['ai']['provider'];
      baseUrl?: string;
    }
  | {
      type: 'AI_ANALYZE_OFFER';
      pageContext: string;
    }
  | {
      type: 'AI_IMPORT_CV';
      filename: string;
      mimeType: string;
      base64Pdf?: string;
      extractedText?: string;
    }
  | {
      type: 'AI_FALLBACK_FILL';
      fields: UnmatchedFieldDescriptor[];
      pageContext?: string;
    }
  | {
      type: 'AI_GENERATE_TEXT';
      kind: 'cover-letter' | 'custom';
      prompt: string;
      pageContext?: string;
      tone?: Settings['ai']['tone'];
      language?: Settings['ai']['letterLanguage'];
    }
  | {
      type: 'AI_CHAT';
      messages: ChatTurn[];
      pageContext?: string;
    };

export type ContentScriptRequest =
  | { type: 'POPUP_GET_PAGE_STATUS' }
  | { type: 'POPUP_FILL_PAGE' }
  | { type: 'POPUP_UNDO_FILL' }
  | { type: 'TOGGLE_BUBBLE' }
  | { type: 'REFRESH_STATE' };

export interface ContentStateResponse {
  ok: true;
  settings: Settings;
  activeProfile: Profile | null;
  profiles: Profile[];
  hasApiKey: boolean;
  bubbleCoords: BubbleCoords | null;
}

export interface PageStatusResponse {
  ok: true;
  hostname: string;
  fieldCount: number;
  fillableCount: number;
  canUndo: boolean;
  isBlocked: boolean;
  effectiveMode: SiteAction;
  crossOriginWarning: boolean;
}

export interface ErrorResponse {
  ok: false;
  error: string;
  code?: 'NO_API_KEY' | 'INVALID_KEY' | 'RATE_LIMIT' | 'NETWORK' | 'TIMEOUT' | 'PARSE_ERROR' | 'UNKNOWN';
}

export type RuntimeResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | ErrorResponse;
