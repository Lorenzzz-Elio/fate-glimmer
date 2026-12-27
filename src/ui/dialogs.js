import { BIRTHDAY_FORMAT, STORY_TIME_FORMAT } from '../core/time.js';
import { ICONS, escapeHtml } from './icons.js';
import { syncThemeTokens } from './theme.js';
import { bindVisualViewport, focusOnDesktop } from './viewport.js';

function once(resolve) {
  let settled = false;
  return value => {
    if (settled) return;
    settled = true;
    resolve(value);
  };
}

function createOverlay(title, bodyHtml, footerHtml, onCancel, headExtraHtml = '') {
  const backdrop = document.createElement('div');
  backdrop.className = 'fg-dialog-backdrop';
  syncThemeTokens(backdrop);
  backdrop.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${escapeHtml(title)}</span>
          ${headExtraHtml}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="fg-dialog-body">${bodyHtml}</div>
      <div class="fg-dialog-foot">${footerHtml}</div>
    </div>
  `;
  document.body.appendChild(backdrop);
  const unbindViewport = bindVisualViewport(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('is-open'));

  let closed = false;
  function close(callback) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.classList.remove('is-open');
    setTimeout(() => {
      unbindViewport();
      backdrop.remove();
      callback?.();
    }, 180);
  }

  function cancel() {
    close(() => onCancel?.());
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  }
  document.addEventListener('keydown', onKeyDown);

  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) cancel();
  });
  backdrop.querySelector('[data-fg-close]')?.addEventListener('click', cancel);

  return { backdrop, close };
}

export function openSummarizeDialog({
  availableCount,
  defaultCount,
  title = '执行总结',
  unit = '条数',
  confirmText = '开始',
  confirmIcon = ICONS.sparkle,
}) {
  return new Promise(resolve => {
    const safeDefault = Math.min(
      Math.max(1, Number(defaultCount) || 1),
      Math.max(1, availableCount),
    );
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      title,
      `
        <label class="fg-field">
          <span class="fg-field-label">${escapeHtml(unit)}（可选 1–${availableCount}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, availableCount)}" value="${safeDefault}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${confirmIcon}<span>${escapeHtml(confirmText)}</span></button>
      `,
      () => finish(null),
    );

    const countInput = backdrop.querySelector('[data-fg-count]');
    focusOnDesktop(countInput, { select: true });

    const submit = () => {
      const raw = Number(countInput?.value);
      const count = Math.min(
        Math.max(1, Math.round(Number.isFinite(raw) ? raw : safeDefault)),
        Math.max(1, availableCount),
      );
      close(() => finish({ count }));
    };

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', submit);
    countInput?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    });
  });
}

export function openTextEditDialog({ title, label, value, rows = 6, placeholder = '' }) {
  return new Promise(resolve => {
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      title,
      `
        <label class="fg-field">
          ${label ? `<span class="fg-field-label">${escapeHtml(label)}</span>` : ''}
          <textarea class="fg-textarea" data-fg-text rows="${rows}" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => finish(null),
    );

    const textarea = backdrop.querySelector('[data-fg-text]');
    focusOnDesktop(textarea);

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => {
      const next = textarea ? textarea.value : '';
      close(() => finish(next));
    });
  });
}

