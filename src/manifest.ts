import { defineManifest } from '@crxjs/vite-plugin';

export const manifestConfig = {
  manifest_version: 3 as const,
  name: 'AutoFill AI — Smart Form Filler & CV Assistant',
  short_name: 'AutoFill AI',
  version: '1.0.0',
  description:
    'Auto-fill job applications & web forms from your CV with AI. Works with DeepSeek, OpenAI, Claude & Gemini. Local-first, EN/FR/AR.',
  permissions: ['storage', 'activeTab', 'scripting'],
  host_permissions: [
    'https://api.anthropic.com/*',
    'https://api.openai.com/*',
    'https://api.deepseek.com/*',
    'https://generativelanguage.googleapis.com/*',
    'https://openrouter.ai/*',
    'https://api.groq.com/*',
    'https://api.x.ai/*',
    'https://api.mistral.ai/*',
    'https://*/*',
  ],
  icons: {
    16: 'icons/icon16.png',
    32: 'icons/icon32.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png',
  },
  action: {
    default_title: 'AutoFill AI',
    default_popup: 'src/popup/index.html',
    default_icon: {
      16: 'icons/icon16.png',
      32: 'icons/icon32.png',
      48: 'icons/icon48.png',
    },
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module' as const,
  },
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['src/content/index.ts'],
      run_at: 'document_idle' as const,
      all_frames: false,
    },
  ],
  commands: {
    'autofill-page': {
      suggested_key: {
        default: 'Ctrl+Shift+Y',
        mac: 'Command+Shift+Y',
      },
      description: 'AutoFill AI: Open or toggle floating assistant on the current page',
    },
  },
};

export default defineManifest(manifestConfig);
