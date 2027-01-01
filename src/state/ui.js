import { STORY_TIME_FORMAT, parseStoryTimeParts } from '../core/time.js';
import { removeClue, setLatestTime, upsertClue } from '../state/data.js';
import { openClueDialog, openConfirmDialog, openTextEditDialog } from '../ui/dialogs.js';
import { ICONS, escapeHtml } from '../ui/icons.js';

function pad(num, width) {
  return String(num).padStart(width, '0');
}

function buildRulerTicks(x1, y1, x2, y2, count, shortLen, longLen, normalSign) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * normalSign;
  const ny = (dx / len) * normalSign;
  const lines = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    const isMajor = i % 5 === 0;
    const tl = isMajor ? longLen : shortLen;
    lines.push(
      `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(bx + nx * tl).toFixed(1)}" y2="${(by + ny * tl).toFixed(1)}" stroke-width="${isMajor ? '0.9' : '0.65'}"/>`,
    );
  }
  return lines.join('');
}

const TIME_GEO_SVG = `<svg class="fg-time-geo" viewBox="0 0 323 298" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g transform="translate(323 0) rotate(90)">
    <polygon points="149,6 237,161 149,316 61,161" stroke-width="0.95" opacity="0.68"/>
    <polygon points="149,19 229,161 149,303 69,161" stroke-width="2.1" opacity="0.9"/>
    <g opacity="0.66" stroke-width="0.9">
    <line x1="52" y1="224.5" x2="103" y2="134"/>
    <line x1="105.5" y1="129.5" x2="107" y2="127"/>
    <line x1="108.5" y1="124.5" x2="110" y2="122"/>
    <line x1="52" y1="224.5" x2="143.5" y2="224.5"/>
    <polyline points="132,220 60,220 101,148"/>
    <line x1="82" y1="197" x2="94" y2="218" stroke-width="0.8"/>
  </g>
  <g opacity="0.64" stroke-width="0.9">
    <line x1="2" y1="161" x2="8" y2="161"/>
    <line x1="14" y1="161" x2="37" y2="161"/>
    <line x1="49" y1="161" x2="61" y2="161"/>
    <line x1="43" y1="132" x2="43" y2="134"/>
    <line x1="43" y1="138" x2="43" y2="155"/>
    <line x1="43" y1="168" x2="43" y2="185"/>
    <line x1="43" y1="188" x2="43" y2="191"/>
    <polygon points="43,155 49,161 43,168 37,161"/>
    <polygon points="43,158 46,161 43,165 40,161" fill="currentColor" stroke="none"/>
  </g>
  <g opacity="0.68" stroke-width="0.95">
    <line x1="237" y1="161" x2="284" y2="161"/>
    <line x1="290" y1="161" x2="296" y2="161"/>
    <line x1="240" y1="165" x2="259" y2="165" stroke-width="0.85"/>
    <path d="M263 155v3M266 155v3M269 156v2M273 155v3M277 154v4" stroke-width="0.8"/>
  </g>
  <g opacity="0.84">
    <line x1="205" y1="73" x2="205" y2="259" stroke-width="0.9"/>
    <line x1="205" y1="263" x2="205" y2="266" stroke-width="0.9"/>
    <line x1="205" y1="273" x2="205" y2="279" stroke-width="0.9"/>
    <polygon points="205,44 206.5,59 205,64 203.5,59" fill="currentColor" stroke="none"/>
    <polygon points="205,64 209,68 205,72 201,68" fill="currentColor" stroke="none"/>
    <polygon points="205,74 206.5,77 205,80 203.5,77" fill="currentColor" stroke="none"/>
  </g>
  <g opacity="0.52">
    ${buildRulerTicks(113.5, 58.5, 75, 126, 26, 3.5, 6.2, 1)}
    ${buildRulerTicks(226.5, 189, 183.5, 264.5, 27, 3.5, 6.2, -1)}
  </g>
  <g opacity="0.62">
    <line x1="174" y1="47" x2="196" y2="86" stroke-width="0.72"/>
    <line x1="160" y1="71" x2="187" y2="119" stroke-width="0.85"/>
    <line x1="201" y1="99" x2="218" y2="127" stroke-width="1.1" stroke-dasharray="0.1 2.9"/>
  </g>
  <g opacity="0.66" stroke-width="0.8">
    <path d="M144.5 56h9M149 51.5v9M144.5 246.5h9M149 242v9M63.5 100.5h5M66 98v5M86.8 258h8.4M91 253.8v8.4"/>
  </g>
  <g fill="currentColor" stroke="none" opacity="0.9">
    <polygon points="149,39.5 151,41.5 149,43.5 147,41.5"/>
    <polygon points="149,279.5 151,281.5 149,283.5 147,281.5"/>
    <circle cx="160" cy="71" r="1.5"/>
    <circle cx="187" cy="119" r="1.5"/>
    <circle cx="149" cy="96.5" r="1.6"/>
    <circle cx="149" cy="224.5" r="1.6"/>
    <circle cx="78.5" cy="161.5" r="1.8"/>
    <circle cx="219" cy="161.2" r="1.8"/>
    <circle cx="229.5" cy="102" r="1.6"/>
  </g>
  </g>
  <polygon points="162,40 262,216 62,216" stroke-width="2.1" opacity="0.9"/>
  <polyline points="155,210.5 252.5,210.5 204.8,126.5" stroke-width="0.9" opacity="0.68"/>
  <g fill="currentColor" stroke="none" font-family="Georgia, 'Times New Roman', serif" font-size="6.4" letter-spacing="0.06em" opacity="0.72">
    <text x="151" y="28" text-anchor="end">01</text>
    <text x="151" y="59" text-anchor="end">02</text>
    <text x="168" y="246">IX</text>
  </g>
</svg>`;

