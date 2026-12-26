import { EXT_KEY, SUMMARY_MODES, TAG_NAME } from '../core/constants.js';
import { stripRecordBlocks } from '../parser/logic.js';
import { getActiveSlot } from '../state/logic.js';

function getUid(msg) {
  return msg?.extra?.[EXT_KEY]?.uid || '';
}

export function getRollupCoverageMap(rollups) {
  const map = new Map();
  if (!Array.isArray(rollups)) return map;
  for (const rollup of rollups) {
    if (!rollup || !Array.isArray(rollup.messageUids)) continue;
    for (const uid of rollup.messageUids) {
      if (uid) map.set(uid, rollup);
    }
  }
  return map;
}

export function computeRangeLabel(chat, messageUids) {
  if (!Array.isArray(chat) || !Array.isArray(messageUids) || messageUids.length === 0) {
    return '';
  }
  const uidSet = new Set(messageUids);
  let minFloor = Infinity;
  let maxFloor = -1;
  for (let i = 0; i < chat.length; i++) {
    const uid = getUid(chat[i]);
    if (uid && uidSet.has(uid)) {
      // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
      const floor = i;
      if (floor < minFloor) minFloor = floor;
      if (floor > maxFloor) maxFloor = floor;
    }
  }
  if (maxFloor < 0) return '';
  return minFloor === maxFloor ? `${minFloor}` : `${minFloor}-${maxFloor}`;
}

export function pruneStaleRollups(chat, rollups) {
  if (!Array.isArray(rollups) || rollups.length === 0) return { rollups: [], changed: false };
  const liveUids = new Set();
  if (Array.isArray(chat)) {
    for (const msg of chat) {
      const uid = getUid(msg);
      if (uid) liveUids.add(uid);
    }
  }

  let changed = false;
  const next = [];
  for (const rollup of rollups) {
    if (!rollup || !Array.isArray(rollup.messageUids)) {
      changed = true;
      continue;
    }
    const keptUids = rollup.messageUids.filter(uid => liveUids.has(uid));
    if (keptUids.length === 0) {
      changed = true;
      continue;
    }
    const label = computeRangeLabel(chat, keptUids);
    if (keptUids.length !== rollup.messageUids.length || label !== rollup.floorRangeLabel) {
      changed = true;
      next.push({ ...rollup, messageUids: keptUids, floorRangeLabel: label });
    } else {
      next.push(rollup);
    }
  }
  return { rollups: next, changed };
}

export function getSummarizableAiMessages(chat, rollups, settings = null) {
  const coverage = getRollupCoverageMap(rollups);
  const result = [];
  if (!Array.isArray(chat) || chat.length === 0) return result;

  // Exclude floors still showing full body text inside keepRecentCount.
  const enableKeepRecent = Boolean(settings?.visibility?.enableKeepRecent);
  const keepRecentCount = Math.max(0, Number(settings?.visibility?.keepRecentCount) || 0);
  const cutoff = enableKeepRecent ? Math.max(0, chat.length - keepRecentCount) : chat.length;

  for (let i = 0; i < cutoff; i++) {
    const msg = chat[i];
    if (!msg || msg.is_user) continue;
    const uid = getUid(msg);
    if (!uid || coverage.has(uid)) continue;
    const slot = getActiveSlot(msg, EXT_KEY);
    if (!slot || !slot.mem) continue;
    result.push({
      index: i,
      floor: i,
      uid,
      time: slot.time,
      mem: slot.mem,
      message: msg,
    });
  }
  return result;
}

export function selectSummaryBatch(chat, rollups, count, settings = null) {
  const requested = Math.max(1, Math.round(Number(count) || 0));
  const candidates = getSummarizableAiMessages(chat, rollups, settings);
  if (candidates.length === 0) return null;

  const targets = candidates.slice(0, requested);
  const firstIdx = targets[0].index;
  const lastIdx = targets[targets.length - 1].index;
  const coverage = getRollupCoverageMap(rollups);

  // Pull in the immediate preceding uncovered user turn(s) so body-mode summaries keep cause & effect.
  let spanStart = firstIdx;
  while (spanStart > 0) {
    const prev = chat[spanStart - 1];
    if (!prev || !prev.is_user) break;
    const prevUid = getUid(prev);
    if (prevUid && coverage.has(prevUid)) break;
    spanStart -= 1;
  }

  const includedMessages = [];
  const messageUids = [];
  for (let i = spanStart; i <= lastIdx; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const uid = getUid(msg);
    if (!uid || coverage.has(uid)) continue;
    includedMessages.push({ index: i, floor: i, uid, message: msg });
    messageUids.push(uid);
  }

  const floorStart = spanStart;
  const floorEnd = lastIdx;
  const floorRangeLabel = floorStart === floorEnd ? `${floorStart}` : `${floorStart}-${floorEnd}`;

  return {
    targets,
    includedMessages,
    messageUids,
    floorStart,
    floorEnd,
    floorRangeLabel,
    targetCount: targets.length,
    availableCount: candidates.length,
  };
}

