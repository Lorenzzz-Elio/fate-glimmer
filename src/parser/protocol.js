import { PROMPT_KEYS, SUMMARY_MODES, TAG_NAME } from '../core/constants.js';
import { CHAR_EXTRACT_RULE, getEffectivePrompt } from '../core/prompts-registry.js';
import { formatRelativeStoryTime } from '../core/relative-time.js';
import { STORY_TIME_FORMAT, computeAge } from '../core/time.js';

function fillTemplate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : '';
  });
}

export function formatCharacters(characters, referenceTime = '') {
  if (!Array.isArray(characters) || characters.length === 0) return '无';
  return characters
    .map(char => {
      const age = computeAge(char.birthday, referenceTime);
      const birthdayPart = char.birthday
        ? (age !== null ? `${char.birthday}(${age}岁)` : char.birthday)
        : '';
      return `- ${[char.name, char.appearance, birthdayPart].filter(Boolean).join('|')}`;
    })
    .join('\n');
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

export function buildStandaloneExtractPrompt(settings, { time, characters, clues, exchangeText }) {
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.EXTRACT_STANDALONE), {
    time: time ? time : '未知',
    characters: formatCharacters(characters || [], time || ''),
    clues: formatClues(clues || []),
    exchange: exchangeText || '',
  }).trim();
}

export function buildBatchExtractPrompt({ targetFloors = [], itemsText = '', characters = [], time = '' }) {
  const floorList = targetFloors.join(', ');
  const lines = [
    '你是剧情记忆批量提取员。按顺序阅读下列对话正文，为指定的每个楼层各输出一个记忆标签块，不加任何解释。',
    '输出格式：',
    `<${TAG_NAME} floor="楼层编号">`,
    'time:具体时间',
    'char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD',
    'clue:伏笔名|一句关键线索|可能走向',
    '-clue:伏笔名 （用于删除回收伏笔）',
    'mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果',
    `</${TAG_NAME}>`,
    '规则：',
    `1.只为下列楼层编号输出，每个编号恰好输出一个 <${TAG_NAME} floor="编号"> 块：${floorList}`,
    `2.time必须使用 ${STORY_TIME_FORMAT} 格式，禁止模糊表达；按楼层顺序自然推进，若文中出现“已知时间”标记，须与其前后衔接保持连续。`,
    `3.${CHAR_EXTRACT_RULE}`,
    '4.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；无变化项省略，更新或回收时复用原伏笔名。',
    '5.mem只写该层已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。',
  ];

  if (Array.isArray(characters) && characters.length > 0) {
    lines.push('', '已知角色：', formatCharacters(characters, time));
  }

  lines.push('', '按顺序的对话正文：', itemsText);
  return lines.join('\n').trim();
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

export function buildCharactersPrompt(settings, characters, referenceTime = '') {
  if (!settings?.enabled || !settings?.inject?.characters) return '';
  if (!Array.isArray(characters) || characters.length === 0) return '';
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.CHARACTERS_TEMPLATE), {
    characters: formatCharacters(characters, referenceTime),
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
  const characters = buildCharactersPrompt(settings, state?.characters, state?.time || '');
  const memory = buildMemoryPrompt(settings, segments, state?.time || '');
  const stateText = buildStatePrompt(settings, state);
  const text = [characters, memory, stateText].filter(Boolean).join('\n\n');
  return { characters, memory, state: stateText, text };
}

export function buildRollupPrompt(settings, { rangeLabel, mode, itemsText }) {
  const sourceLabel = mode === SUMMARY_MODES.BODY ? '正文' : '摘要';
  return fillTemplate(getEffectivePrompt(settings, PROMPT_KEYS.ROLLUP), {
    range: rangeLabel ? `第 ${rangeLabel} 层` : '所选区间',
    sourceLabel,
    items: itemsText || '',
  }).trim();
}
