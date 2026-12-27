import { EXT_KEY, TAG_NAME } from '../core/constants.js';
import { extractLastRecordBlock, parseRecord, stripRecordBlocks } from '../parser/logic.js';
import { buildStandaloneExtractPrompt } from '../parser/protocol.js';
import { applyGeneratedRecord, getChatMeta } from './data.js';
import { computeTextFingerprint, foldState, getActiveSlot, getSwipeId, getUid } from './logic.js';

function getCleanBody(msg, formatText, tagName = TAG_NAME) {
  const source = typeof formatText === 'function' ? formatText(msg) : (msg?.mes || '');
  return stripRecordBlocks(source, tagName).trim();
}

export function getMissingDigestMessages(chat, formatText = null) {
  if (!Array.isArray(chat) || chat.length === 0) return [];
  const list = [];
  for (let i = 0; i < chat.length; i++) {
    const msg = chat[i];
    if (!msg || msg.is_user) continue;
    const uid = getUid(msg);
    if (!uid) continue;
    const slot = getActiveSlot(msg, EXT_KEY);
    if (slot?.mem) continue;
    if (!getCleanBody(msg, formatText)) continue;
    list.push({ index: i, floor: i, uid, swipeId: getSwipeId(msg) });
  }
  return list;
}

export function buildExchangeText(chat, targetIndex, tagName = TAG_NAME, names = {}, formatText = null) {
  if (!Array.isArray(chat) || targetIndex < 0 || targetIndex >= chat.length) return '';
  let start = targetIndex;
  while (start > 0) {
    const prev = chat[start - 1];
    if (!prev || !prev.is_user) break;
    start -= 1;
  }

  const userFallback = names.user || '用户';
  const charFallback = names.char || '角色';
  const lines = [];
  for (let i = start; i <= targetIndex; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const body = getCleanBody(msg, formatText, tagName);
    if (!body) continue;
    const speaker = msg.name || (msg.is_user ? userFallback : charFallback);
    lines.push(`[${speaker}]\n${body}`);
  }
  return lines.join('\n\n');
}

