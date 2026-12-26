import { STORY_TIME_FORMAT, parseStoryTimeParts } from '../core/time.js';
import { removeManualClue, setManualTime, upsertManualClue } from '../state/data.js';
import { OCCULT_GLYPHS } from '../ui/clock.js';
import { openClueDialog, openConfirmDialog, openTextEditDialog } from '../ui/dialogs.js';
import { ICONS, escapeHtml } from '../ui/icons.js';

function pad(num, width) {
  return String(num).padStart(width, '0');
}

const TIME_GEO_SVG = `<svg class="fg-time-geo" viewBox="0 0 460 156" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polygon points="198,6 264,72 198,138 132,72" stroke-width="0.95" opacity="0.72"/>
  <polygon points="198,22 248,72 198,122 148,72" stroke-width="0.55" stroke-dasharray="3 4" opacity="0.4"/>
  <polygon points="268,42 312,86 268,130 224,86" fill="currentColor" fill-opacity="0.03" stroke-width="0.85" opacity="0.64"/>
  <polygon points="268,58 296,86 268,114 240,86" stroke-width="0.5" stroke-dasharray="2.5 3.5" opacity="0.34"/>
  <line x1="130" y1="56" x2="174" y2="12" stroke-width="0.72" opacity="0.46"/>
  <line x1="280" y1="134" x2="318" y2="96" stroke-width="0.72" opacity="0.46"/>
  <line x1="72" y1="114" x2="388" y2="38" stroke-width="0.65" opacity="0.46"/>
  <g transform="translate(104 54) rotate(-14)" opacity="0.64">${OCCULT_GLYPHS.crescent}</g>
  <g transform="translate(342 104)" opacity="0.64">${OCCULT_GLYPHS.diamondStar}</g>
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
              ${Number.isInteger(clue.updatedFloor) && clue.updatedFloor >= 0 ? `<span class="fg-pill">${clue.updatedFloor}F</span>` : ''}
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
        <div class="fg-section-title">
          <span class="fg-accent-icon">${ICONS.clue}</span>
          <span class="fg-section-text">伏笔</span>
        </div>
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
      placeholder: `${STORY_TIME_FORMAT}（留空恢复自动记录）`,
    });
    if (next === null) return;
    setManualTime(api.host, next);
    await api.reconcile({ syncVisibility: false, refreshUI: true });
  });

  container.querySelector('[data-action="add-clue"]')?.addEventListener('click', async () => {
    const result = await openClueDialog({ title: '新增伏笔' });
    if (!result) return;
    upsertManualClue(api.host, result);
    await api.reconcile({ syncVisibility: false, refreshUI: true });
  });

  container.querySelectorAll('[data-clue-name]').forEach(card => {
    const name = card.getAttribute('data-clue-name');
    const clue = state.clues.find(item => item.name === name);

    card.querySelector('[data-action="edit-clue"]')?.addEventListener('click', async () => {
      const result = await openClueDialog({ title: '编辑伏笔', initial: clue });
      if (!result) return;
      upsertManualClue(api.host, result, name);
      await api.reconcile({ syncVisibility: false, refreshUI: true });
    });

    card.querySelector('[data-action="del-clue"]')?.addEventListener('click', async () => {
      const confirmed = await openConfirmDialog({
        title: '删除伏笔',
        message: `确认移除「${name}」？`,
      });
      if (!confirmed) return;
      removeManualClue(api.host, name);
      await api.reconcile({ syncVisibility: false, refreshUI: true });
    });
  });
}
