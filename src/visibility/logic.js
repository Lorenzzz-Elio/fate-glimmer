import { EXT_KEY } from '../core/constants.js';

function getUid(msg) {
  return msg?.extra?.[EXT_KEY]?.uid || '';
}

export function getRollupUidSet(rollups) {
  const set = new Set();
  if (!Array.isArray(rollups)) return set;
  for (const rollup of rollups) {
    if (!rollup || !Array.isArray(rollup.messageUids)) continue;
    for (const uid of rollup.messageUids) {
      if (uid) set.add(uid);
    }
  }
  return set;
}

export function computeTargetVisibility(chat, rollups, settings, previousPluginHiddenUids = [], options = {}) {
  const prevSet = new Set(Array.isArray(previousPluginHiddenUids) ? previousPluginHiddenUids : []);
  const targetHiddenSet = new Set();
  const nextPluginHiddenUids = [];

  if (!Array.isArray(chat) || chat.length === 0) {
    return { targetHiddenSet, nextPluginHiddenUids, prevSet };
  }

  if (!settings?.enabled) {
    return { targetHiddenSet, nextPluginHiddenUids, prevSet };
  }

  const enableKeepRecent = Boolean(settings?.visibility?.enableKeepRecent);
  const keepRecentCount = Math.max(0, Number(settings?.visibility?.keepRecentCount) || 0);
  const excludeTail = Math.max(0, Number(options?.excludeTail) || 0);
  // Exclude tail messages being swiped/regenerated so they don't displace a real history floor.
  const effectiveLen = Math.max(0, chat.length - excludeTail);

  const recentCutoff = enableKeepRecent ? Math.max(0, effectiveLen - keepRecentCount) : 0;
  const rollupUids = getRollupUidSet(rollups);

  for (let i = 0; i < chat.length; i++) {
    const msg = chat[i];
    if (!msg) continue;
    const uid = getUid(msg);
    if (!uid) continue;

    // Summarized floors stay hidden regardless of rollup fold state or keepRecentCount.
    const inRollup = rollupUids.has(uid);
    const outsideRecent = enableKeepRecent && i < recentCutoff;

    if (inRollup || outsideRecent) {
      targetHiddenSet.add(uid);
      // Only claim ownership if the plugin is hiding it (or already owned it).
      if (prevSet.has(uid) || !msg.is_system) {
        nextPluginHiddenUids.push(uid);
      }
    }
  }

  return { targetHiddenSet, nextPluginHiddenUids, prevSet };
}

function packRanges(indices) {
  if (!indices.length) return [];
  const ranges = [];
  let start = indices[0];
  let end = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const idx = indices[i];
    if (idx === end + 1) {
      end = idx;
    } else {
      ranges.push([start, end]);
      start = idx;
      end = idx;
    }
  }
  ranges.push([start, end]);
  return ranges;
}

export function computeVisibilityRanges(chat, rollups, settings, previousPluginHiddenUids = [], options = {}) {
  const { targetHiddenSet, nextPluginHiddenUids, prevSet } = computeTargetVisibility(
    chat,
    rollups,
    settings,
    previousPluginHiddenUids,
    options,
  );

  const toHide = [];
  const toUnhide = [];

  if (Array.isArray(chat)) {
    for (let i = 0; i < chat.length; i++) {
      const msg = chat[i];
      if (!msg) continue;
      const uid = getUid(msg);
      if (!uid) continue;

      const shouldHide = targetHiddenSet.has(uid);
      const isHidden = Boolean(msg.is_system);

      if (shouldHide && !isHidden) {
        toHide.push(i);
      } else if (!shouldHide && isHidden && prevSet.has(uid)) {
        // Never forcibly unhide messages that the user hid manually outside the plugin.
        toUnhide.push(i);
      }
    }
  }

  return {
    hideRanges: packRanges(toHide),
    unhideRanges: packRanges(toUnhide),
    nextPluginHiddenUids,
    targetHiddenSet,
  };
}
