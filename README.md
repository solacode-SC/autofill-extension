<div align="center">

<img src="docs/hero-animated.svg" alt="AutoFill AI Animated Studio Hero" width="100%" />

<br />

<p>
  <a href="#-feature-showcase">Features</a> &nbsp;·&nbsp;
  <a href="#-how-it-works">Pipeline</a> &nbsp;·&nbsp;
  <a href="#-any-ai-key-auto-detected">AI Providers</a> &nbsp;·&nbsp;
  <a href="#-quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#-publish-to-chrome-web-store--seo">Publish &amp; SEO</a> &nbsp;·&nbsp;
  <a href="#-qa-checklist">QA Checklist</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Manifest-V3-18181b?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-18181b?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-18181b?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/Languages-EN%20%7C%20FR%20%7C%20AR-6366f1?style=flat-square" alt="EN FR AR" />
  <img src="https://img.shields.io/badge/Tests-32%20Passing-10b981?style=flat-square" alt="32 Tests Passing" />
  <img src="https://img.shields.io/badge/Privacy-Local--First-18181b?style=flat-square" alt="Local First" />
</p>

</div>

---

## ✨ Feature Showcase

<div align="center">
  <img src="docs/feature-cards-animated.svg" alt="AutoFill AI Animated Feature Cards" width="100%" />
</div>

---

## 🎬 How It Works

<div align="center">
  <img src="docs/workflow-animated.svg" alt="AutoFill AI 4-Step Animated Pipeline" width="100%" />
</div>

### New: Auto Job-Offer Match & CV Optimizer
- Open any job listing and click the **AutoFill AI** toolbar icon → **Open Floating Bubble** (or press **`Ctrl+Shift+Y`** / **`Cmd+Shift+Y`**).
- Switch to the **Match** tab to automatically **rank all saved profiles (`0–100%`)** against the opened job offer, switch to the best-matching profile in 1 click, view **missing ATS keywords** and prioritized **What to Update / Change** suggestions, and copy a ready-to-paste **Tailor Prompt** to rewrite your CV for that exact role.

---

## 🤖 Any AI Key, Auto-Detected

Paste **any** AI provider key in **Settings → AI** — AutoFill AI detects the provider and model automatically, and probes fallback providers for ambiguous `sk-` keys:

| Provider | Key Pattern | Default Model | CV Extraction |
| :--- | :--- | :--- | :--- |
| **DeepSeek** | `sk-` + 32 hex chars | `deepseek-chat` | PDF/DOCX text + embedded links |
| **Anthropic (Claude)** | `sk-ant-...` | `claude-sonnet-4-20250514` | Native PDF block + text fallback |
| **OpenAI (GPT)** | `sk-...` / `sk-proj-...` | `gpt-4o-mini` | PDF/DOCX text + embedded links |
| **Google Gemini** | `AIza...` | `gemini-2.5-flash` | Native PDF block + text fallback |
| **OpenRouter** | `sk-or-...` | `openai/gpt-4o-mini` | PDF/DOCX text + embedded links |
| **Groq** | `gsk_...` | `llama-3.3-70b-versatile` | PDF/DOCX text + embedded links |
| **xAI (Grok)** | `xai-...` | `grok-2-latest` | PDF/DOCX text + embedded links |
| **Mistral AI** | Mistral key | `mistral-small-latest` | PDF/DOCX text + embedded links |
| **Custom Endpoint** | Any key + Base URL | Any model | OpenAI-compatible `/chat/completions` |

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Type-check & build production bundle to dist/
npm run build

# 3. (Optional) Start local QA test forms at http://127.0.0.1:4173
npm run serve:test-pages
```

### Load in Google Chrome
1. Open **`chrome://extensions`**
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the **`dist/`** folder
4. Pin **AutoFill AI** to your toolbar and open **Settings**

### Developer Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Vite + CRXJS dev mode with HMR |
| `npm run build` | `tsc --noEmit` + production Vite build → `dist/` |
| `npm test` | Run all 32 Vitest + jsdom unit tests |
| `npm run lint` | Run ESLint across `src/`, `tests/`, and `scripts/` |
| `npm run zip` | Package `dist/` into `autofill-ai-v1.0.0.zip` |
| `npm run serve:test-pages` | Serve all 7 local test forms on port `4173` |

---

## 🔐 Security & Privacy

- **Strict Key Isolation**: Your API key is stored **only** in `chrome.storage.local`, never synced, never included in JSON exports, never logged, and never exposed to content scripts or web pages.
- **Prompt Injection Defense**: All page text and CV content sent to AI is wrapped in `<untrusted_page_content>` / `<untrusted_cv_content>` tags with explicit system instructions to treat it strictly as data.
- **No `innerHTML` with Untrusted Text**: All AI output and DOM insertions use `textContent` or React text nodes.
- **Optional Encrypted Backups**: Export/import backups encrypted with **Web Crypto PBKDF2 (250k iterations) + AES-256-GCM**.
- **Rule Priority**: `Block List` → `Site Rules` → `Field Rules (scoped → global)` → `Keyword Matcher` → `Optional AI Fallback`.

---

## 🌐 Publish to Chrome Web Store & SEO

### Publishing Checklist
1. Build and zip the extension:
   ```bash
   npm run build && npm run zip
   ```
2. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (\$5 one-time registration) and upload **`autofill-ai-v1.0.0.zip`**.
3. Upload **4–5 screenshots (`1280×800` PNG)** + a **`440×280` promo tile** + a short demo video.
4. Fill in the **Privacy** tab (local-only storage, zero telemetry, data sent only to the user's chosen AI provider on explicit action) and link your Privacy Policy URL.

### Ranking Higher (Chrome Web Store ASO)
- **Optimized Manifest Metadata**: Title (`AutoFill AI — Smart Form Filler & CV Assistant`) and 129-char description in `src/manifest.ts` already target high-intent searches (`AutoFill`, `Form Filler`, `CV`, `DeepSeek`, `OpenAI`, `Claude`, `Gemini`).
- **Localize Your Listing**: Add **English, French, and Arabic** descriptions in the CWS Console to capture low-competition non-English search traffic.
- **Drive Early Installs & Reviews**: Share on Product Hunt, Reddit (`r/jobs`, `r/chrome_extensions`, `r/SideProject`), LinkedIn, and Hacker News ("Show HN").

---

## ✅ QA Checklist

Run `npm run serve:test-pages` and test all 7 pages at `http://127.0.0.1:4173`:

- [ ] **`plain-form.html`** — Bubble shows field count, Fill populates inputs, Undo restores values.
- [ ] **`react-controlled.html`** — Native value setter updates controlled live state JSON.
- [ ] **`multistep-dynamic.html`** — Dynamic Step 2 & Step 3 fields auto-detected via `MutationObserver`.
- [ ] **`iframe-host.html`** — Same-origin iframe form fields detected and filled.
- [ ] **`selects-radios.html`** — Country/degree selects, gender radio, split DOB/phone filled; Terms checkbox stays unchecked.
- [ ] **`arabic-rtl.html`** — Arabic labels with diacritics matched; RTL layout renders cleanly.
- [ ] **`security-honeypot.html`** — Password, card, CVV, IBAN, SSN, and honeypots skipped; cross-origin warning shown.

---

<div align="center">
  <sub>Built with TypeScript, React 18, Tailwind CSS, Zod, and Vitest · Privacy-first &amp; Local-first</sub>
</div>
