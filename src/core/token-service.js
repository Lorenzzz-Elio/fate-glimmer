export function createTokenService(countTokensFn) {
  const cache = new Map();
  const MAX_CACHE = 240;

  function prune() {
    if (cache.size <= MAX_CACHE) return;
    const keys = cache.keys();
    const removeCount = cache.size - MAX_CACHE;
    for (let i = 0; i < removeCount; i++) {
      const next = keys.next();
      if (next.done) break;
      cache.delete(next.value);
    }
  }

  async function count(text) {
    const str = String(text ?? '');
    if (!str) return 0;
    if (cache.has(str)) {
      return cache.get(str);
    }
    const value = await countTokensFn(str);
    if (!Number.isFinite(value) || value < 0) {
      return 0;
    }
    const result = Math.round(value);
    cache.set(str, result);
    prune();
    return result;
  }

  async function measureSections(sections) {
    const entries = Object.entries(sections || {});
    const counts = {};
    let total = 0;
    for (const [name, text] of entries) {
      const n = await count(text);
      counts[name] = n;
      total += n;
    }
    return { ...counts, total };
  }

  return { count, measureSections };
}
