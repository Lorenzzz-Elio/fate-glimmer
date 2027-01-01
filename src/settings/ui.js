import { PROMPT_KEYS, PROTOCOL_TARGETS, SUMMARY_MODES } from '../core/constants.js';
import { PROMPT_REGISTRY } from '../core/prompts-registry.js';
import { openSecondaryApiDialog, openUpdateDialog } from '../ui/dialogs.js';
import { ICONS, escapeHtml } from '../ui/icons.js';
import { checkForUpdate, getUpdateState, performExtensionUpdate } from '../update/data.js';

function switchRow(label, checked, dataAttr) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${escapeHtml(label)}</span>
      <label class="fg-switch">
        <input type="checkbox" class="fg-native-hidden" ${dataAttr}${checked ? ' checked' : ''}>
        <span class="fg-switch-track"><span class="fg-switch-thumb"></span></span>
      </label>
    </div>
  `;
}

function numberRow(label, value, dataAttr, min = 0, max = 10000) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${escapeHtml(label)}</span>
      <input type="number" class="fg-input fg-input-num" ${dataAttr} value="${value}" min="${min}" max="${max}">
    </div>
  `;
}

export function renderSettingsView(container, api) {
  const s = api.getSettings();
  const updateState = getUpdateState();
  const isPresetTarget = s.inject.protocolTarget === PROTOCOL_TARGETS.PRESET;
  const activeProtocolDepth = isPresetTarget ? s.inject.protocolPresetDepth : s.inject.protocolChatDepth;
  const digestViaSecondary = Boolean(s.secondaryApi?.useForDigest);

  function renderPromptItem(def) {
    const customVal = s.prompts?.[def.key] || '';
    const isCustom = customVal.trim().length > 0;

    return `
      <div class="fg-prompt-item" data-prompt-key="${escapeHtml(def.key)}">
        <div class="fg-prompt-head" data-prompt-head>
          <div class="fg-card-title-group">
            <button type="button" class="fg-fold-trigger" data-action="toggle-prompt" aria-expanded="false"><span class="fg-chevron">${ICONS.chevron}</span><span>${escapeHtml(def.label)}</span></button>
            ${isCustom ? '<span class="fg-pill" data-fg-custom-pill>已自定义</span>' : ''}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${escapeHtml(def.key)}" aria-label="还原默认" title="还原默认">${ICONS.reset}</button>
        </div>
        <div class="fg-collapse-grid" aria-hidden="true" inert>
          <div class="fg-collapse-inner"></div>
        </div>
      </div>
    `;
  }

  const protocolPrompt = PROMPT_REGISTRY.find(d => d.key === PROMPT_KEYS.EXTRACT_PROTOCOL);
  const secondaryPrompt = PROMPT_REGISTRY.find(d => d.key === PROMPT_KEYS.EXTRACT_STANDALONE);
  const otherPrompts = PROMPT_REGISTRY.filter(
    d => d.key !== PROMPT_KEYS.EXTRACT_PROTOCOL && d.key !== PROMPT_KEYS.EXTRACT_STANDALONE,
  );

  const promptSwapHtml = protocolPrompt && secondaryPrompt ? `
    <div class="fg-prompt-swap${digestViaSecondary ? ' is-secondary' : ''}" data-fg-prompt-swap>
      <div class="fg-prompt-slot is-protocol" data-fg-slot="protocol"${digestViaSecondary ? ' aria-hidden="true" inert' : ''}>
        <div class="fg-prompt-slot-inner">${renderPromptItem(protocolPrompt)}</div>
      </div>
      <div class="fg-prompt-slot is-secondary" data-fg-slot="secondary"${!digestViaSecondary ? ' aria-hidden="true" inert' : ''}>
        <div class="fg-prompt-slot-inner">${renderPromptItem(secondaryPrompt)}</div>
      </div>
    </div>
  ` : '';

  const promptCards = promptSwapHtml + otherPrompts.map(renderPromptItem).join('');

  container.innerHTML = `
    <div class="fg-view-stack">
      <div class="fg-settings-grid">
        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">扩展</div>
            ${switchRow('启用扩展', s.enabled, 'data-bind="enabled"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>版本</span>
                <span class="fg-version-num">v${escapeHtml(updateState.localVersion || '0.0.0')}</span>
                <span class="fg-version-status" data-fg-update-status></span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="check-update"></button>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${switchRow('保留最近 N 层', s.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${numberRow('保留层数', s.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">副 API</div>
            ${switchRow('摘要', Boolean(s.secondaryApi?.useForDigest), 'data-bind="secondaryApi.useForDigest"')}
            ${switchRow('总结', Boolean(s.secondaryApi?.useForRollup), 'data-bind="secondaryApi.useForRollup"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>接口</span>
                <span class="fg-version-status" data-fg-api-summary title="${escapeHtml(s.secondaryApi?.model || '')}">${escapeHtml(s.secondaryApi?.model || '')}</span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="config-secondary-api"><span>配置</span></button>
            </div>
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">注入</div>
            ${switchRow('角色记录', s.inject.characters, 'data-bind="inject.characters"')}
            ${switchRow('当前状态', s.inject.state, 'data-bind="inject.state"')}
            <div class="fg-setting-row${digestViaSecondary ? ' is-disabled' : ''}" data-protocol-row>
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target${digestViaSecondary ? ' disabled' : ''}>
                  <option value="${PROTOCOL_TARGETS.CHAT}"${!isPresetTarget ? ' selected' : ''}>聊天中</option>
                  <option value="${PROTOCOL_TARGETS.PRESET}"${isPresetTarget ? ' selected' : ''}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${ICONS.chevron}</span>
              </div>
            </div>
            <div class="fg-setting-row${digestViaSecondary ? ' is-disabled' : ''}" data-protocol-row>
              <span class="fg-setting-label">格式深度</span>
              <input type="number" class="fg-input fg-input-num" data-protocol-depth value="${activeProtocolDepth}" min="0" max="10000"${digestViaSecondary ? ' disabled' : ''}>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">总结</div>
            ${switchRow('自动总结', s.summary.autoEnabled, 'data-bind="summary.autoEnabled"')}
            ${numberRow('触发条数', s.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${s.summary.sourceMode === SUMMARY_MODES.DIGEST ? ' is-active' : ''}" data-mode="${SUMMARY_MODES.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${s.summary.sourceMode === SUMMARY_MODES.BODY ? ' is-active' : ''}" data-mode="${SUMMARY_MODES.BODY}">通过正文</button>
              </div>
            </div>
            ${numberRow('输出上限', s.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 64000)}
          </section>
        </div>
      </div>

      <section class="fg-group-card">
        <div class="fg-group-head">提示词</div>
        <div class="fg-prompt-list">${promptCards}</div>
      </section>
    </div>
  `;

  function applyPath(obj, path, value) {
    const parts = path.split('.');
    let cursor = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
  }

  const promptListEl = container.querySelector('.fg-prompt-list');
  const promptSwapEl = container.querySelector('[data-fg-prompt-swap]');
  const protocolSlotEl = container.querySelector('[data-fg-slot="protocol"]');
  const secondarySlotEl = container.querySelector('[data-fg-slot="secondary"]');
  const targetSelect = container.querySelector('[data-protocol-target]');
  const depthInput = container.querySelector('[data-protocol-depth]');
  const apiSummaryEl = container.querySelector('[data-fg-api-summary]');

  function syncPromptPill(itemEl, isCustom) {
    const group = itemEl?.querySelector('.fg-card-title-group');
    if (!group) return;
    const existing = group.querySelector('[data-fg-custom-pill]');
    if (isCustom && !existing) {
      const pill = document.createElement('span');
      pill.className = 'fg-pill';
      pill.setAttribute('data-fg-custom-pill', '');
      pill.textContent = '已自定义';
      group.appendChild(pill);
    } else if (!isCustom && existing) {
      existing.remove();
    }
  }

  function ensurePromptTextarea(itemEl) {
    const key = itemEl.getAttribute('data-prompt-key');
    const def = PROMPT_REGISTRY.find(item => item.key === key);
    const inner = itemEl.querySelector('.fg-collapse-inner');
    if (!def || !inner || inner.childElementCount > 0) return;

    const customVal = api.getSettings().prompts?.[def.key] || '';
    const displayVal = customVal || def.defaultText;
    inner.innerHTML = `
      <div class="fg-prompt-body">
        <textarea id="${escapeHtml(def.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${escapeHtml(def.key)}" rows="${def.rows}" spellcheck="false">${escapeHtml(displayVal)}</textarea>
      </div>
    `;
    const area = inner.querySelector('[data-prompt-input]');
    area?.addEventListener('input', () => {
      const val = area.value;
      const stored = val === def.defaultText ? '' : val;
      api.updateSettings(draft => {
        draft.prompts[def.key] = stored;
      });
      syncPromptPill(itemEl, stored.trim().length > 0);
      void api.refreshTokensOnly();
    });
  }

  function setPromptOpen(itemEl, nextOpen) {
    if (!itemEl) return;
    if (nextOpen) {
      ensurePromptTextarea(itemEl);
    }
    itemEl.classList.toggle('is-open', nextOpen);
    itemEl.querySelector('[data-action="toggle-prompt"]')?.setAttribute('aria-expanded', String(nextOpen));
    const grid = itemEl.querySelector('.fg-collapse-grid');
    if (grid) {
      grid.toggleAttribute('aria-hidden', !nextOpen);
      grid.inert = !nextOpen;
    }
  }

  function syncDigestModeUI(useSecondary) {
    container.querySelectorAll('[data-protocol-row]').forEach(row => {
      row.classList.toggle('is-disabled', useSecondary);
    });
    if (targetSelect) targetSelect.disabled = useSecondary;
    if (depthInput) depthInput.disabled = useSecondary;
    const outgoingSlot = useSecondary ? protocolSlotEl : secondarySlotEl;
    setPromptOpen(outgoingSlot?.querySelector('[data-prompt-key]'), false);
    promptSwapEl?.classList.toggle('is-secondary', useSecondary);
    if (protocolSlotEl) {
      protocolSlotEl.toggleAttribute('aria-hidden', useSecondary);
      protocolSlotEl.inert = useSecondary;
    }
    if (secondarySlotEl) {
      secondarySlotEl.toggleAttribute('aria-hidden', !useSecondary);
      secondarySlotEl.inert = !useSecondary;
    }
  }

  container.querySelectorAll('[data-bind]').forEach(el => {
    const path = el.getAttribute('data-bind');
    const isCheckbox = el.type === 'checkbox';
    const isNumber = el.type === 'number';

    el.addEventListener('change', async () => {
      const value = isCheckbox ? el.checked : (isNumber ? Number(el.value) : el.value.trim());
      api.updateSettings(draft => applyPath(draft, path, value));
      if (path === 'secondaryApi.useForDigest') {
        syncDigestModeUI(Boolean(value));
      }
      if (path === 'enabled' && !value) {
        const wasBusy = api.extractRunner.isRunning() || api.summaryRunner.isRunning();
        api.extractRunner.cancelAll({ silent: !wasBusy });
        api.summaryRunner.cancelAll({ silent: !wasBusy });
      }
      const affectVisibility = path === 'enabled' || path.startsWith('visibility.');
      const affectBubbles = path === 'enabled';
      await api.reconcile({
        syncVisibility: affectVisibility,
        rerenderBubbles: affectBubbles,
        refreshUI: false,
      });
    });
  });

  container.querySelector('[data-action="config-secondary-api"]')?.addEventListener('click', async () => {
    const current = api.getSettings().secondaryApi || {};
    const result = await openSecondaryApiDialog({
      baseUrl: current.baseUrl,
      apiKey: current.apiKey,
      model: current.model,
      onFetchModels: params => api.llmService.fetchModels(params),
    });
    if (!result) return;
    const next = api.updateSettings(draft => {
      draft.secondaryApi.baseUrl = result.baseUrl;
      draft.secondaryApi.apiKey = result.apiKey;
      draft.secondaryApi.model = result.model;
    });
    if (apiSummaryEl) {
      apiSummaryEl.textContent = next.secondaryApi.model || '';
      apiSummaryEl.title = next.secondaryApi.model || '';
    }
  });
  targetSelect?.addEventListener('change', async () => {
    const target = targetSelect.value;
    const next = api.updateSettings(draft => {
      draft.inject.protocolTarget = target;
    });
    if (depthInput) {
      depthInput.value = String(
        next.inject.protocolTarget === PROTOCOL_TARGETS.PRESET
          ? next.inject.protocolPresetDepth
          : next.inject.protocolChatDepth,
      );
    }
    await api.reconcile({ syncVisibility: false, refreshUI: false });
  });

  depthInput?.addEventListener('change', async () => {
    const val = Number(depthInput.value);
    const next = api.updateSettings(draft => {
      if (draft.inject.protocolTarget === PROTOCOL_TARGETS.PRESET) {
        draft.inject.protocolPresetDepth = val;
      } else {
        draft.inject.protocolChatDepth = val;
      }
    });
    depthInput.value = String(
      next.inject.protocolTarget === PROTOCOL_TARGETS.PRESET
        ? next.inject.protocolPresetDepth
        : next.inject.protocolChatDepth,
    );
    await api.reconcile({ syncVisibility: false, refreshUI: false });
  });

  const modeBtns = container.querySelectorAll('[data-source-mode] [data-mode]');
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      api.updateSettings(draft => {
        draft.summary.sourceMode = mode;
      });
      modeBtns.forEach(el => el.classList.toggle('is-active', el === btn));
    });
  });

  promptListEl?.addEventListener('click', async event => {
    const resetBtn = event.target.closest('[data-action="reset-prompt"]');
    if (resetBtn) {
      const key = resetBtn.getAttribute('data-key');
      const def = PROMPT_REGISTRY.find(item => item.key === key);
      const itemEl = resetBtn.closest('[data-prompt-key]');
      api.resetPrompt(key);
      await api.refreshTokensOnly();
      const area = itemEl?.querySelector('[data-prompt-input]');
      if (area && def) area.value = def.defaultText;
      syncPromptPill(itemEl, false);
      return;
    }

    const head = event.target.closest('[data-prompt-head]');
    if (!head) return;
    const itemEl = head.closest('[data-prompt-key]');
    if (!itemEl) return;
    setPromptOpen(itemEl, !itemEl.classList.contains('is-open'));
  });

  const updateBtn = container.querySelector('[data-action="check-update"]');
  const statusEl = container.querySelector('[data-fg-update-status]');
  const statusLabels = {
    'up-to-date': () => '已是最新',
    'update-available': st => `发现 v${st.remoteVersion}`,
    error: st => st.error || '检查失败',
  };

  function syncUpdateRow(st) {
    if (!updateBtn) return;
    const checking = st.status === 'checking';
    updateBtn.disabled = checking;
    updateBtn.innerHTML = checking
      ? `${ICONS.spinner}<span>检查中</span>`
      : `<span>${st.status === 'update-available' ? '查看更新' : '检查更新'}</span>`;
    if (!statusEl) return;
    const text = statusLabels[st.status]?.(st) || '';
    statusEl.textContent = text;
    statusEl.title = text;
  }

  function openModal(st) {
    void openUpdateDialog({
      localVersion: st.localVersion,
      remoteVersion: st.remoteVersion,
      changelogText: st.changelogText,
      onUpdate: () => performExtensionUpdate(api.host),
    });
  }

  syncUpdateRow(updateState);

  updateBtn?.addEventListener('click', async () => {
    const current = getUpdateState();
    if (current.status === 'update-available') {
      openModal(current);
      return;
    }
    syncUpdateRow({ ...current, status: 'checking' });
    const next = await checkForUpdate();
    if (!updateBtn.isConnected) return;
    syncUpdateRow(next);
    if (next.status === 'update-available') {
      openModal(next);
    }
  });
}
