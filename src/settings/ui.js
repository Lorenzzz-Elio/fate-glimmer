import { PROTOCOL_TARGETS, SUMMARY_MODES } from '../core/constants.js';
import { PROMPT_REGISTRY } from '../core/prompts-registry.js';
import { openUpdateDialog } from '../ui/dialogs.js';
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

  const promptCards = PROMPT_REGISTRY.map(def => {
    const customVal = s.prompts?.[def.key] || '';
    const displayVal = customVal || def.defaultText;
    const isCustom = customVal.trim().length > 0;
    const placeholdersHtml = def.placeholders.length
      ? `<div class="fg-tag-row">${def.placeholders.map(p => `<span class="fg-pill">${escapeHtml(p)}</span>`).join('')}</div>`
      : '';

    return `
      <div class="fg-prompt-item" data-prompt-key="${escapeHtml(def.key)}">
        <div class="fg-card-row">
          <div class="fg-card-title-group">
            <span class="fg-setting-label">${escapeHtml(def.label)}</span>
            ${isCustom ? '<span class="fg-pill">已自定义</span>' : ''}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${escapeHtml(def.key)}" aria-label="还原默认" title="还原默认">${ICONS.reset}</button>
        </div>
        ${placeholdersHtml}
        <textarea id="${escapeHtml(def.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${escapeHtml(def.key)}" rows="${def.rows}">${escapeHtml(displayVal)}</textarea>
      </div>
    `;
  }).join('');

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
            <div class="fg-group-head">注入</div>
            ${switchRow('当前状态', s.inject.state, 'data-bind="inject.state"')}
            ${switchRow('故事记忆', s.inject.memory, 'data-bind="inject.memory"')}
            <div class="fg-setting-row">
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target>
                  <option value="${PROTOCOL_TARGETS.CHAT}"${!isPresetTarget ? ' selected' : ''}>聊天中</option>
                  <option value="${PROTOCOL_TARGETS.PRESET}"${isPresetTarget ? ' selected' : ''}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${ICONS.chevron}</span>
              </div>
            </div>
            ${numberRow('格式深度', activeProtocolDepth, 'data-protocol-depth', 0, 10000)}
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${switchRow('保留最近 N 层', s.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${numberRow('保留层数', s.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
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
            ${numberRow('输出上限', s.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 16000)}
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

  container.querySelectorAll('[data-bind]').forEach(el => {
    const path = el.getAttribute('data-bind');
    const isCheckbox = el.type === 'checkbox';
    const isNumber = el.type === 'number';

    el.addEventListener('change', async () => {
      const value = isCheckbox ? el.checked : (isNumber ? Number(el.value) : el.value);
      api.updateSettings(draft => applyPath(draft, path, value));
      const affectVisibility = path === 'enabled' || path.startsWith('visibility.');
      const affectBubbles = path === 'enabled';
      await api.reconcile({
        syncVisibility: affectVisibility,
        rerenderBubbles: affectBubbles,
        refreshUI: false,
      });
    });
  });

  const targetSelect = container.querySelector('[data-protocol-target]');
  const depthInput = container.querySelector('[data-protocol-depth]');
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

  container.querySelectorAll('[data-prompt-input]').forEach(area => {
    const key = area.getAttribute('data-prompt-input');
    const def = PROMPT_REGISTRY.find(item => item.key === key);
    area.addEventListener('input', () => {
      const val = area.value;
      api.updateSettings(draft => {
        draft.prompts[key] = def && val === def.defaultText ? '' : val;
      });
      void api.refreshTokensOnly();
    });
  });

  container.querySelectorAll('[data-action="reset-prompt"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-key');
      api.resetPrompt(key);
      await api.refreshTokensOnly();
      renderSettingsView(container, api);
    });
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
