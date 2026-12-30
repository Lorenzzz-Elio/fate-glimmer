import { PROMPT_KEYS, TAG_NAME } from './constants.js';
import { STORY_TIME_FORMAT } from './time.js';

export const CHAR_EXTRACT_RULE =
  'char仅记录重要角色，首次登场必须输出，生日不确定时可留空；后续仅在外貌发生永久改变时按需输出对应项更新（如char:名|外貌:），已记录角色无变化不输出';

export const PROMPT_REGISTRY = [
  {
    key: PROMPT_KEYS.EXTRACT_PROTOCOL,
    label: '随正文摘要',
    domId: 'fg-prompt-extract-protocol',
    rows: 11,
    defaultText: [
      '[记忆格式]',
      `正文结束后，在回复末尾输出 <${TAG_NAME}> 格式。time、mem每次必填；char、clue为选填，无变化/无更新时省略。`,
      `1.time须具体填写 ${STORY_TIME_FORMAT}，禁止模糊表达`,
      `2.${CHAR_EXTRACT_RULE}`,
      '3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新',
      '4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。',
      '格式：',
      `<${TAG_NAME}>`,
      'time:具体时间',
      'char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD',
      'clue:伏笔名|一句关键线索|可能走向',
      '-clue:伏笔名 （用于删除回收伏笔）',
      'mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果',
      `</${TAG_NAME}>`,
    ].join('\n'),
  },
  {
    key: PROMPT_KEYS.EXTRACT_STANDALONE,
    label: '副API摘要',
    domId: 'fg-prompt-extract-standalone',
    rows: 13,
    defaultText: [
      '你是剧情记忆提取员。根据已知状态和本轮对话，只输出一个记忆标签块，不加任何解释。time、mem每次必填；char、clue为选填，无变化/无更新时省略。',
      `1.time须具体填写 ${STORY_TIME_FORMAT}，禁止模糊表达；结合已有时间推进`,
      `2.${CHAR_EXTRACT_RULE}`,
      '3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新',
      '4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。',
      '格式：',
      `<${TAG_NAME}>`,
      'time:具体时间',
      'char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD',
      'clue:伏笔名|一句关键线索|可能走向',
      '-clue:伏笔名 （用于删除回收伏笔）',
      'mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果',
      `</${TAG_NAME}>`,
      '',
      '已有状态：',
      '时间：{{time}}',
      '已知角色：',
      '{{characters}}',
      '伏笔：',
      '{{clues}}',
      '',
      '本轮对话：',
      '{{exchange}}',
    ].join('\n'),
  },
  {
    key: PROMPT_KEYS.ROLLUP,
    label: '总结要求',
    domId: 'fg-prompt-rollup',
    rows: 9,
    defaultText: [
      '你是长篇剧情压缩整理员。将按时间排列的记录压缩为一段紧凑的阶段总结。',
      '要求：',
      '1. 高比例压缩，剔除寒暄、重复过程与次要描写。',
      '2. 必须保留关键前因后果、重要事件结果、核心互动者及关系变化。',
      '3. 不列遗留伏笔或后续猜测（伏笔已独立追踪）。',
      '4. 使用客观第三人称，直接输出总结正文，不加任何标签或解释。',
      '',
      '待压缩内容（{{range}} · {{sourceLabel}}）：',
      '{{items}}',
    ].join('\n'),
  },
  {
    key: PROMPT_KEYS.CHARACTERS_TEMPLATE,
    label: '角色注入',
    domId: 'fg-prompt-characters-template',
    rows: 4,
    defaultText: '[已知角色]\n{{characters}}',
  },
  {
    key: PROMPT_KEYS.MEMORY_TEMPLATE,
    label: '记忆注入',
    domId: 'fg-prompt-memory-template',
    rows: 4,
    defaultText: '[前情记忆]\n{{memory}}',
  },
  {
    key: PROMPT_KEYS.STATE_TEMPLATE,
    label: '状态注入',
    domId: 'fg-prompt-state-template',
    rows: 6,
    defaultText: '[当前状态]\n时间：{{time}}\n伏笔：\n{{clues}}',
  },
];

const REGISTRY_MAP = new Map(PROMPT_REGISTRY.map(item => [item.key, item]));

export function getEffectivePrompt(settings, key) {
  const def = REGISTRY_MAP.get(key);
  if (!def) return '';
  const custom = settings?.prompts?.[key];
  if (typeof custom === 'string' && custom.trim().length > 0) {
    return custom;
  }
  return def.defaultText;
}