export function buildRollupSourceItems(
  selection,
  mode = SUMMARY_MODES.DIGEST,
  tagName = TAG_NAME,
  names = {},
  formatText = null,
) {
  if (!selection) return '';
  if (mode === SUMMARY_MODES.BODY) {
    const userFallback = names.user || '用户';
    const charFallback = names.char || '角色';
    return selection.includedMessages
      .map(entry => {
        const speaker = entry.message.name || (entry.message.is_user ? userFallback : charFallback);
        const sourceText = typeof formatText === 'function'
          ? formatText(entry.message)
          : (entry.message.mes || '');
        const body = stripRecordBlocks(sourceText, tagName).trim();
        if (!body) return '';
        return `[第${entry.floor}层 ${speaker}]\n${body}`;
      })
      .filter(Boolean)
      .join('\n\n');
  }

  return selection.targets
    .map(entry => {
      const prefix = entry.time ? `[第${entry.floor}层 ${entry.time}] ` : `[第${entry.floor}层] `;
      return `${prefix}${entry.mem}`;
    })
    .join('\n');
}

export function buildMemorySegments(chat, rollups, settings, options = {}) {
  if (!Array.isArray(chat) || chat.length === 0) return [];
  const coverage = getRollupCoverageMap(rollups);
  const enableKeepRecent = Boolean(settings?.visibility?.enableKeepRecent);
  const keepRecentCount = Math.max(0, Number(settings?.visibility?.keepRecentCount) || 0);
  const excludeTail = Math.max(0, Number(options?.excludeTail) || 0);
  const effectiveLen = Math.max(0, chat.length - excludeTail);
  const recentCutoff = enableKeepRecent ? Math.max(0, effectiveLen - keepRecentCount) : 0;

  const emittedRollups = new Set();
  const segments = [];

  for (let i = 0; i < effectiveLen; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const uid = getUid(msg);
    const rollup = uid ? coverage.get(uid) : null;

    if (rollup) {
      if (rollup.collapsed) {
        if (!emittedRollups.has(rollup.id)) {
          emittedRollups.add(rollup.id);
          const text = String(rollup.text || '').trim();
          if (text) {
            segments.push({
              kind: 'rollup',
              id: rollup.id,
              floorRangeLabel: computeRangeLabel(chat, rollup.messageUids),
              text,
            });
          }
        }
        continue;
      }
      // Expanded rollup floors stay hidden in chat, so inject their per-floor digests directly.
    } else if (!enableKeepRecent || i >= recentCutoff) {
      // Unsummarized floors inside keepRecentCount show full body text instead of digests.
      continue;
    }

    if (msg.is_user) continue;

    const slot = getActiveSlot(msg, EXT_KEY);
    if (!slot?.mem) continue;
    segments.push({
      kind: 'digest',
      uid,
      floor: i,
      time: slot.time,
      text: slot.mem,
    });
  }

  return segments;
}

export function buildTimelineViewItems(chat, rollups, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const coverage = getRollupCoverageMap(rollups);
  const emittedRollups = new Set();
  const items = [];

  const matches = (...fields) => {
    if (!q) return true;
    return fields.some(field => String(field || '').toLowerCase().includes(q));
  };

  if (!Array.isArray(chat)) return items;

  const uidToDigest = new Map();
  for (let i = 0; i < chat.length; i++) {
    const msg = chat[i];
    if (!msg || msg.is_user) continue;
    const uid = getUid(msg);
    const slot = getActiveSlot(msg, EXT_KEY);
    if (!uid || !slot?.mem) continue;
    uidToDigest.set(uid, {
      uid,
      floor: i,
      time: slot.time,
      mem: slot.mem,
      memEdited: slot.memEdited,
    });
  }

  for (let i = 0; i < chat.length; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const uid = getUid(msg);
    const rollup = uid ? coverage.get(uid) : null;

    if (rollup) {
      if (emittedRollups.has(rollup.id)) continue;
      emittedRollups.add(rollup.id);
      const children = rollup.messageUids.map(id => uidToDigest.get(id)).filter(Boolean).reverse();
      const rangeLabel = computeRangeLabel(chat, rollup.messageUids);
      const childMatched = children.some(c => matches(c.mem, c.time, `第${c.floor}层`));
      if (matches(rollup.text, rangeLabel) || childMatched) {
        items.push({
          kind: 'rollup',
          id: rollup.id,
          floorRangeLabel: rangeLabel,
          text: rollup.text,
          collapsed: Boolean(rollup.collapsed),
          sourceMode: rollup.sourceMode || SUMMARY_MODES.DIGEST,
          digestCount: children.length,
          children: childMatched && !matches(rollup.text, rangeLabel) && q
            ? children.filter(c => matches(c.mem, c.time, `第${c.floor}层`))
            : children,
          forceOpen: Boolean(q && childMatched && !matches(rollup.text, rangeLabel)),
        });
      }
      continue;
    }

    const digest = uid ? uidToDigest.get(uid) : null;
    if (!digest) continue;
    if (matches(digest.mem, digest.time, `第${digest.floor}层`)) {
      items.push({
        kind: 'digest',
        ...digest,
      });
    }
  }

  return items.reverse();
}
