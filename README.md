<div align="center">
  <img src="public/icons/logo.svg" alt="AutoFill AI Logo" width="88" height="88" />
  <h1>AutoFill AI</h1>
  <p><strong>Privacy-First Smart Form Filler, CV Parser & AI Cover Letter Assistant for Chrome (Manifest V3)</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Manifest-V3-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-18-149eca?style=for-the-badge&logo=react&logoColor=white" alt="React 18" />
    <img src="https://img.shields.io/badge/Tailwind-CSS-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Languages-EN%20%7C%20FR%20%7C%20AR-10b981?style=for-the-badge" alt="EN FR AR" />
    <img src="https://img.shields.io/badge/Privacy-Local--First-111827?style=for-the-badge" alt="Local First" />
  </p>

  <p>
    <a href="#-features">Features</a> •
    <a href="#-supported-ai-providers-auto-detected">AI Providers</a> •
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-publishing-to-chrome-web-store--seo">Publish & SEO</a> •
    <a href="#-manual-qa-checklist">QA Checklist</a>
  </p>
</div>

---

## ✨ Features

<table>
  <tr>
    <td width="50%">
      <h3>⚡ Robust Multilingual Fill Engine</h3>
      Detects inputs, textareas, selects, radios, checkboxes, <code>contenteditable</code>, open Shadow DOM roots, and same-origin iframes across <strong>English, French, and Arabic</strong> (normalizing accents & Arabic diacritics). Supports React, Vue, and Angular controlled forms via native prototype setters + event dispatching.
    </td>
    <td width="50%">
      <h3>📄 Smart CV Import + Link Extraction</h3>
      Upload a <strong>PDF, DOCX, or TXT</strong> resume in Settings → Profiles. Automatically extracts both text and <strong>embedded clickable hyperlinks</strong> (LinkedIn, GitHub, Portfolio, project URLs, <code>mailto:</code>) and lets you review and edit every field before saving.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🫧 Shadow DOM Floating Bubble</h3>
      Isolated from site CSS, draggable with remembered position, <strong>Ask / Auto / Manual</strong> modes, one-click <strong>Undo fill</strong>, light & dark themes, RTL for Arabic, and dedicated <strong>Fill / Write / Chat</strong> tabs.
    </td>
    <td width="50%">
      <h3>🛡️ Privacy & Safety by Design</h3>
      Your API key lives <em>exclusively</em> in <code>chrome.storage.local</code> — never synced, never exported, never exposed to web pages. Skips passwords, payment cards, CVV, IBAN, SSN, honeypots, and never auto-checks consent boxes. Warns on cross-origin form actions.
    </td>
  </tr>
</table>

---

## 🤖 Supported AI Providers (Auto-Detected)

Just paste **any** API key in **Settings → AI** — AutoFill AI automatically detects the provider and default model (and probes fallback providers for ambiguous `sk-` keys):

| Provider | Key Prefix / Pattern | Default Model | Native PDF Support |
| --- | --- | --- | --- |
| **DeepSeek** | `sk-` + 32 hex chars | `deepseek-chat` | PDF text + links via `pdfjs-dist` |
| **Anthropic (Claude)** | `sk-ant-...` | `claude-sonnet-4-20250514` | Native PDF block + fallback |
| **OpenAI (GPT)** | `sk-...` / `sk-proj-...` | `gpt-4o-mini` | PDF text + links via `pdfjs-dist` |
| **Google Gemini** | `AIza...` | `gemini-2.5-flash` | Native PDF block + fallback |
| **OpenRouter** | `sk-or-...` | `openai/gpt-4o-mini` | PDF text + links via `pdfjs-dist` |
| **Groq** | `gsk_...` | `llama-3.3-70b-versatile` | PDF text + links via `pdfjs-dist` |
| **xAI (Grok)** | `xai-...` | `grok-2-latest` | PDF text + links via `pdfjs-dist` |
| **Mistral AI** | Mistral key | `mistral-small-latest` | PDF text + links via `pdfjs-dist` |
| **Custom OpenAI-Compatible** | Any key + Base URL | Custom model | PDF text + links via `pdfjs-dist` |

---

## 🚀 Quick Start

### 1. Install & Build
```bash
npm install
npm run build
```

### 2. Load Unpacked in Chrome
1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the **`dist/`** folder.
4. Pin **AutoFill AI** to your toolbar and open **Settings**.

### 3. Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite + CRXJS dev build with HMR |
| `npm run build` | Type-check (`tsc --noEmit`) + production build to `dist/` |
| `npm test` | Run all Vitest unit tests (`jsdom`) |
| `npm run lint` | Run ESLint across `src/`, `tests/`, and `scripts/` |
| `npm run zip` | Package `dist/` into `autofill-ai-v1.0.0.zip` for Chrome Web Store |
| `npm run serve:test-pages` | Serve all 7 local QA test forms at `http://127.0.0.1:4173` |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  A[Content Script<br/>Matcher + Filler + Shadow Bubble] -- Typed Messages<br/>(no API key) --> B[Background Service Worker<br/>AI Router + Auto-Detection]
  C[Popup & Options UI<br/>React 18 + Tailwind] --> D[(chrome.storage.sync<br/>Settings & Rules)]
  C --> E[(chrome.storage.local<br/>Profiles & API Key)]
  B --> E
  B -- HTTPS Direct --> F[AI Provider API<br/>DeepSeek / OpenAI / Claude / Gemini / ...]
