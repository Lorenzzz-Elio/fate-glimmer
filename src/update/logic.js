export const DEFAULT_BRANCH = 'main';

export function normalizeVersion(version) {
  if (typeof version !== 'string') return '';
  return version.trim().replace(/^[vV]/, '').trim();
}

export function parseVersionParts(version) {
  const normalized = normalizeVersion(version);
  const match = normalized.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [
    parseInt(match[1] ?? '0', 10),
    parseInt(match[2] ?? '0', 10),
    parseInt(match[3] ?? '0', 10),
  ];
}

export function compareVersions(a, b) {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function parseGitHubRepo(homePage) {
  if (!homePage || typeof homePage !== 'string') return null;
  try {
    const url = new URL(homePage);
    if (url.hostname !== 'github.com') return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/, '') };
  } catch {
    return null;
  }
}

export function getRemoteRawUrl({ owner, repo, branch = DEFAULT_BRANCH, filePath }) {
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}

export function extractExtensionNameFromUrl(moduleUrl, fallback = 'fate-glimmer') {
  if (typeof moduleUrl !== 'string' || !moduleUrl) return fallback;
  const match = moduleUrl.match(/\/third-party\/([^/?#]+)\//);
  return match?.[1] ? decodeURIComponent(match[1]) : fallback;
}

function extractSectionVersion(heading) {
  const text = String(heading || '').trim();
  const match = text.match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return match ? match[1] : '';
}

export function parseChangelogSections(changelogText) {
  const lines = String(changelogText || '').split(/\r?\n/);
  const sections = [];
  let current = null;

  for (const line of lines) {
    const header = line.match(/^##\s+(.+)\s*$/);
    if (header) {
      if (current) sections.push(current);
      current = { version: extractSectionVersion(header[1]), lines: [] };
      continue;
    }
    if (!current) continue;
    current.lines.push(line);
  }

  if (current) sections.push(current);
  return sections.map(section => ({
    version: section.version,
    body: section.lines.join('\n').trim(),
  }));
}

export function buildChangelogDelta(changelogText, localVersion, remoteVersion) {
  const trimmed = String(changelogText || '').trim();
  if (!trimmed) return { mode: 'empty', text: '' };

  const sections = parseChangelogSections(trimmed);
  if (!sections.length) {
    return { mode: 'raw', text: trimmed };
  }

  const local = normalizeVersion(localVersion);
  const remote = normalizeVersion(remoteVersion);
  const newerSections = sections.filter(section => {
    if (!section.version) return false;
    return compareVersions(section.version, local) > 0 &&
      (remote ? compareVersions(section.version, remote) <= 0 : true);
  });

  const deltaText = newerSections
    .map(section => `## ${section.version}\n${section.body}`.trim())
    .filter(Boolean)
    .join('\n\n')
    .trim();

  if (deltaText) {
    return { mode: 'delta', text: deltaText };
  }

  const latest = sections[0];
  return {
    mode: 'latest',
    text: `## ${latest.version}\n${latest.body}`.trim(),
  };
}
