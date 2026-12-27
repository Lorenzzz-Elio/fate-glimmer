import { EXT_NAME } from '../core/constants.js';
import { renderSettingsView } from '../settings/ui.js';
import { createCharactersView } from '../state/characters-ui.js';
import { renderStateView } from '../state/ui.js';
import { createMemoryView } from '../summary/ui.js';
import { ROMAN_CLOCK_HTML } from './clock.js';
import { ICONS, escapeHtml } from './icons.js';
import { syncThemeTokens } from './theme.js';
import { bindVisualViewport } from './viewport.js';

const TABS = [
  { id: 'state', num: 'I', label: '状态', title: EXT_NAME, sub: 'FATE · GLIMMER', icon: ICONS.state },
  { id: 'memory', num: 'II', label: '记忆', title: '命运无新意', sub: 'NIHIL NOVI SUB SOLE', icon: ICONS.memory },
  { id: 'settings', num: 'III', label: '设置', title: '在故事之外', sub: 'BEYOND THE TALE', icon: ICONS.settings },
];

const TRANSITION_SETTLE_MS = 1400;

function getTabConfig(tabId) {
  return TABS.find(tab => tab.id === tabId) || TABS[0];
}

function createTitleNode(text, isCurrent) {
  const el = document.createElement(isCurrent ? 'h2' : 'div');
  el.className = `fg-title-layer${isCurrent ? ' is-current' : ' is-leaving'}`;
  if (!isCurrent) el.setAttribute('aria-hidden', 'true');
  const safe = escapeHtml(text);
  el.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${safe}</span></span><span class="fg-title-reflect" aria-hidden="true">${safe}</span>`;
  return el;
}

function createTextNode(baseClass, text, isCurrent) {
  const el = document.createElement('span');
  el.className = `${baseClass}${isCurrent ? ' is-current' : ' is-leaving'}`;
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  return el;
}

function swapCrossfade(stageEl, makeNode, prevText, nextText, animate) {
  if (!stageEl) return;
  if (!animate || prevText === null) {
    stageEl.replaceChildren(makeNode(nextText, true));
    return;
  }
  const entering = makeNode(nextText, true);
  entering.classList.add('is-entering');
  stageEl.replaceChildren(makeNode(prevText, false), entering);
}

export function createShell(api) {
  let activeTab = 'memory';
  let memorySubView = 'timeline';
  let pendingRealmFrom = null;
  let isOpen = false;
  let overlay = null;
  let panel = null;
  let mastheadEl = null;
  let titleStageEl = null;
  let subStageEl = null;
  let bodyEl = null;
  let tokenEl = null;
  let tokenBreakdownEl = null;
  let statusEl = null;
  let indicatorEl = null;
  let indicatorNumEl = null;
  let menuObserver = null;
  let settleTimer = null;
  let unbindViewport = null;

  function toggleMemoryRealm() {
    const prev = memorySubView;
    memorySubView = prev === 'characters' ? 'timeline' : 'characters';
    pendingRealmFrom = prev;
    updateMasthead('memory', true);
    renderActiveTab(true);
  }

  const memoryView = createMemoryView(api, { onToggleRealm: toggleMemoryRealm });
  const charactersView = createCharactersView(api, { onToggleRealm: toggleMemoryRealm });

  function getMastheadMeta(tabId) {
    if (tabId === 'memory' && memorySubView === 'characters') {
      return { title: '多苹果之地', sub: 'PARADISUS IN EREMO' };
    }
    return getTabConfig(tabId);
  }

  function scheduleTransitionCleanup() {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      panel?.querySelectorAll('.is-leaving').forEach(node => node.remove());
      panel?.querySelectorAll('.is-entering').forEach(node => node.classList.remove('is-entering'));
      mastheadEl?.classList.remove('is-rippling');
      settleTimer = null;
    }, TRANSITION_SETTLE_MS);
  }

  function updateTabIndicator(animate = false) {
    if (!indicatorEl) return;
    const idx = Math.max(0, TABS.findIndex(t => t.id === activeTab));
    const nextTab = TABS[idx];
    indicatorEl.style.transform = `translateX(${idx * 100}%)`;
    panel?.querySelectorAll('.fg-tab').forEach(btn => {
      const current = btn.getAttribute('data-tab') === activeTab;
      btn.classList.toggle('is-active', current);
      btn.setAttribute('aria-selected', String(current));
    });

    const currentNumEl = indicatorNumEl?.querySelector('.fg-tab-indicator-num.is-current');
    swapCrossfade(
      indicatorNumEl,
      (text, isCurrent) => createTextNode('fg-tab-indicator-num', text, isCurrent),
      currentNumEl ? currentNumEl.textContent || '' : null,
      nextTab.num,
      animate,
    );
  }

  function updateMasthead(tabId, animate) {
    if (!titleStageEl || !subStageEl) return;
    const nextTab = getMastheadMeta(tabId);
    const currentTitleEl = titleStageEl.querySelector('.fg-title-layer.is-current');
    const currentSubEl = subStageEl.querySelector('.fg-masthead-sub.is-current');
    titleStageEl.style.setProperty('--fg-title-chars', String(Array.from(nextTab.title).length));

    swapCrossfade(
      titleStageEl,
      createTitleNode,
      currentTitleEl ? currentTitleEl.querySelector('.fg-title-main')?.textContent || '' : null,
      nextTab.title,
      animate,
    );
    swapCrossfade(
      subStageEl,
      (text, isCurrent) => createTextNode('fg-masthead-sub', text, isCurrent),
      currentSubEl ? currentSubEl.textContent || '' : null,
      nextTab.sub,
      animate,
    );

    if (!animate || !currentTitleEl) {
      mastheadEl?.classList.remove('is-rippling');
      return;
    }

    if (mastheadEl) {
      mastheadEl.classList.remove('is-rippling');
      void mastheadEl.offsetWidth;
      mastheadEl.classList.add('is-rippling');
    }

    scheduleTransitionCleanup();
  }

  function animateBodyItems() {
    if (!bodyEl) return;
    const targets = bodyEl.querySelectorAll('.fg-card, .fg-group-card, .fg-empty');
    const limit = Math.min(targets.length, 12);
    let hadStagger = false;
    for (let i = 0; i < limit; i++) {
      const el = targets[i];
      if (el.classList.contains('fg-stagger')) {
        el.classList.remove('fg-stagger');
        hadStagger = true;
      }
      el.style.setProperty('--fg-i', String(Math.min(i, 10)));
    }
    if (hadStagger) {
      void bodyEl.offsetWidth;
    }
    for (let i = 0; i < limit; i++) {
      targets[i].classList.add('fg-stagger');
    }
  }

  function renderActiveTab(animate = false) {
    if (!bodyEl) return;
    const animateRealmFrom = pendingRealmFrom;
    pendingRealmFrom = null;
    if (animate) {
      bodyEl.classList.remove('is-entered');
      void bodyEl.offsetWidth;
    }
    if (activeTab === 'state') {
      renderStateView(bodyEl, api);
    } else if (activeTab === 'memory') {
      if (memorySubView === 'characters') {
        charactersView.render(bodyEl, { animateRealmFrom });
      } else {
        memoryView.render(bodyEl, { animateRealmFrom });
      }
    } else {
      renderSettingsView(bodyEl, api);
    }
    if (animate) {
      animateBodyItems();
      requestAnimationFrame(() => bodyEl.classList.add('is-entered'));
    } else {
      bodyEl.classList.add('is-entered');
    }
  }

  function updateTokens(stats) {
    if (!tokenEl || !stats) return;
    const total = Number(stats.total) || 0;
    const state = Number(stats.state) || 0;
    const memory = Number(stats.memory) || 0;
    tokenEl.innerHTML = `总计 <strong>${total}</strong> tok`;
    if (tokenBreakdownEl) {
      tokenBreakdownEl.textContent = `记忆 ${memory} · 状态 ${state}`;
    }
  }

  function updateStatus(status) {
    if (!statusEl) return;
    const type = status?.type || 'idle';
    const text = status?.text || '';
    statusEl.className = `fg-status-bar${type !== 'idle' && text ? ` is-visible is-${type}` : ''}`;
    statusEl.innerHTML = text
      ? `${type === 'busy' ? ICONS.spinner : ''}<span>${escapeHtml(text)}</span>`
      : '';
  }

  function ensurePanel() {
    if (overlay) return;
    const initialTab = getTabConfig(activeTab);
    overlay = document.createElement('div');
    overlay.className = 'fg-overlay';
    overlay.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(EXT_NAME)}">
        ${ROMAN_CLOCK_HTML}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${ICONS.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${TABS.map(
              tab => `
              <button type="button" class="fg-tab" role="tab" data-tab="${tab.id}">
                <span class="fg-btn-icon">${tab.icon}</span>
                <span class="fg-btn-label">${tab.label}</span>
              </button>
            `,
            ).join('')}
          </nav>
        </header>

        <div class="fg-status-bar" data-fg-status aria-live="polite"></div>
        <main class="fg-body is-entered" data-fg-body></main>

        <footer class="fg-footer">
          <span class="fg-footer-breakdown" data-fg-token-breakdown>记忆 0 · 状态 0</span>
          <span class="fg-footer-total" data-fg-tokens>总计 <strong>0</strong> tok</span>
        </footer>
      </section>
    `;
    document.body.appendChild(overlay);

    panel = overlay.querySelector('.fg-panel');
    mastheadEl = overlay.querySelector('[data-fg-masthead]');
    titleStageEl = overlay.querySelector('[data-fg-title-stage]');
    subStageEl = overlay.querySelector('[data-fg-sub-stage]');
    bodyEl = overlay.querySelector('[data-fg-body]');
    tokenEl = overlay.querySelector('[data-fg-tokens]');
    tokenBreakdownEl = overlay.querySelector('[data-fg-token-breakdown]');
    statusEl = overlay.querySelector('[data-fg-status]');
    indicatorEl = overlay.querySelector('[data-fg-indicator]');
    indicatorNumEl = overlay.querySelector('[data-fg-indicator-num]');

    overlay.addEventListener('click', event => {
      if (event.target === overlay) close();
    });
    overlay.querySelector('[data-fg-close]')?.addEventListener('click', close);

    overlay.querySelectorAll('.fg-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-tab');
        if (!next) return;
        if (next === activeTab) {
          if (next === 'memory' && memorySubView === 'characters') {
            toggleMemoryRealm();
          }
          return;
        }
        activeTab = next;
        updateTabIndicator(true);
        updateMasthead(next, true);
        renderActiveTab(true);
      });
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && isOpen && !document.querySelector('.fg-dialog-backdrop')) {
        close();
      }
    });

    updateTabIndicator();
    updateMasthead(initialTab.id, false);
    updateTokens(api.getTokenStats());
    updateStatus(api.getStatus());
  }

  function open() {
    ensurePanel();
    syncThemeTokens(overlay);
    isOpen = true;
    unbindViewport?.();
    unbindViewport = bindVisualViewport(overlay);
    renderActiveTab(true);
    updateTokens(api.getTokenStats());
    updateStatus(api.getStatus());
    requestAnimationFrame(() => overlay.classList.add('is-open'));
  }

  function close() {
    if (!overlay || !isOpen) return;
    isOpen = false;
    unbindViewport?.();
    unbindViewport = null;
    overlay.classList.remove('is-open');
  }

  function toggle() {
    if (isOpen) {
      close();
    } else {
      open();
    }
  }

  function tryMountMenuEntry() {
    const menu = document.getElementById('extensionsMenu');
    if (!menu) return false;
    if (document.getElementById('fg-extensions-menu-btn')) return true;

    const item = document.createElement('div');
    item.id = 'fg-extensions-menu-btn';
    item.className = 'list-group-item flex-container flexGap5 fg-menu-entry';
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.innerHTML = `<span class="fg-menu-icon">${ICONS.glimmer}</span><span class="fg-menu-text">${escapeHtml(EXT_NAME)}</span>`;

    const handleActivate = () => {
      menu.style.display = 'none';
      toggle();
    };
    item.addEventListener('click', handleActivate);
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleActivate();
      }
    });

    menu.appendChild(item);
    return true;
  }

  function mount() {
    if (tryMountMenuEntry()) return;
    menuObserver = new MutationObserver(() => {
      if (tryMountMenuEntry() && menuObserver) {
        menuObserver.disconnect();
        menuObserver = null;
      }
    });
    menuObserver.observe(document.body, { childList: true, subtree: true });
  }

  function refresh() {
    if (!isOpen) return;
    renderActiveTab(false);
  }

  function refreshMemory() {
    if (!isOpen || activeTab !== 'memory' || !bodyEl || memorySubView !== 'timeline') return;
    memoryView.render(bodyEl);
  }

  return {
    mount,
    open,
    close,
    refresh,
    refreshMemory,
    updateTokens,
    updateStatus,
    resetSelection: () => {
      memoryView.resetSelection();
      charactersView.resetQuery();
    },
  };
}