function renderTimeDisplay(timeText) {
  const parts = parseStoryTimeParts(timeText);
  if (!parts) {
    return `<span class="fg-time-text fg-time-plaster">${escapeHtml(timeText || '未记录')}</span>`;
  }
  const year = pad(parts.year, 4);
  const month = pad(parts.month, 2);
  const day = pad(parts.day, 2);
  const clockText = `${pad(parts.hour, 2)}:${pad(parts.minute, 2)}`;
  // Keep month/day as separate plaster-clipped text nodes so rotated "/" never triggers Chromium's background-clip ghosting.
  return `
    <span class="fg-time-compose">
      <span class="fg-time-year">${year}</span>
      <span class="fg-time-date-hero">
        <span class="fg-time-plaster">${month}</span><span class="fg-time-slash">/</span><span class="fg-time-plaster">${day}</span>
      </span>
      <span class="fg-time-clock-sub">${clockText}</span>
    </span>
  `;
}

export function renderStateView(container, api) {
  const state = api.getState();

  const cluesHtml = state.clues.length
    ? state.clues
        .map(
          clue => `
        <article class="fg-card fg-clue-card" data-clue-name="${escapeHtml(clue.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${escapeHtml(clue.name)}</span>
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${ICONS.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${ICONS.trash}</button>
            </div>
          </div>
          ${clue.detail ? `<div class="fg-clue-detail">${escapeHtml(clue.detail)}</div>` : ''}
          ${clue.direction ? `<div class="fg-clue-dir">${escapeHtml(clue.direction)}</div>` : ''}
        </article>
      `,
        )
        .join('')
    : `
      <div class="fg-empty">
        ${ICONS.empty}
        <span>暂无伏笔</span>
      </div>
    `;

  container.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${TIME_GEO_SVG}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${renderTimeDisplay(state.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title"><span class="fg-accent-icon">${ICONS.clue}</span><span class="fg-section-text">伏笔</span></div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${ICONS.plus}</button>
      </div>

      <div class="fg-clue-grid">${cluesHtml}</div>
    </div>
  `;

  container.querySelector('[data-action="edit-time"]')?.addEventListener('click', async () => {
    const next = await openTextEditDialog({
      title: '编辑时间',
      value: state.time || '',
      rows: 2,
      placeholder: STORY_TIME_FORMAT,
    });
    if (next === null) return;
    if (setLatestTime(api.host, next)) {
      await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
    }
  });

  container.querySelector('[data-action="add-clue"]')?.addEventListener('click', async () => {
    const result = await openClueDialog({ title: '新增伏笔' });
    if (!result) return;
    if (upsertClue(api.host, result)) {
      await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
    }
  });

  container.querySelector('.fg-clue-grid')?.addEventListener('click', async event => {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const name = btn.closest('[data-clue-name]')?.getAttribute('data-clue-name');
    if (!name) return;
    const clue = state.clues.find(item => item.name === name);
    if (!clue) return;

    const action = btn.getAttribute('data-action');
    if (action === 'edit-clue') {
      const result = await openClueDialog({ title: '编辑伏笔', initial: clue });
      if (!result) return;
      if (upsertClue(api.host, result, name)) {
        await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
      }
    } else if (action === 'del-clue') {
      const confirmed = await openConfirmDialog({
        title: '删除伏笔',
        message: `确认移除「${name}」？`,
      });
      if (!confirmed) return;
      if (removeClue(api.host, name)) {
        await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
      }
    }
  });
}
