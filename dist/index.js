import { getRequestHeaders as nt, updateMessageBlock as Ft } from "/script.js";
import { hideChatMessageRange as Gt } from "/scripts/chats.js";
import { extensionTypes as rt } from "/scripts/extensions.js";
import { regex_placement as ot, getRegexedString as Kt } from "/scripts/extensions/regex/engine.js";
import { PromptManager as zt } from "/scripts/PromptManager.js";
import { getContext as Yt } from "/scripts/st-context.js";
const j = "fateGlimmer", Le = "一刻命运粼粼", U = "fgrec", St = 1, Ce = {
  CONTEXT: `${j}_context`,
  PROTOCOL: `${j}_protocol`
}, it = 1, st = 0, Xt = 9999, Q = {
  CHAT: "chat",
  PRESET: "preset"
}, z = {
  DIGEST: "digest",
  BODY: "body"
}, X = {
  EXTRACT_PROTOCOL: "promptExtractProtocol",
  EXTRACT_STANDALONE: "promptExtractStandalone",
  ROLLUP: "promptRollup",
  STATE_TEMPLATE: "promptStateTemplate",
  MEMORY_TEMPLATE: "promptMemoryTemplate"
}, G = {
  enabled: !0,
  inject: {
    state: !0,
    protocolTarget: Q.CHAT,
    protocolChatDepth: 0,
    protocolPresetDepth: 4
  },
  visibility: {
    enableKeepRecent: !0,
    keepRecentCount: 6
  },
  summary: {
    autoEnabled: !1,
    autoTriggerCount: 60,
    sourceMode: z.DIGEST,
    defaultManualBatch: 40,
    maxTokens: 1200
  },
  secondaryApi: {
    baseUrl: "",
    apiKey: "",
    model: "",
    useForDigest: !1,
    useForRollup: !1
  }
}, Zt = 9e4, Wt = "/api/backends/chat-completions/status", Jt = "/api/backends/chat-completions/generate";
function at(e) {
  const t = String(e || "").trim();
  if (!t)
    throw new Error("请填写副 API 地址");
  const n = t.replace(/\/chat\/completions\/?$/i, "").replace(/\/models\/?$/i, "").replace(/\/+$/, "");
  let r;
  try {
    r = new URL(n);
  } catch {
    throw new Error("副 API 地址无效");
  }
  if (r.protocol !== "http:" && r.protocol !== "https:")
    throw new Error("副 API 地址必须以 http:// 或 https:// 开头");
  return n;
}
function Qt(e) {
  var n, r, o;
  const t = (o = (r = (n = e == null ? void 0 : e.choices) == null ? void 0 : n[0]) == null ? void 0 : r.message) == null ? void 0 : o.content;
  return typeof t == "string" ? t : Array.isArray(t) ? t.map((i) => typeof i == "string" ? i : (i == null ? void 0 : i.type) === "text" && i.text || "").join("") : "";
}
function en(e, t) {
  const n = new AbortController();
  let r = !1;
  const o = () => n.abort(e.reason);
  e && (e.aborted ? n.abort(e.reason) : e.addEventListener("abort", o, { once: !0 }));
  const i = t > 0 ? setTimeout(() => {
    r = !0, n.abort(new Error("请求超时"));
  }, t) : null;
  return {
    signal: n.signal,
    didTimeout: () => r,
    cleanup() {
      i !== null && clearTimeout(i), e && e.removeEventListener("abort", o);
    }
  };
}
function lt(e, t) {
  var r;
  const n = ((r = e == null ? void 0 : e.error) == null ? void 0 : r.message) ?? (e == null ? void 0 : e.error) ?? (e == null ? void 0 : e.message);
  return typeof n == "string" && n.trim() ? n.trim() : t;
}
function tn({ host: e, fetchImpl: t = globalThis.fetch, timeoutMs: n = Zt }) {
  let r = 0;
  function o() {
    return r > 0;
  }
  async function i(u, l, c) {
    const d = en(c, n);
    try {
      const f = await t(u, {
        method: "POST",
        headers: e.getRequestHeaders(),
        credentials: "same-origin",
        body: JSON.stringify(l),
        signal: d.signal
      }), m = await f.text().catch(() => "");
      let y = null;
      if (m)
        try {
          y = JSON.parse(m);
        } catch {
          y = null;
        }
      if (!f.ok)
        throw new Error(lt(y, m.trim() || `HTTP ${f.status}`));
      if (y != null && y.error)
        throw new Error(lt(y, "副 API 请求失败"));
      return y;
    } catch (f) {
      throw d.didTimeout() ? new Error("副 API 请求超时") : f;
    } finally {
      d.cleanup();
    }
  }
  async function s({ messages: u, maxTokens: l, signal: c, useSecondary: d, settings: f }) {
    if (!d) {
      r += 1;
      try {
        return await e.generateRaw({
          prompt: u,
          responseLength: l,
          trimNames: !1
        });
      } finally {
        r -= 1;
      }
    }
    const m = (f == null ? void 0 : f.secondaryApi) || {}, y = at(m.baseUrl), x = String(m.model || "").trim();
    if (!x)
      throw new Error("请填写副 API 模型");
    const v = String(m.apiKey || "").trim(), w = {
      chat_completion_source: "openai",
      reverse_proxy: y,
      proxy_password: v,
      model: x,
      messages: u,
      stream: !1
    };
    Number.isFinite(Number(l)) && Number(l) > 0 && (w.max_tokens = Math.round(Number(l)));
    const T = await i(Jt, w, c);
    return Qt(T);
  }
  async function a({ baseUrl: u, apiKey: l, signal: c }) {
    const d = at(u), f = await i(
      Wt,
      {
        chat_completion_source: "openai",
        reverse_proxy: d,
        proxy_password: String(l || "").trim()
      },
      c
    ), m = Array.isArray(f == null ? void 0 : f.data) ? f.data : [], y = /* @__PURE__ */ new Set(), x = [];
    for (const v of m) {
      const w = typeof v == "string" ? v.trim() : String((v == null ? void 0 : v.id) || "").trim();
      !w || y.has(w) || (y.add(w), x.push(w));
    }
    return x.sort((v, w) => v.localeCompare(w));
  }
  return { complete: s, fetchModels: a, isMainCallActive: o };
}
function nn(e) {
  const t = /* @__PURE__ */ new Map(), n = 240;
  function r() {
    if (t.size <= n) return;
    const s = t.keys(), a = t.size - n;
    for (let u = 0; u < a; u++) {
      const l = s.next();
      if (l.done) break;
      t.delete(l.value);
    }
  }
  async function o(s) {
    const a = String(s ?? "");
    if (!a) return 0;
    if (t.has(a))
      return t.get(a);
    const u = await e(a);
    if (!Number.isFinite(u) || u < 0)
      return 0;
    const l = Math.round(u);
    return t.set(a, l), r(), l;
  }
  async function i(s) {
    const a = Object.entries(s || {}), u = {};
    let l = 0;
    for (const [c, d] of a) {
      const f = await o(d);
      u[c] = f, l += f;
    }
    return { ...u, total: l };
  }
  return { count: o, measureSections: i };
}
const Ie = "YYYY-MM-DD HH:mm", rn = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/;
function ye(e, t) {
  return String(e).padStart(t, "0");
}
function Pe(e) {
  const t = String(e ?? "").trim();
  if (!t) return null;
  const n = t.match(rn);
  if (!n) return null;
  const r = Number(n[1]), o = Number(n[2]), i = Number(n[3]), s = n[4] !== void 0 ? Number(n[4]) : 0, a = n[5] ?? n[6], u = a !== void 0 ? Number(a) : 0;
  if (!Number.isInteger(r) || r < 0 || o < 1 || o > 12 || i < 1 || i > 31 || s < 0 || s > 23 || u < 0 || u > 59)
    return null;
  const l = /* @__PURE__ */ new Date(0);
  return l.setUTCFullYear(r, o - 1, i), l.getUTCFullYear() !== r || l.getUTCMonth() !== o - 1 || l.getUTCDate() !== i ? null : { year: r, month: o, day: i, hour: s, minute: u };
}
function Ee(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = Pe(t);
  return n ? `${ye(n.year, 4)}-${ye(n.month, 2)}-${ye(n.day, 2)} ${ye(n.hour, 2)}:${ye(n.minute, 2)}` : t;
}
const ce = [
  {
    key: X.EXTRACT_PROTOCOL,
    label: "随正文摘要",
    domId: "fg-prompt-extract-protocol",
    rows: 10,
    defaultText: [
      "正文结束后在回复末尾输出记忆格式，time与mem必填，其余无变化项省略：",
      `<${U}>`,
      "time:具体时间",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${U}>`,
      "规则：",
      `1.time必须使用 ${Ie} 格式，禁止模糊表达。`,
      "2.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；同一伏笔有新进展/删除回收时复用原伏笔名重新输出即可更新。",
      "3.mem只写已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。"
    ].join(`
`)
  },
  {
    key: X.EXTRACT_STANDALONE,
    label: "副API摘要",
    domId: "fg-prompt-extract-standalone",
    rows: 11,
    defaultText: [
      "你是剧情记忆提取员。根据已知状态和本轮对话，只输出一个记忆标签块，不加任何解释：",
      `<${U}>`,
      "time:具体时间",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${U}>`,
      "规则：",
      `1.time必须使用 ${Ie} 格式，禁止模糊表达；结合已有时间推进。`,
      "2.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；无变化项省略，更新或回收时复用原伏笔名。",
      "3.mem只写已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。",
      "",
      "已有状态：",
      "时间：{{time}}",
      "伏笔：",
      "{{clues}}",
      "",
      "本轮对话：",
      "{{exchange}}"
    ].join(`
`)
  },
  {
    key: X.ROLLUP,
    label: "总结要求",
    domId: "fg-prompt-rollup",
    rows: 9,
    defaultText: [
      "你是长篇剧情压缩整理员。将按时间排列的记录压缩为一段紧凑的阶段总结。",
      "要求：",
      "1. 高比例压缩，剔除寒暄、重复过程与次要描写。",
      "2. 必须保留关键前因后果、重要事件结果、核心互动者及关系变化。",
      "3. 不列遗留伏笔或后续猜测（伏笔已独立追踪）。",
      "4. 使用客观第三人称，直接输出总结正文，不加任何标签或解释。",
      "",
      "待压缩内容（{{range}} · {{sourceLabel}}）：",
      "{{items}}"
    ].join(`
`)
  },
  {
    key: X.STATE_TEMPLATE,
    label: "状态注入",
    domId: "fg-prompt-state-template",
    rows: 6,
    defaultText: `[当前状态]
时间：{{time}}
伏笔：
{{clues}}`
  },
  {
    key: X.MEMORY_TEMPLATE,
    label: "记忆注入",
    domId: "fg-prompt-memory-template",
    rows: 4,
    defaultText: `[前情记忆]
{{memory}}`
  }
], on = new Map(ce.map((e) => [e.key, e]));
function ke(e, t) {
  var o;
  const n = on.get(t);
  if (!n) return "";
  const r = (o = e == null ? void 0 : e.prompts) == null ? void 0 : o[t];
  return typeof r == "string" && r.trim().length > 0 ? r : n.defaultText;
}
const sn = 864e5, At = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
function ct(e) {
  return String(e).padStart(2, "0");
}
function Ne({ year: e, month: t, day: n }) {
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.setUTCHours(0, 0, 0, 0), Math.round(r.getTime() / sn);
}
function an(e, t) {
  let n = (t.year - e.year) * 12 + (t.month - e.month), r;
  if (t.day < e.day) {
    n -= 1;
    const o = /* @__PURE__ */ new Date(0), i = new Date(Date.UTC(t.year, t.month - 1, 0)).getUTCDate();
    o.setUTCFullYear(t.year, t.month - 2, Math.min(e.day, i)), r = Ne(t) - Ne({
      year: o.getUTCFullYear(),
      month: o.getUTCMonth() + 1,
      day: o.getUTCDate()
    });
  } else
    r = t.day - e.day;
  return r >= 15 && (n += 1), n;
}
function ln(e, t) {
  let n = t.year - e.year;
  return (t.month < e.month || t.month === e.month && t.day < e.day) && (n -= 1), Math.max(1, n);
}
function cn(e) {
  return e <= 11 ? `${At[e]}年前` : `${e}年前`;
}
function un(e, t) {
  const n = String(e ?? "").trim();
  if (!n) return "";
  const r = Pe(n), o = Pe(t);
  if (!r || !o) return n;
  const i = Ne(o) - Ne(r);
  if (i < 0) return n;
  if (i === 0)
    return `今天 ${ct(r.hour)}:${ct(r.minute)}`;
  if (i === 1) return "昨天";
  if (i === 2) return "前天";
  if (i <= 5) return "几天前";
  if (i <= 11) return "一周前";
  if (i <= 20) return "半月前";
  if (i < 30) return "一个月前";
  if (i < 365) {
    const s = an(r, o);
    return s <= 1 ? "一个月前" : s === 6 ? "半年前" : s >= 12 ? "一年前" : `${At[s]}个月前`;
  }
  return cn(ln(r, o));
}
function Ue(e, t = {}) {
  return String(e || "").replace(/\{\{(\w+)\}\}/g, (n, r) => t[r] !== void 0 && t[r] !== null ? String(t[r]) : "");
}
function Mt(e) {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((t) => {
    const n = [t.name];
    return t.detail && n.push(t.detail), t.direction && n.push(`走向：${t.direction}`), `- ${n.join("｜")}`;
  }).join(`
`);
}
function dn(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "" : e.map((n) => {
    if (n.kind === "rollup")
      return `${n.floorRangeLabel ? `[第${n.floorRangeLabel}层]` : "[阶段总结]"}
${n.text}`;
    const r = n.time ? un(n.time, t) : "";
    return `${r ? `[${r}] ` : ""}${n.text}`;
  }).join(`

`);
}
function ut(e) {
  var t;
  return !(e != null && e.enabled) || (t = e == null ? void 0 : e.secondaryApi) != null && t.useForDigest ? "" : ke(e, X.EXTRACT_PROTOCOL).trim();
}
function fn(e, { time: t, clues: n, exchangeText: r }) {
  return Ue(ke(e, X.EXTRACT_STANDALONE), {
    time: t || "未知",
    clues: Mt(n || []),
    exchange: r || ""
  }).trim();
}
function pn(e, t, n = 0) {
  if (!Array.isArray(e) || !t) return !1;
  const r = Math.max(0, Math.round(Number(n) || 0)), o = Math.max(0, e.length - r);
  return e.splice(o, 0, { role: "system", content: t }), !0;
}
function mn(e, t) {
  var o;
  if (!(e != null && e.enabled) || !((o = e == null ? void 0 : e.inject) != null && o.state)) return "";
  const n = !!(t != null && t.time), r = Array.isArray(t == null ? void 0 : t.clues) && t.clues.length > 0;
  return !n && !r ? "" : Ue(ke(e, X.STATE_TEMPLATE), {
    time: n ? t.time : "未知",
    clues: Mt((t == null ? void 0 : t.clues) || [])
  }).trim();
}
function gn(e, t, n = "") {
  if (!(e != null && e.enabled)) return "";
  const r = dn(t, n);
  return r ? Ue(ke(e, X.MEMORY_TEMPLATE), {
    memory: r
  }).trim() : "";
}
function yn(e, t, n) {
  const r = gn(e, n, (t == null ? void 0 : t.time) || ""), o = mn(e, t), i = [r, o].filter(Boolean).join(`

`);
  return { memory: r, state: o, text: i };
}
function hn(e, { rangeLabel: t, mode: n, itemsText: r }) {
  const o = n === z.BODY ? "正文" : "摘要";
  return Ue(ke(e, X.ROLLUP), {
    range: t ? `第 ${t} 层` : "所选区间",
    sourceLabel: o,
    items: r || ""
  }).trim();
}
function ae(e, t, n, r) {
  const o = Number(e);
  return Number.isFinite(o) ? Math.min(n, Math.max(t, Math.round(o))) : r;
}
function bn(e, t) {
  return e === z.BODY || e === z.DIGEST ? e : t;
}
function Ct(e) {
  const t = e && typeof e == "object" ? e : {}, n = t.inject && typeof t.inject == "object" ? t.inject : {}, r = t.visibility && typeof t.visibility == "object" ? t.visibility : {}, o = t.summary && typeof t.summary == "object" ? t.summary : {}, i = t.secondaryApi && typeof t.secondaryApi == "object" ? t.secondaryApi : {}, s = t.prompts && typeof t.prompts == "object" ? t.prompts : {}, a = Object.values(Q), u = {};
  for (const l of ce)
    u[l.key] = typeof s[l.key] == "string" ? s[l.key] : "";
  return {
    version: St,
    enabled: typeof t.enabled == "boolean" ? t.enabled : G.enabled,
    inject: {
      state: typeof n.state == "boolean" ? n.state : G.inject.state,
      protocolTarget: a.includes(n.protocolTarget) ? n.protocolTarget : G.inject.protocolTarget,
      protocolChatDepth: ae(n.protocolChatDepth, 0, 1e4, G.inject.protocolChatDepth),
      protocolPresetDepth: ae(n.protocolPresetDepth, 0, 1e4, G.inject.protocolPresetDepth)
    },
    visibility: {
      enableKeepRecent: typeof r.enableKeepRecent == "boolean" ? r.enableKeepRecent : G.visibility.enableKeepRecent,
      keepRecentCount: ae(r.keepRecentCount, 0, 500, G.visibility.keepRecentCount)
    },
    summary: {
      autoEnabled: typeof o.autoEnabled == "boolean" ? o.autoEnabled : G.summary.autoEnabled,
      autoTriggerCount: ae(o.autoTriggerCount, 2, 500, G.summary.autoTriggerCount),
      sourceMode: bn(o.sourceMode, G.summary.sourceMode),
      defaultManualBatch: ae(o.defaultManualBatch, 1, 500, G.summary.defaultManualBatch),
      maxTokens: ae(o.maxTokens, 100, 16e3, G.summary.maxTokens)
    },
    secondaryApi: {
      baseUrl: typeof i.baseUrl == "string" ? i.baseUrl.trim() : G.secondaryApi.baseUrl,
      apiKey: typeof i.apiKey == "string" ? i.apiKey.trim() : G.secondaryApi.apiKey,
      model: typeof i.model == "string" ? i.model.trim() : G.secondaryApi.model,
      useForDigest: typeof i.useForDigest == "boolean" ? i.useForDigest : G.secondaryApi.useForDigest,
      useForRollup: typeof i.useForRollup == "boolean" ? i.useForRollup : G.secondaryApi.useForRollup
    },
    prompts: u
  };
}
function vn(e, t) {
  return !(e != null && e.prompts) || !(t in e.prompts) ? e : {
    ...e,
    prompts: {
      ...e.prompts,
      [t]: ""
    }
  };
}
function ue(e) {
  const t = e.getExtensionSettings(), n = Ct(t == null ? void 0 : t[j]);
  return t && typeof t == "object" && (t[j] = n), n;
}
function Rt(e, t) {
  const n = Ct(t), r = e.getExtensionSettings();
  return r && typeof r == "object" && (r[j] = n), e.saveSettings(), n;
}
function $n(e, t) {
  const n = ue(e), r = structuredClone(n);
  return t(r), Rt(e, r);
}
function wn(e, t) {
  const n = ue(e);
  return Rt(e, vn(n, t));
}
function xn(e) {
  return String(e).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Lt(e = U) {
  const t = xn(e);
  return new RegExp(`<${t}\\b[^>]*>((?:(?!<${t}\\b[^>]*>)[\\s\\S])*?)<\\/${t}>`, "gi");
}
function It(e, t = U) {
  if (typeof e != "string" || !e) return null;
  const n = Lt(t);
  let r = null, o;
  for (; (o = n.exec(e)) !== null; )
    r = {
      raw: o[0],
      inner: o[1] || "",
      index: o.index,
      end: o.index + o[0].length
    };
  return r;
}
function je(e, t = U) {
  if (typeof e != "string" || !e) return e ?? "";
  const n = Lt(t);
  return n.test(e) ? (n.lastIndex = 0, e.replace(n, "").replace(/\n{3,}/g, `

`).trim()) : e;
}
function Tn(e, t, n = U) {
  const r = String(t || "").trim(), o = je(typeof e == "string" ? e : "", n).trimEnd();
  return r ? o ? `${o}

${r}` : r : o;
}
function En(e) {
  const t = String(e || "").split(/[|｜]/).map((r) => r.trim()), n = t[0] || "";
  return n ? {
    op: "upsert",
    name: n,
    detail: t[1] || "",
    direction: t.slice(2).join("｜").trim()
  } : null;
}
function kn(e) {
  const t = e.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!t) return null;
  const n = t[1].replace(/\s+/g, "").toLowerCase(), r = t[2] ?? "";
  return n === "time" || n === "clue" || n === "-clue" || n === "mem" ? { key: n, value: r } : null;
}
function Je(e, t = U) {
  const n = It(e, t);
  if (!n)
    return {
      hasRecord: !1,
      raw: "",
      time: "",
      clues: [],
      mem: ""
    };
  let r = "", o = "";
  const i = [];
  let s = null, a = -1;
  const u = n.inner.replace(/\r\n?/g, `
`).split(`
`);
  for (const c of u) {
    const d = c.trim();
    if (!d) continue;
    const f = kn(d);
    if (f) {
      if (f.key === "time")
        r = f.value.trim(), s = "time", a = -1;
      else if (f.key === "clue")
        i.push({ type: "upsert", raw: f.value.trim() }), s = "clue", a = i.length - 1;
      else if (f.key === "-clue") {
        const m = f.value.trim();
        m && i.push({ type: "remove", raw: m }), s = null, a = -1;
      } else f.key === "mem" && (o = f.value.trim(), s = "mem", a = -1);
      continue;
    }
    s === "mem" ? o = o ? `${o}
${d}` : d : s === "clue" && a >= 0 ? i[a].raw += ` ${d}` : s === "time" && (r = r ? `${r} ${d}` : d);
  }
  const l = [];
  for (const c of i) {
    if (c.type === "remove") {
      const f = c.raw.split(/[|｜]/)[0].trim();
      f && l.push({ op: "remove", name: f, detail: "", direction: "" });
      continue;
    }
    const d = En(c.raw);
    d && l.push(d);
  }
  return {
    hasRecord: !0,
    raw: n.raw,
    time: Ee(r),
    clues: l,
    mem: o.trim()
  };
}
function Y(e, t = j) {
  var n, r;
  return ((r = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[t]) == null ? void 0 : r.uid) || "";
}
function te(e) {
  return String(Number.isInteger(e == null ? void 0 : e.swipe_id) && e.swipe_id >= 0 ? e.swipe_id : 0);
}
function Sn(e) {
  const t = String((e == null ? void 0 : e.name) || "").trim();
  if (!t) return null;
  const n = (e == null ? void 0 : e.op) === "remove" ? "remove" : "upsert";
  return {
    op: n,
    name: t,
    detail: n === "remove" ? "" : String((e == null ? void 0 : e.detail) || "").trim(),
    direction: n === "remove" ? "" : String((e == null ? void 0 : e.direction) || "").trim()
  };
}
function qe(e) {
  if (!e || typeof e != "object") return null;
  const t = Array.isArray(e.clues) ? e.clues.map(Sn).filter(Boolean) : [];
  return {
    time: Ee(e.time),
    clues: t,
    mem: String(e.mem || "").trim(),
    raw: String(e.raw || ""),
    hasRecord: !!e.hasRecord,
    memEdited: !!e.memEdited,
    timeEdited: !!e.timeEdited,
    sourceHash: String(e.sourceHash || ""),
    updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : 0
  };
}
function de(e) {
  const t = String(e || "");
  let n = 2166136261;
  for (let r = 0; r < t.length; r++)
    n ^= t.charCodeAt(r), n = Math.imul(n, 16777619);
  return `${t.length}:${(n >>> 0).toString(36)}`;
}
function An(e, t = null, n = U, r = void 0) {
  const o = typeof (e == null ? void 0 : e.mes) == "string" ? e.mes : "", i = de(o), a = Je(typeof r == "string" ? r : o, n), u = (t == null ? void 0 : t.sourceHash) === i, l = !!(t != null && t.memEdited && u), c = !!(t != null && t.timeEdited && u);
  return {
    time: c ? t.time : a.time,
    clues: a.clues,
    mem: l ? t.mem : a.mem,
    raw: a.raw,
    hasRecord: a.hasRecord,
    memEdited: l,
    timeEdited: c,
    sourceHash: i,
    updatedAt: Date.now()
  };
}
function ne(e, t) {
  var o;
  const n = (o = e == null ? void 0 : e.extra) == null ? void 0 : o[t];
  if (!n || !n.swipes || typeof n.swipes != "object") return null;
  const r = n.swipes[te(e)];
  return qe(r);
}
function Pt(e, t = null, n = j, r = {}) {
  var l, c;
  let o = "";
  const i = /* @__PURE__ */ new Map(), s = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), a = Array.isArray(e) ? e : [], u = Math.max(0, a.length - s);
  for (let d = 0; d < u; d++) {
    const f = a[d];
    if (f && !f.is_user) {
      const m = ne(f, n);
      if (m) {
        m.time && (o = m.time);
        const y = Y(f, n);
        for (const x of m.clues) {
          const v = x.name.trim();
          v && (x.op === "remove" ? i.delete(v) : i.set(v, {
            name: v,
            detail: x.detail,
            direction: x.direction,
            // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
            updatedFloor: d,
            updatedUid: y
          }));
        }
      }
    }
  }
  if (t && typeof t == "object") {
    typeof t.timeOverride == "string" && t.timeOverride.trim().length > 0 && (o = Ee(t.timeOverride));
    const d = t.clueOverrides;
    if (d && typeof d == "object")
      for (const [f, m] of Object.entries(d)) {
        const y = String((m == null ? void 0 : m.name) || f || "").trim();
        y && (m != null && m.deleted ? i.delete(y) : m && typeof m == "object" && i.set(y, {
          name: y,
          detail: String(m.detail || "").trim(),
          direction: String(m.direction || "").trim(),
          updatedFloor: ((l = i.get(y)) == null ? void 0 : l.updatedFloor) ?? null,
          updatedUid: ((c = i.get(y)) == null ? void 0 : c.updatedUid) || "",
          manual: !0
        }));
      }
  }
  return {
    time: o,
    clues: Array.from(i.values())
  };
}
let Fe = 0;
function Oe(e = "m") {
  return Fe = (Fe + 1) % 1e5, `${e}_${Date.now().toString(36)}_${Fe.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function Be(e) {
  if (!e || typeof e != "object") return null;
  (!e.extra || typeof e.extra != "object") && (e.extra = {});
  let t = e.extra[j];
  return !t || typeof t != "object" ? (t = {
    uid: Oe("m"),
    swipes: {}
  }, e.extra[j] = t) : ((!t.uid || typeof t.uid != "string") && (t.uid = Oe("m")), (!t.swipes || typeof t.swipes != "object") && (t.swipes = {})), t;
}
function Mn(e) {
  var r, o;
  if (!Array.isArray(e)) return !1;
  let t = !1;
  const n = /* @__PURE__ */ new Set();
  for (const i of e) {
    if (!i || typeof i != "object") continue;
    const s = !!((o = (r = i.extra) == null ? void 0 : r[j]) != null && o.uid), a = Be(i);
    s || (t = !0), n.has(a.uid) && (a.uid = Oe("m"), t = !0), n.add(a.uid);
  }
  return t;
}
function Nt(e, t = U, n = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = Be(e), o = te(e), i = qe(r.swipes[o]), s = typeof n == "function" ? n(e) : void 0, a = An(e, i, t, s);
  return i && i.sourceHash === a.sourceHash && i.hasRecord === a.hasRecord && i.raw === a.raw && i.time === a.time && i.mem === a.mem && i.memEdited === a.memEdited && i.timeEdited === a.timeEdited && i.clues.length === a.clues.length ? !1 : a.hasRecord || a.mem || a.time || a.clues.length > 0 || i ? (r.swipes[o] = a, !0) : !1;
}
function Cn(e, t = U, n = null) {
  if (!Array.isArray(e)) return !1;
  let r = Mn(e);
  for (const o of e)
    !o || o.is_user || Nt(o, t, n) && (r = !0);
  return r;
}
function Rn(e, t, n = void 0) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = Be(e), o = te(e), i = qe(r.swipes[o]), s = de(e.mes || ""), a = String(t ?? "").trim(), u = n !== void 0 ? Ee(n) : (i == null ? void 0 : i.time) || "", l = n !== void 0 ? !0 : !!(i != null && i.timeEdited), c = {
    time: u,
    clues: (i == null ? void 0 : i.clues) || [],
    mem: a,
    raw: (i == null ? void 0 : i.raw) || "",
    hasRecord: !!(i != null && i.hasRecord || a || u),
    memEdited: !0,
    timeEdited: l,
    sourceHash: s,
    updatedAt: Date.now()
  };
  return r.swipes[o] = c, !0;
}
function Ln(e, t, n = U, r = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const o = Be(e), i = te(e), s = Number(i), a = Tn(e.mes || "", t, n);
  e.mes = a, Array.isArray(e.swipes) && s >= 0 && s < e.swipes.length && (e.swipes[s] = a);
  const u = typeof r == "function" ? r(e) : a, l = Je(u, n);
  return o.swipes[i] = {
    time: l.time,
    clues: l.clues,
    mem: l.mem,
    raw: l.raw,
    hasRecord: l.hasRecord,
    memEdited: !1,
    timeEdited: !1,
    sourceHash: de(a),
    updatedAt: Date.now()
  }, !0;
}
function dt(e) {
  var o;
  if (!e || e.is_user) return !1;
  const t = (o = e == null ? void 0 : e.extra) == null ? void 0 : o[j];
  if (!(t != null && t.swipes)) return !1;
  const n = te(e), r = qe(t.swipes[n]);
  return r ? (t.swipes[n] = {
    ...r,
    mem: "",
    memEdited: !0,
    sourceHash: de(e.mes || ""),
    updatedAt: Date.now()
  }, !0) : !1;
}
function Z(e) {
  const t = e.getChatMetadata();
  if (!t || typeof t != "object") return null;
  (!t[j] || typeof t[j] != "object") && (t[j] = {
    version: St,
    manualState: { timeOverride: null, clueOverrides: {} },
    rollups: [],
    hiddenByPluginUids: []
  });
  const n = t[j];
  return (!n.manualState || typeof n.manualState != "object") && (n.manualState = { timeOverride: null, clueOverrides: {} }), (!n.manualState.clueOverrides || typeof n.manualState.clueOverrides != "object") && (n.manualState.clueOverrides = {}), Array.isArray(n.rollups) || (n.rollups = []), Array.isArray(n.hiddenByPluginUids) || (n.hiddenByPluginUids = []), n;
}
function In(e, t) {
  const n = Z(e);
  if (!n) return;
  const r = Ee(t);
  n.manualState.timeOverride = r || null, e.saveMetadata();
}
function ft(e, { name: t, detail: n, direction: r }, o = "") {
  const i = Z(e);
  if (!i) return;
  const s = String(t || "").trim();
  s && (o && o !== s && (i.manualState.clueOverrides[o] = { name: o, deleted: !0 }), i.manualState.clueOverrides[s] = {
    name: s,
    detail: String(n || "").trim(),
    direction: String(r || "").trim(),
    deleted: !1
  }, e.saveMetadata());
}
function Pn(e, t) {
  const n = Z(e);
  if (!n) return;
  const r = String(t || "").trim();
  r && (n.manualState.clueOverrides[r] = { name: r, deleted: !0 }, e.saveMetadata());
}
function Qe(e, t, n = U) {
  const r = typeof t == "function" ? t(e) : (e == null ? void 0 : e.mes) || "";
  return je(r, n).trim();
}
function pt(e, t = null) {
  if (!Array.isArray(e) || e.length === 0) return [];
  const n = [];
  for (let r = 0; r < e.length; r++) {
    const o = e[r];
    if (!o || o.is_user) continue;
    const i = Y(o);
    if (!i) continue;
    const s = ne(o, j);
    s != null && s.mem || Qe(o, t) && n.push({ index: r, floor: r, uid: i, swipeId: te(o) });
  }
  return n;
}
function Nn(e, t, n = U, r = {}, o = null) {
  if (!Array.isArray(e) || t < 0 || t >= e.length) return "";
  let i = t;
  for (; i > 0; ) {
    const l = e[i - 1];
    if (!l || !l.is_user) break;
    i -= 1;
  }
  const s = r.user || "用户", a = r.char || "角色", u = [];
  for (let l = i; l <= t; l++) {
    const c = e[l];
    if (!c) continue;
    const d = Qe(c, o, n);
    if (!d) continue;
    const f = c.name || (c.is_user ? s : a);
    u.push(`[${f}]
${d}`);
  }
  return u.join(`

`);
}
function On({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onAfterFloor: o,
  onQueueDrained: i
}) {
  const s = [], a = /* @__PURE__ */ new Set();
  let u = !1, l = null, c = 0, d = 0, f = 0;
  function m(E) {
    return e.getPromptMessageText(E);
  }
  function y() {
    return u;
  }
  function x() {
    return pt(e.getChat(), m).length;
  }
  function v(E) {
    const C = e.getChat();
    for (let M = 0; M < C.length; M++)
      if (Y(C[M]) === E)
        return { index: M, message: C[M] };
    return null;
  }
  function w(E) {
    const C = v(E.uid);
    return !C || te(C.message) !== E.swipeId || de(C.message.mes || "") !== E.sourceHash ? null : C;
  }
  function T({ silent: E = !0 } = {}) {
    c += 1, s.length = 0, a.clear(), l && (l.abort(), l = null), u = !1, d = 0, f = 0, E || r == null || r({ type: "idle", text: "" });
  }
  async function O(E) {
    var h, g;
    u = !0;
    let C = !1, M = null, L = 0;
    try {
      for (; s.length > 0 && E === c; ) {
        const N = s.shift();
        a.delete(N.key);
        const V = w(N);
        if (!V) continue;
        const { index: q, message: K } = V;
        if (!N.force && ((h = ne(K, j)) != null && h.mem)) continue;
        const p = e.getChat(), b = Nn(p, q, U, e.getNames(), m);
        if (!b) continue;
        const $ = n(), A = Z(e), _ = q === p.length - 1 && (A == null ? void 0 : A.manualState) || null, B = Pt(p, _, j, { excludeTail: p.length - q }), pe = fn($, {
          time: B.time,
          clues: B.clues,
          exchangeText: b
        });
        d += 1;
        const re = f > 1 ? ` (${d}/${f})` : "";
        r == null || r({
          type: "busy",
          text: `摘要生成中 · 第 ${q} 层${re}`
        });
        const me = new AbortController();
        l = me;
        try {
          const ge = await t.complete({
            messages: [{ role: "system", content: pe }],
            maxTokens: $.summary.maxTokens,
            signal: me.signal,
            useSecondary: !!((g = $ == null ? void 0 : $.secondaryApi) != null && g.useForDigest),
            settings: $
          });
          if (E !== c || me.signal.aborted) break;
          const Ae = It(String(ge || ""), U), Me = Ae ? Je(Ae.raw, U) : null;
          if (!Ae || !(Me != null && Me.hasRecord) || !Me.mem)
            throw new Error(`未返回有效 <${U}> 摘要`);
          const tt = w(N);
          if (!tt) continue;
          Ln(tt.message, Ae.raw, U, m), await e.saveChat(), C = !0, L += 1, await (o == null ? void 0 : o());
        } catch (ge) {
          if (E !== c || me.signal.aborted) break;
          M = ge instanceof Error ? ge.message : String(ge), r == null || r({ type: "error", text: `第 ${q} 层摘要失败：${M}` });
        } finally {
          l === me && (l = null);
        }
      }
    } finally {
      if (E === c) {
        u = !1;
        const N = f > 1;
        d = 0, f = 0, L > 0 && !M && (r == null || r({
          type: "done",
          text: N ? `已补全 ${L} 层摘要` : "已更新摘要"
        })), await (i == null ? void 0 : i({ wroteAny: C }));
      }
    }
  }
  function k(E, { force: C = !1 } = {}) {
    var g;
    if (!E) return !1;
    const M = v(E);
    if (!M || M.message.is_user || !Qe(M.message, m) || !C && ((g = ne(M.message, j)) != null && g.mem)) return !1;
    const L = te(M.message), h = `${E}:${L}`;
    return a.has(h) ? !1 : (a.add(h), s.push({
      key: h,
      uid: E,
      swipeId: L,
      force: C,
      sourceHash: de(M.message.mes || "")
    }), f += 1, u || O(c), !0);
  }
  function D(E) {
    return k(E, { force: !0 });
  }
  function I() {
    const E = pt(e.getChat(), m);
    if (E.length === 0)
      return r == null || r({ type: "warn", text: "没有缺失摘要的楼层" }), 0;
    let C = 0;
    for (const M of E)
      k(M.uid, { force: !1 }) && (C += 1);
    return C;
  }
  return {
    enqueue: k,
    regenerate: D,
    backfillMissing: I,
    cancelAll: T,
    isRunning: y,
    getMissingCount: x
  };
}
function He(e) {
  const t = /* @__PURE__ */ new Map();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.set(r, n);
  return t;
}
function Ve(e, t) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0)
    return "";
  const n = new Set(t);
  let r = 1 / 0, o = -1;
  for (let i = 0; i < e.length; i++) {
    const s = Y(e[i]);
    if (s && n.has(s)) {
      const a = i;
      a < r && (r = a), a > o && (o = a);
    }
  }
  return o < 0 ? "" : r === o ? `${r}` : `${r}-${o}`;
}
function Dn(e, t) {
  if (!Array.isArray(t) || t.length === 0) return { rollups: [], changed: !1 };
  const n = /* @__PURE__ */ new Set();
  if (Array.isArray(e))
    for (const i of e) {
      const s = Y(i);
      s && n.add(s);
    }
  let r = !1;
  const o = [];
  for (const i of t) {
    if (!i || !Array.isArray(i.messageUids)) {
      r = !0;
      continue;
    }
    const s = i.messageUids.filter((u) => n.has(u));
    if (s.length === 0) {
      r = !0;
      continue;
    }
    const a = Ve(e, s);
    s.length !== i.messageUids.length || a !== i.floorRangeLabel ? (r = !0, o.push({ ...i, messageUids: s, floorRangeLabel: a })) : o.push(i);
  }
  return { rollups: o, changed: r };
}
function Ot(e, t, n = null) {
  var u, l;
  const r = He(t), o = [];
  if (!Array.isArray(e) || e.length === 0) return o;
  const i = !!((u = n == null ? void 0 : n.visibility) != null && u.enableKeepRecent), s = Math.max(0, Number((l = n == null ? void 0 : n.visibility) == null ? void 0 : l.keepRecentCount) || 0), a = i ? Math.max(0, e.length - s) : e.length;
  for (let c = 0; c < a; c++) {
    const d = e[c];
    if (!d || d.is_user) continue;
    const f = Y(d);
    if (!f || r.has(f)) continue;
    const m = ne(d, j);
    !m || !m.mem || o.push({
      index: c,
      floor: c,
      uid: f,
      time: m.time,
      mem: m.mem,
      message: d
    });
  }
  return o;
}
function _n(e, t, n, r = null) {
  const o = Math.max(1, Math.round(Number(n) || 0)), i = Ot(e, t, r);
  if (i.length === 0) return null;
  const s = i.slice(0, o), a = s[0].index, u = s[s.length - 1].index, l = He(t);
  let c = a;
  for (; c > 0; ) {
    const v = e[c - 1];
    if (!v || !v.is_user) break;
    const w = Y(v);
    if (w && l.has(w)) break;
    c -= 1;
  }
  const d = [], f = [];
  for (let v = c; v <= u; v++) {
    const w = e[v];
    if (!w) continue;
    const T = Y(w);
    !T || l.has(T) || (d.push({ index: v, floor: v, uid: T, message: w }), f.push(T));
  }
  const m = c, y = u, x = m === y ? `${m}` : `${m}-${y}`;
  return {
    targets: s,
    includedMessages: d,
    messageUids: f,
    floorStart: m,
    floorEnd: y,
    floorRangeLabel: x,
    targetCount: s.length,
    availableCount: i.length
  };
}
function Un(e, t = z.DIGEST, n = U, r = {}, o = null) {
  if (!e) return "";
  if (t === z.BODY) {
    const i = r.user || "用户", s = r.char || "角色";
    return e.includedMessages.map((a) => {
      const u = a.message.name || (a.message.is_user ? i : s), l = typeof o == "function" ? o(a.message) : a.message.mes || "", c = je(l, n).trim();
      return c ? `[第${a.floor}层 ${u}]
${c}` : "";
    }).filter(Boolean).join(`

`);
  }
  return e.targets.map((i) => `${i.time ? `[第${i.floor}层 ${i.time}] ` : `[第${i.floor}层] `}${i.mem}`).join(`
`);
}
function jn(e, t, n, r = {}) {
  var f, m;
  if (!Array.isArray(e) || e.length === 0) return [];
  const o = He(t), i = !!((f = n == null ? void 0 : n.visibility) != null && f.enableKeepRecent), s = Math.max(0, Number((m = n == null ? void 0 : n.visibility) == null ? void 0 : m.keepRecentCount) || 0), a = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), u = Math.max(0, e.length - a), l = i ? Math.max(0, u - s) : 0, c = /* @__PURE__ */ new Set(), d = [];
  for (let y = 0; y < u; y++) {
    const x = e[y];
    if (!x) continue;
    const v = Y(x), w = v ? o.get(v) : null;
    if (w) {
      if (w.collapsed) {
        if (!c.has(w.id)) {
          c.add(w.id);
          const O = String(w.text || "").trim();
          O && d.push({
            kind: "rollup",
            id: w.id,
            floorRangeLabel: Ve(e, w.messageUids),
            text: O
          });
        }
        continue;
      }
    } else if (!i || y >= l)
      continue;
    if (x.is_user) continue;
    const T = ne(x, j);
    T != null && T.mem && d.push({
      kind: "digest",
      uid: v,
      floor: y,
      time: T.time,
      text: T.mem
    });
  }
  return d;
}
function qn(e, t, n = "") {
  const r = String(n || "").trim().toLowerCase(), o = He(t), i = /* @__PURE__ */ new Set(), s = [], a = (...l) => r ? l.some((c) => String(c || "").toLowerCase().includes(r)) : !0;
  if (!Array.isArray(e)) return s;
  const u = /* @__PURE__ */ new Map();
  for (let l = 0; l < e.length; l++) {
    const c = e[l];
    if (!c || c.is_user) continue;
    const d = Y(c), f = ne(c, j);
    !d || !(f != null && f.mem) || u.set(d, {
      uid: d,
      floor: l,
      time: f.time,
      mem: f.mem,
      memEdited: f.memEdited
    });
  }
  for (let l = 0; l < e.length; l++) {
    const c = e[l];
    if (!c) continue;
    const d = Y(c), f = d ? o.get(d) : null;
    if (f) {
      if (i.has(f.id)) continue;
      i.add(f.id);
      const y = f.messageUids.map((w) => u.get(w)).filter(Boolean).reverse(), x = Ve(e, f.messageUids), v = y.some((w) => a(w.mem, w.time, `第${w.floor}层`));
      (a(f.text, x) || v) && s.push({
        kind: "rollup",
        id: f.id,
        floorRangeLabel: x,
        text: f.text,
        collapsed: !!f.collapsed,
        sourceMode: f.sourceMode || z.DIGEST,
        digestCount: y.length,
        children: v && !a(f.text, x) && r ? y.filter((w) => a(w.mem, w.time, `第${w.floor}层`)) : y,
        forceOpen: !!(r && v && !a(f.text, x))
      });
      continue;
    }
    const m = d ? u.get(d) : null;
    m && a(m.mem, m.time, `第${m.floor}层`) && s.push({
      kind: "digest",
      ...m
    });
  }
  return s.reverse();
}
function De(e) {
  const t = Z(e);
  return t ? t.rollups : [];
}
function Bn(e) {
  const t = Z(e);
  if (!t) return !1;
  const { rollups: n, changed: r } = Dn(e.getChat(), t.rollups);
  return r && (t.rollups = n, e.saveMetadata()), r;
}
function Hn(e, { messageUids: t, text: n, sourceMode: r }) {
  const o = Z(e);
  if (!o) return null;
  const i = e.getChat(), s = {
    id: Oe("r"),
    messageUids: [...t],
    floorRangeLabel: Ve(i, t),
    text: String(n || "").trim(),
    collapsed: !0,
    sourceMode: r || z.DIGEST,
    createdAt: Date.now()
  };
  return o.rollups.push(s), e.saveMetadata(), s;
}
function Vn(e, t, n) {
  const r = Z(e);
  if (!r) return !1;
  const o = r.rollups.find((i) => i.id === t);
  return o ? (o.text = String(n ?? "").trim(), e.saveMetadata(), !0) : !1;
}
function Fn(e, t) {
  const n = Z(e);
  if (!n) return null;
  const r = n.rollups.find((o) => o.id === t);
  return r ? (r.collapsed = !r.collapsed, e.saveMetadata(), r.collapsed) : null;
}
function Gn(e, t) {
  const n = Z(e);
  if (!n) return !1;
  const r = n.rollups.filter((o) => o.id !== t);
  return r.length === n.rollups.length ? !1 : (n.rollups = r, e.saveMetadata(), !0);
}
function Kn(e, t) {
  const n = Z(e);
  if (!n || !(t != null && t.length)) return 0;
  const r = new Set(t), o = n.rollups.length;
  n.rollups = n.rollups.filter((s) => !r.has(s.id));
  const i = o - n.rollups.length;
  return i > 0 && e.saveMetadata(), i;
}
function zn({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onStateChange: o,
  onAfterChange: i
}) {
  let s = !1;
  function a() {
    return s;
  }
  function u() {
    return Ot(e.getChat(), De(e), n()).length;
  }
  async function l({ count: d, mode: f, trigger: m = "manual" }) {
    var M, L;
    if (s)
      return { ok: !1, reason: "busy" };
    const y = n(), x = f || ((M = y == null ? void 0 : y.summary) == null ? void 0 : M.sourceMode) || z.DIGEST, v = e.getChat(), w = De(e), T = _n(v, w, d, y);
    if (!T)
      return m === "manual" && (r == null || r({ type: "warn", text: "没有可总结的未总结摘要" })), { ok: !1, reason: "empty" };
    const O = Un(
      T,
      x,
      U,
      e.getNames(),
      (h) => e.getPromptMessageText(h)
    );
    if (!O.trim())
      return r == null || r({ type: "warn", text: "所选区间内容为空" }), { ok: !1, reason: "empty-text" };
    const k = hn(y, {
      rangeLabel: T.floorRangeLabel,
      mode: x,
      itemsText: O
    });
    s = !0, o == null || o();
    const D = m === "auto" ? "自动总结中" : "总结中", I = x === z.BODY ? "正文" : "摘要";
    r == null || r({
      type: "busy",
      text: `${D} · 第 ${T.floorRangeLabel} 层（${T.targetCount} 条 · ${I}）`
    });
    let E = null, C = null;
    try {
      const h = await t.complete({
        messages: [{ role: "system", content: k }],
        maxTokens: y.summary.maxTokens,
        useSecondary: !!((L = y == null ? void 0 : y.secondaryApi) != null && L.useForRollup),
        settings: y
      }), g = String(h || "").trim();
      if (!g)
        throw new Error("模型返回为空");
      E = Hn(e, {
        messageUids: T.messageUids,
        text: g,
        sourceMode: x
      }), r == null || r({
        type: "done",
        text: `已总结第 ${E.floorRangeLabel} 层（${T.targetCount} 条）`
      });
    } catch (h) {
      C = h;
      const g = h instanceof Error ? h.message : String(h);
      r == null || r({ type: "error", text: `总结失败：${g}` });
    } finally {
      s = !1;
    }
    return E ? (await (i == null ? void 0 : i()), { ok: !0, rollup: E }) : (o == null || o(), { ok: !1, reason: "error", error: C });
  }
  async function c() {
    var m;
    if (s) return null;
    const d = n();
    if (!(d != null && d.enabled) || !((m = d == null ? void 0 : d.summary) != null && m.autoEnabled)) return null;
    const f = u();
    return f < d.summary.autoTriggerCount ? null : l({
      count: f,
      mode: d.summary.sourceMode || z.DIGEST,
      trigger: "auto"
    });
  }
  return { run: l, maybeAutoRun: c, isRunning: a, getAvailableCount: u };
}
function Yn(e) {
  const t = /* @__PURE__ */ new Set();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.add(r);
  return t;
}
function Xn(e, t, n, r = [], o = {}) {
  var y, x;
  const i = new Set(Array.isArray(r) ? r : []), s = /* @__PURE__ */ new Set(), a = [];
  if (!Array.isArray(e) || e.length === 0)
    return { targetHiddenSet: s, nextPluginHiddenUids: a, prevSet: i };
  if (!(n != null && n.enabled))
    return { targetHiddenSet: s, nextPluginHiddenUids: a, prevSet: i };
  const u = !!((y = n == null ? void 0 : n.visibility) != null && y.enableKeepRecent), l = Math.max(0, Number((x = n == null ? void 0 : n.visibility) == null ? void 0 : x.keepRecentCount) || 0), c = Math.max(0, Number(o == null ? void 0 : o.excludeTail) || 0), d = Math.max(0, e.length - c), f = u ? Math.max(0, d - l) : 0, m = Yn(t);
  for (let v = 0; v < e.length; v++) {
    const w = e[v];
    if (!w) continue;
    const T = Y(w);
    if (!T) continue;
    const O = m.has(T), k = u && v < f;
    (O || k) && (s.add(T), (i.has(T) || !w.is_system) && a.push(T));
  }
  return { targetHiddenSet: s, nextPluginHiddenUids: a, prevSet: i };
}
function mt(e) {
  if (!e.length) return [];
  const t = [];
  let n = e[0], r = e[0];
  for (let o = 1; o < e.length; o++) {
    const i = e[o];
    i === r + 1 || (t.push([n, r]), n = i), r = i;
  }
  return t.push([n, r]), t;
}
function Zn(e, t, n, r = [], o = {}) {
  const { targetHiddenSet: i, nextPluginHiddenUids: s, prevSet: a } = Xn(
    e,
    t,
    n,
    r,
    o
  ), u = [], l = [];
  if (Array.isArray(e))
    for (let c = 0; c < e.length; c++) {
      const d = e[c];
      if (!d) continue;
      const f = Y(d);
      if (!f) continue;
      const m = i.has(f), y = !!d.is_system;
      m && !y ? u.push(c) : !m && y && a.has(f) && l.push(c);
    }
  return {
    hideRanges: mt(u),
    unhideRanges: mt(l),
    nextPluginHiddenUids: s,
    targetHiddenSet: i
  };
}
const H = (e, t = "", n = "1.55") => `<svg class="fg-icon${t ? ` ${t}` : ""}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`, R = {
  // 粼粼水光：几何居中对称圆镜与双涟漪（r=9 填满标准图标可视区）
  glimmer: H(
    '<circle cx="12" cy="12" r="9"/><path d="M3.8 10.1c2.5-1.5 5.2-1.5 8.2 0s5.7 1.5 8.2 0"/><path d="M4.2 13.9c2.4-1.4 4.9-1.4 7.8 0s5.4 1.4 7.8 0"/>',
    "fg-icon-glimmer",
    "1.6"
  ),
  // 时辰 / 钟面
  state: H(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.8V12l2.8 1.6"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>'
  ),
  // 书卷 / 记忆
  memory: H(
    '<path d="M4.5 5.8c2.2-.9 5.2-.9 7.5.8 2.3-1.7 5.3-1.7 7.5-.8v11.8c-2.2-.9-5.2-.9-7.5.8-2.3-1.7-5.3-1.7-7.5-.8z"/><path d="M12 6.6v11.8"/>'
  ),
  // 调校 / 设置
  settings: H(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.75" fill="currentColor"/><circle cx="15" cy="12" r="1.75" fill="currentColor"/><circle cx="10" cy="17.5" r="1.75" fill="currentColor"/>'
  ),
  close: H('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  search: H('<circle cx="10.8" cy="10.8" r="6.2"/><path d="M15.6 15.6L20 20"/>'),
  plus: H('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
  edit: H('<path d="M4.5 19.5l3.6-.8L18.8 8a2.12 2.12 0 0 0-3-3L5.3 15.7z"/>'),
  trash: H('<path d="M4.5 7h15M9.5 4.5h5M7.2 7l.9 11.4a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4L16.8 7"/>'),
  chevron: H('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  arrowRight: H('<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>'),
  check: H('<path d="M5.5 12.5l4.2 4.2L18.5 8"/>', "fg-check-svg", "2.2"),
  selectAll: H(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M7.6 10.6l2.2 2.2 3.8-4.2"/>'
  ),
  deselectAll: H(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M8.2 8.2l4.6 4.6M12.8 8.2l-4.6 4.6"/>'
  ),
  // 沙漏 · 凝缩一刻（总结按钮）
  sparkle: H(
    '<path d="M7 4.2h10M7 19.8h10"/><path d="M8.2 4.2c0 4 3.8 5.6 3.8 7.8s-3.8 3.8-3.8 7.8"/><path d="M15.8 4.2c0 4-3.8 5.6-3.8 7.8s3.8 3.8 3.8 7.8"/>'
  ),
  reset: H('<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.8 9"/><path d="M4.8 4.8V9H9"/>'),
  // 羽笔 · 伏笔（居中填满可视区，与中文字高平衡）
  clue: H(
    '<path d="M20.2 3.8c-4.7.5-9.1 3-12 7.4L4.2 20l8.8-4c4.4-2.9 6.9-7.3 7.2-12.2z"/><path d="M4.2 20l7.6-7.6"/><path d="M10.8 13.4l3.6.6"/>'
  ),
  spinner: H('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>', "fg-spin"),
  empty: H('<path d="M5.5 7.5c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 8.1v10"/>')
};
function S(e) {
  return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function W(e) {
  return Math.max(0, Math.min(255, Math.round(e)));
}
function Re(e) {
  if (!e) return null;
  const t = String(e).trim().toLowerCase();
  if (t === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (t === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const n = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (n) {
    const i = n[4], s = i === void 0 ? 1 : i.endsWith("%") ? parseFloat(i) / 100 : Number(i);
    return {
      r: W(Number(n[1])),
      g: W(Number(n[2])),
      b: W(Number(n[3])),
      a: Number.isFinite(s) ? Math.max(0, Math.min(1, s)) : 1
    };
  }
  const r = t.match(/^#([0-9a-f]{3,8})$/);
  if (!r) return null;
  const o = r[1];
  return o.length === 3 || o.length === 4 ? {
    r: parseInt(o[0] + o[0], 16),
    g: parseInt(o[1] + o[1], 16),
    b: parseInt(o[2] + o[2], 16),
    a: o.length === 4 ? parseInt(o[3] + o[3], 16) / 255 : 1
  } : o.length === 6 || o.length === 8 ? {
    r: parseInt(o.slice(0, 2), 16),
    g: parseInt(o.slice(2, 4), 16),
    b: parseInt(o.slice(4, 6), 16),
    a: o.length === 8 ? parseInt(o.slice(6, 8), 16) / 255 : 1
  } : null;
}
function we(e) {
  const t = (n) => {
    const r = n / 255;
    return r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(e.r) + 0.7152 * t(e.g) + 0.0722 * t(e.b);
}
function gt(e, t) {
  const n = we(e), r = we(t);
  return (Math.max(n, r) + 0.05) / (Math.min(n, r) + 0.05);
}
function oe(e, t, n) {
  const r = 1 - n;
  return {
    r: W(e.r * n + t.r * r),
    g: W(e.g * n + t.g * r),
    b: W(e.b * n + t.b * r),
    a: 1
  };
}
function Ge(e, t) {
  return { r: W(e.r * t), g: W(e.g * t), b: W(e.b * t), a: 1 };
}
function Ke(e, t) {
  return {
    r: W(e.r + (255 - e.r) * t),
    g: W(e.g + (255 - e.g) * t),
    b: W(e.b + (255 - e.b) * t),
    a: 1
  };
}
const J = (e) => `rgb(${e.r}, ${e.g}, ${e.b})`;
function Wn({ body: e, blur: t, quote: n, em: r } = {}) {
  const o = Re(e), i = Re(t);
  if (!o && !i)
    return { isDark: null, vars: {} };
  let s = i ? { ...i } : null, a = o ? { ...o } : null;
  a || (a = we(s) < 0.45 ? Ke(s, 0.78) : Ge(s, 0.24)), (!s || gt(a, s) < 2.5) && (s = we(a) > 0.35 ? Ge(a, 0.14) : Ke(a, 0.88));
  const u = we(s) < 0.45, l = [Re(n), Re(r)].find(
    (m) => m && m.a >= 0.4 && gt(m, s) >= 3
  ), c = l ? oe(l, a, 0.36) : a, d = Ge(u ? s : a, u ? 0.18 : 0.3), f = Ke(u ? a : s, u ? 0.52 : 0.35);
  return {
    isDark: u,
    vars: {
      "--fg-text": J(a),
      "--fg-accent": J(c),
      "--fg-surface": J(s),
      "--fg-shadow": J(d),
      "--fg-lit": J(f),
      "--fg-clock-ink": J(u ? d : oe(a, d, 0.6)),
      "--fg-clock-rim": J(u ? oe(c, a, 0.5) : f),
      "--fg-title-hi": J(u ? oe(a, f, 0.58) : oe(a, c, 0.65)),
      "--fg-title-mid": J(u ? oe(c, f, 0.72) : a),
      "--fg-title-lo": J(u ? a : oe(a, c, 0.5))
    }
  };
}
function Dt(e) {
  if (!e || typeof getComputedStyle != "function") return null;
  const t = getComputedStyle(document.documentElement), n = t.getPropertyValue("--SmartThemeBodyColor").trim() || getComputedStyle(document.body).color, r = Wn({
    body: n,
    blur: t.getPropertyValue("--SmartThemeBlurTintColor"),
    quote: t.getPropertyValue("--SmartThemeQuoteColor"),
    em: t.getPropertyValue("--SmartThemeEmColor")
  });
  r.isDark === null ? delete e.dataset.fgPolarity : e.dataset.fgPolarity = r.isDark ? "dark" : "light";
  for (const [o, i] of Object.entries(r.vars))
    e.style.setProperty(o, i);
  return r;
}
function _t(e) {
  const t = window.visualViewport;
  if (!t || !e) return () => {
  };
  const n = () => {
    e.style.top = `${Math.max(0, Math.round(t.offsetTop))}px`, e.style.left = `${Math.max(0, Math.round(t.offsetLeft))}px`, e.style.width = `${Math.round(t.width)}px`, e.style.height = `${Math.round(t.height)}px`, e.style.maxHeight = "none", e.style.right = "auto", e.style.bottom = "auto";
  };
  return n(), t.addEventListener("resize", n), t.addEventListener("scroll", n), () => {
    t.removeEventListener("resize", n), t.removeEventListener("scroll", n);
  };
}
function Se(e, { select: t = !1 } = {}) {
  var n;
  !e || (n = window.matchMedia) != null && n.call(window, "(pointer: coarse)").matches || (e.focus({ preventScroll: !0 }), t && typeof e.select == "function" && e.select());
}
function ie(e) {
  let t = !1;
  return (n) => {
    t || (t = !0, e(n));
  };
}
function se(e, t, n, r, o = "") {
  var d;
  const i = document.createElement("div");
  i.className = "fg-dialog-backdrop", Dt(i), i.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${S(e)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${S(e)}</span>
          ${o}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${R.close}</button>
      </div>
      <div class="fg-dialog-body">${t}</div>
      <div class="fg-dialog-foot">${n}</div>
    </div>
  `, document.body.appendChild(i);
  const s = _t(i);
  requestAnimationFrame(() => i.classList.add("is-open"));
  let a = !1;
  function u(f) {
    a || (a = !0, document.removeEventListener("keydown", c), i.classList.remove("is-open"), setTimeout(() => {
      s(), i.remove(), f == null || f();
    }, 180));
  }
  function l() {
    u(() => r == null ? void 0 : r());
  }
  function c(f) {
    f.key === "Escape" && (f.preventDefault(), f.stopPropagation(), l());
  }
  return document.addEventListener("keydown", c), i.addEventListener("click", (f) => {
    f.target === i && l();
  }), (d = i.querySelector("[data-fg-close]")) == null || d.addEventListener("click", l), { backdrop: i, close: u };
}
function Jn({ availableCount: e, defaultCount: t }) {
  return new Promise((n) => {
    var l;
    const r = Math.min(
      Math.max(1, Number(t) || 1),
      Math.max(1, e)
    ), o = ie(n), { backdrop: i, close: s } = se(
      "执行总结",
      `
        <label class="fg-field">
          <span class="fg-field-label">条数（可选 1–${e}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, e)}" value="${r}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${R.sparkle}<span>开始</span></button>
      `,
      () => o(null)
    ), a = i.querySelector("[data-fg-count]");
    Se(a, { select: !0 });
    const u = () => {
      const c = Number(a == null ? void 0 : a.value), d = Math.min(
        Math.max(1, Math.round(Number.isFinite(c) ? c : r)),
        Math.max(1, e)
      );
      s(() => o({ count: d }));
    };
    (l = i.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", u), a == null || a.addEventListener("keydown", (c) => {
      c.key === "Enter" && (c.preventDefault(), u());
    });
  });
}
function Ut({ title: e, label: t, value: n, rows: r = 6, placeholder: o = "" }) {
  return new Promise((i) => {
    var c;
    const s = ie(i), { backdrop: a, close: u } = se(
      e,
      `
        <label class="fg-field">
          ${t ? `<span class="fg-field-label">${S(t)}</span>` : ""}
          <textarea class="fg-textarea" data-fg-text rows="${r}" placeholder="${S(o)}">${S(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), l = a.querySelector("[data-fg-text]");
    Se(l), (c = a.querySelector("[data-fg-confirm]")) == null || c.addEventListener("click", () => {
      const d = l ? l.value : "";
      u(() => s(d));
    });
  });
}
function Qn({ title: e = "编辑摘要", time: t = "", mem: n = "" }) {
  return new Promise((r) => {
    var l;
    const o = ie(r), { backdrop: i, close: s } = se(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">时间</span>
          <input type="text" class="fg-input" data-fg-time value="${S(t)}" placeholder="${S(Ie)}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">摘要</span>
          <textarea class="fg-textarea" data-fg-mem rows="5">${S(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => o(null)
    ), a = i.querySelector("[data-fg-time]"), u = i.querySelector("[data-fg-mem]");
    Se(u), (l = i.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      s(() => o({
        time: a ? a.value : "",
        mem: u ? u.value : ""
      }));
    });
  });
}
function yt({ title: e = "伏笔", initial: t = null }) {
  return new Promise((n) => {
    var l;
    const r = ie(n), { backdrop: o, close: i } = se(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">名称</span>
          <input type="text" class="fg-input" data-fg-name value="${S((t == null ? void 0 : t.name) || "")}" placeholder="如：铁箱钥匙">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">核心线索</span>
          <textarea class="fg-textarea" data-fg-detail rows="2" placeholder="一句影响主线或关系的线索">${S((t == null ? void 0 : t.detail) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">可能走向</span>
          <textarea class="fg-textarea" data-fg-direction rows="2" placeholder="一句可能的后续方向">${S((t == null ? void 0 : t.direction) || "")}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => r(null)
    ), s = o.querySelector("[data-fg-name]"), a = o.querySelector("[data-fg-detail]"), u = o.querySelector("[data-fg-direction]");
    Se(s), (l = o.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      const c = ((s == null ? void 0 : s.value) || "").trim();
      if (!c) {
        s == null || s.focus();
        return;
      }
      i(() => r({
        name: c,
        detail: ((a == null ? void 0 : a.value) || "").trim(),
        direction: ((u == null ? void 0 : u.value) || "").trim()
      }));
    });
  });
}
function $e({ title: e, message: t, confirmText: n = "删除" }) {
  return new Promise((r) => {
    var a;
    const o = ie(r), { backdrop: i, close: s } = se(
      e,
      `<p class="fg-dialog-text">${S(t)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${S(n)}</button>
      `,
      () => o(!1)
    );
    (a = i.querySelector("[data-fg-confirm]")) == null || a.addEventListener("click", () => s(() => o(!0)));
  });
}
function er({ baseUrl: e = "", apiKey: t = "", model: n = "", onFetchModels: r }) {
  return new Promise((o) => {
    var y;
    const i = ie(o), s = String(n || "").trim(), { backdrop: a, close: u } = se(
      "副 API 配置",
      `
        <label class="fg-field">
          <span class="fg-field-label">地址</span>
          <input type="url" class="fg-input" data-fg-url value="${S(e)}" placeholder="https://api.openai.com/v1" autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">密钥</span>
          <input type="password" class="fg-input" data-fg-key value="${S(t)}" placeholder="sk-..." autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">模型</span>
          <div class="fg-model-row">
            <select class="fg-select" data-fg-model></select>
            <button type="button" class="fg-icon-btn" data-fg-fetch aria-label="拉取模型" title="拉取模型">${R.reset}</button>
          </div>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => i(null)
    ), l = a.querySelector("[data-fg-url]"), c = a.querySelector("[data-fg-key]"), d = a.querySelector("[data-fg-model]"), f = a.querySelector("[data-fg-fetch]");
    function m(x, v) {
      if (!d) return;
      const w = [], T = /* @__PURE__ */ new Set();
      v && !T.has(v) && (T.add(v), w.push(v));
      for (const O of x)
        !O || T.has(O) || (T.add(O), w.push(O));
      if (w.length === 0) {
        d.innerHTML = '<option value="">请拉取模型</option>', d.value = "";
        return;
      }
      d.innerHTML = w.map((O) => `<option value="${S(O)}">${S(O)}</option>`).join(""), d.value = v || w[0];
    }
    m([], s), Se(l), f == null || f.addEventListener("click", async () => {
      if (typeof r == "function") {
        f.disabled = !0, f.innerHTML = R.spinner;
        try {
          const x = await r({
            baseUrl: String((l == null ? void 0 : l.value) || "").trim(),
            apiKey: String((c == null ? void 0 : c.value) || "").trim()
          });
          if (!f.isConnected) return;
          const v = String((d == null ? void 0 : d.value) || "").trim();
          m(x, v && x.includes(v) ? v : x[0] || v);
        } catch {
        } finally {
          f.isConnected && (f.disabled = !1, f.innerHTML = R.reset);
        }
      }
    }), (y = a.querySelector("[data-fg-confirm]")) == null || y.addEventListener("click", () => {
      u(() => i({
        baseUrl: String((l == null ? void 0 : l.value) || "").trim(),
        apiKey: String((c == null ? void 0 : c.value) || "").trim(),
        model: String((d == null ? void 0 : d.value) || "").trim()
      }));
    });
  });
}
function tr({ localVersion: e, remoteVersion: t, changelogText: n, onUpdate: r }) {
  return new Promise((o) => {
    var f;
    const i = ie(o), s = n && n.trim() ? n.trim() : "未找到 CHANGELOG.md，可直接从仓库拉取更新。", { backdrop: a, close: u } = se(
      "发现新版本",
      `
        <div class="fg-update-log">${S(s)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => i(!1),
      `
        <div class="fg-update-meta">
          <span class="fg-version-num">v${S(e)}</span>
          ${R.arrowRight}
          <span class="fg-version-num">v${S(t)}</span>
        </div>
      `
    );
    (f = a.querySelector(".fg-dialog")) == null || f.classList.add("fg-dialog-wide");
    const l = a.querySelector("[data-fg-confirm]"), c = a.querySelector("[data-fg-error]");
    let d = !1;
    l == null || l.addEventListener("click", async () => {
      if (!d) {
        d = !0, l.disabled = !0, l.innerHTML = `${R.spinner}<span>更新中</span>`, c && (c.textContent = "");
        try {
          await r(), u(() => i(!0)), window.location.reload();
        } catch (m) {
          d = !1, l.disabled = !1, l.textContent = "更新", c && (c.textContent = (m == null ? void 0 : m.message) || String(m));
        }
      }
    });
  });
}
const nr = "0.1.2", rr = "https://github.com/Lorenzzz-Elio/fate-glimmer", jt = {
  version: nr,
  homePage: rr
}, Xe = "main";
function Te(e) {
  return typeof e != "string" ? "" : e.trim().replace(/^[vV]/, "").trim();
}
function ht(e) {
  const n = Te(e).match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return n ? [
    parseInt(n[1] ?? "0", 10),
    parseInt(n[2] ?? "0", 10),
    parseInt(n[3] ?? "0", 10)
  ] : null;
}
function Ze(e, t) {
  const n = ht(e), r = ht(t);
  if (!n || !r) return 0;
  for (let o = 0; o < 3; o++) {
    if (n[o] > r[o]) return 1;
    if (n[o] < r[o]) return -1;
  }
  return 0;
}
function or(e) {
  try {
    const t = new URL(e);
    if (t.hostname !== "github.com") return null;
    const n = t.pathname.split("/").filter(Boolean);
    return n.length < 2 ? null : { owner: n[0], repo: n[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}
function bt({ owner: e, repo: t, branch: n = Xe, filePath: r }) {
  return `https://raw.githubusercontent.com/${e}/${t}/${n}/${r}`;
}
function ir(e, t = "fate-glimmer") {
  if (typeof e != "string" || !e) return t;
  const n = e.match(/\/third-party\/([^/?#]+)\//);
  return n != null && n[1] ? decodeURIComponent(n[1]) : t;
}
function sr(e) {
  const n = String(e || "").trim().match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return n ? n[1] : "";
}
function ar(e) {
  const t = String(e || "").split(/\r?\n/), n = [];
  let r = null;
  for (const o of t) {
    const i = o.match(/^##\s+(.+)\s*$/);
    if (i) {
      r && n.push(r), r = { version: sr(i[1]), lines: [] };
      continue;
    }
    r && r.lines.push(o);
  }
  return r && n.push(r), n.map((o) => ({
    version: o.version,
    body: o.lines.join(`
`).trim()
  }));
}
function lr(e, t, n) {
  const r = String(e || "").trim();
  if (!r) return { mode: "empty", text: "" };
  const o = ar(r);
  if (!o.length)
    return { mode: "raw", text: r };
  const i = Te(t), s = Te(n), u = o.filter((c) => c.version ? Ze(c.version, i) > 0 && (s ? Ze(c.version, s) <= 0 : !0) : !1).map((c) => `## ${c.version}
${c.body}`.trim()).filter(Boolean).join(`

`).trim();
  if (u)
    return { mode: "delta", text: u };
  const l = o[0];
  return {
    mode: "latest",
    text: `## ${l.version}
${l.body}`.trim()
  };
}
const _e = Te(jt.version), cr = jt.homePage, ur = ir(import.meta.url, "fate-glimmer");
let We = {
  status: "idle",
  localVersion: _e,
  remoteVersion: "",
  changelogText: "",
  error: ""
}, he = null;
function be(e, t = {}) {
  return We = {
    status: e,
    localVersion: _e,
    remoteVersion: "",
    changelogText: "",
    error: "",
    ...t
  }, We;
}
async function vt(e, t = !1) {
  const n = await fetch(e, { cache: "no-store" });
  if (!n.ok) throw new Error(`HTTP ${n.status}`);
  return t ? n.json() : n.text();
}
function $t() {
  return We;
}
function dr() {
  return he || (he = (async () => {
    be("checking");
    const e = or(cr);
    if (!e) return be("error", { error: "未配置 GitHub 仓库地址" });
    try {
      const t = await vt(
        bt({ ...e, branch: Xe, filePath: "manifest.json" }),
        !0
      ), n = Te(t == null ? void 0 : t.version);
      if (!n) throw new Error("远端版本号无效");
      if (Ze(n, _e) <= 0)
        return be("up-to-date", { remoteVersion: n });
      const r = await vt(
        bt({ ...e, branch: Xe, filePath: "CHANGELOG.md" })
      ).catch(() => "");
      return be("update-available", {
        remoteVersion: n,
        changelogText: lr(r, _e, n).text
      });
    } catch (t) {
      return be("error", { error: (t == null ? void 0 : t.message) || String(t) });
    }
  })().finally(() => {
    he = null;
  }), he);
}
function fr(e) {
  return e.updateExtension(ur);
}
function le(e, t, n) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${S(e)}</span>
      <label class="fg-switch">
        <input type="checkbox" class="fg-native-hidden" ${n}${t ? " checked" : ""}>
        <span class="fg-switch-track"><span class="fg-switch-thumb"></span></span>
      </label>
    </div>
  `;
}
function ze(e, t, n, r = 0, o = 1e4) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${S(e)}</span>
      <input type="number" class="fg-input fg-input-num" ${n} value="${t}" min="${r}" max="${o}">
    </div>
  `;
}
function qt(e, t) {
  var h, g, N, V, q, K;
  const n = t.getSettings(), r = $t(), o = n.inject.protocolTarget === Q.PRESET, i = o ? n.inject.protocolPresetDepth : n.inject.protocolChatDepth, s = !!((h = n.secondaryApi) != null && h.useForDigest);
  function a(p) {
    var _;
    const b = ((_ = n.prompts) == null ? void 0 : _[p.key]) || "", $ = b || p.defaultText, A = b.trim().length > 0;
    return `
      <div class="fg-prompt-item" data-prompt-key="${S(p.key)}">
        <div class="fg-card-row">
          <div class="fg-card-title-group">
            <span class="fg-setting-label">${S(p.label)}</span>
            ${A ? '<span class="fg-pill">已自定义</span>' : ""}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${S(p.key)}" aria-label="还原默认" title="还原默认">${R.reset}</button>
        </div>
        <textarea id="${S(p.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${S(p.key)}" rows="${p.rows}">${S($)}</textarea>
      </div>
    `;
  }
  const u = ce.find((p) => p.key === X.EXTRACT_PROTOCOL), l = ce.find((p) => p.key === X.EXTRACT_STANDALONE), c = ce.filter(
    (p) => p.key !== X.EXTRACT_PROTOCOL && p.key !== X.EXTRACT_STANDALONE
  ), f = (u && l ? `
    <div class="fg-prompt-swap${s ? " is-secondary" : ""}" data-fg-prompt-swap>
      <div class="fg-prompt-slot is-protocol" data-fg-slot="protocol"${s ? ' aria-hidden="true" inert' : ""}>
        <div class="fg-prompt-slot-inner">${a(u)}</div>
      </div>
      <div class="fg-prompt-slot is-secondary" data-fg-slot="secondary"${s ? "" : ' aria-hidden="true" inert'}>
        <div class="fg-prompt-slot-inner">${a(l)}</div>
      </div>
    </div>
  ` : "") + c.map(a).join("");
  e.innerHTML = `
    <div class="fg-view-stack">
      <div class="fg-settings-grid">
        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">扩展</div>
            ${le("启用扩展", n.enabled, 'data-bind="enabled"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>版本</span>
                <span class="fg-version-num">v${S(r.localVersion || "0.0.0")}</span>
                <span class="fg-version-status" data-fg-update-status></span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="check-update"></button>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">注入</div>
            ${le("当前状态", n.inject.state, 'data-bind="inject.state"')}
            <div class="fg-setting-row${s ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target${s ? " disabled" : ""}>
                  <option value="${Q.CHAT}"${o ? "" : " selected"}>聊天中</option>
                  <option value="${Q.PRESET}"${o ? " selected" : ""}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${R.chevron}</span>
              </div>
            </div>
            <div class="fg-setting-row${s ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式深度</span>
              <input type="number" class="fg-input fg-input-num" data-protocol-depth value="${i}" min="0" max="10000"${s ? " disabled" : ""}>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${le("保留最近 N 层", n.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${ze("保留层数", n.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">总结</div>
            ${le("自动总结", n.summary.autoEnabled, 'data-bind="summary.autoEnabled"')}
            ${ze("触发条数", n.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === z.DIGEST ? " is-active" : ""}" data-mode="${z.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === z.BODY ? " is-active" : ""}" data-mode="${z.BODY}">通过正文</button>
              </div>
            </div>
            ${ze("输出上限", n.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 16e3)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">副 API</div>
            ${le("摘要", !!((g = n.secondaryApi) != null && g.useForDigest), 'data-bind="secondaryApi.useForDigest"')}
            ${le("总结", !!((N = n.secondaryApi) != null && N.useForRollup), 'data-bind="secondaryApi.useForRollup"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>接口</span>
                <span class="fg-version-status" data-fg-api-summary title="${S(((V = n.secondaryApi) == null ? void 0 : V.model) || "")}">${S(((q = n.secondaryApi) == null ? void 0 : q.model) || "")}</span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="config-secondary-api"><span>配置</span></button>
            </div>
          </section>
        </div>
      </div>

      <section class="fg-group-card">
        <div class="fg-group-head">提示词</div>
        <div class="fg-prompt-list">${f}</div>
      </section>
    </div>
  `;
  function m(p, b, $) {
    const A = b.split(".");
    let _ = p;
    for (let B = 0; B < A.length - 1; B++)
      _ = _[A[B]];
    _[A[A.length - 1]] = $;
  }
  const y = e.querySelector("[data-fg-prompt-swap]"), x = e.querySelector('[data-fg-slot="protocol"]'), v = e.querySelector('[data-fg-slot="secondary"]'), w = e.querySelector("[data-protocol-target]"), T = e.querySelector("[data-protocol-depth]"), O = e.querySelector("[data-fg-api-summary]");
  function k(p) {
    e.querySelectorAll("[data-protocol-row]").forEach((b) => {
      b.classList.toggle("is-disabled", p);
    }), w && (w.disabled = p), T && (T.disabled = p), y == null || y.classList.toggle("is-secondary", p), x && (x.toggleAttribute("aria-hidden", p), x.inert = p), v && (v.toggleAttribute("aria-hidden", !p), v.inert = !p);
  }
  e.querySelectorAll("[data-bind]").forEach((p) => {
    const b = p.getAttribute("data-bind"), $ = p.type === "checkbox", A = p.type === "number";
    p.addEventListener("change", async () => {
      const _ = $ ? p.checked : A ? Number(p.value) : p.value.trim();
      if (t.updateSettings((re) => m(re, b, _)), b === "secondaryApi.useForDigest" && k(!!_), b === "enabled" && !_) {
        const re = t.extractRunner.isRunning();
        t.extractRunner.cancelAll({ silent: !re });
      }
      const B = b === "enabled" || b.startsWith("visibility."), pe = b === "enabled";
      await t.reconcile({
        syncVisibility: B,
        rerenderBubbles: pe,
        refreshUI: !1
      });
    });
  }), (K = e.querySelector('[data-action="config-secondary-api"]')) == null || K.addEventListener("click", async () => {
    const p = t.getSettings().secondaryApi || {}, b = await er({
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      model: p.model,
      onFetchModels: (A) => t.llmService.fetchModels(A)
    });
    if (!b) return;
    const $ = t.updateSettings((A) => {
      A.secondaryApi.baseUrl = b.baseUrl, A.secondaryApi.apiKey = b.apiKey, A.secondaryApi.model = b.model;
    });
    O && (O.textContent = $.secondaryApi.model || "", O.title = $.secondaryApi.model || "");
  }), w == null || w.addEventListener("change", async () => {
    const p = w.value, b = t.updateSettings(($) => {
      $.inject.protocolTarget = p;
    });
    T && (T.value = String(
      b.inject.protocolTarget === Q.PRESET ? b.inject.protocolPresetDepth : b.inject.protocolChatDepth
    )), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  }), T == null || T.addEventListener("change", async () => {
    const p = Number(T.value), b = t.updateSettings(($) => {
      $.inject.protocolTarget === Q.PRESET ? $.inject.protocolPresetDepth = p : $.inject.protocolChatDepth = p;
    });
    T.value = String(
      b.inject.protocolTarget === Q.PRESET ? b.inject.protocolPresetDepth : b.inject.protocolChatDepth
    ), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  });
  const D = e.querySelectorAll("[data-source-mode] [data-mode]");
  D.forEach((p) => {
    p.addEventListener("click", () => {
      const b = p.getAttribute("data-mode");
      t.updateSettings(($) => {
        $.summary.sourceMode = b;
      }), D.forEach(($) => $.classList.toggle("is-active", $ === p));
    });
  }), e.querySelectorAll("[data-prompt-input]").forEach((p) => {
    const b = p.getAttribute("data-prompt-input"), $ = ce.find((A) => A.key === b);
    p.addEventListener("input", () => {
      const A = p.value;
      t.updateSettings((_) => {
        _.prompts[b] = $ && A === $.defaultText ? "" : A;
      }), t.refreshTokensOnly();
    });
  }), e.querySelectorAll('[data-action="reset-prompt"]').forEach((p) => {
    p.addEventListener("click", async () => {
      const b = p.getAttribute("data-key");
      t.resetPrompt(b), await t.refreshTokensOnly(), qt(e, t);
    });
  });
  const I = e.querySelector('[data-action="check-update"]'), E = e.querySelector("[data-fg-update-status]"), C = {
    "up-to-date": () => "已是最新",
    "update-available": (p) => `发现 v${p.remoteVersion}`,
    error: (p) => p.error || "检查失败"
  };
  function M(p) {
    var A;
    if (!I) return;
    const b = p.status === "checking";
    if (I.disabled = b, I.innerHTML = b ? `${R.spinner}<span>检查中</span>` : `<span>${p.status === "update-available" ? "查看更新" : "检查更新"}</span>`, !E) return;
    const $ = ((A = C[p.status]) == null ? void 0 : A.call(C, p)) || "";
    E.textContent = $, E.title = $;
  }
  function L(p) {
    tr({
      localVersion: p.localVersion,
      remoteVersion: p.remoteVersion,
      changelogText: p.changelogText,
      onUpdate: () => fr(t.host)
    });
  }
  M(r), I == null || I.addEventListener("click", async () => {
    const p = $t();
    if (p.status === "update-available") {
      L(p);
      return;
    }
    M({ ...p, status: "checking" });
    const b = await dr();
    I.isConnected && (M(b), b.status === "update-available" && L(b));
  });
}
const pr = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], fe = 560, P = 280, F = 280;
function Bt(e, t) {
  return [
    `<defs><g id="${e}">${t}</g></defs>`,
    `<use href="#${e}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${e}" class="fg-carve-groove"/>`,
    `<use href="#${e}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`
  ].join("");
}
function Ht(e, t, n, r, o, i, s, a, u) {
  const l = n - r;
  return `<path d="${[
    `M${e - o} ${n}`,
    `C${e - o * 1.25} ${n - r * 0.4}, ${e + i * o * 1.55} ${n - r * 0.62}, ${e + i * o * 0.32} ${l}`,
    `C${e + i * o * 0.75} ${n - r * 0.54}, ${e + o * 0.52} ${n - r * 0.27}, ${e + o} ${n}`,
    "Z"
  ].join(" ")}" fill="currentColor" fill-opacity="${a}" stroke-width="${u}" transform="rotate(${s} ${e} ${t})"/>`;
}
const ee = {
  solarEye: '<path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" stroke-width="1.05"/><circle r="3.2" fill="currentColor" stroke="none"/><line x1="0" y1="-11" x2="0" y2="-6.5" stroke-width="0.85"/><line x1="0" y1="6.5" x2="0" y2="11" stroke-width="0.85"/>',
  crescent: '<path d="M3 -9 A9 9 0 1 0 3 9 A6.8 6.8 0 1 1 3 -9 Z" fill="currentColor" fill-opacity="0.32" stroke-width="0.95"/><path d="M8 -3 L9.5 0 L8 3 L6.5 0 Z" fill="currentColor" stroke="none"/>',
  triangle: '<polygon points="0,-10 9,7 -9,7" stroke-width="1"/><line x1="-11" y1="-1" x2="11" y2="-1" stroke-width="0.9"/><circle cx="0" cy="2" r="1.6" fill="currentColor" stroke="none"/>',
  planetary: '<circle cx="0" cy="-4" r="5" stroke-width="1"/><line x1="0" y1="1" x2="0" y2="11" stroke-width="1"/><line x1="-5.5" y1="6.5" x2="5.5" y2="6.5" stroke-width="0.95"/><path d="M-6 -10 Q0 -6 6 -10" stroke-width="0.85"/>',
  eclipse: '<circle r="7.5" stroke-width="0.95"/><circle cx="3" cy="0" r="4.5" stroke-width="0.8"/><line x1="0" y1="-12" x2="0" y2="12" stroke-width="0.85"/>',
  diamondStar: '<path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.8"/>',
  dottedNode: '<circle r="2.2" fill="currentColor" stroke="none"/><circle r="6" stroke-width="0.7" stroke-dasharray="2 3"/>'
};
function et(e, t, n, r, o = 10, i = "0.32") {
  const s = [`<circle cx="${e}" cy="${t}" r="${n}" stroke-width="1.1"/>`], a = r - n, u = t - n + 0.6;
  for (let l = 0; l < o; l++) {
    const c = l % 2 === 0, d = c ? a : a * 0.68, f = c ? n * 0.42 : n * 0.3;
    s.push(Ht(e, t, u, d, f, c ? 1 : -1, l * 360 / o, i, "0.9"));
  }
  return s.join("");
}
function mr() {
  const e = [];
  for (let n = 0; n < 24; n++) {
    const r = n % 2 === 0, o = n % 6 === 0, i = o ? 44 : r ? 33 : 19, s = o ? 11.5 : r ? 8.5 : 5.5;
    e.push(
      Ht(P, F, F - 185, i, s, r ? 1 : -1, n * 15, r ? "0.26" : "0.18", o ? "1.1" : "0.85")
    );
  }
  e.push(
    '<path d="M 74 344 A 216 216 0 0 1 258 65" stroke-width="0.85" stroke-dasharray="14 6 3 6" opacity="0.72"/>',
    '<path d="M 52 296 A 229 229 0 0 1 214 60" stroke-width="0.6" opacity="0.48"/>'
  );
  const t = [
    { deg: 318, r: 228, svg: ee.solarEye },
    { deg: 288, r: 224, svg: ee.crescent },
    { deg: 342, r: 226, svg: ee.triangle },
    { deg: 262, r: 220, svg: ee.planetary },
    { deg: 14, r: 226, svg: ee.eclipse },
    { deg: 302, r: 238, svg: ee.diamondStar },
    { deg: 330, r: 210, svg: ee.dottedNode }
  ];
  for (const n of t) {
    const r = (n.deg - 90) * Math.PI / 180, o = (P + Math.cos(r) * n.r).toFixed(1), i = (F + Math.sin(r) * n.r).toFixed(1);
    e.push(`<g transform="translate(${o} ${i}) rotate(${n.deg})">${n.svg}</g>`);
  }
  return e.join("");
}
function gr() {
  const e = [];
  for (let i = 0; i < 60; i++) {
    const s = i * 6, a = i % 15 === 0, u = i % 5 === 0;
    a ? e.push(
      `<path d="M${P} 99 L${P + 3.2} 108 L${P} 115 L${P - 3.2} 108 Z" fill="currentColor" stroke="none" transform="rotate(${s} ${P} ${F})"/>`
    ) : u ? e.push(
      `<line x1="${P}" y1="101" x2="${P}" y2="112" stroke-width="1.35" transform="rotate(${s} ${P} ${F})"/>`
    ) : e.push(
      `<line x1="${P}" y1="102.5" x2="${P}" y2="107.5" stroke-width="0.7" opacity="0.55" transform="rotate(${s} ${P} ${F})"/>`
    );
  }
  const t = [0, 45, 90, 135].map((i) => `<line x1="${P}" y1="166" x2="${P}" y2="394" stroke-width="0.55" opacity="${i % 90 === 0 ? "0.35" : "0.2"}" transform="rotate(${i} ${P} ${F})"/>`).join(""), n = pr.map(
    (i, s) => `<text x="${P}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${s * 30} ${P} ${F})">${i}</text>`
  ).join(""), r = Array.from({ length: 12 }, (i, s) => {
    const a = s * 30 + 15;
    return `<circle cx="${P}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${a} ${P} ${F})"/>`;
  }).join(""), o = [
    mr(),
    `<circle cx="${P}" cy="${F}" r="186" stroke-width="1.5"/>`,
    `<circle cx="${P}" cy="${F}" r="179" stroke-width="0.7" opacity="0.6"/>`,
    `<circle cx="${P}" cy="${F}" r="174" stroke-width="0.95" opacity="0.82"/>`,
    `<circle cx="${P}" cy="${F}" r="122" stroke-width="1.15" opacity="0.85"/>`,
    `<circle cx="${P}" cy="${F}" r="115" stroke-width="0.65" stroke-dasharray="2 5.5" opacity="0.62"/>`,
    `<circle cx="${P}" cy="${F}" r="82" stroke-width="0.65" opacity="0.4"/>`,
    t,
    e.join(""),
    n,
    r
  ].join("");
  return [
    `<svg class="fg-clock-layer fg-clock-dial" viewBox="0 0 ${fe} ${fe}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    Bt("fg-clock-dial-def", o),
    "</svg>"
  ].join("");
}
function wt(e, t) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${e}" viewBox="0 0 ${fe} ${fe}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t}</svg>`,
    "</div>"
  ].join("");
}
const yr = [
  '<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>',
  '<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>',
  et(P, 168, 7.5, 22, 8, "0.32"),
  `<circle cx="${P}" cy="338" r="5" stroke-width="1.1"/>`
].join(""), hr = [
  '<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>',
  et(P, 134, 6.2, 20, 10, "0.3"),
  '<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>',
  '<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>'
].join(""), br = [
  et(P, F, 8.5, 19, 8, "0.26"),
  `<circle cx="${P}" cy="${F}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${P}" cy="${F}" r="2.2" fill="currentColor" stroke="none"/>`
].join(""), vr = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  gr(),
  wt("fg-clock-hour", yr),
  wt("fg-clock-minute", hr),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${fe} ${fe}" fill="none" stroke="currentColor" aria-hidden="true">${Bt("fg-clock-pivot-def", br)}</svg>`,
  "</div>"
].join("");
function ve(e, t) {
  return String(e).padStart(t, "0");
}
const $r = `<svg class="fg-time-geo" viewBox="0 0 460 156" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polygon points="206,6 272,72 206,138 140,72" stroke-width="0.95" opacity="0.72"/>
  <polygon points="206,22 256,72 206,122 156,72" stroke-width="0.55" stroke-dasharray="3 4" opacity="0.4"/>
  <polygon points="276,42 320,86 276,130 232,86" fill="currentColor" fill-opacity="0.03" stroke-width="0.85" opacity="0.64"/>
  <polygon points="276,58 304,86 276,114 248,86" stroke-width="0.5" stroke-dasharray="2.5 3.5" opacity="0.34"/>
  <line x1="138" y1="56" x2="182" y2="12" stroke-width="0.72" opacity="0.46"/>
  <line x1="288" y1="134" x2="326" y2="96" stroke-width="0.72" opacity="0.46"/>
  <line x1="72" y1="114" x2="388" y2="38" stroke-width="0.65" opacity="0.46"/>
  <g transform="translate(112 54) rotate(-14)" opacity="0.64">${ee.crescent}</g>
  <g transform="translate(348 104)" opacity="0.64">${ee.diamondStar}</g>
</svg>`;
function wr(e) {
  const t = Pe(e);
  if (!t)
    return `<span class="fg-time-text fg-time-plaster">${S(e || "未记录")}</span>`;
  const n = ve(t.year, 4), r = ve(t.month, 2), o = ve(t.day, 2), i = `${ve(t.hour, 2)}:${ve(t.minute, 2)}`;
  return `
    <span class="fg-time-compose">
      <span class="fg-time-year">${n}</span>
      <span class="fg-time-date-hero">
        <span class="fg-time-plaster">${r}</span><span class="fg-time-slash">/</span><span class="fg-time-plaster">${o}</span>
      </span>
      <span class="fg-time-clock-sub">${i}</span>
    </span>
  `;
}
function xr(e, t) {
  var o, i;
  const n = t.getState(), r = n.clues.length ? n.clues.map(
    (s) => `
        <article class="fg-card fg-clue-card" data-clue-name="${S(s.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${S(s.name)}</span>
              ${Number.isInteger(s.updatedFloor) && s.updatedFloor >= 0 ? `<span class="fg-pill">${s.updatedFloor}F</span>` : ""}
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${R.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${R.trash}</button>
            </div>
          </div>
          ${s.detail ? `<div class="fg-clue-detail">${S(s.detail)}</div>` : ""}
          ${s.direction ? `<div class="fg-clue-dir">${S(s.direction)}</div>` : ""}
        </article>
      `
  ).join("") : `
      <div class="fg-empty">
        ${R.empty}
        <span>暂无伏笔</span>
      </div>
    `;
  e.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${$r}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${wr(n.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title">
          <span class="fg-accent-icon">${R.clue}</span>
          <span class="fg-section-text">伏笔</span>
        </div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${R.plus}</button>
      </div>

      <div class="fg-clue-grid">${r}</div>
    </div>
  `, (o = e.querySelector('[data-action="edit-time"]')) == null || o.addEventListener("click", async () => {
    const s = await Ut({
      title: "编辑时间",
      value: n.time || "",
      rows: 2,
      placeholder: `${Ie}（留空恢复自动记录）`
    });
    s !== null && (In(t.host, s), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), (i = e.querySelector('[data-action="add-clue"]')) == null || i.addEventListener("click", async () => {
    const s = await yt({ title: "新增伏笔" });
    s && (ft(t.host, s), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), e.querySelectorAll("[data-clue-name]").forEach((s) => {
    var l, c;
    const a = s.getAttribute("data-clue-name"), u = n.clues.find((d) => d.name === a);
    (l = s.querySelector('[data-action="edit-clue"]')) == null || l.addEventListener("click", async () => {
      const d = await yt({ title: "编辑伏笔", initial: u });
      d && (ft(t.host, d, a), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    }), (c = s.querySelector('[data-action="del-clue"]')) == null || c.addEventListener("click", async () => {
      await $e({
        title: "删除伏笔",
        message: `确认移除「${a}」？`
      }) && (Pn(t.host, a), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    });
  });
}
function Vt(e, t, n) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${S(e)}" data-select-kind="${t}"${n ? " checked" : ""}>
      <span class="fg-check-box">${R.check}</span>
    </label>
  `;
}
function Tr(e, t) {
  return `
    <div class="fg-child-item" data-digest-uid="${S(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${S(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${t ? " disabled" : ""}>${R.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${R.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${R.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${S(e.mem)}</div>
    </div>
  `;
}
function Er(e, t, n) {
  const r = `r:${e.id}`, o = t.has(r), i = !e.collapsed || e.forceOpen, s = e.sourceMode === z.BODY ? "正文" : "摘要";
  return `
    <article class="fg-card fg-rollup-card${i ? " is-open" : ""}${o ? " is-selected" : ""}" data-rollup-id="${S(e.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${Vt(r, "rollup", o)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${i}">
            <span class="fg-chevron">${R.chevron}</span>
            <span class="fg-card-title">第 ${S(e.floorRangeLabel)} 层</span>
          </button>
          <span class="fg-pill">${e.digestCount} 条</span>
          <span class="fg-pill">${s}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${R.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${R.trash}</button>
        </div>
      </div>

      <div class="fg-preview-grid">
        <div class="fg-collapse-inner">
          <div class="fg-item-text fg-rollup-preview">${S(e.text)}</div>
        </div>
      </div>

      <div class="fg-collapse-grid">
        <div class="fg-collapse-inner">
          <div class="fg-child-list">
            ${e.children.map((a) => Tr(a, n)).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}
function kr(e, t, n) {
  const r = `d:${e.uid}`, o = t.has(r);
  return `
    <article class="fg-card fg-digest-card${o ? " is-selected" : ""}" data-digest-uid="${S(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${Vt(r, "digest", o)}
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${S(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${n ? " disabled" : ""}>${R.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${R.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${R.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${S(e.mem)}</div>
    </article>
  `;
}
function Sr(e) {
  let t = "";
  const n = /* @__PURE__ */ new Set();
  function r() {
    n.clear();
  }
  function o(l) {
    return e.host.getChat().find((d) => Y(d) === l) || null;
  }
  function i(l, { busy: c, disabled: d, label: f, idleIcon: m }) {
    if (!l) return;
    l.disabled = d, l.setAttribute("aria-label", f), l.title = f;
    const y = c ? "busy" : "idle";
    l.dataset.iconState !== y && (l.dataset.iconState = y, l.innerHTML = c ? R.spinner : m);
  }
  function s(l) {
    var f, m;
    l.innerHTML = `
      <div class="fg-view-stack" data-fg-memory-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            ${R.search}
            <input type="search" class="fg-search-input" value="${S(t)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="backfill"></button>
              <button type="button" class="fg-icon-btn" data-action="summarize"></button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-memory-content></div>
      </div>
    `;
    const c = l.querySelector(".fg-search-input");
    let d = !1;
    c == null || c.addEventListener("compositionstart", () => {
      d = !0;
    }), c == null || c.addEventListener("compositionend", () => {
      d = !1, t = c.value, a(l);
    }), c == null || c.addEventListener("input", () => {
      d || (t = c.value, a(l));
    }), (f = l.querySelector('[data-action="backfill"]')) == null || f.addEventListener("click", async () => {
      const y = e.extractRunner.getMissingCount();
      if (y <= 0 || e.extractRunner.isRunning() || !await $e({
        title: "补全缺失摘要",
        message: `当前缺失 ${y} 条摘要，应用后将逐层补全。`,
        confirmText: "应用"
      })) return;
      e.extractRunner.backfillMissing() > 0 && u(l);
    }), (m = l.querySelector('[data-action="summarize"]')) == null || m.addEventListener("click", async () => {
      const y = e.getSettings(), x = e.summaryRunner.getAvailableCount();
      if (x <= 0) return;
      const v = await Jn({
        availableCount: x,
        defaultCount: y.summary.defaultManualBatch
      });
      v && (e.updateSettings((w) => {
        w.summary.defaultManualBatch = v.count;
      }), await e.summaryRunner.run({
        count: v.count,
        mode: y.summary.sourceMode,
        trigger: "manual"
      }));
    });
  }
  function a(l) {
    var T, O;
    const c = l.querySelector("[data-fg-memory-content]");
    if (!c) return;
    const d = e.host.getChat(), f = De(e.host), m = qn(d, f, t), y = e.extractRunner.isRunning(), x = /* @__PURE__ */ new Set();
    for (const k of m)
      x.add(k.kind === "rollup" ? `r:${k.id}` : `d:${k.uid}`);
    for (const k of Array.from(n))
      x.has(k) || n.delete(k);
    const v = m.length ? m.map((k) => k.kind === "rollup" ? Er(k, n, y) : kr(k, n, y)).join("") : `
        <div class="fg-empty">
          ${R.empty}
          <span>${t ? "无匹配记录" : "暂无摘要"}</span>
        </div>
      `, w = x.size > 0 && n.size === x.size;
    c.innerHTML = `
      ${n.size > 0 ? `
        <div class="fg-batch-bar">
          <span class="fg-meta">已选 ${n.size} 项</span>
          <div class="fg-row-actions">
            <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="${w ? "取消全选" : "全选"}" title="${w ? "取消全选" : "全选"}">${w ? R.deselectAll : R.selectAll}</button>
            <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${R.trash}</button>
          </div>
        </div>
      ` : ""}

      <div class="fg-list">${v}</div>
    `, (T = c.querySelector('[data-action="toggle-all"]')) == null || T.addEventListener("click", () => {
      n.size === x.size ? n.clear() : x.forEach((k) => n.add(k)), a(l);
    }), (O = c.querySelector('[data-action="batch-delete"]')) == null || O.addEventListener("click", async () => {
      if (!await $e({
        title: "批量删除",
        message: `确认删除选中的 ${n.size} 项？`
      })) return;
      const D = [];
      let I = !1;
      for (const E of n)
        if (E.startsWith("r:"))
          D.push(E.slice(2));
        else if (E.startsWith("d:")) {
          const C = o(E.slice(2));
          C && dt(C) && (I = !0);
        }
      D.length > 0 && Kn(e.host, D), n.clear(), I && await e.host.saveChat(), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
    }), c.querySelectorAll("[data-select-key]").forEach((k) => {
      k.addEventListener("change", () => {
        const D = k.getAttribute("data-select-key");
        k.checked ? n.add(D) : n.delete(D), a(l);
      });
    }), c.querySelectorAll("[data-rollup-id]").forEach((k) => {
      var E, C, M;
      const D = k.getAttribute("data-rollup-id"), I = f.find((L) => L.id === D);
      I && ((E = k.querySelector('[data-action="toggle-rollup"]')) == null || E.addEventListener("click", async (L) => {
        var N;
        const h = Fn(e.host, D);
        if (h === null) return;
        const g = !h;
        k.classList.toggle("is-open", g), (N = L.currentTarget) == null || N.setAttribute("aria-expanded", String(g)), await e.reconcile({ syncVisibility: !1, refreshUI: !1 });
      }), (C = k.querySelector('[data-action="edit-rollup"]')) == null || C.addEventListener("click", async () => {
        const L = await Ut({
          title: `编辑第 ${I.floorRangeLabel} 层总结`,
          value: I.text,
          rows: 8
        });
        L !== null && (Vn(e.host, D, L), await e.reconcile({ syncVisibility: !1, refreshUI: !0 }));
      }), (M = k.querySelector('[data-action="del-rollup"]')) == null || M.addEventListener("click", async () => {
        await $e({
          title: "删除总结",
          message: `删除后将恢复第 ${I.floorRangeLabel} 层的摘要列表。`
        }) && (Gn(e.host, D), n.delete(`r:${D}`), await e.reconcile({ syncVisibility: !0, refreshUI: !0 }));
      }));
    }), c.querySelectorAll("[data-digest-uid]").forEach((k) => {
      var E, C, M;
      const D = k.getAttribute("data-digest-uid"), I = o(D);
      I && ((E = k.querySelector('[data-action="regen-digest"]')) == null || E.addEventListener("click", () => {
        e.extractRunner.regenerate(D) && u(l);
      }), (C = k.querySelector('[data-action="edit-digest"]')) == null || C.addEventListener("click", async () => {
        const L = ne(I, j), h = await Qn({
          title: "编辑摘要",
          time: (L == null ? void 0 : L.time) || "",
          mem: (L == null ? void 0 : L.mem) || ""
        });
        h && (Rn(I, h.mem, h.time), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 }));
      }), (M = k.querySelector('[data-action="del-digest"]')) == null || M.addEventListener("click", async () => {
        await $e({
          title: "删除摘要",
          message: "确认删除该楼层摘要？"
        }) && (dt(I), n.delete(`d:${D}`), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 }));
      }));
    });
  }
  function u(l) {
    l.querySelector("[data-fg-memory-view]") || s(l);
    const c = l.querySelector(".fg-search-input");
    c && document.activeElement !== c && c.value !== t && (c.value = t);
    const d = e.summaryRunner.getAvailableCount(), f = e.summaryRunner.isRunning(), m = e.extractRunner.getMissingCount(), y = e.extractRunner.isRunning();
    i(l.querySelector('[data-action="backfill"]'), {
      busy: y,
      disabled: m === 0 || y,
      label: `补全缺失摘要（${m}）`,
      idleIcon: R.memory
    }), i(l.querySelector('[data-action="summarize"]'), {
      busy: f,
      disabled: d === 0 || f,
      label: "总结",
      idleIcon: R.sparkle
    }), a(l);
  }
  return { render: u, resetSelection: r };
}
const xe = [
  { id: "state", num: "I", label: "状态", title: Le, sub: "FATE · GLIMMER", icon: R.state },
  { id: "memory", num: "II", label: "记忆", title: "命运无新意", sub: "NIHIL NOVI SUB SOLE", icon: R.memory },
  { id: "settings", num: "III", label: "设置", title: "在故事之外", sub: "BEYOND THE TALE", icon: R.settings }
], Ar = 1400;
function xt(e) {
  return xe.find((t) => t.id === e) || xe[0];
}
function Mr(e, t) {
  const n = document.createElement(t ? "h2" : "div");
  n.className = `fg-title-layer${t ? " is-current" : " is-leaving"}`, t || n.setAttribute("aria-hidden", "true");
  const r = S(e);
  return n.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${r}</span></span><span class="fg-title-reflect" aria-hidden="true">${r}</span>`, n;
}
function Tt(e, t, n) {
  const r = document.createElement("span");
  return r.className = `${e}${n ? " is-current" : " is-leaving"}`, r.setAttribute("aria-hidden", "true"), r.textContent = t, r;
}
function Ye(e, t, n, r, o) {
  if (!e) return;
  if (!o || n === null) {
    e.replaceChildren(t(r, !0));
    return;
  }
  const i = t(r, !0);
  i.classList.add("is-entering"), e.replaceChildren(t(n, !1), i);
}
function Cr(e) {
  let t = "memory", n = !1, r = null, o = null, i = null, s = null, a = null, u = null, l = null, c = null, d = null, f = null, m = null, y = null, x = null, v = null;
  const w = Sr(e);
  function T() {
    x && clearTimeout(x), x = setTimeout(() => {
      o == null || o.querySelectorAll(".is-leaving").forEach((p) => p.remove()), o == null || o.querySelectorAll(".is-entering").forEach((p) => p.classList.remove("is-entering")), i == null || i.classList.remove("is-rippling"), x = null;
    }, Ar);
  }
  function O(p = !1) {
    if (!f) return;
    const b = Math.max(0, xe.findIndex((_) => _.id === t)), $ = xe[b];
    f.style.transform = `translateX(${b * 100}%)`, o == null || o.querySelectorAll(".fg-tab").forEach((_) => {
      const B = _.getAttribute("data-tab") === t;
      _.classList.toggle("is-active", B), _.setAttribute("aria-selected", String(B));
    });
    const A = m == null ? void 0 : m.querySelector(".fg-tab-indicator-num.is-current");
    Ye(
      m,
      (_, B) => Tt("fg-tab-indicator-num", _, B),
      A ? A.textContent || "" : null,
      $.num,
      p
    );
  }
  function k(p, b) {
    var B;
    if (!s || !a) return;
    const $ = xt(p), A = s.querySelector(".fg-title-layer.is-current"), _ = a.querySelector(".fg-masthead-sub.is-current");
    if (s.style.setProperty("--fg-title-chars", String(Array.from($.title).length)), Ye(
      s,
      Mr,
      A ? ((B = A.querySelector(".fg-title-main")) == null ? void 0 : B.textContent) || "" : null,
      $.title,
      b
    ), Ye(
      a,
      (pe, re) => Tt("fg-masthead-sub", pe, re),
      _ ? _.textContent || "" : null,
      $.sub,
      b
    ), !b || !A) {
      i == null || i.classList.remove("is-rippling");
      return;
    }
    i && (i.classList.remove("is-rippling"), i.offsetWidth, i.classList.add("is-rippling")), T();
  }
  function D() {
    if (!u) return;
    u.querySelectorAll(".fg-card, .fg-group-card, .fg-empty").forEach((b, $) => {
      b.classList.remove("fg-stagger"), b.style.setProperty("--fg-i", String(Math.min($, 10))), b.offsetWidth, b.classList.add("fg-stagger");
    });
  }
  function I(p = !1) {
    u && (p && (u.classList.remove("is-entered"), u.offsetWidth), t === "state" ? xr(u, e) : t === "memory" ? w.render(u) : qt(u, e), p ? (D(), requestAnimationFrame(() => u.classList.add("is-entered"))) : u.classList.add("is-entered"));
  }
  function E(p) {
    if (!l || !p) return;
    const b = Number(p.total) || 0, $ = Number(p.state) || 0, A = Number(p.memory) || 0;
    l.innerHTML = `总计 <strong>${b}</strong> tok`, c && (c.textContent = `记忆 ${A} · 状态 ${$}`);
  }
  function C(p) {
    if (!d) return;
    const b = (p == null ? void 0 : p.type) || "idle", $ = (p == null ? void 0 : p.text) || "";
    d.className = `fg-status-bar${b !== "idle" && $ ? ` is-visible is-${b}` : ""}`, d.innerHTML = $ ? `${b === "busy" ? R.spinner : ""}<span>${S($)}</span>` : "";
  }
  function M() {
    var b;
    if (r) return;
    const p = xt(t);
    r = document.createElement("div"), r.className = "fg-overlay", r.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${S(Le)}">
        ${vr}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${R.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${xe.map(
      ($) => `
              <button type="button" class="fg-tab" role="tab" data-tab="${$.id}">
                <span class="fg-btn-icon">${$.icon}</span>
                <span class="fg-btn-label">${$.label}</span>
              </button>
            `
    ).join("")}
          </nav>
        </header>

        <div class="fg-status-bar" data-fg-status aria-live="polite"></div>
        <main class="fg-body is-entered" data-fg-body></main>

        <footer class="fg-footer">
          <span class="fg-footer-breakdown" data-fg-token-breakdown>记忆 0 · 状态 0</span>
          <span class="fg-footer-total" data-fg-tokens>总计 <strong>0</strong> tok</span>
        </footer>
      </section>
    `, document.body.appendChild(r), o = r.querySelector(".fg-panel"), i = r.querySelector("[data-fg-masthead]"), s = r.querySelector("[data-fg-title-stage]"), a = r.querySelector("[data-fg-sub-stage]"), u = r.querySelector("[data-fg-body]"), l = r.querySelector("[data-fg-tokens]"), c = r.querySelector("[data-fg-token-breakdown]"), d = r.querySelector("[data-fg-status]"), f = r.querySelector("[data-fg-indicator]"), m = r.querySelector("[data-fg-indicator-num]"), r.addEventListener("click", ($) => {
      $.target === r && h();
    }), (b = r.querySelector("[data-fg-close]")) == null || b.addEventListener("click", h), r.querySelectorAll(".fg-tab").forEach(($) => {
      $.addEventListener("click", () => {
        const A = $.getAttribute("data-tab");
        !A || A === t || (t = A, O(!0), k(A, !0), I(!0));
      });
    }), document.addEventListener("keydown", ($) => {
      $.key === "Escape" && n && !document.querySelector(".fg-dialog-backdrop") && h();
    }), O(), k(p.id, !1), E(e.getTokenStats()), C(e.getStatus());
  }
  function L() {
    M(), Dt(r), n = !0, v == null || v(), v = _t(r), I(!0), E(e.getTokenStats()), C(e.getStatus()), requestAnimationFrame(() => r.classList.add("is-open"));
  }
  function h() {
    !r || !n || (n = !1, v == null || v(), v = null, r.classList.remove("is-open"));
  }
  function g() {
    n ? h() : L();
  }
  function N() {
    const p = document.getElementById("extensionsMenu");
    if (!p) return !1;
    if (document.getElementById("fg-extensions-menu-btn")) return !0;
    const b = document.createElement("div");
    b.id = "fg-extensions-menu-btn", b.className = "list-group-item flex-container flexGap5 fg-menu-entry", b.setAttribute("role", "button"), b.setAttribute("tabindex", "0"), b.innerHTML = `<span class="fg-menu-icon">${R.glimmer}</span><span class="fg-menu-text">${S(Le)}</span>`;
    const $ = () => {
      p.style.display = "none", g();
    };
    return b.addEventListener("click", $), b.addEventListener("keydown", (A) => {
      (A.key === "Enter" || A.key === " ") && (A.preventDefault(), $());
    }), p.appendChild(b), !0;
  }
  function V() {
    N() || (y = new MutationObserver(() => {
      N() && y && (y.disconnect(), y = null);
    }), y.observe(document.body, { childList: !0, subtree: !0 }));
  }
  function q() {
    n && I(!1);
  }
  function K() {
    !n || t !== "memory" || !u || w.render(u);
  }
  return {
    mount: V,
    open: L,
    close: h,
    refresh: q,
    refreshMemory: K,
    updateTokens: E,
    updateStatus: C,
    resetSelection: () => w.resetSelection()
  };
}
function Rr({ host: e }) {
  const t = nn((h) => e.countTokens(h)), n = tn({ host: e });
  let r = ue(e), o = { type: "idle", text: "" }, i = { state: 0, memory: 0, total: 0 }, s = null, a = null, u = null, l = null, c = 0, d = null;
  function f(h = {}) {
    const g = Z(e);
    return Pt(e.getChat(), (g == null ? void 0 : g.manualState) || null, j, h);
  }
  function m(h) {
    var g;
    l && (clearTimeout(l), l = null), o = h || { type: "idle", text: "" }, d == null || d.updateStatus(o), o.type !== "idle" && o.text && ((g = e.notify) == null || g.call(e, o.type, o.text, Le)), o.type !== "idle" && o.type !== "busy" && (l = setTimeout(() => {
      o = { type: "idle", text: "" }, d == null || d.updateStatus(o);
    }, 4500));
  }
  async function y() {
    r = ue(e);
    const h = e.getChat(), g = De(e), N = { excludeTail: c }, V = f(N), q = jn(h, g, r, N), { memory: K, state: p, text: b } = yn(
      r,
      V,
      q
    ), $ = ut(r), { protocolTarget: A, protocolChatDepth: _ } = r.inject;
    b ? e.setPrompt(Ce.CONTEXT, b, it, Xt, st) : e.clearPrompt(Ce.CONTEXT), $ && A === Q.CHAT ? e.setPrompt(Ce.PROTOCOL, $, it, _, st) : e.clearPrompt(Ce.PROTOCOL);
    const B = await t.measureSections({
      memory: K,
      state: p,
      protocol: $
    });
    i = {
      memory: B.memory + B.protocol,
      state: B.state,
      total: B.total
    }, d == null || d.updateTokens(i);
  }
  async function x() {
    const h = Z(e);
    if (!h) return;
    const g = e.getChat(), N = Zn(
      g,
      h.rollups,
      r,
      h.hiddenByPluginUids,
      { excludeTail: c }
    ), V = h.hiddenByPluginUids.join(","), q = N.nextPluginHiddenUids.join(",");
    h.hiddenByPluginUids = N.nextPluginHiddenUids;
    let K = V !== q;
    for (const [p, b] of N.hideRanges)
      await e.hideRange(p, b, !1), K = !0;
    for (const [p, b] of N.unhideRanges)
      await e.hideRange(p, b, !0), K = !0;
    K && e.saveMetadata();
  }
  function v(h, g) {
    return h ? {
      syncAll: !!(h.syncAll || g.syncAll),
      messageId: g.syncAll || h.syncAll ? null : g.messageId ?? h.messageId ?? null,
      extractMessageId: g.extractMessageId ?? h.extractMessageId ?? null,
      syncVisibility: !!(h.syncVisibility || g.syncVisibility),
      rerenderBubbles: !!(h.rerenderBubbles || g.rerenderBubbles),
      checkAuto: !!(h.checkAuto || g.checkAuto),
      checkExtract: !!(h.checkExtract || g.checkExtract),
      persistChat: !!(h.persistChat || g.persistChat),
      refreshUI: !!(h.refreshUI || g.refreshUI)
    } : { ...g };
  }
  async function w(h) {
    var N, V;
    let g = h;
    for (; g; ) {
      r = ue(e);
      const q = e.getChat();
      let K = !1;
      const p = ($) => e.getPromptMessageText($);
      if (g.syncAll ? K = Cn(q, U, p) : Number.isInteger(g.messageId) && q[g.messageId] && (K = Nt(q[g.messageId], U, p)), Bn(e), g.syncVisibility && await x(), g.rerenderBubbles && e.rerenderAiMessages(), await y(), K && g.persistChat && await e.saveChat(), g.refreshUI && (d == null || d.refresh()), a) {
        g = a, a = null;
        continue;
      }
      let b = !1;
      if (g.checkExtract && c === 0 && r.enabled && ((N = r.secondaryApi) != null && N.useForDigest) && Number.isInteger(g.extractMessageId)) {
        const $ = q[g.extractMessageId], A = $ && !$.is_user ? Y($) : "";
        A && (b = E.enqueue(A, { force: !1 }));
      }
      g.checkAuto && ((V = r.secondaryApi) != null && V.useForDigest && (b || E.isRunning()) || I.maybeAutoRun()), g = null;
    }
  }
  function T(h = {}) {
    const g = {
      syncAll: !1,
      messageId: null,
      extractMessageId: null,
      syncVisibility: !0,
      rerenderBubbles: !1,
      checkAuto: !1,
      checkExtract: !1,
      persistChat: !1,
      refreshUI: !0,
      ...h
    };
    return s ? (a = v(a, g), s) : (s = w(g).finally(() => {
      s = null;
    }), s);
  }
  function O() {
    u && (clearTimeout(u), u = null);
  }
  function k(h = {}, g = 30) {
    a = v(a, h), !u && (u = setTimeout(() => {
      u = null;
      const N = a;
      a = null, N && T(N);
    }, g));
  }
  const D = () => T({
    syncAll: !1,
    syncVisibility: !0,
    checkAuto: !1,
    refreshUI: !0
  }), I = zn({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onStateChange: () => d == null ? void 0 : d.refreshMemory(),
    onAfterChange: D
  }), E = On({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onAfterFloor: D,
    onQueueDrained: ({ wroteAny: h }) => {
      var g;
      d == null || d.refresh(), h && ((g = r.secondaryApi) != null && g.useForDigest) && I.maybeAutoRun();
    }
  }), C = {
    host: e,
    llmService: n,
    getSettings: () => r,
    updateSettings(h) {
      return r = $n(e, h), r;
    },
    resetPrompt(h) {
      return r = wn(e, h), r;
    },
    getState: f,
    getTokenStats: () => i,
    getStatus: () => o,
    summaryRunner: I,
    extractRunner: E,
    reconcile: T,
    refreshTokensOnly: y,
    saveChatAndReconcile: async (h = {}) => {
      await e.saveChat(), await T(h);
    }
  };
  d = Cr(C), d.mount();
  const M = e.eventTypes;
  e.on(M.CHAT_CHANGED, () => {
    c = 0, E.cancelAll(), d == null || d.resetSelection(), k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 50);
  }), e.on(M.CHAT_COMPLETION_PROMPT_READY, (h) => {
    if (n.isMainCallActive() || (r = ue(e), r.inject.protocolTarget !== Q.PRESET)) return;
    const g = ut(r);
    g && pn(h == null ? void 0 : h.chat, g, r.inject.protocolPresetDepth);
  }), e.on(M.GENERATION_AFTER_COMMANDS, (h, g, N) => {
    var q;
    if (N || h !== "swipe") return;
    const V = e.getChat();
    if (!(!V.length || (q = V[V.length - 1]) != null && q.is_user))
      return c = 1, O(), T({
        syncAll: !1,
        syncVisibility: !0,
        refreshUI: !1
      });
  });
  const L = () => {
    c !== 0 && (c = 0, k({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !0
    }, 30));
  };
  return e.on(M.GENERATION_ENDED, L), e.on(M.GENERATION_STOPPED, L), e.on(M.MESSAGE_RECEIVED, (h) => {
    c = 0;
    const g = Number(h);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      extractMessageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      checkExtract: !0,
      checkAuto: !0,
      persistChat: !0,
      refreshUI: !0
    }, 40);
  }), e.on(M.MESSAGE_SENT, () => {
    k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 40);
  }), e.on(M.MESSAGE_SWIPED, (h) => {
    const g = Number(h);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      extractMessageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      checkExtract: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_SWIPE_DELETED, (h) => {
    const g = Number(h == null ? void 0 : h.messageId);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_EDITED, (h) => {
    const g = Number(h);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_DELETED, () => (c = 0, E.cancelAll(), O(), T({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }))), e.on(M.CHARACTER_MESSAGE_RENDERED, () => {
    k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 80);
  }), e.on(M.USER_MESSAGE_RENDERED, () => {
    k({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !1
    }, 80);
  }), e.installPromptTagFilter({
    tagName: U,
    shouldStrip: () => !!r.enabled
  }), e.installTagFilter({
    tagName: U,
    shouldHide: () => !!r.enabled
  }), T({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }), C;
}
const Et = Symbol.for("fateGlimmer.preparePromptPatched");
function Lr() {
  var e, t;
  return globalThis.DOMPurify || ((t = (e = globalThis.SillyTavern) == null ? void 0 : e.libs) == null ? void 0 : t.DOMPurify) || null;
}
function Ir(e, t) {
  if (e.tagName !== "P" || e.children.length !== 1 || e.children[0].tagName !== t) return !1;
  for (const n of e.childNodes)
    if (n.nodeType === 3 && n.data.trim()) return !1;
  return !0;
}
function Pr(e) {
  if (e.nextSibling) return;
  let t = e.previousSibling;
  for (; t && t.nodeType === 3 && !t.data.trim(); )
    t = t.previousSibling;
  t && t.nodeName === "BR" && t.remove();
}
function Nr(e) {
  return !e || e.role !== "assistant" || !e.name ? !1 : typeof e.identifier == "string" ? e.identifier.startsWith("chatHistory-") : !e.system_prompt && !e.marker;
}
function Or() {
  let e = !1, t = !1;
  function n() {
    return Yt();
  }
  return {
    get eventTypes() {
      return n().eventTypes;
    },
    getChat() {
      return Array.isArray(n().chat) ? n().chat : [];
    },
    getChatMetadata() {
      return n().chatMetadata || {};
    },
    getExtensionSettings() {
      return n().extensionSettings || {};
    },
    getNames() {
      const r = n();
      return {
        user: r.name1 || "用户",
        char: r.name2 || "角色"
      };
    },
    saveSettings() {
      var r, o;
      (o = (r = n()).saveSettingsDebounced) == null || o.call(r);
    },
    saveMetadata() {
      var r, o;
      (o = (r = n()).saveMetadataDebounced) == null || o.call(r);
    },
    async saveChat() {
      const r = n().saveChat;
      typeof r == "function" && await r();
    },
    async hideRange(r, o, i) {
      await Gt(r, o, i);
    },
    setPrompt(r, o, i, s, a) {
      var u, l;
      (l = (u = n()).setExtensionPrompt) == null || l.call(u, r, o, i, s, !1, a);
    },
    clearPrompt(r) {
      var o, i;
      (i = (o = n()).setExtensionPrompt) == null || i.call(o, r, "", -1, 0, !1, 0);
    },
    getRequestHeaders() {
      return nt();
    },
    async generateRaw(r) {
      return n().generateRaw(r);
    },
    async countTokens(r) {
      const o = n().getTokenCountAsync;
      if (typeof o == "function")
        return o(r);
    },
    // Apply ST's prompt-side regex pipeline so parsing & body rollups share the same cleaned view as prompts.
    getPromptMessageText(r) {
      const o = typeof (r == null ? void 0 : r.mes) == "string" ? r.mes : "";
      if (!o) return "";
      const i = r != null && r.is_user ? ot.USER_INPUT : ot.AI_OUTPUT;
      return Kt(o, i, { isPrompt: !0 });
    },
    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName: r, shouldStrip: o }) {
      var u;
      if (t) return !1;
      const i = (u = zt) == null ? void 0 : u.prototype;
      if (!i || typeof i.preparePrompt != "function") return !1;
      if (i.preparePrompt[Et])
        return t = !0, !0;
      const s = i.preparePrompt, a = function(c, d = null) {
        const f = s.call(this, c, d);
        return o() && Nr(f) && typeof f.content == "string" && (f.content = je(f.content, r)), f;
      };
      return a[Et] = !0, i.preparePrompt = a, t = !0, !0;
    },
    // Strip the record element during ST's own DOMPurify pass (before mount & before JS-Slash-Runner runs).
    installTagFilter({ tagName: r, shouldHide: o }) {
      if (e) return !1;
      const i = Lr();
      if (!(i != null && i.addHook)) return !1;
      const s = String(r || "").toUpperCase();
      return s ? (i.addHook("beforeSanitizeElements", (a, u, l) => {
        var c;
        if (!(!(l != null && l.MESSAGE_SANITIZE) || !o()) && !(!a || a.nodeType !== 1) && !((c = a.closest) != null && c.call(a, "pre, code"))) {
          if (Ir(a, s)) {
            a.textContent = "", a.remove();
            return;
          }
          a.tagName === s && (Pr(a), a.textContent = "", a.remove());
        }
      }), e = !0, !0) : !1;
    },
    // Only invoked when the user explicitly toggles tag hiding so live JS-Slash-Runner iframes stay untouched otherwise.
    rerenderAiMessages() {
      var i, s;
      const r = n(), o = document.querySelectorAll(".mes[mesid]");
      for (const a of o) {
        const u = Number(a.getAttribute("mesid")), l = (i = r.chat) == null ? void 0 : i[u];
        !Number.isInteger(u) || u < 0 || !l || l.is_user || (Ft(u, l, { rerenderMessage: !0 }), (s = r.eventSource) == null || s.emit(r.eventTypes.CHARACTER_MESSAGE_RENDERED, u));
      }
    },
    async updateExtension(r) {
      var a, u;
      const o = ((a = rt) == null ? void 0 : a[`third-party/${r}`]) ?? ((u = rt) == null ? void 0 : u[r]), i = o ? o === "global" : !0, s = await fetch("/api/extensions/update", {
        method: "POST",
        headers: nt(),
        credentials: "same-origin",
        body: JSON.stringify({ extensionName: r, global: i })
      });
      if (!s.ok) {
        const l = await s.text().catch(() => "");
        throw s.status === 403 ? new Error(
          l.trim() || "更新被拒绝（403），请确认当前账号有权限更新全局扩展"
        ) : new Error(l.trim() || `更新失败：HTTP ${s.status}`);
      }
      return s.json().catch(() => ({}));
    },
    notify(r, o, i = "") {
      var u;
      const s = globalThis.toastr;
      if (!s || !o) return;
      (u = s[r === "done" ? "success" : r === "error" ? "error" : r === "warn" ? "warning" : "info"]) == null || u.call(s, o, i);
    },
    on(r, o) {
      var i;
      r && ((i = n().eventSource) == null || i.on(r, o));
    }
  };
}
function kt() {
  const e = Or();
  Rr({ host: e });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", kt, { once: !0 }) : kt();
