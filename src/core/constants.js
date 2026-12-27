export const EXT_KEY = 'fateGlimmer';
export const EXT_NAME = '一刻命运粼粼';
export const TAG_NAME = 'fgrec';
export const SCHEMA_VERSION = 1;

export const INJECTION_KEYS = {
  CONTEXT: `${EXT_KEY}_context`,
  PROTOCOL: `${EXT_KEY}_protocol`,
};

export const IN_CHAT_POSITION = 1;
export const SYSTEM_ROLE = 0;
export const TOP_IN_CHAT_DEPTH = 9999;

export const PROTOCOL_TARGETS = {
  CHAT: 'chat',
  PRESET: 'preset',
};

export const SUMMARY_MODES = {
  DIGEST: 'digest',
  BODY: 'body',
};

export const PROMPT_KEYS = {
  EXTRACT_PROTOCOL: 'promptExtractProtocol',
  EXTRACT_STANDALONE: 'promptExtractStandalone',
  ROLLUP: 'promptRollup',
  CHARACTERS_TEMPLATE: 'promptCharactersTemplate',
  STATE_TEMPLATE: 'promptStateTemplate',
  MEMORY_TEMPLATE: 'promptMemoryTemplate',
};

export const DEFAULT_SETTINGS = {
  version: SCHEMA_VERSION,
  enabled: true,
  inject: {
    characters: true,
    state: true,
    protocolTarget: PROTOCOL_TARGETS.CHAT,
    protocolChatDepth: 0,
    protocolPresetDepth: 4,
  },
  visibility: {
    enableKeepRecent: true,
    keepRecentCount: 6,
  },
  summary: {
    autoEnabled: false,
    autoTriggerCount: 60,
    sourceMode: SUMMARY_MODES.DIGEST,
    defaultManualBatch: 40,
    maxTokens: 30000,
  },
  secondaryApi: {
    baseUrl: '',
    apiKey: '',
    model: '',
    useForDigest: false,
    useForRollup: false,
  },
  prompts: {
    [PROMPT_KEYS.EXTRACT_PROTOCOL]: '',
    [PROMPT_KEYS.EXTRACT_STANDALONE]: '',
    [PROMPT_KEYS.ROLLUP]: '',
    [PROMPT_KEYS.CHARACTERS_TEMPLATE]: '',
    [PROMPT_KEYS.STATE_TEMPLATE]: '',
    [PROMPT_KEYS.MEMORY_TEMPLATE]: '',
  },
};
