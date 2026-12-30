import { TAG_NAME } from '../core/constants.js';
import { normalizeBirthday, normalizeStoryTime, parseBirthdayParts } from '../core/time.js';

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTagRegex(tagName = TAG_NAME) {
  const safe = escapeRegExp(tagName);
  return new RegExp(`<${safe}\\b([^>]*)>((?:(?!<${safe}\\b[^>]*>)[\\s\\S])*?)<\\/${safe}>`, 'gi');
}

function parseFloorAttr(attrs) {
  const match = String(attrs || '').match(/\bfloor\s*=\s*["']?(\d+)["']?/i);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isInteger(num) ? num : null;
}

function extractAllRecordBlocks(text, tagName = TAG_NAME) {
  if (typeof text !== 'string' || !text) return [];
  const regex = buildTagRegex(tagName);
  const blocks = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    blocks.push({
      raw: match[0],
      inner: match[2] || '',
      floor: parseFloorAttr(match[1] || ''),
      index: match.index,
      end: match.index + match[0].length,
    });
  }
  return blocks;
}

export function extractLastRecordBlock(text, tagName = TAG_NAME) {
  const blocks = extractAllRecordBlocks(text, tagName);
  return blocks.length > 0 ? blocks[blocks.length - 1] : null;
}

export function stripRecordBlocks(text, tagName = TAG_NAME) {
  if (typeof text !== 'string' || !text) return text ?? '';
  const regex = buildTagRegex(tagName);
  if (!regex.test(text)) return text;
  regex.lastIndex = 0;
  return text
    .replace(regex, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function upsertRecordBlock(text, rawRecord, tagName = TAG_NAME) {
  const cleanRecord = String(rawRecord || '').trim();
  const base = stripRecordBlocks(typeof text === 'string' ? text : '', tagName).trimEnd();
  if (!cleanRecord) return base;
  return base ? `${base}\n\n${cleanRecord}` : cleanRecord;
}

function patchRecordInner(inner, { mem, time }) {
  const hasTimeUpdate = time !== undefined;
  const hasMemUpdate = mem !== undefined;
  const nextTime = hasTimeUpdate ? normalizeStoryTime(time) : '';
  const nextMem = hasMemUpdate ? String(mem ?? '').trim() : '';

  const keptLines = [];
  let activeField = null;
  const lines = String(inner || '').replace(/\r\n?/g, '\n').split('\n');

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const directive = parseLineDirective(trimmed);
    if (directive) {
      activeField = directive.key === '-clue' ? null : directive.key;
      if (directive.key === 'time' && hasTimeUpdate) continue;
      if (directive.key === 'mem' && hasMemUpdate) continue;
      keptLines.push(trimmed);
      continue;
    }

    if (activeField === 'time' && hasTimeUpdate) continue;
    if (activeField === 'mem' && hasMemUpdate) continue;
    keptLines.push(trimmed);
  }

  const output = [];
  if (hasTimeUpdate && nextTime) {
    output.push(`time:${nextTime}`);
  }
  output.push(...keptLines);
  if (hasMemUpdate && nextMem) {
    output.push(`mem:${nextMem}`);
  }
  return output.join('\n');
}

function removeSliceCleanly(text, start, end) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  if (!before.trim()) return after.replace(/^\s+/, '');
  if (!after.trim()) return before.trimEnd();
  return `${before.trimEnd()}\n\n${after.replace(/^\s+/, '')}`;
}

export function patchRecordBlock(text, patch = {}, tagName = TAG_NAME, options = {}) {
  const source = typeof text === 'string' ? text : '';
  const { targetRaw = undefined } = options;

  let block = null;
  if (targetRaw !== undefined) {
    if (typeof targetRaw === 'string' && targetRaw) {
      const blocks = extractAllRecordBlocks(source, tagName);
      for (let i = blocks.length - 1; i >= 0; i--) {
        if (blocks[i].raw === targetRaw) {
          block = blocks[i];
          break;
        }
      }
      if (!block && blocks.length > 0) {
        block = blocks[blocks.length - 1];
      }
    }
  } else {
    block = extractLastRecordBlock(source, tagName);
  }

  const nextInner = patchRecordInner(block ? block.inner : '', patch);
  if (!nextInner) {
    return block ? removeSliceCleanly(source, block.index, block.end) : source;
  }

  if (block) {
    const openEnd = block.raw.indexOf('>');
    const openTag = openEnd >= 0 ? block.raw.slice(0, openEnd + 1) : `<${tagName}>`;
    const replacement = `${openTag}\n${nextInner}\n</${tagName}>`;
    return `${source.slice(0, block.index)}${replacement}${source.slice(block.end)}`;
  }

  const appended = `<${tagName}>\n${nextInner}\n</${tagName}>`;
  const base = source.trimEnd();
  return base ? `${base}\n\n${appended}` : appended;
}

const EMPTY_FIELD_RE = /^(?:无|未知|不详|暂无|略|-+|—+|none|null|n\/a)$/i;
const CHAR_APPEARANCE_KEY_RE = /^外貌\s*[:：=]\s*(.*)$/;
const CHAR_BIRTHDAY_KEY_RE = /^生日\s*[:：=]\s*(.*)$/;

function splitCharParts(raw) {
  const parts = String(raw || '')
    .split(/[|｜]/)
    .map(part => part.trim());
  const name = parts[0] || '';
  if (!name) return null;

  let appearance = '';
  let birthday = '';

  for (const seg of parts.slice(1)) {
    if (!seg || EMPTY_FIELD_RE.test(seg)) continue;

    const appMatch = seg.match(CHAR_APPEARANCE_KEY_RE);
    if (appMatch) {
      const val = appMatch[1].trim();
      if (val && !EMPTY_FIELD_RE.test(val)) {
        appearance = appearance ? `${appearance}｜${val}` : val;
      }
      continue;
    }

    const birthMatch = seg.match(CHAR_BIRTHDAY_KEY_RE);
    if (birthMatch) {
      const val = birthMatch[1].trim();
      if (val && !EMPTY_FIELD_RE.test(val)) {
        birthday = normalizeBirthday(val);
      }
      continue;
    }

    if (parseBirthdayParts(seg)) {
      birthday = normalizeBirthday(seg);
      continue;
    }

    appearance = appearance ? `${appearance}｜${seg}` : seg;
  }

  return { name, appearance, birthday };
}

function splitClueParts(raw) {
  const parts = String(raw || '')
    .split(/[|｜]/)
    .map(part => part.trim());
  const name = parts[0] || '';
  if (!name) return null;
  return {
    op: 'upsert',
    name,
    detail: parts[1] || '',
    direction: parts.slice(2).join('｜').trim(),
  };
}

function parseLineDirective(line) {
  const match = line.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!match) return null;
  const key = match[1].replace(/\s+/g, '').toLowerCase();
  const value = match[2] ?? '';
  if (key === 'time' || key === 'char' || key === 'clue' || key === '-clue' || key === 'mem') {
    return { key, value };
  }
  return null;
}

