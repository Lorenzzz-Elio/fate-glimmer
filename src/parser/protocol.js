import { PROMPT_KEYS, SUMMARY_MODES } from '../core/constants.js';
import { getEffectivePrompt } from '../core/prompts-registry.js';
import { formatRelativeStoryTime } from '../core/relative-time.js';

function fillTemplate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : '';
  });
}

function formatClues(clues) {
  if (!Array.isArray(clues) || clues.length === 0) return '无';
  return clues
    .map(clue => {
      const parts = [clue.name];
      if (clue.detail) parts.push(clue.detail);
      if (clue.direction) parts.push(`走向：${clue.direction}`);
      return `- ${parts.join('｜')}`;
    })
    .join('\n');
}

function formatMemorySegments(segments, referenceTime = '') {
  if (!Array.isArray(segments) || segments.length === 0) return '';
  return segments
    .map(seg => {
      if (seg.kind === 'rollup') {
        const range = seg.floorRangeLabel ? `[第${seg.floorRangeLabel}层]` : '[阶段总结]';
        return `${range}\n${seg.text}`;
      }
      const timeLabel = seg.time ? formatRelativeStoryTime(seg.time, referenceTime) : '';
      const prefix = timeLabel ? `[${timeLabel}] ` : '';
      return `${prefix}${seg.text}`;
    })
    .join('\n\n');
}

export function buildProtocolPrompt(settings) {
  if (!settings?.enabled || settings?.secondaryApi?.useForDigest) return '';
  return getEffectivePrompt(settings, PROMPT_KEYS.EXTRACT_PROTOCOL).trim();
}

export function buildStandaloneExtractPrompt(settings, { time, clues, exchangeText }) {
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.EXTRACT_STANDALONE), {
    time: time ? time : '未知',
    clues: formatClues(clues || []),
    exchange: exchangeText || '',
  }).trim();
}

export function insertProtocolIntoPresetChat(chat, protocolText, depth = 0) {
  if (!Array.isArray(chat) || !protocolText) return false;
  const safeDepth = Math.max(0, Math.round(Number(depth) || 0));
  const insertAt = Math.max(0, chat.length - safeDepth);
  chat.splice(insertAt, 0, { role: 'system', content: protocolText });
  return true;
}

function buildStatePrompt(settings, state) {
  if (!settings?.enabled || !settings?.inject?.state) return '';
  const hasTime = Boolean(state?.time);
  const hasClues = Array.isArray(state?.clues) && state.clues.length > 0;
  if (!hasTime && !hasClues) return '';
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.STATE_TEMPLATE), {
    time: hasTime ? state.time : '未知',
    clues: formatClues(state?.clues || []),
  }).trim();
}

export function buildMemoryPrompt(settings, segments, referenceTime = '') {
  if (!settings?.enabled) return '';
  const body = formatMemorySegments(segments, referenceTime);
  if (!body) return '';
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.MEMORY_TEMPLATE), {
    memory: body,
  }).trim();
}

export function buildContextPrompt(settings, state, segments) {
  const memory = buildMemoryPrompt(settings, segments, state?.time || '');
  const stateText = buildStatePrompt(settings, state);
  const text = [memory, stateText].filter(Boolean).join('\n\n');
  return { memory, state: stateText, text };
}

export function buildRollupPrompt(settings, { rangeLabel, mode, itemsText }) {
  const sourceLabel = mode === SUMMARY_MODES.BODY ? '正文' : '摘要';
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.ROLLUP), {
    range: rangeLabel ? `第 ${rangeLabel} 层` : '所选区间',
    sourceLabel,
    items: itemsText || '',
  }).trim();
}