```

### Rule Resolution Priority
1. **Block List** → Extension does nothing on matching domains
2. **Site Rules** → `auto` | `ask` | `manual` | `never`
3. **Field Rules** → Site-scoped rules first, then global (`contains` or `regex`)
4. **Multilingual Keyword & Attribute Matcher** → `autocomplete`, `type`, `name/id`, `label`, `placeholder`, nearby text
5. **Optional AI Fallback** → Suggestions shown in bubble for explicit user approval

---

## 🌐 Publishing to Chrome Web Store & SEO

### Step-by-Step Publishing
1. **Package the build**:
   ```bash
   npm run build && npm run zip
   ```
   This creates `autofill-ai-v1.0.0.zip` from `dist/`.
2. **Create a Chrome Web Store Developer account**:
   - Visit the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time \$5 registration fee).
3. **Upload `autofill-ai-v1.0.0.zip`** under **Items → New Item**.
4. **Complete the Store Listing**:
   - **Title**: `AutoFill AI — Smart Form Filler & CV Assistant`
   - **Category**: `Productivity` (or `Workflow & Planning`)
   - **Screenshots (1280×800 PNG)**: Upload 4–5 crisp screenshots showing (1) Auto-filling a job form with the bubble, (2) CV Import + Review screen, (3) Multi-AI provider auto-detection, (4) Cover letter & Chat tab, (5) Arabic RTL + Dark mode.
   - **Promotional Tile**: `440×280` small promo tile + `1400×560` marquee tile.
   - **Privacy Tab**: Clearly state that no personal data is collected or sold, profiles/API keys stay in local browser storage, and data is sent only to the user's chosen AI provider when triggered. Host a simple `PRIVACY.md` page on GitHub Pages for the Privacy Policy URL.
   - **Permission Justifications**: Explain `storage` (local profiles/settings), `activeTab`/`scripting` (filling forms on user-visited pages), and `host_permissions` (calling the user's chosen AI provider API).
5. **Submit for Review** (typically 1–3 business days).

### Ranking & SEO Tips (Chrome Web Store ASO)
- **Keyword-Rich Title & Short Description**: Already optimized in `src/manifest.ts` with high-intent terms (`AutoFill`, `Form Filler`, `CV`, `Job Applications`, `AI`, `DeepSeek`, `OpenAI`, `Claude`, `Gemini`).
- **Localized Listings**: Add store descriptions in **English, French, and Arabic** inside the Developer Console to rank in non-English Chrome Web Store searches with far less competition.
- **High-Converting Visuals**: Use 1280×800 screenshots with bold 4–6 word benefit headlines on each image and add a 30–60s YouTube demo video.
- **Early Velocity & Reviews**: Launch on Product Hunt, Reddit (`r/jobs`, `r/chrome_extensions`, `r/SideProject`), LinkedIn, and Hacker News ("Show HN") to drive initial installs and authentic 5-star reviews.
- **Keep Updates Frequent & Clean**: Regular minor updates, fast bug fixes, and low uninstall rates directly boost Chrome Web Store search ranking.

---

## ✅ Manual QA Checklist

Run `npm run serve:test-pages` and open `http://127.0.0.1:4173`:

- [ ] **Plain Form (`plain-form.html`)**: Bubble shows detected count; Fill populates fields; Undo restores previous values.
- [ ] **Controlled Form (`react-controlled.html`)**: Filling updates live controlled JSON state.
- [ ] **Dynamic Multi-Step (`multistep-dynamic.html`)**: Step 2 & Step 3 DOM additions are detected automatically via `MutationObserver`.
- [ ] **Same-Origin Iframe (`iframe-host.html`)**: Embedded iframe inputs are detected and filled.
- [ ] **Selects, Radios & Split Fields (`selects-radios.html`)**: Country, degree, gender radio, split DOB, and split phone fill accurately; Terms checkbox remains **unchecked**.
- [ ] **Arabic RTL (`arabic-rtl.html`)**: Arabic labels with diacritics match accurately and UI switches cleanly to RTL.
- [ ] **Security & Honeypots (`security-honeypot.html`)**: Password, card, CVV, IBAN, SSN, and honeypots are skipped; cross-origin action warning appears.
- [ ] **CV Import**: Upload a PDF/DOCX CV with clickable LinkedIn/GitHub links and verify both profile fields and embedded URLs populate in the review screen.

---

## ⚠️ Known Limitations

- **Cross-origin iframes**: Browser same-origin policy prevents inspecting fields inside cross-origin iframes (such as third-party payment frames).
- **Scanned image-only PDFs**: Image-only PDFs without selectable text require a vision-capable native PDF provider (Gemini or Anthropic) or converting to DOCX/TXT.
- **Custom non-semantic dropdowns**: Pure `<div>` menus without `role="combobox"` or underlying form inputs may require manual selection.

---

<div align="center">
  Built with care · Local-first · Zero telemetry
</div>
