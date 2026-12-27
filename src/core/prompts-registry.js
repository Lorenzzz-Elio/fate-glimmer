import { PROMPT_KEYS, TAG_NAME } from './constants.js';
import { STORY_TIME_FORMAT } from './time.js';

export const PROMPT_REGISTRY = [
  {
    key: PROMPT_KEYS.EXTRACT_PROTOCOL,
    label: '随正文摘要',
    domId: 'fg-prompt-extract-protocol',
    rows: 10,
    defaultText: [
      '正文结束后在回复末尾输出记忆格式，time与mem必填，其余无变化项省略：',
      `<${TAG_NAME}>`,
      'time:具体时间',
      'clue:伏笔名|一句关键线索|可能走向',
      '-clue:伏笔名 （用于删除回收伏笔）',
      'mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果',
      `</${TAG_NAME}>`,
      '规则：',
      `1.time必须使用 ${STORY_TIME_FORMAT} 格式，禁止模糊表达。`,
      '2.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；同一伏笔有新进展/删除回收时复用原伏笔名重新输出即可更新。',
      '3.mem只写已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。',
    ].join('\n'),
  },
  {
    key: PROMPT_KEYS.EXTRACT_STANDALONE,
    label: '副API摘要',
    domId: 'fg-prompt-extract-standalone',
    rows: 11,
    defaultText: [
      '你是剧情记忆提取员。根据已知状态和本轮对话，只输出一个记忆标签块，不加任何解释：',
      `<${TAG_NAME}>`,
      'time:具体时间',
      'clue:伏笔名|一句关键线索|可能走向',
      '-clue:伏笔名 （用于删除回收伏笔）',
      'mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果',
      `</${TAG_NAME}>`,
      '规则：',
      `1.time必须使用 ${STORY_TIME_FORMAT} 格式，禁止模糊表达；结合已有时间推进。`,
      '2.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；无变化项省略，更新或回收时复用原伏笔名。',
      '3.mem只写已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。',
      '',
      '已有状态：',
      '时间：{{time}}',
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
    key: PROMPT_KEYS.STATE_TEMPLATE,
    label: '状态注入',
    domId: 'fg-prompt-state-template',
    rows: 6,
    defaultText: '[当前状态]\n时间：{{time}}\n伏笔：\n{{clues}}',
  },
  {
    key: PROMPT_KEYS.MEMORY_TEMPLATE,
    label: '记忆注入',
    domId: 'fg-prompt-memory-template',
    rows: 4,
    defaultText: '[前情记忆]\n{{memory}}',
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
