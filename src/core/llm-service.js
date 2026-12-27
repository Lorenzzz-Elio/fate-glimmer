const DEFAULT_TIMEOUT_MS = 90000;
const STATUS_ENDPOINT = '/api/backends/chat-completions/status';
const GENERATE_ENDPOINT = '/api/backends/chat-completions/generate';

export function normalizeBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('请填写副 API 地址');
  }
  const stripped = trimmed
    .replace(/\/chat\/completions\/?$/i, '')
    .replace(/\/models\/?$/i, '')
    .replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(stripped);
  } catch {
    throw new Error('副 API 地址无效');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('副 API 地址必须以 http:// 或 https:// 开头');
  }
  return stripped;
}

function extractMessageText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(part => (typeof part === 'string' ? part : (part?.type === 'text' ? part.text || '' : '')))
      .join('');
  }
  return '';
}

function createLinkedController(callerSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort(callerSignal.reason);

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onAbort, { once: true });
    }
  }

  const timer = timeoutMs > 0
    ? setTimeout(() => {
        timedOut = true;
        controller.abort(new Error('请求超时'));
      }, timeoutMs)
    : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup() {
      if (timer !== null) clearTimeout(timer);
      if (callerSignal) callerSignal.removeEventListener('abort', onAbort);
    },
  };
}

function extractErrorMessage(data, fallback) {
  const raw = data?.error?.message ?? data?.error ?? data?.message;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return fallback;
}

export function createLlmService({ host, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  let mainCallCount = 0;

  function isMainCallActive() {
    return mainCallCount > 0;
  }

  async function postJson(endpoint, body, signal) {
    const linked = createLinkedController(signal, timeoutMs);
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: host.getRequestHeaders(),
        credentials: 'same-origin',
        body: JSON.stringify(body),
        signal: linked.signal,
      });
      const text = await response.text().catch(() => '');
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }
      if (!response.ok) {
        throw new Error(extractErrorMessage(data, text.trim() || `HTTP ${response.status}`));
      }
      if (data?.error) {
        throw new Error(extractErrorMessage(data, '副 API 请求失败'));
      }
      return data;
    } catch (error) {
      if (linked.didTimeout()) {
        throw new Error('副 API 请求超时');
      }
      throw error;
    } finally {
      linked.cleanup();
    }
  }

  async function complete({ messages, maxTokens, signal, useSecondary, settings }) {
    if (!useSecondary) {
      mainCallCount += 1;
      try {
        return await host.generateRaw({
          prompt: messages,
          responseLength: maxTokens,
          trimNames: false,
        });
      } finally {
        mainCallCount -= 1;
      }
    }

    const api = settings?.secondaryApi || {};
    const baseUrl = normalizeBaseUrl(api.baseUrl);
    const model = String(api.model || '').trim();
    if (!model) {
      throw new Error('请填写副 API 模型');
    }
    const apiKey = String(api.apiKey || '').trim();

    const body = {
      chat_completion_source: 'openai',
      reverse_proxy: baseUrl,
      proxy_password: apiKey,
      model,
      messages,
      stream: false,
    };
    if (Number.isFinite(Number(maxTokens)) && Number(maxTokens) > 0) {
      body.max_tokens = Math.round(Number(maxTokens));
    }

    const data = await postJson(GENERATE_ENDPOINT, body, signal);
    return extractMessageText(data);
  }

  async function fetchModels({ baseUrl, apiKey, signal }) {
    const normalized = normalizeBaseUrl(baseUrl);
    const data = await postJson(
      STATUS_ENDPOINT,
      {
        chat_completion_source: 'openai',
        reverse_proxy: normalized,
        proxy_password: String(apiKey || '').trim(),
      },
      signal,
    );
    const rawList = Array.isArray(data?.data) ? data.data : [];
    const seen = new Set();
    const models = [];
    for (const item of rawList) {
      const id = typeof item === 'string' ? item.trim() : String(item?.id || '').trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      models.push(id);
    }
    return models.sort((a, b) => a.localeCompare(b));
  }

  return { complete, fetchModels, isMainCallActive };
}
