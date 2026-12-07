// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { manifestConfig } from '@/manifest';

describe('Manifest scaffold', () => {
  it('uses Manifest V3 with minimal required permissions', () => {
    expect(manifestConfig.manifest_version).toBe(3);
    expect(manifestConfig.name).toContain('AutoFill AI');
    expect(manifestConfig.description.length).toBeLessThanOrEqual(132);
    expect(manifestConfig.permissions).toEqual(['storage', 'activeTab', 'scripting']);
    expect(manifestConfig.host_permissions).toContain('https://api.anthropic.com/*');
    expect(manifestConfig.host_permissions).toContain('https://api.openai.com/*');
    expect(manifestConfig.host_permissions).toContain('https://generativelanguage.googleapis.com/*');
  });
});
