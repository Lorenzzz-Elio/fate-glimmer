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

const CLUE_DIRECTION_KEY_RE = /^走向\s*[:：=]\s*/;

function normalizeClue(clue) {
  const name = String(clue?.name || '').trim();
  if (!name) return null;
  const op = clue?.op === 'remove' ? 'remove' : 'upsert';
  return {
    op,
    name,
    detail: op === 'remove' ? '' : String(clue?.detail || '').trim(),
    direction: op === 'remove' ? '' : String(clue?.direction || '').replace(CLUE_DIRECTION_KEY_RE, '').trim(),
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
    sourceHash: String(slot.sourceHash || ''),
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

export function buildSlotFromMessage(message, tagName = TAG_NAME, parsedText = undefined) {
  const rawText = typeof message?.mes === 'string' ? message.mes : '';
  const sourceHash = computeTextFingerprint(rawText);
  const effectiveText = typeof parsedText === 'string' ? parsedText : rawText;
  const parsed = parseRecord(effectiveText, tagName);

  return {
    time: parsed.time,
    chars: parsed.chars,
    clues: parsed.clues,
    mem: parsed.mem,
    raw: parsed.raw,
    hasRecord: parsed.hasRecord,
    sourceHash,
  };
}

export function getActiveSlot(message, extKey) {
  const data = message?.extra?.[extKey];
  if (!data || !data.swipes || typeof data.swipes !== 'object') return null;
  const slot = data.swipes[getSwipeId(message)];
  return normalizeSlot(slot);
}

export function foldState(chat, extKey = EXT_KEY, options = {}) {
  let time = '';
  const charMap = new Map();
  const clueMap = new Map();
  const excludeTail = Math.max(0, Number(options?.excludeTail) || 0);
  const list = Array.isArray(chat) ? chat : [];
  const end = Math.max(0, list.length - excludeTail);

  for (let i = 0; i < end; i++) {
    const msg = list[i];
    if (!msg || msg.is_user) continue;
    const slot = getActiveSlot(msg, extKey);
    if (!slot) continue;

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

  return {
    time,
    characters: Array.from(charMap.values()),
    clues: Array.from(clueMap.values()),
  };
}
