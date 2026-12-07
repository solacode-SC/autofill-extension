<div align="center">

<img src="docs/hero-animated.svg" alt="AutoFill AI Animated Hero" width="100%" />

<br />

<p>
  <a href="#-how-it-works">How It Works</a> &nbsp;·&nbsp;
  <a href="#-any-ai-key-auto-detected">Any AI Key</a> &nbsp;·&nbsp;
  <a href="#-quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#-security--privacy">Privacy</a> &nbsp;·&nbsp;
  <a href="#-publish-to-chrome-web-store--seo">Publish &amp; SEO</a> &nbsp;·&nbsp;
  <a href="#-qa-checklist">QA Checklist</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Manifest-V3-18181b?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-18181b?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-18181b?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/Languages-EN%20%7C%20FR%20%7C%20AR-6366f1?style=flat-square" alt="EN FR AR" />
  <img src="https://img.shields.io/badge/Tests-28%20Passing-10b981?style=flat-square" alt="28 Tests Passing" />
  <img src="https://img.shields.io/badge/Storage-Local--First-18181b?style=flat-square" alt="Local First" />
</p>

</div>

---

## 🎬 How It Works

<div align="center">
  <img src="docs/workflow-animated.svg" alt="AutoFill AI 4-Step Animated Pipeline" width="100%" />
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Multilingual Form Engine</h3>
      <ul>
        <li>Detects <code>input</code>, <code>textarea</code>, <code>select</code>, <code>radio</code>, <code>checkbox</code>, <code>contenteditable</code>, open <strong>Shadow DOM</strong>, and <strong>same-origin iframes</strong>.</li>
        <li>Built-in <strong>English, French, and Arabic</strong> dictionaries with accent &amp; Arabic diacritic normalization.</li>
        <li>Handles split dates (<code>day</code>/<code>month</code>/<code>year</code>), split phones (country code + local), and React/Vue/Angular controlled inputs via native prototype setters.</li>
        <li>Debounced <code>MutationObserver</code> catches dynamically added SPA &amp; multi-step forms automatically.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📄 CV Import + Embedded Links</h3>
      <ul>
        <li>Upload <strong>PDF, DOCX, or TXT</strong> resumes in <em>Settings → Profiles</em>.</li>
        <li>Extracts both text and <strong>clickable hyperlink annotations</strong> (LinkedIn, GitHub, Portfolio, project URLs, and <code>mailto:</code>) from PDFs and DOCX relationships.</li>
        <li>Validates strictly with <strong>Zod</strong> and opens a full <strong>Review &amp; Edit</strong> screen before saving.</li>
        <li>Supports <strong>multiple profiles</strong> with 1-click switching from the popup.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🫧 Shadow DOM Floating Bubble</h3>
      <ul>
        <li>100% isolated from site CSS; draggable with remembered coordinates.</li>
        <li><strong>Ask</strong> (gentle prompt), <strong>Auto</strong> (fill + Undo toast), and <strong>Manual</strong> (<code>Alt+Shift+F</code>) modes.</li>
        <li><strong>Fill</strong> tab (per-field confidence &amp; toggle + AI fallback approval), <strong>Write</strong> tab (cover letters with tone/language + insert into focused field), and <strong>Chat</strong> tab.</li>
        <li>Full <strong>Dark Mode</strong>, <strong>RTL for Arabic</strong>, and <code>prefers-reduced-motion</code> support.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Zero-Trust Safety Rules</h3>
      <ul>
        <li><strong>Never fills</strong> passwords, credit cards, CVV, IBAN, SSN, hidden fields, or honeypots.</li>
        <li><strong>Never auto-ticks</strong> Terms / Privacy / Consent checkboxes unless explicitly permitted by a custom rule.</li>
        <li>Warns immediately if a form's <code>action</code> posts to a different domain.</li>
        <li><strong>1-click Undo fill</strong> restores every modified field to its previous value.</li>
      </ul>
    </td>
  </tr>
</table>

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
| `npm test` | Run all 28 Vitest + jsdom unit tests |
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