export function openDigestEditDialog({ title = '编辑摘要', time = '', mem = '' }) {
  return new Promise(resolve => {
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      title,
      `
        <label class="fg-field">
          <span class="fg-field-label">时间</span>
          <input type="text" class="fg-input" data-fg-time value="${escapeHtml(time)}" placeholder="${escapeHtml(STORY_TIME_FORMAT)}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">摘要</span>
          <textarea class="fg-textarea" data-fg-mem rows="5">${escapeHtml(mem)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => finish(null),
    );

    const timeEl = backdrop.querySelector('[data-fg-time]');
    const memEl = backdrop.querySelector('[data-fg-mem]');
    focusOnDesktop(memEl);

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => {
      close(() => finish({
        time: timeEl ? timeEl.value : '',
        mem: memEl ? memEl.value : '',
      }));
    });
  });
}

export function openClueDialog({ title = '伏笔', initial = null }) {
  return new Promise(resolve => {
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      title,
      `
        <label class="fg-field">
          <span class="fg-field-label">名称</span>
          <input type="text" class="fg-input" data-fg-name value="${escapeHtml(initial?.name || '')}" placeholder="如：铁箱钥匙">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">核心线索</span>
          <textarea class="fg-textarea" data-fg-detail rows="2" placeholder="一句影响主线或关系的线索">${escapeHtml(initial?.detail || '')}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">可能走向</span>
          <textarea class="fg-textarea" data-fg-direction rows="2" placeholder="一句可能的后续方向">${escapeHtml(initial?.direction || '')}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => finish(null),
    );

    const nameEl = backdrop.querySelector('[data-fg-name]');
    const detailEl = backdrop.querySelector('[data-fg-detail]');
    const dirEl = backdrop.querySelector('[data-fg-direction]');
    focusOnDesktop(nameEl);

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => {
      const name = (nameEl?.value || '').trim();
      if (!name) {
        nameEl?.focus();
        return;
      }
      close(() => finish({
        name,
        detail: (detailEl?.value || '').trim(),
        direction: (dirEl?.value || '').trim(),
      }));
    });
  });
}

export function openCharacterDialog({ title, initial = null } = {}) {
  const isEdit = Boolean(initial);
  const dialogTitle = title || (isEdit ? `编辑 · ${initial.name}` : '新增角色');
  return new Promise(resolve => {
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      dialogTitle,
      `
        <label class="fg-field">
          <span class="fg-field-label">姓名</span>
          <input type="text" class="fg-input" data-fg-name value="${escapeHtml(initial?.name || '')}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">外貌</span>
          <textarea class="fg-textarea" data-fg-appearance rows="2">${escapeHtml(initial?.appearance || '')}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">生日</span>
          <input type="text" class="fg-input" data-fg-birthday value="${escapeHtml(initial?.birthday || '')}" placeholder="${escapeHtml(BIRTHDAY_FORMAT)} 或 MM-DD，可留空">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => finish(null),
    );

    const nameEl = backdrop.querySelector('[data-fg-name]');
    const appearanceEl = backdrop.querySelector('[data-fg-appearance]');
    const birthdayEl = backdrop.querySelector('[data-fg-birthday]');
    focusOnDesktop(isEdit ? appearanceEl : nameEl);

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => {
      const name = (nameEl?.value || '').trim();
      if (!name) {
        nameEl?.focus();
        return;
      }
      close(() => finish({
        name,
        appearance: (appearanceEl?.value || '').trim(),
        birthday: (birthdayEl?.value || '').trim(),
      }));
    });
  });
}

export function openConfirmDialog({ title, message, confirmText = '删除' }) {
  return new Promise(resolve => {
    const finish = once(resolve);

    const { backdrop, close } = createOverlay(
      title,
      `<p class="fg-dialog-text">${escapeHtml(message)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${escapeHtml(confirmText)}</button>
      `,
      () => finish(false),
    );

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => close(() => finish(true)));
  });
}

export function openSecondaryApiDialog({ baseUrl = '', apiKey = '', model = '', onFetchModels }) {
  return new Promise(resolve => {
    const finish = once(resolve);
    const initialModel = String(model || '').trim();

    const { backdrop, close } = createOverlay(
      '副 API 配置',
      `
        <label class="fg-field">
          <span class="fg-field-label">地址</span>
          <input type="url" class="fg-input" data-fg-url value="${escapeHtml(baseUrl)}" placeholder="https://api.openai.com/v1" autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">密钥</span>
          <input type="password" class="fg-input" data-fg-key value="${escapeHtml(apiKey)}" placeholder="sk-..." autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">模型</span>
          <div class="fg-model-row">
            <select class="fg-select" data-fg-model></select>
            <button type="button" class="fg-icon-btn" data-fg-fetch aria-label="拉取模型" title="拉取模型">${ICONS.reset}</button>
          </div>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => finish(null),
    );

    const urlEl = backdrop.querySelector('[data-fg-url]');
    const keyEl = backdrop.querySelector('[data-fg-key]');
    const modelEl = backdrop.querySelector('[data-fg-model]');
    const fetchBtn = backdrop.querySelector('[data-fg-fetch]');

    function renderModelOptions(models, selected) {
      if (!modelEl) return;
      const list = [];
      const seen = new Set();
      if (selected && !seen.has(selected)) {
        seen.add(selected);
        list.push(selected);
      }
      for (const id of models) {
        if (!id || seen.has(id)) continue;
        seen.add(id);
        list.push(id);
      }
      if (list.length === 0) {
        modelEl.innerHTML = '<option value="">请拉取模型</option>';
        modelEl.value = '';
        return;
      }
      modelEl.innerHTML = list
        .map(id => `<option value="${escapeHtml(id)}">${escapeHtml(id)}</option>`)
        .join('');
      modelEl.value = selected || list[0];
    }

    renderModelOptions([], initialModel);
    focusOnDesktop(urlEl);

    fetchBtn?.addEventListener('click', async () => {
      if (typeof onFetchModels !== 'function') return;
      fetchBtn.disabled = true;
      fetchBtn.innerHTML = ICONS.spinner;
      try {
        const models = await onFetchModels({
          baseUrl: String(urlEl?.value || '').trim(),
          apiKey: String(keyEl?.value || '').trim(),
        });
        if (!fetchBtn.isConnected) return;
        const current = String(modelEl?.value || '').trim();
        renderModelOptions(models, current && models.includes(current) ? current : (models[0] || current));
      } catch {
        // Keep current selection unchanged when fetching fails.
      } finally {
        if (fetchBtn.isConnected) {
          fetchBtn.disabled = false;
          fetchBtn.innerHTML = ICONS.reset;
        }
      }
    });

    backdrop.querySelector('[data-fg-confirm]')?.addEventListener('click', () => {
      close(() => finish({
        baseUrl: String(urlEl?.value || '').trim(),
        apiKey: String(keyEl?.value || '').trim(),
        model: String(modelEl?.value || '').trim(),
      }));
    });
  });
}