function parseRecordInner(inner, raw) {
  let time = '';
  let mem = '';
  const rawChars = [];
  const rawClues = [];
  let activeField = null;

  const lines = String(inner || '').replace(/\r\n?/g, '\n').split('\n');
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const directive = parseLineDirective(trimmed);
    if (directive) {
      if (directive.key === 'time') {
        time = directive.value.trim();
        activeField = 'time';
      } else if (directive.key === 'char') {
        rawChars.push(directive.value.trim());
        activeField = 'char';
      } else if (directive.key === 'clue') {
        rawClues.push({ type: 'upsert', raw: directive.value.trim() });
        activeField = 'clue';
      } else if (directive.key === '-clue') {
        const target = directive.value.trim();
        if (target) {
          rawClues.push({ type: 'remove', raw: target });
        }
        activeField = null;
      } else if (directive.key === 'mem') {
        mem = directive.value.trim();
        activeField = 'mem';
      }
      continue;
    }

    // Continuation lines keep multi-line mem, char, or clue intact without losing text.
    if (activeField === 'mem') {
      mem = mem ? `${mem}\n${trimmed}` : trimmed;
    } else if (activeField === 'char' && rawChars.length > 0) {
      rawChars[rawChars.length - 1] += ` ${trimmed}`;
    } else if (activeField === 'clue' && rawClues.length > 0) {
      rawClues[rawClues.length - 1].raw += ` ${trimmed}`;
    } else if (activeField === 'time') {
      time = time ? `${time} ${trimmed}` : trimmed;
    }
  }

  const chars = rawChars.map(splitCharParts).filter(Boolean);

  const clues = [];
  for (const entry of rawClues) {
    if (entry.type === 'remove') {
      const name = entry.raw.split(/[|｜]/)[0].trim();
      if (name) {
        clues.push({ op: 'remove', name, detail: '', direction: '' });
      }
      continue;
    }
    const parsed = splitClueParts(entry.raw);
    if (parsed) {
      clues.push(parsed);
    }
  }

  return {
    hasRecord: true,
    raw,
    time: normalizeStoryTime(time),
    chars,
    clues,
    mem: mem.trim(),
  };
}

export function parseRecord(text, tagName = TAG_NAME) {
  const block = extractLastRecordBlock(text, tagName);
  if (!block) {
    return {
      hasRecord: false,
      raw: '',
      time: '',
      chars: [],
      clues: [],
      mem: '',
    };
  }
  return parseRecordInner(block.inner, block.raw);
}

export function parseBatchRecords(text, tagName = TAG_NAME) {
  return extractAllRecordBlocks(text, tagName).map(block => {
    const normalizedRaw = `<${tagName}>${block.inner}</${tagName}>`;
    return {
      floor: block.floor,
      ...parseRecordInner(block.inner, normalizedRaw),
    };
  });
}
