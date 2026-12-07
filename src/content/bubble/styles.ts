export function buildBubbleCSS(accent: string, isDark: boolean): string {
  const bg = isDark ? '#141b33' : '#ffffff';
  const cream = isDark ? '#18213e' : '#fdfbf6';
  const card = isDark ? '#1d2747' : '#f6f4ef';
  const border = isDark ? '#475569' : '#111827';
  const shadow = isDark ? '#020617' : '#111827';
  const fg = isDark ? '#f8fafc' : '#111827';
  const muted = isDark ? '#94a3b8' : '#57534e';
  const inputBg = isDark ? '#0c1020' : '#ffffff';
  const activeTabBg = isDark ? '#283556' : '#eef2ff';
  const primaryText = '#ffffff';

  return `
    :host {
      all: initial;
      font-family: 'Inter', 'IBM Plex Sans Arabic', system-ui, -apple-system, sans-serif;
      color: ${fg};
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    .af-wrap {
      position: fixed;
      z-index: 2147483647;
      pointer-events: auto;
      font-family: 'Inter', 'IBM Plex Sans Arabic', system-ui, -apple-system, sans-serif;
      color: ${fg};
      user-select: none;
    }
    .af-fab {
      width: 52px;
      height: 52px;
      border-radius: 16px;
      border: 2.5px solid ${border};
      background: ${accent};
      color: ${primaryText};
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      box-shadow: 4px 4px 0px ${shadow};
      transition: transform 130ms ease, box-shadow 130ms ease;
      position: relative;
    }
    .af-fab:hover {
      transform: translate(-1.5px, -1.5px);
      box-shadow: 5.5px 5.5px 0px ${shadow};
    }
    .af-fab:active {
      cursor: grabbing;
      transform: translate(2px, 2px);
      box-shadow: 1.5px 1.5px 0px ${shadow};
    }
    .af-badge {
      position: absolute;
      top: -8px;
      right: -8px;
      min-width: 22px;
      height: 22px;
      padding: 0 5px;
      border-radius: 9999px;
      background: #fef08a;
      color: #18181b;
      font-size: 11px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #18181b;
      box-shadow: 1.5px 1.5px 0px #18181b;
    }
    .af-card {
      background: ${bg};
      border: 2.5px solid ${border};
      border-radius: 20px;
      box-shadow: 5px 5px 0px ${shadow};
      color: ${fg};
      animation: af-pop 160ms ease-out;
    }
    @keyframes af-pop {
      from { opacity: 0; transform: translateY(8px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .af-prompt {
      width: 300px;
      padding: 14px;
      margin-bottom: 12px;
      background: ${cream};
      user-select: text;
    }
    .af-toast {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      margin-bottom: 12px;
      background: ${cream};
      font-size: 13px;
      font-weight: 700;
    }
    .af-panel {
      width: 365px;
      max-height: 530px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      margin-bottom: 12px;
      user-select: text;
    }
    .af-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 14px;
      background: ${cream};
      border-bottom: 2px solid ${border};
      cursor: grab;
    }
    .af-header:active { cursor: grabbing; }
    .af-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-weight: 800;
    }
    .af-dot {
      width: 26px;
      height: 26px;
      border-radius: 9px;
      border: 2px solid ${border};
      background: ${accent};
      color: ${primaryText};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 800;
      box-shadow: 1.5px 1.5px 0px ${shadow};
    }
    .af-tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
      padding: 8px 10px;
      background: ${card};
      border-bottom: 2px solid ${border};
    }
    .af-tab {
      border: 2px solid transparent;
      background: transparent;
      color: ${muted};
      font-size: 11px;
      font-weight: 700;
      padding: 6px 4px;
      border-radius: 10px;
      cursor: pointer;
      transition: all 130ms ease;
    }
    .af-tab.active {
      background: ${activeTabBg};
      color: ${isDark ? '#f8fafc' : '#18181b'};
      border-color: ${border};
      box-shadow: 2px 2px 0px ${shadow};
    }
    .af-body {
      padding: 12px 14px;
      overflow-y: auto;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .af-btn {
      border: 2px solid ${border};
      background: ${bg};
      color: ${fg};
      border-radius: 12px;
      padding: 7px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 2.5px 2.5px 0px ${shadow};
      transition: transform 110ms ease, box-shadow 110ms ease;
    }
    .af-btn:hover:not(:disabled) {
      transform: translate(-1px, -1px);
      box-shadow: 3.5px 3.5px 0px ${shadow};
    }
    .af-btn:active:not(:disabled) {
      transform: translate(1.5px, 1.5px);
      box-shadow: 1px 1px 0px ${shadow};
    }
    .af-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .af-btn-primary {
      background: ${accent};
      color: ${primaryText};
    }
    .af-btn-ghost {
      border: 1.5px solid transparent;
      background: transparent;
      color: ${muted};
      padding: 4px 8px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 700;
    }
    .af-btn-ghost:hover {
      color: ${fg};
      background: ${card};
      border-color: ${border};
    }
    .af-field-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 12px;
      background: ${card};
      border: 2px solid ${border};
      font-size: 12px;
    }
    .af-field-meta {
      min-width: 0;
      flex: 1;
    }
    .af-field-label {
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .af-field-val {
      color: ${muted};
      font-size: 11px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .af-conf {
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1.5px solid #18181b;
      background: #bfefff;
      color: #18181b;
    }
    .af-warn {
      padding: 8px 10px;
      border-radius: 12px;
      background: #fef3c7;
      border: 2px solid #d97706;
      color: #78350f;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.4;
    }
    .af-err {
      padding: 8px 10px;
      border-radius: 12px;
      background: #ffe4e6;
      border: 2px solid #e11d48;
      color: #881337;
      font-size: 11px;
      font-weight: 700;
    }
    .af-note {
      font-size: 11px;
      color: ${muted};
      line-height: 1.4;
    }
    .af-input, .af-textarea, .af-select {
      width: 100%;
      border-radius: 11px;
      border: 2px solid ${border};
      background: ${inputBg};
      color: ${fg};
      padding: 8px 10px;
      font-size: 12px;
      font-family: inherit;
      font-weight: 500;
      outline: none;
    }
    .af-input:focus, .af-textarea:focus, .af-select:focus {
      box-shadow: 2.5px 2.5px 0px ${accent};
    }
    .af-chat-msg {
      padding: 9px 12px;
      border-radius: 14px;
      border: 2px solid ${border};
      font-size: 12px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .af-chat-user {
      background: ${accent};
      color: ${primaryText};
      font-weight: 600;
      align-self: flex-end;
      max-width: 85%;
      box-shadow: 2px 2px 0px ${shadow};
    }
    .af-chat-ai {
      background: ${cream};
      align-self: flex-start;
      max-width: 92%;
      box-shadow: 2px 2px 0px ${shadow};
    }
    .af-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    @media (prefers-reduced-motion: reduce) {
      .af-card, .af-fab, .af-tab, .af-btn {
        animation: none !important;
        transition: none !important;
      }
    }
  `;
}