export function openUpdateDialog({ localVersion, remoteVersion, changelogText, onUpdate }) {
  return new Promise(resolve => {
    const finish = once(resolve);
    const bodyText = changelogText && changelogText.trim()
      ? changelogText.trim()
      : '未找到 CHANGELOG.md，可直接从仓库拉取更新。';

    const { backdrop, close } = createOverlay(
      '发现新版本',
      `
        <div class="fg-update-log">${escapeHtml(bodyText)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => finish(false),
      `
        <div class="fg-update-meta">
          <span class="fg-version-num">v${escapeHtml(localVersion)}</span>
          ${ICONS.arrowRight}
          <span class="fg-version-num">v${escapeHtml(remoteVersion)}</span>
        </div>
      `,
    );

    backdrop.querySelector('.fg-dialog')?.classList.add('fg-dialog-wide');
    const confirmBtn = backdrop.querySelector('[data-fg-confirm]');
    const errorEl = backdrop.querySelector('[data-fg-error]');
    let updating = false;

    confirmBtn?.addEventListener('click', async () => {
      if (updating) return;
      updating = true;
      confirmBtn.disabled = true;
      confirmBtn.innerHTML = `${ICONS.spinner}<span>更新中</span>`;
      if (errorEl) errorEl.textContent = '';
      try {
        await onUpdate();
        close(() => finish(true));
        window.location.reload();
      } catch (error) {
        updating = false;
        confirmBtn.disabled = false;
        confirmBtn.textContent = '更新';
        if (errorEl) {
          errorEl.textContent = error?.message || String(error);
        }
      }
    });
  });
}
