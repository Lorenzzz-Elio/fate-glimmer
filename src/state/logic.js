import { EXT_KEY, TAG_NAME } from '../core/constants.js';
import { normalizeStoryTime } from '../core/time.js';
import { parseRecord } from '../parser/logic.js';

export function getUid(message, extKey = EXT_KEY) {
  return message?.extra?.[extKey]?.uid || '';
}

export function getSwipeId(message) {
  return String(Number.isInteger(message?.swipe_id) && message.swipe_id >= 0 ? message.swipe_id : 0);
}

function normalizeClue(clue) {
  const name = String(clue?.name || '').trim();
  if (!name) return null;
  const op = clue?.op === 'remove' ? 'remove' : 'upsert';
  return {
    op,
    name,
    detail: op === 'remove' ? '' : String(clue?.detail || '').trim(),
    direction: op === 'remove' ? '' : String(clue?.direction || '').trim(),
  };
}

export function normalizeSlot(slot) {
  if (!slot || typeof slot !== 'object') return null;
  const clues = Array.isArray(slot.clues)
    ? slot.clues.map(normalizeClue).filter(Boolean)
    : [];
  return {
    time: normalizeStoryTime(slot.time),
    clues,
    mem: String(slot.mem || '').trim(),
    raw: String(slot.raw || ''),
    hasRecord: Boolean(slot.hasRecord),
    memEdited: Boolean(slot.memEdited),
    timeEdited: Boolean(slot.timeEdited),
    sourceHash: String(slot.sourceHash || ''),
    updatedAt: Number.isFinite(slot.updatedAt) ? slot.updatedAt : 0,
  };
}

export function computeTextFingerprint(text) {
  const str = String(text || '');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${str.length}:${(hash >>> 0).toString(36)}`;
}

export function buildSlotFromMessage(message, existingSlot = null, tagName = TAG_NAME, parsedText = undefined) {
  const rawText = typeof message?.mes === 'string' ? message.mes : '';
  const sourceHash = computeTextFingerprint(rawText);
  const effectiveText = typeof parsedText === 'string' ? parsedText : rawText;
  const parsed = parseRecord(effectiveText, tagName);

  // Preserve manual edits when the underlying message text has not changed.
  const unchangedSource = existingSlot?.sourceHash === sourceHash;
  const keepManualMem = Boolean(existingSlot?.memEdited && unchangedSource);
  const keepManualTime = Boolean(existingSlot?.timeEdited && unchangedSource);

  return {
    time: keepManualTime ? existingSlot.time : parsed.time,
    clues: parsed.clues,
    mem: keepManualMem ? existingSlot.mem : parsed.mem,
    raw: parsed.raw,
    hasRecord: parsed.hasRecord,
    memEdited: keepManualMem,
    timeEdited: keepManualTime,
    sourceHash,
    updatedAt: Date.now(),
  };
}

export function getActiveSlot(message, extKey) {
  const data = message?.extra?.[extKey];
  if (!data || !data.swipes || typeof data.swipes !== 'object') return null;
  const slot = data.swipes[getSwipeId(message)];
  return normalizeSlot(slot);
}

export function foldState(chat, manualState = null, extKey = EXT_KEY, options = {}) {
  let time = '';
  const clueMap = new Map();
  const excludeTail = Math.max(0, Number(options?.excludeTail) || 0);
  const list = Array.isArray(chat) ? chat : [];
  const end = Math.max(0, list.length - excludeTail);

  for (let i = 0; i < end; i++) {
    const msg = list[i];
    if (msg && !msg.is_user) {
      const slot = getActiveSlot(msg, extKey);
      if (slot) {
        if (slot.time) {
          time = slot.time;
        }

        const uid = getUid(msg, extKey);
        for (const clue of slot.clues) {
          const key = clue.name.trim();
          if (!key) continue;
          if (clue.op === 'remove') {
            clueMap.delete(key);
          } else {
            clueMap.set(key, {
              name: key,
              detail: clue.detail,
              direction: clue.direction,
              // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
              updatedFloor: i,
              updatedUid: uid,
            });
          }
        }
      }
    }
  }

  if (manualState && typeof manualState === 'object') {
    if (typeof manualState.timeOverride === 'string' && manualState.timeOverride.trim().length > 0) {
      time = normalizeStoryTime(manualState.timeOverride);
    }
    const overrides = manualState.clueOverrides;
    if (overrides && typeof overrides === 'object') {
      for (const [rawName, entry] of Object.entries(overrides)) {
        const name = String(entry?.name || rawName || '').trim();
        if (!name) continue;
        if (entry?.deleted) {
          clueMap.delete(name);
        } else if (entry && typeof entry === 'object') {
          clueMap.set(name, {
            name,
            detail: String(entry.detail || '').trim(),
            direction: String(entry.direction || '').trim(),
            updatedFloor: clueMap.get(name)?.updatedFloor ?? null,
            updatedUid: clueMap.get(name)?.updatedUid || '',
            manual: true,
          });
        }
      }
    }
  }

  return {
    time,
    clues: Array.from(clueMap.values()),
  };
}
