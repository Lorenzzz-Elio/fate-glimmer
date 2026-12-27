import { getRequestHeaders, updateMessageBlock } from '/script.js';
import { hideChatMessageRange } from '/scripts/chats.js';
import { extensionTypes } from '/scripts/extensions.js';
import { getRegexedString, regex_placement } from '/scripts/extensions/regex/engine.js';
import { PromptManager } from '/scripts/PromptManager.js';
import { getContext } from '/scripts/st-context.js';
import { stripRecordBlocks } from '../parser/logic.js';

const PROMPT_FILTER_PATCHED = Symbol.for('fateGlimmer.preparePromptPatched');

function getDomPurify() {
  return globalThis.DOMPurify || globalThis.SillyTavern?.libs?.DOMPurify || null;
}

function isEmptyParagraphWithOnlyTag(node, upperTag) {
  if (node.tagName !== 'P' || node.children.length !== 1) return false;
  if (node.children[0].tagName !== upperTag) return false;
  for (const child of node.childNodes) {
    if (child.nodeType === 3 && child.data.trim()) return false;
  }
  return true;
}

function removeTrailingBreakBefore(node) {
  if (node.nextSibling) return;
  let prev = node.previousSibling;
  while (prev && prev.nodeType === 3 && !prev.data.trim()) {
    prev = prev.previousSibling;
  }
  if (prev && prev.nodeName === 'BR') {
    prev.remove();
  }
}

function isChatHistoryAssistantPrompt(prompt) {
  if (!prompt || prompt.role !== 'assistant' || !prompt.name) return false;
  if (typeof prompt.identifier === 'string') {
    return prompt.identifier.startsWith('chatHistory-');
  }
  return !prompt.system_prompt && !prompt.marker;
}

export function createHostAdapter() {
  let tagHookInstalled = false;
  let promptFilterInstalled = false;

  function ctx() {
    return getContext();
  }

  return {
    get eventTypes() {
      return ctx().eventTypes;
    },

    getChat() {
      return Array.isArray(ctx().chat) ? ctx().chat : [];
    },

    getChatMetadata() {
      return ctx().chatMetadata || {};
    },

    getExtensionSettings() {
      return ctx().extensionSettings || {};
    },

    getNames() {
      const c = ctx();
      return {
        user: c.name1 || '用户',
        char: c.name2 || '角色',
      };
    },

    saveSettings() {
      ctx().saveSettingsDebounced?.();
    },

    saveMetadata() {
      ctx().saveMetadataDebounced?.();
    },

    async saveChat() {
      const fn = ctx().saveChat;
      if (typeof fn === 'function') {
        await fn();
      }
    },

    async hideRange(start, end, unhide) {
      await hideChatMessageRange(start, end, unhide);
    },

    setPrompt(key, value, position, depth, role) {
      ctx().setExtensionPrompt?.(key, value, position, depth, false, role);
    },

    clearPrompt(key) {
      ctx().setExtensionPrompt?.(key, '', -1, 0, false, 0);
    },

    getRequestHeaders() {
      return getRequestHeaders();
    },

    async generateRaw(params) {
      return ctx().generateRaw(params);
    },

    async countTokens(text) {
      const fn = ctx().getTokenCountAsync;
      if (typeof fn === 'function') {
        return fn(text);
      }
      return undefined;
    },

    // Apply ST's prompt-side regex pipeline so parsing & body rollups share the same cleaned view as prompts.
    getPromptMessageText(message) {
      const raw = typeof message?.mes === 'string' ? message.mes : '';
      if (!raw) return '';
      const placement = message?.is_user ? regex_placement.USER_INPUT : regex_placement.AI_OUTPUT;
      return getRegexedString(raw, placement, { isPrompt: true });
    },

    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName, shouldStrip }) {
      if (promptFilterInstalled) return false;
      const proto = PromptManager?.prototype;
      if (!proto || typeof proto.preparePrompt !== 'function') return false;
      if (proto.preparePrompt[PROMPT_FILTER_PATCHED]) {
        promptFilterInstalled = true;
        return true;
      }

      const originalPreparePrompt = proto.preparePrompt;
      const wrappedPreparePrompt = function preparePromptWithTagFilter(prompt, original = null) {
        const prepared = originalPreparePrompt.call(this, prompt, original);
        if (
          shouldStrip() &&
          isChatHistoryAssistantPrompt(prepared) &&
          typeof prepared.content === 'string'
        ) {
          prepared.content = stripRecordBlocks(prepared.content, tagName);
        }
        return prepared;
      };
      wrappedPreparePrompt[PROMPT_FILTER_PATCHED] = true;
      proto.preparePrompt = wrappedPreparePrompt;

      promptFilterInstalled = true;
      return true;
    },

    // Strip the record element during ST's own DOMPurify pass (before mount & before JS-Slash-Runner runs).
    installTagFilter({ tagName, shouldHide }) {
      if (tagHookInstalled) return false;
      const purify = getDomPurify();
      if (!purify?.addHook) return false;
      const upperTag = String(tagName || '').toUpperCase();
      if (!upperTag) return false;

      purify.addHook('beforeSanitizeElements', (node, _, config) => {
        if (!config?.MESSAGE_SANITIZE || !shouldHide()) return;
        if (!node || node.nodeType !== 1) return;
        if (node.closest?.('pre, code')) return;

        if (isEmptyParagraphWithOnlyTag(node, upperTag)) {
          node.textContent = '';
          node.remove();
          return;
        }
        if (node.tagName === upperTag) {
          removeTrailingBreakBefore(node);
          node.textContent = '';
          node.remove();
        }
      });

      tagHookInstalled = true;
      return true;
    },

    // Only invoked when the user explicitly toggles tag hiding so live JS-Slash-Runner iframes stay untouched otherwise.
    rerenderAiMessages() {
      const c = ctx();
      const nodes = document.querySelectorAll('.mes[mesid]');
      for (const node of nodes) {
        const id = Number(node.getAttribute('mesid'));
        const msg = c.chat?.[id];
        if (!Number.isInteger(id) || id < 0 || !msg || msg.is_user) continue;
        updateMessageBlock(id, msg, { rerenderMessage: true });
        c.eventSource?.emit(c.eventTypes.CHARACTER_MESSAGE_RENDERED, id);
      }
    },

    async updateExtension(extensionName) {
      const extType = extensionTypes?.[`third-party/${extensionName}`] ?? extensionTypes?.[extensionName];
      const isGlobal = extType ? extType === 'global' : true;
      const response = await fetch('/api/extensions/update', {
        method: 'POST',
        headers: getRequestHeaders(),
        credentials: 'same-origin',
        body: JSON.stringify({ extensionName, global: isGlobal }),
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        if (response.status === 403) {
          throw new Error(
            text.trim() || '更新被拒绝（403），请确认当前账号有权限更新全局扩展',
          );
        }
        throw new Error(text.trim() || `更新失败：HTTP ${response.status}`);
      }

      return response.json().catch(() => ({}));
    },

    notify(type, text, title = '') {
      const toast = globalThis.toastr;
      if (!toast || !text) return;
      const method = type === 'done'
        ? 'success'
        : type === 'error'
          ? 'error'
          : type === 'warn'
            ? 'warning'
            : 'info';
      toast[method]?.(text, title);
    },

    on(eventName, handler) {
      if (!eventName) return;
      ctx().eventSource?.on(eventName, handler);
    },
  };
}
