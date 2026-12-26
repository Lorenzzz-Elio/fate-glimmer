import { EXT_KEY } from '../core/constants.js';
import { normalizeSettings, resetPromptInSettings } from './logic.js';

export function loadSettings(host) {
  const root = host.getExtensionSettings();
  const normalized = normalizeSettings(root?.[EXT_KEY]);
  if (root && typeof root === 'object') {
    root[EXT_KEY] = normalized;
  }
  return normalized;
}

export function saveSettings(host, nextSettings) {
  const normalized = normalizeSettings(nextSettings);
  const root = host.getExtensionSettings();
  if (root && typeof root === 'object') {
    root[EXT_KEY] = normalized;
  }
  host.saveSettings();
  return normalized;
}

export function updateSettings(host, updater) {
  const current = loadSettings(host);
  const draft = structuredClone(current);
  updater(draft);
  return saveSettings(host, draft);
}

export function resetPrompt(host, key) {
  const current = loadSettings(host);
  return saveSettings(host, resetPromptInSettings(current, key));
}
