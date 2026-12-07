import {
  BubbleCoordsSchema,
  DEFAULT_SETTINGS,
  ExportBundleSchema,
  ProfileSchema,
  SettingsSchema,
  createEmptyProfile,
  type BubbleCoords,
  type ExportBundle,
  type Profile,
  type Settings,
} from './schema';

export const STORAGE_KEYS = {
  SETTINGS: 'autofill_ai_settings',
  PROFILES: 'autofill_ai_profiles',
  ACTIVE_PROFILE_ID: 'autofill_ai_active_profile_id',
  API_KEY: 'autofill_ai_api_key',
  BUBBLE_COORDS: 'autofill_ai_bubble_coords',
} as const;

export interface StorageBackend {
  syncGet(keys: string[]): Promise<Record<string, unknown>>;
  syncSet(items: Record<string, unknown>): Promise<void>;
  syncRemove(keys: string[]): Promise<void>;
  localGet(keys: string[]): Promise<Record<string, unknown>>;
  localSet(items: Record<string, unknown>): Promise<void>;
  localRemove(keys: string[]): Promise<void>;
}

const chromeStorageBackend: StorageBackend = {
  syncGet: (keys) => chrome.storage.sync.get(keys),
  syncSet: (items) => chrome.storage.sync.set(items),
  syncRemove: (keys) => chrome.storage.sync.remove(keys),
  localGet: (keys) => chrome.storage.local.get(keys),
  localSet: (items) => chrome.storage.local.set(items),
  localRemove: (keys) => chrome.storage.local.remove(keys),
};

let activeBackend: StorageBackend = chromeStorageBackend;

export function setStorageBackend(backend: StorageBackend): void {
  activeBackend = backend;
}

export function resetStorageBackend(): void {
  activeBackend = chromeStorageBackend;
}

export async function getSettings(): Promise<Settings> {
  const res = await activeBackend.syncGet([STORAGE_KEYS.SETTINGS]);
  const raw = res[STORAGE_KEYS.SETTINGS];
  if (!raw) return SettingsSchema.parse({});
  const parsed = SettingsSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return SettingsSchema.parse({});
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const validated = SettingsSchema.parse(settings);
  await activeBackend.syncSet({ [STORAGE_KEYS.SETTINGS]: validated });
  return validated;
}

export async function getProfiles(): Promise<Profile[]> {
  const res = await activeBackend.localGet([STORAGE_KEYS.PROFILES]);
  const raw = res[STORAGE_KEYS.PROFILES];
  if (!Array.isArray(raw)) return [];
  const valid: Profile[] = [];
  for (const item of raw) {
    const parsed = ProfileSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

export async function saveProfiles(profiles: Profile[]): Promise<Profile[]> {
  const validated = profiles.map((p) => ProfileSchema.parse(p));
  await activeBackend.localSet({ [STORAGE_KEYS.PROFILES]: validated });
  return validated;
}

export async function getActiveProfileId(): Promise<string | null> {
  const res = await activeBackend.localGet([STORAGE_KEYS.ACTIVE_PROFILE_ID]);
  const val = res[STORAGE_KEYS.ACTIVE_PROFILE_ID];
  return typeof val === 'string' && val.length > 0 ? val : null;
}

export async function setActiveProfileId(id: string | null): Promise<void> {
  if (id === null) {
    await activeBackend.localRemove([STORAGE_KEYS.ACTIVE_PROFILE_ID]);
  } else {
    await activeBackend.localSet({ [STORAGE_KEYS.ACTIVE_PROFILE_ID]: id });
  }
}

export async function getActiveProfile(): Promise<Profile | null> {
  const [profiles, activeId] = await Promise.all([getProfiles(), getActiveProfileId()]);
  if (profiles.length === 0) return null;
  if (activeId) {
    const found = profiles.find((p) => p.id === activeId);
    if (found) return found;
  }
  return profiles[0] ?? null;
}

export async function ensureDefaultProfile(): Promise<Profile> {
  const profiles = await getProfiles();
  if (profiles.length > 0) {
    const active = await getActiveProfile();
    return active ?? profiles[0]!;
  }
  const initial = createEmptyProfile('Personal');
  await saveProfiles([initial]);
  await setActiveProfileId(initial.id);
  return initial;
}

/**
 * SECURITY: API key is stored ONLY in chrome.storage.local and must never be
 * sent to content scripts or logged.
 */
export async function getApiKey(): Promise<string> {
  const res = await activeBackend.localGet([STORAGE_KEYS.API_KEY]);
  const val = res[STORAGE_KEYS.API_KEY];
  return typeof val === 'string' ? val : '';
}

export async function saveApiKey(apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    await activeBackend.localRemove([STORAGE_KEYS.API_KEY]);
  } else {
    await activeBackend.localSet({ [STORAGE_KEYS.API_KEY]: trimmed });
  }
}

export async function getBubbleCoords(): Promise<BubbleCoords | null> {
  const res = await activeBackend.localGet([STORAGE_KEYS.BUBBLE_COORDS]);
  const parsed = BubbleCoordsSchema.safeParse(res[STORAGE_KEYS.BUBBLE_COORDS]);
  return parsed.success ? parsed.data : null;
}

export async function saveBubbleCoords(coords: BubbleCoords | null): Promise<void> {
  if (!coords) {
    await activeBackend.localRemove([STORAGE_KEYS.BUBBLE_COORDS]);
  } else {
    const validated = BubbleCoordsSchema.parse(coords);
    await activeBackend.localSet({ [STORAGE_KEYS.BUBBLE_COORDS]: validated });
  }
}

/**
 * Exports settings and profiles as JSON.
 * Security rule: API key is ALWAYS excluded from export by default.
 */
export async function exportDataJSON(): Promise<string> {
  const [settings, profiles, activeProfileId] = await Promise.all([
    getSettings(),
    getProfiles(),
    getActiveProfileId(),
  ]);

  const bundle: ExportBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    profiles,
    activeProfileId,
  };
  return JSON.stringify(bundle, null, 2);
}

export async function importDataJSON(json: string): Promise<{
  settings: Settings;
  profilesCount: number;
}> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid AutoFill AI export.');
  }

  const parsed = ExportBundleSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Invalid export format: ${parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`
    );
  }

  await saveSettings(parsed.data.settings);
  await saveProfiles(parsed.data.profiles);
  await setActiveProfileId(parsed.data.activeProfileId);

  return {
    settings: parsed.data.settings,
    profilesCount: parsed.data.profiles.length,
  };
}

export async function clearAllData(): Promise<void> {
  await Promise.all([
    activeBackend.syncRemove([STORAGE_KEYS.SETTINGS]),
    activeBackend.localRemove([
      STORAGE_KEYS.PROFILES,
      STORAGE_KEYS.ACTIVE_PROFILE_ID,
      STORAGE_KEYS.API_KEY,
      STORAGE_KEYS.BUBBLE_COORDS,
    ]),
  ]);
}

export { DEFAULT_SETTINGS };
