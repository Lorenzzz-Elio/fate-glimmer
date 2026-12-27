import {
  EXT_KEY,
  EXT_NAME,
  IN_CHAT_POSITION,
  INJECTION_KEYS,
  PROTOCOL_TARGETS,
  SYSTEM_ROLE,
  TAG_NAME,
  TOP_IN_CHAT_DEPTH,
} from './constants.js';
import { createLlmService } from './llm-service.js';
import { createTokenService } from './token-service.js';
import {
  buildContextPrompt,
  buildProtocolPrompt,
  insertProtocolIntoPresetChat,
} from '../parser/protocol.js';
import {
  loadSettings,
  resetPrompt,
  updateSettings,
} from '../settings/data.js';
import {
  getChatMeta,
  syncAllMessageRecords,
  syncMessageRecord,
} from '../state/data.js';
import { createExtractRunner } from '../state/extract-runner.js';
import { foldState, getUid } from '../state/logic.js';
import { getRollups, syncRollupRanges } from '../summary/data.js';
import { buildMemorySegments } from '../summary/logic.js';
import { createSummaryRunner } from '../summary/runner.js';
import { computeVisibilityRanges } from '../visibility/logic.js';
import { createShell } from '../ui/shell.js';

export function bootstrap({ host }) {
  const tokenService = createTokenService(text => host.countTokens(text));
  const llmService = createLlmService({ host });

  let settings = loadSettings(host);
  let statusState = { type: 'idle', text: '' };
  let tokenStats = { state: 0, memory: 0, total: 0 };
  let activeRun = null;
  let pendingOptions = null;
  let scheduledOptions = null;
  let scheduleTimer = null;
  let statusTimer = null;
  let excludeTail = 0;
  let shell = null;

  function getCurrentState(options = {}) {
    const meta = getChatMeta(host);
    return foldState(host.getChat(), meta?.manualState || null, EXT_KEY, options);
  }

  function setStatus(next) {
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    statusState = next || { type: 'idle', text: '' };
    shell?.updateStatus(statusState);
    if (statusState.type !== 'idle' && statusState.text) {
      host.notify?.(statusState.type, statusState.text, EXT_NAME);
    }
    if (statusState.type !== 'idle' && statusState.type !== 'busy') {
      statusTimer = setTimeout(() => {
        statusState = { type: 'idle', text: '' };
        shell?.updateStatus(statusState);
      }, 4500);
    }
  }

  async function refreshPromptsAndTokens() {
    settings = loadSettings(host);
    const chat = host.getChat();
    const rollups = getRollups(host);
    const tailOpts = { excludeTail };
    const state = getCurrentState(tailOpts);
    const segments = buildMemorySegments(chat, rollups, settings, tailOpts);

    const { characters, memory, state: stateText, text: contextText } = buildContextPrompt(
      settings,
      state,
      segments,
    );
    const protocolText = buildProtocolPrompt(settings);
    const { protocolTarget, protocolChatDepth } = settings.inject;

    if (contextText) {
      host.setPrompt(INJECTION_KEYS.CONTEXT, contextText, IN_CHAT_POSITION, TOP_IN_CHAT_DEPTH, SYSTEM_ROLE);
    } else {
      host.clearPrompt(INJECTION_KEYS.CONTEXT);
    }

    if (protocolText && protocolTarget === PROTOCOL_TARGETS.CHAT) {
      host.setPrompt(INJECTION_KEYS.PROTOCOL, protocolText, IN_CHAT_POSITION, protocolChatDepth, SYSTEM_ROLE);
    } else {
      host.clearPrompt(INJECTION_KEYS.PROTOCOL);
    }

    const rawCounts = await tokenService.measureSections({
      characters,
      memory,
      state: stateText,
      protocol: protocolText,
    });
    tokenStats = {
      memory: rawCounts.characters + rawCounts.memory + rawCounts.protocol,
      state: rawCounts.state,
      total: rawCounts.total,
    };
    shell?.updateTokens(tokenStats);
  }

  async function alignVisibility() {
    const meta = getChatMeta(host);
    if (!meta) return;
    const chat = host.getChat();
    const plan = computeVisibilityRanges(
      chat,
      meta.rollups,
      settings,
      meta.hiddenByPluginUids,
      { excludeTail },
    );

    const prevKey = meta.hiddenByPluginUids.join(',');
    const nextKey = plan.nextPluginHiddenUids.join(',');
    meta.hiddenByPluginUids = plan.nextPluginHiddenUids;

    let changed = prevKey !== nextKey;
    for (const [start, end] of plan.hideRanges) {
      await host.hideRange(start, end, false);
      changed = true;
    }
    for (const [start, end] of plan.unhideRanges) {
      await host.hideRange(start, end, true);
      changed = true;
    }
    if (changed) {
      host.saveMetadata();
    }
  }

  function mergeOptions(a, b) {
    if (!a) return { ...b };
    return {
      syncAll: Boolean(a.syncAll || b.syncAll),
      messageId: b.syncAll || a.syncAll ? null : (b.messageId ?? a.messageId ?? null),
      extractMessageId: b.extractMessageId ?? a.extractMessageId ?? null,
      syncVisibility: Boolean(a.syncVisibility || b.syncVisibility),
      rerenderBubbles: Boolean(a.rerenderBubbles || b.rerenderBubbles),
      checkAuto: Boolean(a.checkAuto || b.checkAuto),
      checkExtract: Boolean(a.checkExtract || b.checkExtract),
      persistChat: Boolean(a.persistChat || b.persistChat),
      refreshUI: Boolean(a.refreshUI || b.refreshUI),
    };
  }

  async function runReconcile(initialOpts) {
    let opts = initialOpts;
    while (opts) {
      settings = loadSettings(host);
      const chat = host.getChat();
      let chatDirty = false;

      const formatMessage = msg => host.getPromptMessageText(msg);
      if (opts.syncAll) {
        chatDirty = syncAllMessageRecords(chat, TAG_NAME, formatMessage);
      } else if (Number.isInteger(opts.messageId) && chat[opts.messageId]) {
        chatDirty = syncMessageRecord(chat[opts.messageId], TAG_NAME, formatMessage);
      }

      syncRollupRanges(host);

      if (opts.syncVisibility) {
        await alignVisibility();
      }

      if (opts.rerenderBubbles) {
        host.rerenderAiMessages();
      }

      await refreshPromptsAndTokens();

      if (chatDirty && opts.persistChat) {
        await host.saveChat();
      }

      if (opts.refreshUI) {
        shell?.refresh();
      }

      if (pendingOptions) {
        opts = pendingOptions;
        pendingOptions = null;
        continue;
      }

      let enqueuedExtract = false;
      if (
        opts.checkExtract &&
        excludeTail === 0 &&
        settings.enabled &&
        settings.secondaryApi?.useForDigest &&
        Number.isInteger(opts.extractMessageId)
      ) {
        const targetMsg = chat[opts.extractMessageId];
        const targetUid = targetMsg && !targetMsg.is_user ? getUid(targetMsg) : '';
        if (targetUid) {
          enqueuedExtract = extractRunner.enqueue(targetUid, { force: false });
        }
      }

      if (opts.checkAuto) {
        const waitingForExtract = settings.secondaryApi?.useForDigest && (enqueuedExtract || extractRunner.isRunning());
        if (!waitingForExtract) {
          void summaryRunner.maybeAutoRun();
        }
      }
      opts = null;
    }
  }

  function reconcile(options = {}) {
    const opts = {
      syncAll: false,
      messageId: null,
      extractMessageId: null,
      syncVisibility: true,
      rerenderBubbles: false,
      checkAuto: false,
      checkExtract: false,
      persistChat: false,
      refreshUI: true,
      ...options,
    };

    if (activeRun) {
      pendingOptions = mergeOptions(pendingOptions, opts);
      return activeRun;
    }

    activeRun = runReconcile(opts).finally(() => {
      activeRun = null;
    });
    return activeRun;
  }

  function clearScheduleTimer() {
    if (scheduleTimer) {
      clearTimeout(scheduleTimer);
      scheduleTimer = null;
    }
    scheduledOptions = null;
  }

  function scheduleReconcile(options = {}, delay = 30) {
    scheduledOptions = mergeOptions(scheduledOptions, options);
    if (scheduleTimer) return;
    scheduleTimer = setTimeout(() => {
      scheduleTimer = null;
      const next = scheduledOptions;
      scheduledOptions = null;
      if (next) {
        void reconcile(next);
      }
    }, delay);
  }

  const reconcileAfterRunner = () => reconcile({
    syncAll: false,
    syncVisibility: true,
    checkAuto: false,
    refreshUI: true,
  });

  const summaryRunner = createSummaryRunner({
    host,
    llmService,
    getSettings: () => settings,
    onStatus: setStatus,
    onStateChange: () => shell?.refreshMemory(),
    onAfterChange: reconcileAfterRunner,
  });

  const extractRunner = createExtractRunner({
    host,
    llmService,
    getSettings: () => settings,
    onStatus: setStatus,
    onAfterFloor: reconcileAfterRunner,
    onQueueDrained: ({ wroteAny }) => {
      shell?.refresh();
      if (wroteAny && settings.secondaryApi?.useForDigest) {
        void summaryRunner.maybeAutoRun();
      }
    },
  });

  const api = {
    host,
    llmService,
    getSettings: () => settings,
    updateSettings(updater) {
      settings = updateSettings(host, updater);
      return settings;
    },
    resetPrompt(key) {
      settings = resetPrompt(host, key);
      return settings;
    },
    getState: getCurrentState,
    getTokenStats: () => tokenStats,
    getStatus: () => statusState,
    summaryRunner,
    extractRunner,
    reconcile,
    refreshTokensOnly: refreshPromptsAndTokens,
    saveChatAndReconcile: async (options = {}) => {
      await host.saveChat();
      await reconcile(options);
    },
  };

  shell = createShell(api);
  shell.mount();

  const ev = host.eventTypes;

  host.on(ev.CHAT_CHANGED, () => {
    excludeTail = 0;
    clearScheduleTimer();
    summaryRunner.cancelAll();
    extractRunner.cancelAll();
    shell?.resetSelection();
    scheduleReconcile({
      syncAll: true,
      syncVisibility: true,
      refreshUI: true,
    }, 50);
  });

  host.on(ev.CHAT_COMPLETION_PROMPT_READY, eventData => {
    if (llmService.isMainCallActive()) return;
    settings = loadSettings(host);
    if (settings.inject.protocolTarget !== PROTOCOL_TARGETS.PRESET) return;
    const protocolText = buildProtocolPrompt(settings);
    if (!protocolText) return;
    insertProtocolIntoPresetChat(eventData?.chat, protocolText, settings.inject.protocolPresetDepth);
  });

  host.on(ev.GENERATION_AFTER_COMMANDS, (type, _options, dryRun) => {
    if (dryRun || type !== 'swipe') return;
    const chat = host.getChat();
    if (!chat.length || chat[chat.length - 1]?.is_user) return;
    // SillyTavern keeps the swiped message inside chat[] until coreChat.pop().
    excludeTail = 1;
    clearScheduleTimer();
    return reconcile({
      syncAll: false,
      syncVisibility: true,
      refreshUI: false,
    });
  });

  const clearSwipeExclusion = () => {
    if (excludeTail === 0) return;
    excludeTail = 0;
    scheduleReconcile({
      syncAll: false,
      syncVisibility: true,
      refreshUI: true,
    }, 30);
  };
  host.on(ev.GENERATION_ENDED, clearSwipeExclusion);
  host.on(ev.GENERATION_STOPPED, clearSwipeExclusion);

  host.on(ev.MESSAGE_RECEIVED, messageId => {
    excludeTail = 0;
    const id = Number(messageId);
    scheduleReconcile({
      syncAll: !Number.isInteger(id),
      messageId: Number.isInteger(id) ? id : null,
      extractMessageId: Number.isInteger(id) ? id : null,
      syncVisibility: true,
      checkExtract: true,
      checkAuto: true,
      persistChat: true,
      refreshUI: true,
    }, 40);
  });

  host.on(ev.MESSAGE_SENT, () => {
    scheduleReconcile({
      syncAll: true,
      syncVisibility: true,
      refreshUI: true,
    }, 40);
  });

  host.on(ev.MESSAGE_SWIPED, messageId => {
    const id = Number(messageId);
    scheduleReconcile({
      syncAll: !Number.isInteger(id),
      messageId: Number.isInteger(id) ? id : null,
      extractMessageId: Number.isInteger(id) ? id : null,
      syncVisibility: true,
      checkExtract: true,
      persistChat: true,
      refreshUI: true,
    }, 30);
  });

  host.on(ev.MESSAGE_SWIPE_DELETED, payload => {
    const id = Number(payload?.messageId);
    scheduleReconcile({
      syncAll: !Number.isInteger(id),
      messageId: Number.isInteger(id) ? id : null,
      syncVisibility: true,
      persistChat: true,
      refreshUI: true,
    }, 30);
  });

  host.on(ev.MESSAGE_EDITED, messageId => {
    const id = Number(messageId);
    scheduleReconcile({
      syncAll: !Number.isInteger(id),
      messageId: Number.isInteger(id) ? id : null,
      syncVisibility: true,
      persistChat: true,
      refreshUI: true,
    }, 30);
  });

  host.on(ev.MESSAGE_DELETED, () => {
    excludeTail = 0;
    summaryRunner.cancelAll();
    extractRunner.cancelAll();
    clearScheduleTimer();
    // Always reconcile synchronously so regenerate builds coreChat against restored visibility and state.
    return reconcile({
      syncAll: true,
      syncVisibility: true,
      refreshUI: true,
    });
  });

  host.on(ev.CHARACTER_MESSAGE_RENDERED, () => {
    scheduleReconcile({
      syncAll: true,
      syncVisibility: true,
      refreshUI: true,
    }, 80);
  });

  host.on(ev.USER_MESSAGE_RENDERED, () => {
    scheduleReconcile({
      syncAll: false,
      syncVisibility: true,
      refreshUI: false,
    }, 80);
  });

  host.installPromptTagFilter({
    tagName: TAG_NAME,
    shouldStrip: () => Boolean(settings.enabled),
  });

  host.installTagFilter({
    tagName: TAG_NAME,
    shouldHide: () => Boolean(settings.enabled),
  });
  void reconcile({
    syncAll: true,
    syncVisibility: true,
    refreshUI: true,
  });

  return api;
}
