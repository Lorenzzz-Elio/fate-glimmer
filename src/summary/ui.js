import { EXT_KEY, SUMMARY_MODES, TAG_NAME } from '../core/constants.js';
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
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${isOpen}"><span class="fg-chevron">${ICONS.chevron}</span><span class="fg-card-title">第 ${escapeHtml(item.floorRangeLabel)} 层</span></button>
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

export function createMemoryView(api, { onToggleRealm } = {}) {
  let query = '';
  const selectedKeys = new Set();
  let currentRollups = [];
  let currentActiveKeys = new Set();
  let searchTimer = null;

  function resetSelection() {
    query = '';
    selectedKeys.clear();
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
  }

  function scheduleUpdate(container) {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchTimer = null;
      updateContent(container);
    }, 80);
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
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="多苹果之地" title="多苹果之地">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${escapeHtml(query)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="backfill"></button>
              <button type="button" class="fg-icon-btn" data-action="summarize"></button>
            </div>
          </div>
        </div>
        <div class="fg-memory-content" data-fg-memory-content>
          <div class="fg-batch-slot" data-fg-batch-slot aria-hidden="true" inert>
            <div class="fg-collapse-inner">
              <div class="fg-batch-bar">
                <span class="fg-meta fg-batch-count" data-fg-batch-count></span>
                <div class="fg-row-actions">
                  <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="全选" title="全选">${ICONS.selectAll}</button>
                  <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${ICONS.trash}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="fg-list" data-fg-memory-list></div>
        </div>
      </div>
    `;

    container.querySelector('[data-action="toggle-realm"]')?.addEventListener('click', () => {
      onToggleRealm?.();
    });

    const searchInput = container.querySelector('.fg-search-input');
    let composing = false;
    searchInput?.addEventListener('compositionstart', () => {
      composing = true;
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
    });
    searchInput?.addEventListener('compositionend', () => {
      composing = false;
      query = searchInput.value;
      updateContent(container);
    });
    searchInput?.addEventListener('input', () => {
      if (composing) return;
      query = searchInput.value;
      scheduleUpdate(container);
    });

    container.querySelector('[data-action="backfill"]')?.addEventListener('click', async () => {
      const settings = api.getSettings();
      const count = api.extractRunner.getMissingCount();
      if (count <= 0 || api.extractRunner.isRunning()) return;
      const choice = await openSummarizeDialog({
        title: '补全缺失摘要',
        unit: '层数',
        availableCount: count,
        defaultCount: settings.summary.defaultManualBatch,
        confirmIcon: ICONS.memory,
      });
      if (!choice) return;
      const task = api.extractRunner.backfillMissing(choice.count);
      render(container);
      await task;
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

    const contentEl = container.querySelector('[data-fg-memory-content]');
    contentEl?.addEventListener('change', event => {
      const input = event.target.closest('[data-select-key]');
      if (!input) return;
      const key = input.getAttribute('data-select-key');
      if (input.checked) {
        selectedKeys.add(key);
      } else {
        selectedKeys.delete(key);
      }
      input.closest('.fg-card')?.classList.toggle('is-selected', input.checked);
      renderBatchBar(container);
    });

    contentEl?.addEventListener('click', async event => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');

      if (action === 'toggle-all') {
        if (selectedKeys.size === currentActiveKeys.size) {
          selectedKeys.clear();
        } else {
          currentActiveKeys.forEach(k => selectedKeys.add(k));
        }
        syncSelectionUI(container);
        return;
      }

      if (action === 'batch-delete') {
        const confirmed = await openConfirmDialog({
          title: '批量删除',
          message: `确认删除选中的 ${selectedKeys.size} 项？`,
        });
        if (!confirmed) return;

        const rollupIds = [];
        let chatDirty = false;
        const formatMessage = msg => api.host.getPromptMessageText(msg);
        for (const k of selectedKeys) {
          if (k.startsWith('r:')) {
            rollupIds.push(k.slice(2));
          } else if (k.startsWith('d:')) {
            const msg = findMessageByUid(k.slice(2));
            if (msg && deleteMessageDigest(msg, TAG_NAME, formatMessage)) {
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
        return;
      }

      if (action === 'toggle-rollup' || action === 'edit-rollup' || action === 'del-rollup') {
        const card = btn.closest('[data-rollup-id]');
        const id = card?.getAttribute('data-rollup-id');
        const rollup = id ? currentRollups.find(r => r.id === id) : null;
        if (!rollup) return;

        if (action === 'toggle-rollup') {
          const collapsed = toggleRollupCollapsed(api.host, id);
          if (collapsed === null) return;
          const isOpen = !collapsed;
          card.classList.toggle('is-open', isOpen);
          btn.setAttribute('aria-expanded', String(isOpen));
          await api.reconcile({ syncVisibility: false, refreshUI: false });
        } else if (action === 'edit-rollup') {
          const next = await openTextEditDialog({
            title: `编辑第 ${rollup.floorRangeLabel} 层总结`,
            value: rollup.text,
            rows: 8,
          });
          if (next === null) return;
          updateRollupText(api.host, id, next);
          await api.reconcile({ syncVisibility: false, refreshUI: true });
        } else {
          const confirmed = await openConfirmDialog({
            title: '删除总结',
            message: `删除后将恢复第 ${rollup.floorRangeLabel} 层的摘要列表。`,
          });
          if (!confirmed) return;
          deleteRollup(api.host, id);
          selectedKeys.delete(`r:${id}`);
          await api.reconcile({ syncVisibility: true, refreshUI: true });
        }
        return;
      }

      if (action === 'regen-digest' || action === 'edit-digest' || action === 'del-digest') {
        const el = btn.closest('[data-digest-uid]');
        const uid = el?.getAttribute('data-digest-uid');
        const msg = uid ? findMessageByUid(uid) : null;
        if (!msg) return;

        if (action === 'regen-digest') {
          const confirmed = await openConfirmDialog({
            title: '重新生成',
            message: '确认重新生成该楼层摘要？将覆盖当前摘要。',
            confirmText: '生成',
          });
          if (!confirmed) return;
          if (api.extractRunner.regenerate(uid)) {
            render(container);
          }
        } else if (action === 'edit-digest') {
          const slot = getActiveSlot(msg, EXT_KEY);
          const result = await openDigestEditDialog({
            title: '编辑摘要',
            time: slot?.time || '',
            mem: slot?.mem || '',
          });
          if (!result) return;
          setMessageDigest(msg, result.mem, result.time, TAG_NAME, m => api.host.getPromptMessageText(m));
          await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
        } else {
          const confirmed = await openConfirmDialog({
            title: '删除摘要',
            message: '确认删除该楼层摘要？',
          });
          if (!confirmed) return;
          deleteMessageDigest(msg, TAG_NAME, m => api.host.getPromptMessageText(m));
          selectedKeys.delete(`d:${uid}`);
          await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
        }
      }
    });
  }

  function renderBatchBar(container) {
    const batchSlot = container.querySelector('[data-fg-batch-slot]');
    if (!batchSlot) return;
    const open = selectedKeys.size > 0;
    batchSlot.classList.toggle('is-open', open);
    batchSlot.setAttribute('aria-hidden', String(!open));
    batchSlot.inert = !open;
    if (!open) return;

    const countEl = batchSlot.querySelector('[data-fg-batch-count]');
    if (countEl) countEl.textContent = `已选 ${selectedKeys.size} 项`;

    const allSelected = currentActiveKeys.size > 0 && selectedKeys.size === currentActiveKeys.size;
    const toggleBtn = batchSlot.querySelector('[data-action="toggle-all"]');
    if (toggleBtn) {
      const label = allSelected ? '取消全选' : '全选';
      toggleBtn.setAttribute('aria-label', label);
      toggleBtn.title = label;
      const nextIconState = allSelected ? 'deselect' : 'select';
      if (toggleBtn.dataset.iconState !== nextIconState) {
        toggleBtn.dataset.iconState = nextIconState;
        toggleBtn.innerHTML = allSelected ? ICONS.deselectAll : ICONS.selectAll;
      }
    }
  }

  function syncSelectionUI(container) {
    const listEl = container.querySelector('[data-fg-memory-list]');
    if (listEl) {
      listEl.querySelectorAll('[data-select-key]').forEach(input => {
        const checked = selectedKeys.has(input.getAttribute('data-select-key'));
        if (input.checked !== checked) input.checked = checked;
        input.closest('.fg-card')?.classList.toggle('is-selected', checked);
      });
    }
    renderBatchBar(container);
  }

  function updateContent(container) {
    const listEl = container.querySelector('[data-fg-memory-list]');
    if (!listEl) return;

    const chat = api.host.getChat();
    currentRollups = getRollups(api.host);
    const items = buildTimelineViewItems(chat, currentRollups, query);
    const extracting = api.extractRunner.isRunning();

    const activeKeys = new Set();
    for (const item of items) {
      activeKeys.add(item.kind === 'rollup' ? `r:${item.id}` : `d:${item.uid}`);
    }
    currentActiveKeys = activeKeys;
    for (const k of Array.from(selectedKeys)) {
      if (!activeKeys.has(k)) selectedKeys.delete(k);
    }

    const listHtml = items.length
      ? items.map(item => (item.kind === 'rollup' ? renderRollupCard(item, selectedKeys, extracting) : renderDigestCard(item, selectedKeys, extracting))).join('')
      : (query.trim()
        ? `
        <div class="fg-empty">
          ${ICONS.empty}
          <span>无匹配记录</span>
        </div>
      `
        : `
        <div class="fg-empty" aria-label="暂无摘要">
          <span class="fg-sigil fg-sigil-fate fg-empty-sigil" aria-hidden="true"></span>
        </div>
      `);

    listEl.innerHTML = listHtml;
    renderBatchBar(container);
  }

  function render(container, { animateRealmFrom = null } = {}) {
    if (!container.querySelector('[data-fg-memory-view]')) {
      mountShell(container);
    }

    const realmStage = container.querySelector('[data-fg-realm-stage]');
    if (realmStage) {
      if (animateRealmFrom === 'characters') {
        realmStage.innerHTML = `<span class="fg-realm-glyph is-leaving">${ICONS.fate}</span><span class="fg-realm-glyph is-entering">${ICONS.apple}</span>`;
      } else if (!realmStage.children.length) {
        realmStage.innerHTML = `<span class="fg-realm-glyph is-current">${ICONS.apple}</span>`;
      }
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
