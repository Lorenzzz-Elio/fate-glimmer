import { EXT_KEY, SUMMARY_MODES } from '../core/constants.js';
import { deleteMessageDigest, setMessageDigest } from '../state/data.js';
import { getActiveSlot, getUid } from '../state/logic.js';
import {
  deleteRollup,
  deleteRollupsByIds,
  getRollups,
  toggleRollupCollapsed,
  updateRollupText,
} from './data.js';
import { buildTimelineViewItems } from './logic.js';
import { openConfirmDialog, openDigestEditDialog, openSummarizeDialog, openTextEditDialog } from '../ui/dialogs.js';
import { ICONS, escapeHtml } from '../ui/icons.js';

function renderCheckbox(key, kind, checked) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${escapeHtml(key)}" data-select-kind="${kind}"${checked ? ' checked' : ''}>
      <span class="fg-check-box">${ICONS.check}</span>
    </label>
  `;
}

function renderChildDigest(child, extracting) {
  return `
    <div class="fg-child-item" data-digest-uid="${escapeHtml(child.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${child.floor}F</span>
          ${child.time ? `<span class="fg-meta">${escapeHtml(child.time)}</span>` : ''}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${extracting ? ' disabled' : ''}>${ICONS.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${ICONS.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${ICONS.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${escapeHtml(child.mem)}</div>
    </div>
  `;
}

function renderRollupCard(item, selectedKeys, extracting) {
  const key = `r:${item.id}`;
  const checked = selectedKeys.has(key);
  const isOpen = !item.collapsed || item.forceOpen;
  const modeTag = item.sourceMode === SUMMARY_MODES.BODY ? '正文' : '摘要';

  return `
    <article class="fg-card fg-rollup-card${isOpen ? ' is-open' : ''}${checked ? ' is-selected' : ''}" data-rollup-id="${escapeHtml(item.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${renderCheckbox(key, 'rollup', checked)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${isOpen}">
            <span class="fg-chevron">${ICONS.chevron}</span>
            <span class="fg-card-title">第 ${escapeHtml(item.floorRangeLabel)} 层</span>
          </button>
          <span class="fg-pill">${item.digestCount} 条</span>
          <span class="fg-pill">${modeTag}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${ICONS.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${ICONS.trash}</button>
        </div>
      </div>

      <div class="fg-preview-grid">
        <div class="fg-collapse-inner">
          <div class="fg-item-text fg-rollup-preview">${escapeHtml(item.text)}</div>
        </div>
      </div>

      <div class="fg-collapse-grid">
        <div class="fg-collapse-inner">
          <div class="fg-child-list">
            ${item.children.map(child => renderChildDigest(child, extracting)).join('')}
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderDigestCard(item, selectedKeys, extracting) {
  const key = `d:${item.uid}`;
  const checked = selectedKeys.has(key);

  return `
    <article class="fg-card fg-digest-card${checked ? ' is-selected' : ''}" data-digest-uid="${escapeHtml(item.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${renderCheckbox(key, 'digest', checked)}
          <span class="fg-pill">${item.floor}F</span>
          ${item.time ? `<span class="fg-meta">${escapeHtml(item.time)}</span>` : ''}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${extracting ? ' disabled' : ''}>${ICONS.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${ICONS.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${ICONS.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${escapeHtml(item.mem)}</div>
    </article>
  `;
}

export function createMemoryView(api) {
  let query = '';
  const selectedKeys = new Set();

  function resetSelection() {
    selectedKeys.clear();
  }

  function findMessageByUid(uid) {
    const chat = api.host.getChat();
    return chat.find(msg => getUid(msg) === uid) || null;
  }

  function updateToolbarButton(btn, { busy, disabled, label, idleIcon }) {
    if (!btn) return;
    btn.disabled = disabled;
    btn.setAttribute('aria-label', label);
    btn.title = label;
    const nextState = busy ? 'busy' : 'idle';
    if (btn.dataset.iconState !== nextState) {
      btn.dataset.iconState = nextState;
      btn.innerHTML = busy ? ICONS.spinner : idleIcon;
    }
  }

  function mountShell(container) {
    container.innerHTML = `
      <div class="fg-view-stack" data-fg-memory-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            ${ICONS.search}
            <input type="search" class="fg-search-input" value="${escapeHtml(query)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="backfill"></button>
              <button type="button" class="fg-icon-btn" data-action="summarize"></button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-memory-content></div>
      </div>
    `;

    const searchInput = container.querySelector('.fg-search-input');
    let composing = false;
    searchInput?.addEventListener('compositionstart', () => {
      composing = true;
    });
    searchInput?.addEventListener('compositionend', () => {
      composing = false;
      query = searchInput.value;
      updateContent(container);
    });
    searchInput?.addEventListener('input', () => {
      if (composing) return;
      query = searchInput.value;
      updateContent(container);
    });

    container.querySelector('[data-action="backfill"]')?.addEventListener('click', async () => {
      const count = api.extractRunner.getMissingCount();
      if (count <= 0 || api.extractRunner.isRunning()) return;
      const confirmed = await openConfirmDialog({
        title: '补全缺失摘要',
        message: `当前缺失 ${count} 条摘要，应用后将逐层补全。`,
        confirmText: '应用',
      });
      if (!confirmed) return;
      const added = api.extractRunner.backfillMissing();
      if (added > 0) render(container);
    });

    container.querySelector('[data-action="summarize"]')?.addEventListener('click', async () => {
      const settings = api.getSettings();
      const count = api.summaryRunner.getAvailableCount();
      if (count <= 0) return;
      const choice = await openSummarizeDialog({
        availableCount: count,
        defaultCount: settings.summary.defaultManualBatch,
      });
      if (!choice) return;
      api.updateSettings(draft => {
        draft.summary.defaultManualBatch = choice.count;
      });
      await api.summaryRunner.run({
        count: choice.count,
        mode: settings.summary.sourceMode,
        trigger: 'manual',
      });
    });
  }

  function updateContent(container) {
    const contentEl = container.querySelector('[data-fg-memory-content]');
    if (!contentEl) return;

    const chat = api.host.getChat();
    const rollups = getRollups(api.host);
    const items = buildTimelineViewItems(chat, rollups, query);
    const extracting = api.extractRunner.isRunning();

    const activeKeys = new Set();
    for (const item of items) {
      activeKeys.add(item.kind === 'rollup' ? `r:${item.id}` : `d:${item.uid}`);
    }
    for (const k of Array.from(selectedKeys)) {
      if (!activeKeys.has(k)) selectedKeys.delete(k);
    }

    const listHtml = items.length
      ? items.map(item => (item.kind === 'rollup' ? renderRollupCard(item, selectedKeys, extracting) : renderDigestCard(item, selectedKeys, extracting))).join('')
      : `
        <div class="fg-empty">
          ${ICONS.empty}
          <span>${query ? '无匹配记录' : '暂无摘要'}</span>
        </div>
      `;

    const allSelected = activeKeys.size > 0 && selectedKeys.size === activeKeys.size;

    contentEl.innerHTML = `
      ${selectedKeys.size > 0 ? `
        <div class="fg-batch-bar">
          <span class="fg-meta">已选 ${selectedKeys.size} 项</span>
          <div class="fg-row-actions">
            <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="${allSelected ? '取消全选' : '全选'}" title="${allSelected ? '取消全选' : '全选'}">${allSelected ? ICONS.deselectAll : ICONS.selectAll}</button>
            <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${ICONS.trash}</button>
          </div>
        </div>
      ` : ''}

      <div class="fg-list">${listHtml}</div>
    `;

    contentEl.querySelector('[data-action="toggle-all"]')?.addEventListener('click', () => {
      if (selectedKeys.size === activeKeys.size) {
        selectedKeys.clear();
      } else {
        activeKeys.forEach(k => selectedKeys.add(k));
      }
      updateContent(container);
    });

    contentEl.querySelector('[data-action="batch-delete"]')?.addEventListener('click', async () => {
      const confirmed = await openConfirmDialog({
        title: '批量删除',
        message: `确认删除选中的 ${selectedKeys.size} 项？`,
      });
      if (!confirmed) return;

      const rollupIds = [];
      let chatDirty = false;
      for (const k of selectedKeys) {
        if (k.startsWith('r:')) {
          rollupIds.push(k.slice(2));
        } else if (k.startsWith('d:')) {
          const msg = findMessageByUid(k.slice(2));
          if (msg && deleteMessageDigest(msg)) {
            chatDirty = true;
          }
        }
      }
      if (rollupIds.length > 0) {
        deleteRollupsByIds(api.host, rollupIds);
      }
      selectedKeys.clear();
      if (chatDirty) {
        await api.host.saveChat();
      }
      await api.reconcile({ syncVisibility: true, refreshUI: true });
    });

    contentEl.querySelectorAll('[data-select-key]').forEach(input => {
      input.addEventListener('change', () => {
        const key = input.getAttribute('data-select-key');
        if (input.checked) {
          selectedKeys.add(key);
        } else {
          selectedKeys.delete(key);
        }
        updateContent(container);
      });
    });

    contentEl.querySelectorAll('[data-rollup-id]').forEach(card => {
      const id = card.getAttribute('data-rollup-id');
      const rollup = rollups.find(r => r.id === id);
      if (!rollup) return;

      card.querySelector('[data-action="toggle-rollup"]')?.addEventListener('click', async event => {
        const collapsed = toggleRollupCollapsed(api.host, id);
        if (collapsed === null) return;
        const isOpen = !collapsed;
        card.classList.toggle('is-open', isOpen);
        event.currentTarget?.setAttribute('aria-expanded', String(isOpen));
        await api.reconcile({ syncVisibility: false, refreshUI: false });
      });

      card.querySelector('[data-action="edit-rollup"]')?.addEventListener('click', async () => {
        const next = await openTextEditDialog({
          title: `编辑第 ${rollup.floorRangeLabel} 层总结`,
          value: rollup.text,
          rows: 8,
        });
        if (next === null) return;
        updateRollupText(api.host, id, next);
        await api.reconcile({ syncVisibility: false, refreshUI: true });
      });

      card.querySelector('[data-action="del-rollup"]')?.addEventListener('click', async () => {
        const confirmed = await openConfirmDialog({
          title: '删除总结',
          message: `删除后将恢复第 ${rollup.floorRangeLabel} 层的摘要列表。`,
        });
        if (!confirmed) return;
        deleteRollup(api.host, id);
        selectedKeys.delete(`r:${id}`);
        await api.reconcile({ syncVisibility: true, refreshUI: true });
      });
    });

    contentEl.querySelectorAll('[data-digest-uid]').forEach(el => {
      const uid = el.getAttribute('data-digest-uid');
      const msg = findMessageByUid(uid);
      if (!msg) return;

      el.querySelector('[data-action="regen-digest"]')?.addEventListener('click', () => {
        if (api.extractRunner.regenerate(uid)) {
          render(container);
        }
      });

      el.querySelector('[data-action="edit-digest"]')?.addEventListener('click', async () => {
        const slot = getActiveSlot(msg, EXT_KEY);
        const result = await openDigestEditDialog({
          title: '编辑摘要',
          time: slot?.time || '',
          mem: slot?.mem || '',
        });
        if (!result) return;
        setMessageDigest(msg, result.mem, result.time);
        await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
      });

      el.querySelector('[data-action="del-digest"]')?.addEventListener('click', async () => {
        const confirmed = await openConfirmDialog({
          title: '删除摘要',
          message: '确认删除该楼层摘要？',
        });
        if (!confirmed) return;
        deleteMessageDigest(msg);
        selectedKeys.delete(`d:${uid}`);
        await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
      });
    });
  }

  function render(container) {
    if (!container.querySelector('[data-fg-memory-view]')) {
      mountShell(container);
    }

    const searchInput = container.querySelector('.fg-search-input');
    if (searchInput && document.activeElement !== searchInput && searchInput.value !== query) {
      searchInput.value = query;
    }

    const availableCount = api.summaryRunner.getAvailableCount();
    const busy = api.summaryRunner.isRunning();
    const missingCount = api.extractRunner.getMissingCount();
    const extracting = api.extractRunner.isRunning();

    updateToolbarButton(container.querySelector('[data-action="backfill"]'), {
      busy: extracting,
      disabled: missingCount === 0 || extracting,
      label: `补全缺失摘要（${missingCount}）`,
      idleIcon: ICONS.memory,
    });
    updateToolbarButton(container.querySelector('[data-action="summarize"]'), {
      busy,
      disabled: availableCount === 0 || busy,
      label: '总结',
      idleIcon: ICONS.sparkle,
    });

    updateContent(container);
  }

  return { render, resetSelection };
}
