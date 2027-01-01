import { EXT_KEY, SCHEMA_VERSION, TAG_NAME } from '../core/constants.js';
import { normalizeBirthday, normalizeStoryTime } from '../core/time.js';
import { extractLastRecordBlock, patchRecordBlock, upsertRecordBlock } from '../parser/logic.js';
import {
  buildSlotFromMessage,
  computeTextFingerprint,
  getActiveSlot,
  getSwipeId,
  normalizeSlot,
} from './logic.js';

let uidSeq = 0;

export function createUid(prefix = 'm') {
  uidSeq = (uidSeq + 1) % 100000;
  return `${prefix}_${Date.now().toString(36)}_${uidSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function ensureMessageContainer(message) {
  if (!message || typeof message !== 'object') return null;
  if (!message.extra || typeof message.extra !== 'object') {
    message.extra = {};
  }
  let container = message.extra[EXT_KEY];
  if (!container || typeof container !== 'object') {
    container = {
      uid: createUid('m'),
      swipes: {},
    };
    message.extra[EXT_KEY] = container;
  } else {
    if (!container.uid || typeof container.uid !== 'string') {
      container.uid = createUid('m');
    }
    if (!container.swipes || typeof container.swipes !== 'object') {
      container.swipes = {};
    }
  }
  return container;
}

export function ensureAllMessageUids(chat) {
  if (!Array.isArray(chat)) return false;
  let dirty = false;
  const seen = new Set();
  for (const msg of chat) {
    if (!msg || typeof msg !== 'object') continue;
    const hadUid = Boolean(msg.extra?.[EXT_KEY]?.uid);
    const container = ensureMessageContainer(msg);
    if (!hadUid) dirty = true;
    // Guard against duplicated chat messages sharing an identical uid.
    if (seen.has(container.uid)) {
      container.uid = createUid('m');
      dirty = true;
    }
    seen.add(container.uid);
  }
  return dirty;
}

function sameChars(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].name !== b[i].name || a[i].appearance !== b[i].appearance || a[i].birthday !== b[i].birthday) {
      return false;
    }
  }
  return true;
}

function sameClues(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].op !== b[i].op || a[i].name !== b[i].name || a[i].detail !== b[i].detail || a[i].direction !== b[i].direction) {
      return false;
    }
  }
  return true;
}

export function syncMessageRecord(message, tagName = TAG_NAME, formatText = null) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const container = ensureMessageContainer(message);
  const swipeKey = getSwipeId(message);
  const existing = normalizeSlot(container.swipes[swipeKey]);
  const parsedText = typeof formatText === 'function' ? formatText(message) : undefined;
  const next = buildSlotFromMessage(message, tagName, parsedText);

  const unchanged =
    existing &&
    existing.sourceHash === next.sourceHash &&
    existing.hasRecord === next.hasRecord &&
    existing.raw === next.raw &&
    existing.time === next.time &&
    existing.mem === next.mem &&
    sameChars(existing.chars, next.chars) &&
    sameClues(existing.clues, next.clues);

  if (unchanged) return false;

  // Store only meaningful slots (or keep existing edited/previous slots cleared on re-parse).
  if (next.hasRecord || next.mem || next.time || next.chars.length > 0 || next.clues.length > 0 || existing) {
    container.swipes[swipeKey] = next;
    return true;
  }
  return false;
}

export function syncAllMessageRecords(chat, tagName = TAG_NAME, formatText = null) {
  if (!Array.isArray(chat)) return false;
  let dirty = ensureAllMessageUids(chat);
  for (const msg of chat) {
    if (!msg || msg.is_user) continue;
    if (syncMessageRecord(msg, tagName, formatText)) {
      dirty = true;
    }
  }
  return dirty;
}

function commitMessageRecordText(message, nextText, tagName = TAG_NAME, formatText = null) {
  const container = ensureMessageContainer(message);
  const swipeKey = getSwipeId(message);
  const swipeIndex = Number(swipeKey);
  message.mes = nextText;
  if (Array.isArray(message.swipes) && swipeIndex >= 0 && swipeIndex < message.swipes.length) {
    message.swipes[swipeIndex] = nextText;
  }
  const effectiveText = typeof formatText === 'function' ? formatText(message) : nextText;
  container.swipes[swipeKey] = buildSlotFromMessage(message, tagName, effectiveText);
  return true;
}

function writePatchedRecord(message, patch, tagName = TAG_NAME, formatText = null) {
  const rawText = typeof message.mes === 'string' ? message.mes : '';
  let patchOptions;
  if (typeof formatText === 'function') {
    const promptBlock = extractLastRecordBlock(formatText(message), tagName);
    patchOptions = { targetRaw: promptBlock ? promptBlock.raw : '' };
  }
  const nextText = patchRecordBlock(rawText, patch, tagName, patchOptions);
  if (nextText === rawText && getActiveSlot(message, EXT_KEY)?.sourceHash === computeTextFingerprint(rawText)) {
    return false;
  }
  return commitMessageRecordText(message, nextText, tagName, formatText);
}

export function setMessageDigest(message, newMem, newTime = undefined, tagName = TAG_NAME, formatText = null) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const patch = { mem: String(newMem ?? '').trim() };
  if (newTime !== undefined) {
    patch.time = normalizeStoryTime(newTime);
  }
  return writePatchedRecord(message, patch, tagName, formatText);
}

export function applyGeneratedRecord(message, rawRecord, tagName = TAG_NAME, formatText = null) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const nextText = upsertRecordBlock(message.mes || '', rawRecord, tagName);
  return commitMessageRecordText(message, nextText, tagName, formatText);
}

export function deleteMessageDigest(message, tagName = TAG_NAME, formatText = null) {
  if (!message || message.is_user || !getActiveSlot(message, EXT_KEY)) return false;
  return writePatchedRecord(message, { mem: '' }, tagName, formatText);
}

export function getChatMeta(host) {
  const meta = host.getChatMetadata();
  if (!meta || typeof meta !== 'object') return null;
  if (!meta[EXT_KEY] || typeof meta[EXT_KEY] !== 'object') {
    meta[EXT_KEY] = {
      version: SCHEMA_VERSION,
      rollups: [],
      hiddenByPluginUids: [],
    };
  }
  const bucket = meta[EXT_KEY];
  if (!Array.isArray(bucket.rollups)) {
    bucket.rollups = [];
  }
  if (!Array.isArray(bucket.hiddenByPluginUids)) {
    bucket.hiddenByPluginUids = [];
  }
  return bucket;
}

function getFormatText(host) {
  return typeof host?.getPromptMessageText === 'function'
    ? msg => host.getPromptMessageText(msg)
    : null;
}

function findLastAiIndex(chat) {
  if (!Array.isArray(chat)) return -1;
  for (let i = chat.length - 1; i >= 0; i--) {
    if (chat[i] && !chat[i].is_user) return i;
  }
  return -1;
}

function forEachAiSlot(chat, visitor) {
  if (!Array.isArray(chat)) return;
  for (let i = 0; i < chat.length; i++) {
    const msg = chat[i];
    if (!msg || msg.is_user) continue;
    const slot = getActiveSlot(msg, EXT_KEY);
    if (slot) visitor(slot, msg, i);
  }
}

function removeByName(host, field, name) {
  const target = String(name || '').trim();
  if (!target) return false;
  const formatText = getFormatText(host);
  let dirty = false;
  forEachAiSlot(host.getChat?.(), (slot, msg) => {
    if (!slot[field].some(item => item.name === target)) return;
    if (writePatchedRecord(msg, { [field]: list => list.filter(item => item.name !== target) }, TAG_NAME, formatText)) {
      dirty = true;
    }
  });
  return dirty;
}

export function setLatestTime(host, timeValue) {
  const chat = host.getChat?.();
  const lastIdx = findLastAiIndex(chat);
  if (lastIdx < 0) return false;
  return writePatchedRecord(
    chat[lastIdx],
    { time: normalizeStoryTime(timeValue) },
    TAG_NAME,
    getFormatText(host),
  );
}

export function upsertClue(host, { name, detail, direction }, previousName = '') {
  const chat = host.getChat?.();
  const nextName = String(name || '').trim();
  if (!Array.isArray(chat) || !nextName) return false;
  const prevName = String(previousName || '').trim();
  const nextDetail = String(detail || '').trim();
  const nextDirection = String(direction || '').trim();
  const matchNames = new Set([nextName, ...(prevName ? [prevName] : [])]);
  const formatText = getFormatText(host);

  const matching = [];
  let lastUpsertFloor = -1;
  let lastOp = null;

  forEachAiSlot(chat, (slot, msg, idx) => {
    let matched = false;
    for (const clue of slot.clues) {
      if (!matchNames.has(clue.name)) continue;
      matched = true;
      lastOp = clue.op;
      if (clue.op !== 'remove') lastUpsertFloor = idx;
    }
    if (matched) matching.push({ idx, msg, slot });
  });

  if (lastOp === 'upsert' && lastUpsertFloor >= 0) {
    let dirty = false;
    for (const { idx, msg, slot } of matching) {
      let replacedOnTarget = false;
      const nextClues = [];
      for (const clue of slot.clues) {
        if (!matchNames.has(clue.name)) {
          nextClues.push(clue);
          continue;
        }
        if (idx === lastUpsertFloor && clue.op !== 'remove') {
          if (!replacedOnTarget) {
            nextClues.push({ op: 'upsert', name: nextName, detail: nextDetail, direction: nextDirection });
            replacedOnTarget = true;
          }
          continue;
        }
        nextClues.push({ ...clue, name: nextName });
      }
      if (!sameClues(slot.clues, nextClues) && writePatchedRecord(msg, { clues: nextClues }, TAG_NAME, formatText)) {
        dirty = true;
      }
    }
    return dirty;
  }

  const lastIdx = findLastAiIndex(chat);
  if (lastIdx < 0) return false;
  return writePatchedRecord(
    chat[lastIdx],
    {
      clues: existing => [
        ...existing.filter(c => !matchNames.has(c.name)),
        { op: 'upsert', name: nextName, detail: nextDetail, direction: nextDirection },
      ],
    },
    TAG_NAME,
    formatText,
  );
}

export function removeClue(host, name) {
  return removeByName(host, 'clues', name);
}

export function upsertCharacter(host, { name, appearance, birthday }, previousName = '') {
  const chat = host.getChat?.();
  const nextName = String(name || '').trim();
  if (!Array.isArray(chat) || !nextName) return false;
  const prevName = String(previousName || '').trim();
  const nextAppearance = String(appearance || '').trim();
  const nextBirthday = normalizeBirthday(birthday);
  const matchNames = new Set([nextName, ...(prevName ? [prevName] : [])]);
  const formatText = getFormatText(host);

  const matching = [];
  let lastAppFloor = -1;
  let lastBirthFloor = -1;

  forEachAiSlot(chat, (slot, msg, idx) => {
    let matched = false;
    for (const entry of slot.chars) {
      if (!matchNames.has(entry.name)) continue;
      matched = true;
      if (entry.appearance) lastAppFloor = idx;
      if (entry.birthday) lastBirthFloor = idx;
    }
    if (matched) matching.push({ idx, msg, slot });
  });

  if (matching.length > 0) {
    const latestFloor = matching[matching.length - 1].idx;
    const targetAppFloor = lastAppFloor >= 0 ? lastAppFloor : latestFloor;
    const targetBirthFloor = lastBirthFloor >= 0 ? lastBirthFloor : latestFloor;
    let dirty = false;

    for (const { idx, msg, slot } of matching) {
      let existingApp = '';
      let existingBirth = '';
      for (const entry of slot.chars) {
        if (!matchNames.has(entry.name)) continue;
        if (entry.appearance) existingApp = entry.appearance;
        if (entry.birthday) existingBirth = entry.birthday;
      }

      const floorApp = !nextAppearance ? '' : (idx === targetAppFloor ? nextAppearance : existingApp);
      const floorBirth = !nextBirthday ? '' : (idx === targetBirthFloor ? nextBirthday : existingBirth);

      let emitted = false;
      const nextChars = [];
      for (const entry of slot.chars) {
        if (!matchNames.has(entry.name)) {
          nextChars.push(entry);
          continue;
        }
        if (!emitted && (floorApp || floorBirth)) {
          nextChars.push({ name: nextName, appearance: floorApp, birthday: floorBirth });
          emitted = true;
        }
      }

      if (!sameChars(slot.chars, nextChars) && writePatchedRecord(msg, { chars: nextChars }, TAG_NAME, formatText)) {
        dirty = true;
      }
    }
    return dirty;
  }

  if (!nextAppearance && !nextBirthday) return false;
  const lastIdx = findLastAiIndex(chat);
  if (lastIdx < 0) return false;
  return writePatchedRecord(
    chat[lastIdx],
    {
      chars: existing => [
        ...existing,
        { name: nextName, appearance: nextAppearance, birthday: nextBirthday },
      ],
    },
    TAG_NAME,
    formatText,
  );
}

export function removeCharacter(host, name) {
  return removeByName(host, 'chars', name);
}
