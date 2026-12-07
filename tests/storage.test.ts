import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_NEVER_FILL_FIELDS,
  ProfileSchema,
  SettingsSchema,
  createEmptyProfile,
  getProfileValueByPath,
} from '@/core/schema';
import {
  clearAllData,
  exportDataJSON,
  getActiveProfile,
  getApiKey,
  getProfiles,
  getSettings,
  importDataJSON,
  saveApiKey,
  saveProfiles,
  saveSettings,
  setActiveProfileId,
  setStorageBackend,
  type StorageBackend,
} from '@/core/storage';
import { encryptJSON, decryptJSON } from '@/core/crypto';

function createMemoryBackend(): {
  backend: StorageBackend;
  syncStore: Record<string, unknown>;
  localStore: Record<string, unknown>;
} {
  const syncStore: Record<string, unknown> = {};
  const localStore: Record<string, unknown> = {};
  const backend: StorageBackend = {
    async syncGet(keys) {
      const out: Record<string, unknown> = {};
      for (const k of keys) if (k in syncStore) out[k] = syncStore[k];
      return out;
    },
    async syncSet(items) {
      Object.assign(syncStore, items);
    },
    async syncRemove(keys) {
      for (const k of keys) delete syncStore[k];
    },
    async localGet(keys) {
      const out: Record<string, unknown> = {};
      for (const k of keys) if (k in localStore) out[k] = localStore[k];
      return out;
    },
    async localSet(items) {
      Object.assign(localStore, items);
    },
    async localRemove(keys) {
      for (const k of keys) delete localStore[k];
    },
  };
  return { backend, syncStore, localStore };
}

describe('Schemas & Storage', () => {
  let mem: ReturnType<typeof createMemoryBackend>;

  beforeEach(() => {
    mem = createMemoryBackend();
    setStorageBackend(mem.backend);
  });

  it('validates defaults for SettingsSchema and never-fill fields', () => {
    const s = SettingsSchema.parse({});
    expect(s.mode).toBe('ask');
    expect(s.theme).toBe('system');
    expect(s.language).toBe('en');
    expect(s.neverFillFields).toEqual(DEFAULT_NEVER_FILL_FIELDS);
    expect(s.neverFillFields).toContain('password');
    expect(s.neverFillFields).toContain('cvv');
    expect(s.neverFillFields).toContain('iban');
    expect(s.neverFillFields).toContain('ssn');
  });

  it('resolves profile dot-paths including derived fullName and custom fields', () => {
    const p = ProfileSchema.parse({
      id: 'p1',
      name: 'Work',
      personal: { firstName: 'Amina', lastName: 'Haddad', email: 'amina@example.com' },
      experience: [{ company: 'Acme', title: 'Staff Engineer', current: true }],
      skills: ['TypeScript', 'React'],
      custom: [{ key: 'notice_period', label: 'Notice Period', value: '30 days' }],
    });

    expect(getProfileValueByPath(p, 'personal.fullName')).toBe('Amina Haddad');
    expect(getProfileValueByPath(p, 'experience.current.company')).toBe('Acme');
    expect(getProfileValueByPath(p, 'skills')).toBe('TypeScript, React');
    expect(getProfileValueByPath(p, 'custom.notice_period')).toBe('30 days');
  });

  it('stores settings in sync and API key + profiles only in local', async () => {
    const settings = await getSettings();
    settings.mode = 'auto';
    await saveSettings(settings);
    await saveApiKey('sk-ant-secret-key-123');
    const p = createEmptyProfile('Main');
    p.personal.email = 'user@test.com';
    await saveProfiles([p]);
    await setActiveProfileId(p.id);

    expect(JSON.stringify(mem.syncStore)).not.toContain('sk-ant-secret-key-123');
    expect(await getApiKey()).toBe('sk-ant-secret-key-123');
    expect((await getActiveProfile())?.personal.email).toBe('user@test.com');
  });

  it('excludes API key from JSON export and restores profiles/settings on import', async () => {
    await saveApiKey('sk-ant-never-export');
    const p = createEmptyProfile('Exported');
    p.personal.firstName = 'Lina';
    await saveProfiles([p]);
    await setActiveProfileId(p.id);
    const s = await getSettings();
    s.language = 'fr';
    await saveSettings(s);

    const exported = await exportDataJSON();
    expect(exported).not.toContain('sk-ant-never-export');

    await clearAllData();
    expect(await getProfiles()).toHaveLength(0);

    const res = await importDataJSON(exported);
    expect(res.profilesCount).toBe(1);
    expect((await getSettings()).language).toBe('fr');
    expect((await getActiveProfile())?.personal.firstName).toBe('Lina');
  });

  it('rejects malformed import JSON cleanly', async () => {
    await expect(importDataJSON('{not valid json')).rejects.toThrow(/Invalid JSON/);
    await expect(importDataJSON(JSON.stringify({ version: 99 }))).rejects.toThrow(
      /Invalid export format/
    );
  });

  it('encrypts and decrypts profiles with Web Crypto PBKDF2 + AES-GCM', async () => {
    const payload = await encryptJSON({ secret: 'profile-data' }, 'strong-passphrase');
    expect(payload.encrypted).toBe(true);
    const decrypted = await decryptJSON<{ secret: string }>(payload, 'strong-passphrase');
    expect(decrypted.secret).toBe('profile-data');
    await expect(decryptJSON(payload, 'wrong-passphrase')).rejects.toThrow();
  });
});
