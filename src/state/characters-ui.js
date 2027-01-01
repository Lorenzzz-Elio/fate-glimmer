import { computeAge } from '../core/time.js';
import { openCharacterDialog, openConfirmDialog } from '../ui/dialogs.js';
import { ICONS, escapeHtml } from '../ui/icons.js';
import { removeCharacter, upsertCharacter } from './data.js';

function renderCharacterCard(char, referenceTime) {
  const age = computeAge(char.birthday, referenceTime);
  const agePill = age !== null ? `<span class="fg-pill">${age}岁</span>` : '';
  const birthdayMeta = char.birthday ? `<span class="fg-meta">${escapeHtml(char.birthday)}</span>` : '';

  return `
    <article class="fg-card fg-char-card" data-char-name="${escapeHtml(char.name)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-card-title">${escapeHtml(char.name)}</span>
          ${agePill}
          ${birthdayMeta}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-char" aria-label="编辑">${ICONS.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-char" aria-label="删除">${ICONS.trash}</button>
        </div>
      </div>
      ${char.appearance ? `<div class="fg-item-text">${escapeHtml(char.appearance)}</div>` : ''}
    </article>
  `;
}

function filterCharacters(characters, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return characters;
  return characters.filter(char =>
    [char.name, char.appearance, char.birthday].some(field =>
      String(field || '').toLowerCase().includes(q),
    ),
  );
}

export function createCharactersView(api, { onToggleRealm } = {}) {
  let query = '';
  let currentChars = [];
  let searchTimer = null;

  function resetQuery() {
    query = '';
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

  function mountShell(container) {
    container.innerHTML = `
      <div class="fg-view-stack" data-fg-characters-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="命运无新意" title="命运无新意">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${escapeHtml(query)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="add-char" aria-label="新增角色" title="新增角色">${ICONS.plus}</button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-characters-content></div>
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

    container.querySelector('[data-action="add-char"]')?.addEventListener('click', async () => {
      const result = await openCharacterDialog();
      if (!result) return;
      if (upsertCharacter(api.host, result)) {
        await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
      }
    });

    container.querySelector('[data-fg-characters-content]')?.addEventListener('click', async event => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const card = btn.closest('[data-char-name]');
      const name = card?.getAttribute('data-char-name');
      if (!name) return;
      const char = currentChars.find(item => item.name === name);
      if (!char) return;

      const action = btn.getAttribute('data-action');
      if (action === 'edit-char') {
        const result = await openCharacterDialog({ initial: char });
        if (!result) return;
        if (upsertCharacter(api.host, result, name)) {
          await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
        }
      } else if (action === 'del-char') {
        const confirmed = await openConfirmDialog({
          title: '删除角色',
          message: `确认移除「${name}」？`,
        });
        if (!confirmed) return;
        if (removeCharacter(api.host, name)) {
          await api.saveChatAndReconcile({ syncVisibility: false, refreshUI: true });
        }
      }
    });
  }

  function updateContent(container) {
    const contentEl = container.querySelector('[data-fg-characters-content]');
    if (!contentEl) return;

    const state = api.getState();
    currentChars = state.characters || [];
    const items = filterCharacters(currentChars, query);
    const hasQuery = query.trim().length > 0;

    const listHtml = items.length
      ? items.map(char => renderCharacterCard(char, state.time)).join('')
      : (hasQuery
        ? `
          <div class="fg-empty">
            ${ICONS.empty}
            <span>无匹配角色</span>
          </div>
        `
        : `
          <div class="fg-empty" aria-label="暂无角色">
            <span class="fg-sigil fg-sigil-avalon fg-empty-sigil" aria-hidden="true"></span>
          </div>
        `);

    contentEl.innerHTML = `<div class="fg-char-grid">${listHtml}</div>`;
  }

  function render(container, { animateRealmFrom = null } = {}) {
    if (!container.querySelector('[data-fg-characters-view]')) {
      mountShell(container);
    }

    const realmStage = container.querySelector('[data-fg-realm-stage]');
    if (realmStage) {
      if (animateRealmFrom === 'timeline') {
        realmStage.innerHTML = `<span class="fg-realm-glyph is-leaving">${ICONS.apple}</span><span class="fg-realm-glyph is-entering">${ICONS.fate}</span>`;
      } else if (!realmStage.children.length) {
        realmStage.innerHTML = `<span class="fg-realm-glyph is-current">${ICONS.fate}</span>`;
      }
    }

    const searchInput = container.querySelector('.fg-search-input');
    if (searchInput && document.activeElement !== searchInput && searchInput.value !== query) {
      searchInput.value = query;
    }

    updateContent(container);
  }

  return { render, resetQuery };
}
