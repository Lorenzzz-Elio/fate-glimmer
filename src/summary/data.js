import { SUMMARY_MODES } from '../core/constants.js';
import { createUid, getChatMeta } from '../state/data.js';
import { computeRangeLabel, pruneStaleRollups } from './logic.js';

export function getRollups(host) {
  const meta = getChatMeta(host);
  return meta ? meta.rollups : [];
}

export function syncRollupRanges(host) {
  const meta = getChatMeta(host);
  if (!meta) return false;
  const { rollups, changed } = pruneStaleRollups(host.getChat(), meta.rollups);
  if (changed) {
    meta.rollups = rollups;
    host.saveMetadata();
  }
  return changed;
}

export function addRollup(host, { messageUids, text, sourceMode }) {
  const meta = getChatMeta(host);
  if (!meta) return null;
  const chat = host.getChat();
  const rollup = {
    id: createUid('r'),
    messageUids: [...messageUids],
    floorRangeLabel: computeRangeLabel(chat, messageUids),
    text: String(text || '').trim(),
    collapsed: true,
    sourceMode: sourceMode || SUMMARY_MODES.DIGEST,
    createdAt: Date.now(),
  };
  meta.rollups.push(rollup);
  host.saveMetadata();
  return rollup;
}

export function updateRollupText(host, id, text) {
  const meta = getChatMeta(host);
  if (!meta) return false;
  const target = meta.rollups.find(item => item.id === id);
  if (!target) return false;
  target.text = String(text ?? '').trim();
  host.saveMetadata();
  return true;
}

export function toggleRollupCollapsed(host, id) {
  const meta = getChatMeta(host);
  if (!meta) return null;
  const target = meta.rollups.find(item => item.id === id);
  if (!target) return null;
  target.collapsed = !target.collapsed;
  host.saveMetadata();
  return target.collapsed;
}

export function deleteRollup(host, id) {
  const meta = getChatMeta(host);
  if (!meta) return false;
  const next = meta.rollups.filter(item => item.id !== id);
  if (next.length === meta.rollups.length) return false;
  meta.rollups = next;
  host.saveMetadata();
  return true;
}

export function deleteRollupsByIds(host, ids) {
  const meta = getChatMeta(host);
  if (!meta || !ids?.length) return 0;
  const idSet = new Set(ids);
  const before = meta.rollups.length;
  meta.rollups = meta.rollups.filter(item => !idSet.has(item.id));
  const removed = before - meta.rollups.length;
  if (removed > 0) host.saveMetadata();
  return removed;
}
