import manifest from '../../manifest.json';
import {
  DEFAULT_BRANCH,
  buildChangelogDelta,
  compareVersions,
  extractExtensionNameFromUrl,
  getRemoteRawUrl,
  normalizeVersion,
  parseGitHubRepo,
} from './logic.js';

const LOCAL_VERSION = normalizeVersion(manifest.version);
const LOCAL_HOME_PAGE = typeof manifest.homePage === 'string' ? manifest.homePage : '';
const EXTENSION_NAME = extractExtensionNameFromUrl(import.meta.url, 'fate-glimmer');

let state = {
  status: 'idle',
  localVersion: LOCAL_VERSION,
  remoteVersion: '',
  changelogText: '',
  error: '',
};
let activeCheck = null;

function setState(status, patch = {}) {
  state = {
    status,
    localVersion: LOCAL_VERSION,
    remoteVersion: '',
    changelogText: '',
    error: '',
    ...patch,
  };
  return state;
}

async function fetchRemote(url, asJson = false) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return asJson ? response.json() : response.text();
}

export function getUpdateState() {
  return state;
}

export function checkForUpdate() {
  if (activeCheck) return activeCheck;

  activeCheck = (async () => {
    setState('checking');
    const repo = parseGitHubRepo(LOCAL_HOME_PAGE);
    if (!repo) return setState('error', { error: '未配置 GitHub 仓库地址' });

    try {
      const remoteManifest = await fetchRemote(
        getRemoteRawUrl({ ...repo, branch: DEFAULT_BRANCH, filePath: 'manifest.json' }),
        true,
      );
      const remoteVersion = normalizeVersion(remoteManifest?.version);
      if (!remoteVersion) throw new Error('远端版本号无效');

      if (compareVersions(remoteVersion, LOCAL_VERSION) <= 0) {
        return setState('up-to-date', { remoteVersion });
      }

      const rawChangelog = await fetchRemote(
        getRemoteRawUrl({ ...repo, branch: DEFAULT_BRANCH, filePath: 'CHANGELOG.md' }),
      ).catch(() => '');

      return setState('update-available', {
        remoteVersion,
        changelogText: buildChangelogDelta(rawChangelog, LOCAL_VERSION, remoteVersion).text,
      });
    } catch (error) {
      return setState('error', { error: error?.message || String(error) });
    }
  })().finally(() => {
    activeCheck = null;
  });

  return activeCheck;
}

export function performExtensionUpdate(host) {
  return host.updateExtension(EXTENSION_NAME);
}