export function createExtractRunner({
  host,
  llmService,
  getSettings,
  onStatus,
  onAfterFloor,
  onQueueDrained,
}) {
  const queue = [];
  const pendingKeys = new Set();
  let running = false;
  let activeController = null;
  let generation = 0;
  let doneCount = 0;
  let totalCount = 0;

  function formatText(msg) {
    return host.getPromptMessageText(msg);
  }

  function isRunning() {
    return running;
  }

  function getMissingCount() {
    return getMissingDigestMessages(host.getChat(), formatText).length;
  }

  function findEntryByUid(uid) {
    const chat = host.getChat();
    for (let i = 0; i < chat.length; i++) {
      if (getUid(chat[i]) === uid) {
        return { index: i, message: chat[i] };
      }
    }
    return null;
  }

  function resolveValidTaskEntry(task) {
    const found = findEntryByUid(task.uid);
    if (!found) return null;
    if (getSwipeId(found.message) !== task.swipeId) return null;
    if (computeTextFingerprint(found.message.mes || '') !== task.sourceHash) return null;
    return found;
  }

  function cancelAll({ silent = true } = {}) {
    generation += 1;
    queue.length = 0;
    pendingKeys.clear();
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    running = false;
    doneCount = 0;
    totalCount = 0;
    if (!silent) {
      onStatus?.({ type: 'idle', text: '' });
    }
  }

  async function processQueue(runGen) {
    running = true;
    let wroteAny = false;
    let lastError = null;
    let succeeded = 0;

    try {
      while (queue.length > 0 && runGen === generation) {
        const task = queue.shift();
        pendingKeys.delete(task.key);

        const found = resolveValidTaskEntry(task);
        if (!found) continue;
        const { index, message } = found;

        if (!task.force && getActiveSlot(message, EXT_KEY)?.mem) continue;

        const chat = host.getChat();
        const exchangeText = buildExchangeText(chat, index, TAG_NAME, host.getNames(), formatText);
        if (!exchangeText) continue;

        const settings = getSettings();
        const meta = getChatMeta(host);
        const manualState = index === chat.length - 1 ? (meta?.manualState || null) : null;
        const priorState = foldState(chat, manualState, EXT_KEY, { excludeTail: chat.length - index });

        const prompt = buildStandaloneExtractPrompt(settings, {
          time: priorState.time,
          clues: priorState.clues,
          exchangeText,
        });

        doneCount += 1;
        const progress = totalCount > 1 ? ` (${doneCount}/${totalCount})` : '';
        onStatus?.({
          type: 'busy',
          text: `摘要生成中 · 第 ${index} 层${progress}`,
        });

        const controller = new AbortController();
        activeController = controller;

        try {
          const resultText = await llmService.complete({
            messages: [{ role: 'system', content: prompt }],
            maxTokens: settings.summary.maxTokens,
            signal: controller.signal,
            useSecondary: Boolean(settings?.secondaryApi?.useForDigest),
            settings,
          });

          if (runGen !== generation || controller.signal.aborted) break;

          const block = extractLastRecordBlock(String(resultText || ''), TAG_NAME);
          const parsed = block ? parseRecord(block.raw, TAG_NAME) : null;
          if (!block || !parsed?.hasRecord || !parsed.mem) {
            throw new Error(`未返回有效 <${TAG_NAME}> 摘要`);
          }

          // Guard against swipe or edit mutations while awaiting the API response.
          const latest = resolveValidTaskEntry(task);
          if (!latest) continue;

          applyGeneratedRecord(latest.message, block.raw, TAG_NAME, formatText);
          await host.saveChat();
          wroteAny = true;
          succeeded += 1;
          await onAfterFloor?.();
        } catch (error) {
          if (runGen !== generation || controller.signal.aborted) break;
          lastError = error instanceof Error ? error.message : String(error);
          onStatus?.({ type: 'error', text: `第 ${index} 层摘要失败：${lastError}` });
        } finally {
          if (activeController === controller) {
            activeController = null;
          }
        }
      }
    } finally {
      if (runGen === generation) {
        running = false;
        const wasBatch = totalCount > 1;
        doneCount = 0;
        totalCount = 0;
        if (succeeded > 0 && !lastError) {
          onStatus?.({
            type: 'done',
            text: wasBatch ? `已补全 ${succeeded} 层摘要` : '已更新摘要',
          });
        }
        await onQueueDrained?.({ wroteAny });
      }
    }
  }

  function enqueue(uid, { force = false } = {}) {
    if (!uid) return false;
    const found = findEntryByUid(uid);
    if (!found || found.message.is_user) return false;
    if (!getCleanBody(found.message, formatText)) return false;
    if (!force && getActiveSlot(found.message, EXT_KEY)?.mem) return false;

    const swipeId = getSwipeId(found.message);
    const key = `${uid}:${swipeId}`;
    if (pendingKeys.has(key)) return false;

    pendingKeys.add(key);
    queue.push({
      key,
      uid,
      swipeId,
      force,
      sourceHash: computeTextFingerprint(found.message.mes || ''),
    });
    totalCount += 1;

    if (!running) {
      void processQueue(generation);
    }
    return true;
  }

  function regenerate(uid) {
    return enqueue(uid, { force: true });
  }

  function backfillMissing() {
    const missing = getMissingDigestMessages(host.getChat(), formatText);
    if (missing.length === 0) {
      onStatus?.({ type: 'warn', text: '没有缺失摘要的楼层' });
      return 0;
    }
    let added = 0;
    for (const item of missing) {
      if (enqueue(item.uid, { force: false })) {
        added += 1;
      }
    }
    return added;
  }

  return {
    enqueue,
    regenerate,
    backfillMissing,
    cancelAll,
    isRunning,
    getMissingCount,
  };
}
