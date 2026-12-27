import { EXT_KEY, SCHEMA_VERSION, TAG_NAME } from '../core/constants.js';
import { normalizeStoryTime } from '../core/time.js';
import { parseRecord, upsertRecordBlock } from '../parser/logic.js';
import {
  buildSlotFromMessage,
  computeTextFingerprint,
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

function ensureAllMessageUids(chat) {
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

export function syncMessageRecord(message, tagName = TAG_NAME, formatText = null) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const container = ensureMessageContainer(message);
  const swipeKey = getSwipeId(message);
  const existing = normalizeSlot(container.swipes[swipeKey]);
  const parsedText = typeof formatText === 'function' ? formatText(message) : undefined;
  const next = buildSlotFromMessage(message, existing, tagName, parsedText);

  const unchanged =
    existing &&
    existing.sourceHash === next.sourceHash &&
    existing.hasRecord === next.hasRecord &&
    existing.raw === next.raw &&
    existing.time === next.time &&
    existing.mem === next.mem &&
    existing.memEdited === next.memEdited &&
    existing.timeEdited === next.timeEdited &&
    existing.clues.length === next.clues.length;

  if (unchanged) return false;

  // Store only meaningful slots (or keep existing edited/previous slots cleared on re-parse).
  if (next.hasRecord || next.mem || next.time || next.clues.length > 0 || existing) {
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

export function setMessageDigest(message, newMem, newTime = undefined) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const container = ensureMessageContainer(message);
  const swipeKey = getSwipeId(message);
  const existing = normalizeSlot(container.swipes[swipeKey]);
  const sourceHash = computeTextFingerprint(message.mes || '');
  const trimmedMem = String(newMem ?? '').trim();
  const nextTime = newTime !== undefined ? normalizeStoryTime(newTime) : (existing?.time || '');
  const timeEdited = newTime !== undefined ? true : Boolean(existing?.timeEdited);
  const next = {
    time: nextTime,
    clues: existing?.clues || [],
    mem: trimmedMem,
    raw: existing?.raw || '',
    hasRecord: Boolean(existing?.hasRecord || trimmedMem || nextTime),
    memEdited: true,
    timeEdited,
    sourceHash,
    updatedAt: Date.now(),
  };
  container.swipes[swipeKey] = next;
  return true;
}

export function applyGeneratedRecord(message, rawRecord, tagName = TAG_NAME, formatText = null) {
  if (!message || typeof message !== 'object' || message.is_user) return false;
  const container = ensureMessageContainer(message);
  const swipeKey = getSwipeId(message);
  const swipeIndex = Number(swipeKey);
  const nextText = upsertRecordBlock(message.mes || '', rawRecord, tagName);
  message.mes = nextText;
  if (Array.isArray(message.swipes) && swipeIndex >= 0 && swipeIndex < message.swipes.length) {
    message.swipes[swipeIndex] = nextText;
  }
  const effectiveText = typeof formatText === 'function' ? formatText(message) : nextText;
  const parsed = parseRecord(effectiveText, tagName);
  container.swipes[swipeKey] = {
    time: parsed.time,
    clues: parsed.clues,
    mem: parsed.mem,
    raw: parsed.raw,
    hasRecord: parsed.hasRecord,
    memEdited: false,
    timeEdited: false,
    sourceHash: computeTextFingerprint(nextText),
    updatedAt: Date.now(),
  };
  return true;
}

export function deleteMessageDigest(message) {
  if (!message || message.is_user) return false;
  const container = message?.extra?.[EXT_KEY];
  if (!container?.swipes) return false;
  const swipeKey = getSwipeId(message);
  const existing = normalizeSlot(container.swipes[swipeKey]);
  if (!existing) return false;
  container.swipes[swipeKey] = {
    ...existing,
    mem: '',
    memEdited: true,
    sourceHash: computeTextFingerprint(message.mes || ''),
    updatedAt: Date.now(),
  };
  return true;
}

export function getChatMeta(host) {
  const meta = host.getChatMetadata();
  if (!meta || typeof meta !== 'object') return null;
  if (!meta[EXT_KEY] || typeof meta[EXT_KEY] !== 'object') {
    meta[EXT_KEY] = {
      version: SCHEMA_VERSION,
      manualState: { timeOverride: null, clueOverrides: {} },
      rollups: [],
      hiddenByPluginUids: [],
    };
  }
  const bucket = meta[EXT_KEY];
  if (!bucket.manualState || typeof bucket.manualState !== 'object') {
    bucket.manualState = { timeOverride: null, clueOverrides: {} };
  }
  if (!bucket.manualState.clueOverrides || typeof bucket.manualState.clueOverrides !== 'object') {
    bucket.manualState.clueOverrides = {};
  }
  if (!Array.isArray(bucket.rollups)) {
    bucket.rollups = [];
  }
  if (!Array.isArray(bucket.hiddenByPluginUids)) {
    bucket.hiddenByPluginUids = [];
  }
  return bucket;
}

export function setManualTime(host, timeValue) {
  const meta = getChatMeta(host);
  if (!meta) return;
  const trimmed = normalizeStoryTime(timeValue);
  meta.manualState.timeOverride = trimmed || null;
  host.saveMetadata();
}

export function upsertManualClue(host, { name, detail, direction }, previousName = '') {
  const meta = getChatMeta(host);
  if (!meta) return;
  const trimmedName = String(name || '').trim();
  if (!trimmedName) return;
  if (previousName && previousName !== trimmedName) {
    meta.manualState.clueOverrides[previousName] = { name: previousName, deleted: true };
  }
  meta.manualState.clueOverrides[trimmedName] = {
    name: trimmedName,
    detail: String(detail || '').trim(),
    direction: String(direction || '').trim(),
    deleted: false,
  };
  host.saveMetadata();
}

export function removeManualClue(host, name) {
  const meta = getChatMeta(host);
  if (!meta) return;
  const trimmedName = String(name || '').trim();
  if (!trimmedName) return;
  meta.manualState.clueOverrides[trimmedName] = { name: trimmedName, deleted: true };
  host.saveMetadata();
}
