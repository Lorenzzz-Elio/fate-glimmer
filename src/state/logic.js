import { EXT_KEY, TAG_NAME } from '../core/constants.js';
import { normalizeBirthday, normalizeStoryTime } from '../core/time.js';
import { parseRecord } from '../parser/logic.js';

export function getUid(message, extKey = EXT_KEY) {
  return message?.extra?.[extKey]?.uid || '';
}

export function getSwipeId(message) {
  return String(Number.isInteger(message?.swipe_id) && message.swipe_id >= 0 ? message.swipe_id : 0);
}

function normalizeCharEntry(entry) {
  const name = String(entry?.name || '').trim();
  if (!name) return null;
  return {
    name,
    appearance: String(entry?.appearance || '').trim(),
    birthday: normalizeBirthday(entry?.birthday),
  };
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
  const chars = Array.isArray(slot.chars)
    ? slot.chars.map(normalizeCharEntry).filter(Boolean)
    : [];
  const clues = Array.isArray(slot.clues)
    ? slot.clues.map(normalizeClue).filter(Boolean)
    : [];
  return {
    time: normalizeStoryTime(slot.time),
    chars,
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
    chars: parsed.chars,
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

function resolveCharOverrideAnchor(entry, fullUidToIndex, end, excludeTail) {
  if (entry.afterUid === '') return -1;
  if (typeof entry.afterUid === 'string' && fullUidToIndex.has(entry.afterUid)) {
    const idx = fullUidToIndex.get(entry.afterUid);
    return idx < end ? idx : null;
  }
  if (Number.isInteger(entry.afterFloor)) {
    if (entry.afterFloor >= end && excludeTail > 0) return null;
    return Math.min(entry.afterFloor - 1, end - 1);
  }
  return end - 1;
}

function applyCharOverridesAt(charMap, bucket) {
  if (!bucket) return;
  for (const { name, entry } of bucket) {
    if (entry.deleted) {
      charMap.delete(name);
    } else {
      const prev = charMap.get(name);
      charMap.set(name, {
        name,
        appearance: String(entry.appearance || '').trim(),
        birthday: normalizeBirthday(entry.birthday),
        updatedFloor: prev?.updatedFloor ?? null,
        updatedUid: prev?.updatedUid || '',
        manual: true,
      });
    }
  }
}

export function foldState(chat, manualState = null, extKey = EXT_KEY, options = {}) {
  let time = '';
  const charMap = new Map();
  const clueMap = new Map();
  const excludeTail = Math.max(0, Number(options?.excludeTail) || 0);
  const list = Array.isArray(chat) ? chat : [];
  const end = Math.max(0, list.length - excludeTail);

  const charOverrideBuckets = new Map();
  const charOverrides = manualState && typeof manualState === 'object' ? manualState.charOverrides : null;
  if (charOverrides && typeof charOverrides === 'object') {
    const fullUidToIndex = new Map();
    for (let i = 0; i < list.length; i++) {
      const msg = list[i];
      if (!msg || msg.is_user) continue;
      const uid = getUid(msg, extKey);
      if (uid) fullUidToIndex.set(uid, i);
    }
    for (const [rawName, entry] of Object.entries(charOverrides)) {
      if (!entry || typeof entry !== 'object') continue;
      const name = String(entry.name || rawName || '').trim();
      if (!name) continue;
      const anchor = resolveCharOverrideAnchor(entry, fullUidToIndex, end, excludeTail);
      if (anchor === null) continue;
      if (!charOverrideBuckets.has(anchor)) {
        charOverrideBuckets.set(anchor, []);
      }
      charOverrideBuckets.get(anchor).push({ name, entry });
    }
  }

  applyCharOverridesAt(charMap, charOverrideBuckets.get(-1));

  for (let i = 0; i < end; i++) {
    const msg = list[i];
    if (msg && !msg.is_user) {
      const slot = getActiveSlot(msg, extKey);
      if (slot) {
        if (slot.time) {
          time = slot.time;
        }

        const uid = getUid(msg, extKey);
        for (const entry of slot.chars) {
          const key = entry.name.trim();
          if (!key) continue;
          const prev = charMap.get(key);
          const appearance = entry.appearance || prev?.appearance || '';
          const birthday = entry.birthday || prev?.birthday || '';
          if (!prev && !appearance && !birthday) continue;
          charMap.set(key, {
            name: key,
            appearance,
            birthday,
            updatedFloor: i,
            updatedUid: uid,
          });
        }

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
    applyCharOverridesAt(charMap, charOverrideBuckets.get(i));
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
    characters: Array.from(charMap.values()),
    clues: Array.from(clueMap.values()),
  };
}
