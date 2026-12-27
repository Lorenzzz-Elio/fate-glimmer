import {
  DEFAULT_SETTINGS,
  PROTOCOL_TARGETS,
  SCHEMA_VERSION,
  SUMMARY_MODES,
} from '../core/constants.js';
import { PROMPT_REGISTRY } from '../core/prompts-registry.js';

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function normalizeMode(value, fallback) {
  return value === SUMMARY_MODES.BODY || value === SUMMARY_MODES.DIGEST ? value : fallback;
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const injectSrc = src.inject && typeof src.inject === 'object' ? src.inject : {};
  const visSrc = src.visibility && typeof src.visibility === 'object' ? src.visibility : {};
  const sumSrc = src.summary && typeof src.summary === 'object' ? src.summary : {};
  const apiSrc = src.secondaryApi && typeof src.secondaryApi === 'object' ? src.secondaryApi : {};
  const promptsSrc = src.prompts && typeof src.prompts === 'object' ? src.prompts : {};

  const validTargets = Object.values(PROTOCOL_TARGETS);
  const prompts = {};
  for (const def of PROMPT_REGISTRY) {
    prompts[def.key] = typeof promptsSrc[def.key] === 'string' ? promptsSrc[def.key] : '';
  }

  return {
    version: SCHEMA_VERSION,
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_SETTINGS.enabled,
    inject: {
      characters: typeof injectSrc.characters === 'boolean'
        ? injectSrc.characters
        : DEFAULT_SETTINGS.inject.characters,
      state: typeof injectSrc.state === 'boolean' ? injectSrc.state : DEFAULT_SETTINGS.inject.state,
      protocolTarget: validTargets.includes(injectSrc.protocolTarget)
        ? injectSrc.protocolTarget
        : DEFAULT_SETTINGS.inject.protocolTarget,
      protocolChatDepth: clampInt(injectSrc.protocolChatDepth, 0, 10000, DEFAULT_SETTINGS.inject.protocolChatDepth),
      protocolPresetDepth: clampInt(injectSrc.protocolPresetDepth, 0, 10000, DEFAULT_SETTINGS.inject.protocolPresetDepth),
    },
    visibility: {
      enableKeepRecent: typeof visSrc.enableKeepRecent === 'boolean'
        ? visSrc.enableKeepRecent
        : DEFAULT_SETTINGS.visibility.enableKeepRecent,
      keepRecentCount: clampInt(visSrc.keepRecentCount, 0, 500, DEFAULT_SETTINGS.visibility.keepRecentCount),
    },
    summary: {
      autoEnabled: typeof sumSrc.autoEnabled === 'boolean'
        ? sumSrc.autoEnabled
        : DEFAULT_SETTINGS.summary.autoEnabled,
      autoTriggerCount: clampInt(sumSrc.autoTriggerCount, 2, 500, DEFAULT_SETTINGS.summary.autoTriggerCount),
      sourceMode: normalizeMode(sumSrc.sourceMode, DEFAULT_SETTINGS.summary.sourceMode),
      defaultManualBatch: clampInt(sumSrc.defaultManualBatch, 1, 500, DEFAULT_SETTINGS.summary.defaultManualBatch),
      maxTokens: clampInt(sumSrc.maxTokens, 100, 64000, DEFAULT_SETTINGS.summary.maxTokens),
    },
    secondaryApi: {
      baseUrl: typeof apiSrc.baseUrl === 'string' ? apiSrc.baseUrl.trim() : DEFAULT_SETTINGS.secondaryApi.baseUrl,
      apiKey: typeof apiSrc.apiKey === 'string' ? apiSrc.apiKey.trim() : DEFAULT_SETTINGS.secondaryApi.apiKey,
      model: typeof apiSrc.model === 'string' ? apiSrc.model.trim() : DEFAULT_SETTINGS.secondaryApi.model,
      useForDigest: typeof apiSrc.useForDigest === 'boolean'
        ? apiSrc.useForDigest
        : DEFAULT_SETTINGS.secondaryApi.useForDigest,
      useForRollup: typeof apiSrc.useForRollup === 'boolean'
        ? apiSrc.useForRollup
        : DEFAULT_SETTINGS.secondaryApi.useForRollup,
    },
    prompts,
  };
}

export function resetPromptInSettings(settings, key) {
  if (!settings?.prompts || !(key in settings.prompts)) return settings;
  return {
    ...settings,
    prompts: {
      ...settings.prompts,
      [key]: '',
    },
  };
}
