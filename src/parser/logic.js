import { TAG_NAME } from '../core/constants.js';
import { normalizeStoryTime } from '../core/time.js';

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTagRegex(tagName = TAG_NAME) {
  const safe = escapeRegExp(tagName);
  return new RegExp(`<${safe}\\b[^>]*>((?:(?!<${safe}\\b[^>]*>)[\\s\\S])*?)<\\/${safe}>`, 'gi');
}

export function extractLastRecordBlock(text, tagName = TAG_NAME) {
  if (typeof text !== 'string' || !text) return null;
  const regex = buildTagRegex(tagName);
  let last = null;
  let match;
  while ((match = regex.exec(text)) !== null) {
    last = {
      raw: match[0],
      inner: match[1] || '',
      index: match.index,
      end: match.index + match[0].length,
    };
  }
  return last;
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
  if (key === 'time' || key === 'clue' || key === '-clue' || key === 'mem') {
    return { key, value };
  }
  return null;
}

export function parseRecord(text, tagName = TAG_NAME) {
  const block = extractLastRecordBlock(text, tagName);
  if (!block) {
    return {
      hasRecord: false,
      raw: '',
      time: '',
      clues: [],
      mem: '',
    };
  }

  let time = '';
  let mem = '';
  const rawClues = [];
  let activeField = null;
  let activeClueIndex = -1;

  const lines = block.inner.replace(/\r\n?/g, '\n').split('\n');
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const directive = parseLineDirective(trimmed);
    if (directive) {
      if (directive.key === 'time') {
        time = directive.value.trim();
        activeField = 'time';
        activeClueIndex = -1;
      } else if (directive.key === 'clue') {
        rawClues.push({ type: 'upsert', raw: directive.value.trim() });
        activeField = 'clue';
        activeClueIndex = rawClues.length - 1;
      } else if (directive.key === '-clue') {
        const target = directive.value.trim();
        if (target) {
          rawClues.push({ type: 'remove', raw: target });
        }
        activeField = null;
        activeClueIndex = -1;
      } else if (directive.key === 'mem') {
        mem = directive.value.trim();
        activeField = 'mem';
        activeClueIndex = -1;
      }
      continue;
    }

    // Continuation lines keep multi-line mem or clue intact without losing text.
    if (activeField === 'mem') {
      mem = mem ? `${mem}\n${trimmed}` : trimmed;
    } else if (activeField === 'clue' && activeClueIndex >= 0) {
      rawClues[activeClueIndex].raw += ` ${trimmed}`;
    } else if (activeField === 'time') {
      time = time ? `${time} ${trimmed}` : trimmed;
    }
  }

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
    raw: block.raw,
    time: normalizeStoryTime(time),
    clues,
    mem: mem.trim(),
  };
}
