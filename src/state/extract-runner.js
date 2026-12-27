import { EXT_KEY, TAG_NAME } from '../core/constants.js';
import { extractLastRecordBlock, parseBatchRecords, parseRecord, stripRecordBlocks } from '../parser/logic.js';
import { buildBatchExtractPrompt, buildStandaloneExtractPrompt } from '../parser/protocol.js';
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

function findTimeAnchor(chat, fromIdx, step) {
  for (let i = fromIdx; i >= 0 && i < chat.length; i += step) {
    const msg = chat[i];
    if (!msg || msg.is_user) continue;
    const time = getActiveSlot(msg, EXT_KEY)?.time;
    if (time) return { floor: i, time };
  }
  return null;
}

export function buildBatchExchangeText(chat, targets, tagName = TAG_NAME, names = {}, formatText = null) {
  if (!Array.isArray(chat) || !Array.isArray(targets) || targets.length === 0) return '';
  const targetFloors = new Set(targets.map(item => item.index));
  const firstIdx = targets[0].index;
  const lastIdx = targets[targets.length - 1].index;

  let start = firstIdx;
  while (start > 0) {
    const prev = chat[start - 1];
    if (!prev || !prev.is_user) break;
    start -= 1;
  }

  const userFallback = names.user || '用户';
  const charFallback = names.char || '角色';
  const lines = [];

  const prevAnchor = findTimeAnchor(chat, start - 1, -1);
  if (prevAnchor) {
    lines.push(`[第${prevAnchor.floor}层 · 已知时间：${prevAnchor.time}]`);
  }

  for (let i = start; i <= lastIdx; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const speaker = msg.name || (msg.is_user ? userFallback : charFallback);

    if (!msg.is_user && !targetFloors.has(i)) {
      const slot = getActiveSlot(msg, EXT_KEY);
      if (slot?.time || slot?.mem) {
        const timePart = slot.time ? ` · 已知时间：${slot.time}` : '';
        const text = slot.mem || getCleanBody(msg, formatText, tagName);
        if (text) {
          lines.push(`[第${i}层 ${speaker}${timePart} · 已有摘要]\n${text}`);
        }
        continue;
      }
    }

    const body = getCleanBody(msg, formatText, tagName);
    if (!body) continue;
    const label = targetFloors.has(i)
      ? `[第${i}层 ${speaker} · 需输出摘要]`
      : `[第${i}层 ${speaker}]`;
    lines.push(`${label}\n${body}`);
  }

  const nextAnchor = findTimeAnchor(chat, lastIdx + 1, 1);
  if (nextAnchor) {
    lines.push(`[第${nextAnchor.floor}层 · 已知时间：${nextAnchor.time}]`);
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

  function snapshotTask(uid, message, force = false) {
    const swipeId = getSwipeId(message);
    return {
      key: `${uid}:${swipeId}`,
      uid,
      swipeId,
      force,
      sourceHash: computeTextFingerprint(message.mes || ''),
    };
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

  async function processQueue(runGen, initialWroteAny = false) {
    running = true;
    let wroteAny = initialWroteAny;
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
          characters: priorState.characters,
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

    const task = snapshotTask(uid, found.message, force);
    if (pendingKeys.has(task.key)) return false;

    pendingKeys.add(task.key);
    queue.push(task);
    totalCount += 1;

    if (!running) {
      void processQueue(generation);
    }
    return true;
  }

  function regenerate(uid) {
    return enqueue(uid, { force: true });
  }

  async function backfillMissing(count) {
    if (running) {
      return { ok: false, reason: 'busy' };
    }
    const chat = host.getChat();
    const missing = getMissingDigestMessages(chat, formatText);
    if (missing.length === 0) {
      onStatus?.({ type: 'warn', text: '没有缺失摘要的楼层' });
      return { ok: false, reason: 'empty', succeeded: 0 };
    }

    const requested = count === undefined
      ? missing.length
      : Math.min(Math.max(1, Math.round(Number(count) || 1)), missing.length);
    const targets = missing.slice(0, requested);
    const itemsText = buildBatchExchangeText(chat, targets, TAG_NAME, host.getNames(), formatText);
    if (!itemsText) {
      onStatus?.({ type: 'warn', text: '所选楼层内容为空' });
      return { ok: false, reason: 'empty-text', succeeded: 0 };
    }

    const taskByFloor = new Map();
    const targetFloors = [];
    for (const item of targets) {
      const msg = chat[item.index];
      if (!msg) continue;
      taskByFloor.set(item.floor, snapshotTask(item.uid, msg, false));
      targetFloors.push(item.floor);
    }

    const settings = getSettings();
    const meta = getChatMeta(host);
    const priorState = foldState(
      chat,
      meta?.manualState?.charOverrides ? { charOverrides: meta.manualState.charOverrides } : null,
      EXT_KEY,
      { excludeTail: chat.length - targets[0].index },
    );
    const prompt = buildBatchExtractPrompt({
      targetFloors,
      itemsText,
      characters: priorState.characters,
      time: priorState.time,
    });
    const runGen = generation;
    const controller = new AbortController();
    activeController = controller;
    running = true;

    const rangeLabel = targetFloors.length === 1
      ? `第 ${targetFloors[0]} 层`
      : `第 ${targetFloors[0]}-${targetFloors[targetFloors.length - 1]} 层（${targetFloors.length} 层）`;
    onStatus?.({ type: 'busy', text: `批量补全中 · ${rangeLabel}` });

    let wroteAny = false;
    let succeeded = 0;
    const missingFloors = [];
    let runError = null;

    try {
      const resultText = await llmService.complete({
        messages: [{ role: 'system', content: prompt }],
        maxTokens: settings.summary.maxTokens,
        signal: controller.signal,
        useSecondary: Boolean(settings?.secondaryApi?.useForDigest),
        settings,
      });

      if (runGen !== generation || controller.signal.aborted) {
        return { ok: false, reason: 'cancelled', succeeded: 0 };
      }

      const records = parseBatchRecords(String(resultText || ''), TAG_NAME);
      const recordByFloor = new Map();
      for (const rec of records) {
        if (rec.floor === null || !rec.mem) continue;
        if (taskByFloor.has(rec.floor)) {
          recordByFloor.set(rec.floor, rec);
        }
      }

      if (recordByFloor.size === 0) {
        throw new Error(`未返回有效的批量 <${TAG_NAME} floor="N"> 摘要`);
      }

      for (const floor of targetFloors) {
        const rec = recordByFloor.get(floor);
        if (!rec) {
          missingFloors.push(floor);
          continue;
        }
        const task = taskByFloor.get(floor);
        const latest = resolveValidTaskEntry(task);
        if (!latest) continue;
        applyGeneratedRecord(latest.message, rec.raw, TAG_NAME, formatText);
        wroteAny = true;
        succeeded += 1;
      }

      if (wroteAny) {
        await host.saveChat();
        await onAfterFloor?.();
      }

      if (missingFloors.length > 0) {
        onStatus?.({
          type: 'warn',
          text: `已补全 ${succeeded}/${targetFloors.length} 层，未返回：${missingFloors.map(f => `#${f}`).join(', ')}`,
        });
      } else {
        onStatus?.({
          type: 'done',
          text: `已补全 ${succeeded} 层摘要`,
        });
      }
    } catch (error) {
      if (runGen !== generation || controller.signal.aborted) {
        return { ok: false, reason: 'cancelled', succeeded: 0 };
      }
      runError = error;
      const message = error instanceof Error ? error.message : String(error);
      onStatus?.({ type: 'error', text: `批量补全失败：${message}` });
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
      if (runGen === generation) {
        if (queue.length > 0) {
          void processQueue(generation, wroteAny);
        } else {
          running = false;
          await onQueueDrained?.({ wroteAny });
        }
      }
    }

    if (runError) {
      return { ok: false, reason: 'error', error: runError, succeeded };
    }
    return { ok: true, succeeded, missingFloors };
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
