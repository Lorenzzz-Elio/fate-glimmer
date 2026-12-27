import { getRequestHeaders as pt, updateMessageBlock as pn } from "/script.js";
import { hideChatMessageRange as gn } from "/scripts/chats.js";
import { extensionTypes as gt } from "/scripts/extensions.js";
import { regex_placement as yt, getRegexedString as yn } from "/scripts/extensions/regex/engine.js";
import { PromptManager as hn } from "/scripts/PromptManager.js";
import { getContext as bn } from "/scripts/st-context.js";
const G = "fateGlimmer", Be = "一刻命运粼粼", H = "fgrec", Yt = 1, Ue = {
  CONTEXT: `${G}_context`,
  PROTOCOL: `${G}_protocol`
}, ht = 1, bt = 0, vn = 9999, le = {
  CHAT: "chat",
  PRESET: "preset"
}, te = {
  DIGEST: "digest",
  BODY: "body"
}, ee = {
  EXTRACT_PROTOCOL: "promptExtractProtocol",
  EXTRACT_STANDALONE: "promptExtractStandalone",
  ROLLUP: "promptRollup",
  CHARACTERS_TEMPLATE: "promptCharactersTemplate",
  STATE_TEMPLATE: "promptStateTemplate",
  MEMORY_TEMPLATE: "promptMemoryTemplate"
}, Z = {
  enabled: !0,
  inject: {
    characters: !0,
    state: !0,
    protocolTarget: le.CHAT,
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
    sourceMode: te.DIGEST,
    defaultManualBatch: 40,
    maxTokens: 3e4
  },
  secondaryApi: {
    baseUrl: "",
    apiKey: "",
    model: "",
    useForDigest: !1,
    useForRollup: !1
  }
}, $n = 9e4, xn = "/api/backends/chat-completions/status", wn = "/api/backends/chat-completions/generate";
function vt(e) {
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
function Tn(e) {
  var n, r, i;
  const t = (i = (r = (n = e == null ? void 0 : e.choices) == null ? void 0 : n[0]) == null ? void 0 : r.message) == null ? void 0 : i.content;
  return typeof t == "string" ? t : Array.isArray(t) ? t.map((a) => typeof a == "string" ? a : (a == null ? void 0 : a.type) === "text" && a.text || "").join("") : "";
}
function kn(e, t) {
  const n = new AbortController();
  let r = !1;
  const i = () => n.abort(e.reason);
  e && (e.aborted ? n.abort(e.reason) : e.addEventListener("abort", i, { once: !0 }));
  const a = t > 0 ? setTimeout(() => {
    r = !0, n.abort(new Error("请求超时"));
  }, t) : null;
  return {
    signal: n.signal,
    didTimeout: () => r,
    cleanup() {
      a !== null && clearTimeout(a), e && e.removeEventListener("abort", i);
    }
  };
}
function $t(e, t) {
  var r;
  const n = ((r = e == null ? void 0 : e.error) == null ? void 0 : r.message) ?? (e == null ? void 0 : e.error) ?? (e == null ? void 0 : e.message);
  return typeof n == "string" && n.trim() ? n.trim() : t;
}
function An({ host: e, fetchImpl: t = globalThis.fetch, timeoutMs: n = $n }) {
  let r = 0;
  function i() {
    return r > 0;
  }
  async function a(l, c, u) {
    const f = kn(u, n);
    try {
      const d = await t(l, {
        method: "POST",
        headers: e.getRequestHeaders(),
        credentials: "same-origin",
        body: JSON.stringify(c),
        signal: f.signal
      }), b = await d.text().catch(() => "");
      let m = null;
      if (b)
        try {
          m = JSON.parse(b);
        } catch {
          m = null;
        }
      if (!d.ok)
        throw new Error($t(m, b.trim() || `HTTP ${d.status}`));
      if (m != null && m.error)
        throw new Error($t(m, "副 API 请求失败"));
      return m;
    } catch (d) {
      throw f.didTimeout() ? new Error("副 API 请求超时") : d;
    } finally {
      f.cleanup();
    }
  }
  async function s({ messages: l, maxTokens: c, signal: u, useSecondary: f, settings: d }) {
    if (!f) {
      r += 1;
      try {
        return await e.generateRaw({
          prompt: l,
          responseLength: c,
          trimNames: !1
        });
      } finally {
        r -= 1;
      }
    }
    const b = (d == null ? void 0 : d.secondaryApi) || {}, m = vt(b.baseUrl), y = String(b.model || "").trim();
    if (!y)
      throw new Error("请填写副 API 模型");
    const p = String(b.apiKey || "").trim(), g = {
      chat_completion_source: "openai",
      reverse_proxy: m,
      proxy_password: p,
      model: y,
      messages: l,
      stream: !1
    };
    Number.isFinite(Number(c)) && Number(c) > 0 && (g.max_tokens = Math.round(Number(c)));
    const $ = await a(wn, g, u);
    return Tn($);
  }
  async function o({ baseUrl: l, apiKey: c, signal: u }) {
    const f = vt(l), d = await a(
      xn,
      {
        chat_completion_source: "openai",
        reverse_proxy: f,
        proxy_password: String(c || "").trim()
      },
      u
    ), b = Array.isArray(d == null ? void 0 : d.data) ? d.data : [], m = /* @__PURE__ */ new Set(), y = [];
    for (const p of b) {
      const g = typeof p == "string" ? p.trim() : String((p == null ? void 0 : p.id) || "").trim();
      !g || m.has(g) || (m.add(g), y.push(g));
    }
    return y.sort((p, g) => p.localeCompare(g));
  }
  return { complete: s, fetchModels: o, isMainCallActive: i };
}
function En(e) {
  const t = /* @__PURE__ */ new Map(), n = 240;
  function r() {
    if (t.size <= n) return;
    const s = t.keys(), o = t.size - n;
    for (let l = 0; l < o; l++) {
      const c = s.next();
      if (c.done) break;
      t.delete(c.value);
    }
  }
  async function i(s) {
    const o = String(s ?? "");
    if (!o) return 0;
    if (t.has(o))
      return t.get(o);
    const l = await e(o);
    if (!Number.isFinite(l) || l < 0)
      return 0;
    const c = Math.round(l);
    return t.set(o, c), r(), c;
  }
  async function a(s) {
    const o = Object.entries(s || {}), l = {};
    let c = 0;
    for (const [u, f] of o) {
      const d = await i(f);
      l[u] = d, c += d;
    }
    return { ...l, total: c };
  }
  return { count: i, measureSections: a };
}
const Le = "YYYY-MM-DD HH:mm", Mn = "YYYY-MM-DD", Sn = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/, Cn = /^生日\s*[:：]?\s*(?=\d)/, Rn = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/, Ln = /^(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/;
function ce(e, t) {
  return String(e).padStart(t, "0");
}
function nt(e, t, n) {
  if (!Number.isInteger(e) || e < 0 || t < 1 || t > 12 || n < 1 || n > 31)
    return !1;
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.getUTCFullYear() === e && r.getUTCMonth() === t - 1 && r.getUTCDate() === n;
}
function Ie(e) {
  const t = String(e ?? "").trim();
  if (!t) return null;
  const n = t.match(Sn);
  if (!n) return null;
  const r = Number(n[1]), i = Number(n[2]), a = Number(n[3]), s = n[4] !== void 0 ? Number(n[4]) : 0, o = n[5] ?? n[6], l = o !== void 0 ? Number(o) : 0;
  return s < 0 || s > 23 || l < 0 || l > 59 || !nt(r, i, a) ? null : { year: r, month: i, day: a, hour: s, minute: l };
}
function De(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = Ie(t);
  return n ? `${ce(n.year, 4)}-${ce(n.month, 2)}-${ce(n.day, 2)} ${ce(n.hour, 2)}:${ce(n.minute, 2)}` : t;
}
function lt(e) {
  const t = String(e ?? "").trim().replace(Cn, "");
  if (!t) return null;
  const n = t.match(Rn);
  if (n) {
    const i = Number(n[1]), a = Number(n[2]), s = Number(n[3]);
    return nt(i, a, s) ? { kind: "full", year: i, month: a, day: s } : null;
  }
  const r = t.match(Ln);
  if (r) {
    const i = Number(r[1]), a = Number(r[2]);
    return nt(2e3, i, a) ? { kind: "monthDay", month: i, day: a } : null;
  }
  return null;
}
function Pe(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = lt(t);
  return n ? n.kind === "full" ? `${ce(n.year, 4)}-${ce(n.month, 2)}-${ce(n.day, 2)}` : `${ce(n.month, 2)}-${ce(n.day, 2)}` : t;
}
function Gt(e, t) {
  const n = lt(e);
  if (!n || n.kind !== "full") return null;
  const r = Ie(t);
  if (!r) return null;
  let i = r.year - n.year;
  return (r.month < n.month || r.month === n.month && r.day < n.day) && (i -= 1), i >= 0 ? i : null;
}
const rt = "char仅记录重要角色。首次登场必须填写；后续仅在固定外貌发生永久改变、补充明确生日时按需输出对应项更新（如char:名|生日:），已记录角色无变化不输出", ve = [
  {
    key: ee.EXTRACT_PROTOCOL,
    label: "随正文摘要",
    domId: "fg-prompt-extract-protocol",
    rows: 11,
    defaultText: [
      "[记忆格式]",
      `正文结束后，在回复末尾输出 <${H}> 格式。time、mem每次必填；char、clue为选填，无变化/无更新时省略。`,
      `1.time须具体填写 ${Le}，禁止模糊表达`,
      `2.${rt}`,
      "3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
      "4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。",
      "格式：",
      `<${H}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${H}>`
    ].join(`
`)
  },
  {
    key: ee.EXTRACT_STANDALONE,
    label: "副API摘要",
    domId: "fg-prompt-extract-standalone",
    rows: 13,
    defaultText: [
      "你是剧情记忆提取员。根据已知状态和本轮对话，只输出一个记忆标签块，不加任何解释。time、mem每次必填；char、clue为选填，无变化/无更新时省略。",
      `1.time须具体填写 ${Le}，禁止模糊表达；结合已有时间推进`,
      `2.${rt}`,
      "3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
      "4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。",
      "格式：",
      `<${H}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${H}>`,
      "",
      "已有状态：",
      "时间：{{time}}",
      "已知角色：",
      "{{characters}}",
      "伏笔：",
      "{{clues}}",
      "",
      "本轮对话：",
      "{{exchange}}"
    ].join(`
`)
  },
  {
    key: ee.ROLLUP,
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
    key: ee.CHARACTERS_TEMPLATE,
    label: "角色注入",
    domId: "fg-prompt-characters-template",
    rows: 4,
    defaultText: `[已知角色]
{{characters}}`
  },
  {
    key: ee.MEMORY_TEMPLATE,
    label: "记忆注入",
    domId: "fg-prompt-memory-template",
    rows: 4,
    defaultText: `[前情记忆]
{{memory}}`
  },
  {
    key: ee.STATE_TEMPLATE,
    label: "状态注入",
    domId: "fg-prompt-state-template",
    rows: 6,
    defaultText: `[当前状态]
时间：{{time}}
伏笔：
{{clues}}`
  }
], In = new Map(ve.map((e) => [e.key, e]));
function Te(e, t) {
  var i;
  const n = In.get(t);
  if (!n) return "";
  const r = (i = e == null ? void 0 : e.prompts) == null ? void 0 : i[t];
  return typeof r == "string" && r.trim().length > 0 ? r : n.defaultText;
}
const Pn = 864e5, zt = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
function xt(e) {
  return String(e).padStart(2, "0");
}
function He({ year: e, month: t, day: n }) {
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.setUTCHours(0, 0, 0, 0), Math.round(r.getTime() / Pn);
}
function On(e, t) {
  let n = (t.year - e.year) * 12 + (t.month - e.month), r;
  if (t.day < e.day) {
    n -= 1;
    const i = /* @__PURE__ */ new Date(0), a = new Date(Date.UTC(t.year, t.month - 1, 0)).getUTCDate();
    i.setUTCFullYear(t.year, t.month - 2, Math.min(e.day, a)), r = He(t) - He({
      year: i.getUTCFullYear(),
      month: i.getUTCMonth() + 1,
      day: i.getUTCDate()
    });
  } else
    r = t.day - e.day;
  return r >= 15 && (n += 1), n;
}
function _n(e, t) {
  let n = t.year - e.year;
  return (t.month < e.month || t.month === e.month && t.day < e.day) && (n -= 1), Math.max(1, n);
}
function Dn(e) {
  return e <= 11 ? `${zt[e]}年前` : `${e}年前`;
}
function Nn(e, t) {
  const n = String(e ?? "").trim();
  if (!n) return "";
  const r = Ie(n), i = Ie(t);
  if (!r || !i) return n;
  const a = He(i) - He(r);
  if (a < 0) return n;
  if (a === 0)
    return `今天 ${xt(r.hour)}:${xt(r.minute)}`;
  if (a === 1) return "昨天";
  if (a === 2) return "前天";
  if (a <= 5) return "几天前";
  if (a <= 11) return "一周前";
  if (a <= 20) return "半月前";
  if (a < 30) return "一个月前";
  if (a < 365) {
    const s = On(r, i);
    return s <= 1 ? "一个月前" : s === 6 ? "半年前" : s >= 12 ? "一年前" : `${zt[s]}个月前`;
  }
  return Dn(_n(r, i));
}
function Ne(e, t = {}) {
  return String(e || "").replace(/\{\{(\w+)\}\}/g, (n, r) => t[r] !== void 0 && t[r] !== null ? String(t[r]) : "");
}
function ct(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((n) => {
    const r = Gt(n.birthday, t), i = n.birthday ? r !== null ? `${n.birthday}(${r}岁)` : n.birthday : "";
    return `- ${[n.name, n.appearance, i].filter(Boolean).join("|")}`;
  }).join(`
`);
}
function Kt(e) {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((t) => {
    const n = [t.name];
    return t.detail && n.push(t.detail), t.direction && n.push(`走向：${t.direction}`), `- ${n.join("｜")}`;
  }).join(`
`);
}
function Un(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "" : e.map((n) => {
    if (n.kind === "rollup")
      return `${n.floorRangeLabel ? `[第${n.floorRangeLabel}层]` : "[阶段总结]"}
${n.text}`;
    const r = n.time ? Nn(n.time, t) : "";
    return `${r ? `[${r}] ` : ""}${n.text}`;
  }).join(`

`);
}
function wt(e) {
  var t;
  return !(e != null && e.enabled) || (t = e == null ? void 0 : e.secondaryApi) != null && t.useForDigest ? "" : Te(e, ee.EXTRACT_PROTOCOL).trim();
}
function jn(e, { time: t, characters: n, clues: r, exchangeText: i }) {
  return Ne(Te(e, ee.EXTRACT_STANDALONE), {
    time: t || "未知",
    characters: ct(n || [], t || ""),
    clues: Kt(r || []),
    exchange: i || ""
  }).trim();
}
function Bn({ targetFloors: e = [], itemsText: t = "", characters: n = [], time: r = "" }) {
  const i = e.join(", "), a = [
    "你是剧情记忆批量提取员。按顺序阅读下列对话正文，为指定的每个楼层各输出一个记忆标签块，不加任何解释。",
    "输出格式：",
    `<${H} floor="楼层编号">`,
    "time:具体时间",
    "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
    "clue:伏笔名|一句关键线索|可能走向",
    "-clue:伏笔名 （用于删除回收伏笔）",
    "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
    `</${H}>`,
    "规则：",
    `1.只为下列楼层编号输出，每个编号恰好输出一个 <${H} floor="编号"> 块：${i}`,
    `2.time必须使用 ${Le} 格式，禁止模糊表达；按楼层顺序自然推进，若文中出现“已知时间”标记，须与其前后衔接保持连续。`,
    `3.${rt}`,
    "4.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；无变化项省略，更新或回收时复用原伏笔名。",
    "5.mem只写该层已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。"
  ];
  return Array.isArray(n) && n.length > 0 && a.push("", "已知角色：", ct(n, r)), a.push("", "按顺序的对话正文：", t), a.join(`
`).trim();
}
function Hn(e, t, n = 0) {
  if (!Array.isArray(e) || !t) return !1;
  const r = Math.max(0, Math.round(Number(n) || 0)), i = Math.max(0, e.length - r);
  return e.splice(i, 0, { role: "system", content: t }), !0;
}
function qn(e, t) {
  var i;
  if (!(e != null && e.enabled) || !((i = e == null ? void 0 : e.inject) != null && i.state)) return "";
  const n = !!(t != null && t.time), r = Array.isArray(t == null ? void 0 : t.clues) && t.clues.length > 0;
  return !n && !r ? "" : Ne(Te(e, ee.STATE_TEMPLATE), {
    time: n ? t.time : "未知",
    clues: Kt((t == null ? void 0 : t.clues) || [])
  }).trim();
}
function Fn(e, t, n = "") {
  var r;
  return !(e != null && e.enabled) || !((r = e == null ? void 0 : e.inject) != null && r.characters) || !Array.isArray(t) || t.length === 0 ? "" : Ne(Te(e, ee.CHARACTERS_TEMPLATE), {
    characters: ct(t, n)
  }).trim();
}
function Vn(e, t, n = "") {
  if (!(e != null && e.enabled)) return "";
  const r = Un(t, n);
  return r ? Ne(Te(e, ee.MEMORY_TEMPLATE), {
    memory: r
  }).trim() : "";
}
function Yn(e, t, n) {
  const r = Fn(e, t == null ? void 0 : t.characters, (t == null ? void 0 : t.time) || ""), i = Vn(e, n, (t == null ? void 0 : t.time) || ""), a = qn(e, t), s = [r, i, a].filter(Boolean).join(`

`);
  return { characters: r, memory: i, state: a, text: s };
}
function Gn(e, { rangeLabel: t, mode: n, itemsText: r }) {
  const i = n === te.BODY ? "正文" : "摘要";
  return Ne(Te(e, ee.ROLLUP), {
    range: t ? `第 ${t} 层` : "所选区间",
    sourceLabel: i,
    items: r || ""
  }).trim();
}
function be(e, t, n, r) {
  const i = Number(e);
  return Number.isFinite(i) ? Math.min(n, Math.max(t, Math.round(i))) : r;
}
function zn(e, t) {
  return e === te.BODY || e === te.DIGEST ? e : t;
}
function Xt(e) {
  const t = e && typeof e == "object" ? e : {}, n = t.inject && typeof t.inject == "object" ? t.inject : {}, r = t.visibility && typeof t.visibility == "object" ? t.visibility : {}, i = t.summary && typeof t.summary == "object" ? t.summary : {}, a = t.secondaryApi && typeof t.secondaryApi == "object" ? t.secondaryApi : {}, s = t.prompts && typeof t.prompts == "object" ? t.prompts : {}, o = Object.values(le), l = {};
  for (const c of ve)
    l[c.key] = typeof s[c.key] == "string" ? s[c.key] : "";
  return {
    version: Yt,
    enabled: typeof t.enabled == "boolean" ? t.enabled : Z.enabled,
    inject: {
      characters: typeof n.characters == "boolean" ? n.characters : Z.inject.characters,
      state: typeof n.state == "boolean" ? n.state : Z.inject.state,
      protocolTarget: o.includes(n.protocolTarget) ? n.protocolTarget : Z.inject.protocolTarget,
      protocolChatDepth: be(n.protocolChatDepth, 0, 1e4, Z.inject.protocolChatDepth),
      protocolPresetDepth: be(n.protocolPresetDepth, 0, 1e4, Z.inject.protocolPresetDepth)
    },
    visibility: {
      enableKeepRecent: typeof r.enableKeepRecent == "boolean" ? r.enableKeepRecent : Z.visibility.enableKeepRecent,
      keepRecentCount: be(r.keepRecentCount, 0, 500, Z.visibility.keepRecentCount)
    },
    summary: {
      autoEnabled: typeof i.autoEnabled == "boolean" ? i.autoEnabled : Z.summary.autoEnabled,
      autoTriggerCount: be(i.autoTriggerCount, 2, 500, Z.summary.autoTriggerCount),
      sourceMode: zn(i.sourceMode, Z.summary.sourceMode),
      defaultManualBatch: be(i.defaultManualBatch, 1, 500, Z.summary.defaultManualBatch),
      maxTokens: be(i.maxTokens, 100, 64e3, Z.summary.maxTokens)
    },
    secondaryApi: {
      baseUrl: typeof a.baseUrl == "string" ? a.baseUrl.trim() : Z.secondaryApi.baseUrl,
      apiKey: typeof a.apiKey == "string" ? a.apiKey.trim() : Z.secondaryApi.apiKey,
      model: typeof a.model == "string" ? a.model.trim() : Z.secondaryApi.model,
      useForDigest: typeof a.useForDigest == "boolean" ? a.useForDigest : Z.secondaryApi.useForDigest,
      useForRollup: typeof a.useForRollup == "boolean" ? a.useForRollup : Z.secondaryApi.useForRollup
    },
    prompts: l
  };
}
function Kn(e, t) {
  return !(e != null && e.prompts) || !(t in e.prompts) ? e : {
    ...e,
    prompts: {
      ...e.prompts,
      [t]: ""
    }
  };
}
function $e(e) {
  const t = e.getExtensionSettings(), n = Xt(t == null ? void 0 : t[G]);
  return t && typeof t == "object" && (t[G] = n), n;
}
function Zt(e, t) {
  const n = Xt(t), r = e.getExtensionSettings();
  return r && typeof r == "object" && (r[G] = n), e.saveSettings(), n;
}
function Xn(e, t) {
  const n = $e(e), r = structuredClone(n);
  return t(r), Zt(e, r);
}
function Zn(e, t) {
  const n = $e(e);
  return Zt(e, Kn(n, t));
}
function Wn(e) {
  return String(e).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Wt(e = H) {
  const t = Wn(e);
  return new RegExp(`<${t}\\b([^>]*)>((?:(?!<${t}\\b[^>]*>)[\\s\\S])*?)<\\/${t}>`, "gi");
}
function Jn(e) {
  const t = String(e || "").match(/\bfloor\s*=\s*["']?(\d+)["']?/i);
  if (!t) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) ? n : null;
}
function Jt(e, t = H) {
  if (typeof e != "string" || !e) return [];
  const n = Wt(t), r = [];
  let i;
  for (; (i = n.exec(e)) !== null; )
    r.push({
      raw: i[0],
      inner: i[2] || "",
      floor: Jn(i[1] || ""),
      index: i.index,
      end: i.index + i[0].length
    });
  return r;
}
function Qt(e, t = H) {
  const n = Jt(e, t);
  return n.length > 0 ? n[n.length - 1] : null;
}
function Ye(e, t = H) {
  if (typeof e != "string" || !e) return e ?? "";
  const n = Wt(t);
  return n.test(e) ? (n.lastIndex = 0, e.replace(n, "").replace(/\n{3,}/g, `

`).trim()) : e;
}
function Qn(e, t, n = H) {
  const r = String(t || "").trim(), i = Ye(typeof e == "string" ? e : "", n).trimEnd();
  return r ? i ? `${i}

${r}` : r : i;
}
const Ze = /^(?:无|未知|不详|暂无|略|-+|—+|none|null|n\/a)$/i, er = /^外貌\s*[:：=]\s*(.*)$/, tr = /^生日\s*[:：=]\s*(.*)$/;
function nr(e) {
  const t = String(e || "").split(/[|｜]/).map((a) => a.trim()), n = t[0] || "";
  if (!n) return null;
  let r = "", i = "";
  for (const a of t.slice(1)) {
    if (!a || Ze.test(a)) continue;
    const s = a.match(er);
    if (s) {
      const l = s[1].trim();
      l && !Ze.test(l) && (r = r ? `${r}｜${l}` : l);
      continue;
    }
    const o = a.match(tr);
    if (o) {
      const l = o[1].trim();
      l && !Ze.test(l) && (i = Pe(l));
      continue;
    }
    if (lt(a)) {
      i = Pe(a);
      continue;
    }
    r = r ? `${r}｜${a}` : a;
  }
  return { name: n, appearance: r, birthday: i };
}
function rr(e) {
  const t = String(e || "").split(/[|｜]/).map((r) => r.trim()), n = t[0] || "";
  return n ? {
    op: "upsert",
    name: n,
    detail: t[1] || "",
    direction: t.slice(2).join("｜").trim()
  } : null;
}
function ir(e) {
  const t = e.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!t) return null;
  const n = t[1].replace(/\s+/g, "").toLowerCase(), r = t[2] ?? "";
  return n === "time" || n === "char" || n === "clue" || n === "-clue" || n === "mem" ? { key: n, value: r } : null;
}
function en(e, t) {
  let n = "", r = "";
  const i = [], a = [];
  let s = null;
  const o = String(e || "").replace(/\r\n?/g, `
`).split(`
`);
  for (const u of o) {
    const f = u.trim();
    if (!f) continue;
    const d = ir(f);
    if (d) {
      if (d.key === "time")
        n = d.value.trim(), s = "time";
      else if (d.key === "char")
        i.push(d.value.trim()), s = "char";
      else if (d.key === "clue")
        a.push({ type: "upsert", raw: d.value.trim() }), s = "clue";
      else if (d.key === "-clue") {
        const b = d.value.trim();
        b && a.push({ type: "remove", raw: b }), s = null;
      } else d.key === "mem" && (r = d.value.trim(), s = "mem");
      continue;
    }
    s === "mem" ? r = r ? `${r}
${f}` : f : s === "char" && i.length > 0 ? i[i.length - 1] += ` ${f}` : s === "clue" && a.length > 0 ? a[a.length - 1].raw += ` ${f}` : s === "time" && (n = n ? `${n} ${f}` : f);
  }
  const l = i.map(nr).filter(Boolean), c = [];
  for (const u of a) {
    if (u.type === "remove") {
      const d = u.raw.split(/[|｜]/)[0].trim();
      d && c.push({ op: "remove", name: d, detail: "", direction: "" });
      continue;
    }
    const f = rr(u.raw);
    f && c.push(f);
  }
  return {
    hasRecord: !0,
    raw: t,
    time: De(n),
    chars: l,
    clues: c,
    mem: r.trim()
  };
}
function ut(e, t = H) {
  const n = Qt(e, t);
  return n ? en(n.inner, n.raw) : {
    hasRecord: !1,
    raw: "",
    time: "",
    chars: [],
    clues: [],
    mem: ""
  };
}
function ar(e, t = H) {
  return Jt(e, t).map((n) => {
    const r = `<${t}>${n.inner}</${t}>`;
    return {
      floor: n.floor,
      ...en(n.inner, r)
    };
  });
}
function J(e, t = G) {
  var n, r;
  return ((r = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[t]) == null ? void 0 : r.uid) || "";
}
function de(e) {
  return String(Number.isInteger(e == null ? void 0 : e.swipe_id) && e.swipe_id >= 0 ? e.swipe_id : 0);
}
function sr(e) {
  const t = String((e == null ? void 0 : e.name) || "").trim();
  return t ? {
    name: t,
    appearance: String((e == null ? void 0 : e.appearance) || "").trim(),
    birthday: Pe(e == null ? void 0 : e.birthday)
  } : null;
}
function or(e) {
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
function Ge(e) {
  if (!e || typeof e != "object") return null;
  const t = Array.isArray(e.chars) ? e.chars.map(sr).filter(Boolean) : [], n = Array.isArray(e.clues) ? e.clues.map(or).filter(Boolean) : [];
  return {
    time: De(e.time),
    chars: t,
    clues: n,
    mem: String(e.mem || "").trim(),
    raw: String(e.raw || ""),
    hasRecord: !!e.hasRecord,
    memEdited: !!e.memEdited,
    timeEdited: !!e.timeEdited,
    sourceHash: String(e.sourceHash || ""),
    updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : 0
  };
}
function xe(e) {
  const t = String(e || "");
  let n = 2166136261;
  for (let r = 0; r < t.length; r++)
    n ^= t.charCodeAt(r), n = Math.imul(n, 16777619);
  return `${t.length}:${(n >>> 0).toString(36)}`;
}
function lr(e, t = null, n = H, r = void 0) {
  const i = typeof (e == null ? void 0 : e.mes) == "string" ? e.mes : "", a = xe(i), o = ut(typeof r == "string" ? r : i, n), l = (t == null ? void 0 : t.sourceHash) === a, c = !!(t != null && t.memEdited && l), u = !!(t != null && t.timeEdited && l);
  return {
    time: u ? t.time : o.time,
    chars: o.chars,
    clues: o.clues,
    mem: c ? t.mem : o.mem,
    raw: o.raw,
    hasRecord: o.hasRecord,
    memEdited: c,
    timeEdited: u,
    sourceHash: a,
    updatedAt: Date.now()
  };
}
function ue(e, t) {
  var i;
  const n = (i = e == null ? void 0 : e.extra) == null ? void 0 : i[t];
  if (!n || !n.swipes || typeof n.swipes != "object") return null;
  const r = n.swipes[de(e)];
  return Ge(r);
}
function cr(e, t, n, r) {
  if (e.afterUid === "") return -1;
  if (typeof e.afterUid == "string" && t.has(e.afterUid)) {
    const i = t.get(e.afterUid);
    return i < n ? i : null;
  }
  return Number.isInteger(e.afterFloor) ? e.afterFloor >= n && r > 0 ? null : Math.min(e.afterFloor - 1, n - 1) : n - 1;
}
function Tt(e, t) {
  if (t)
    for (const { name: n, entry: r } of t)
      if (r.deleted)
        e.delete(n);
      else {
        const i = e.get(n);
        e.set(n, {
          name: n,
          appearance: String(r.appearance || "").trim(),
          birthday: Pe(r.birthday),
          updatedFloor: (i == null ? void 0 : i.updatedFloor) ?? null,
          updatedUid: (i == null ? void 0 : i.updatedUid) || "",
          manual: !0
        });
      }
}
function it(e, t = null, n = G, r = {}) {
  var d, b;
  let i = "";
  const a = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), l = Array.isArray(e) ? e : [], c = Math.max(0, l.length - o), u = /* @__PURE__ */ new Map(), f = t && typeof t == "object" ? t.charOverrides : null;
  if (f && typeof f == "object") {
    const m = /* @__PURE__ */ new Map();
    for (let y = 0; y < l.length; y++) {
      const p = l[y];
      if (!p || p.is_user) continue;
      const g = J(p, n);
      g && m.set(g, y);
    }
    for (const [y, p] of Object.entries(f)) {
      if (!p || typeof p != "object") continue;
      const g = String(p.name || y || "").trim();
      if (!g) continue;
      const $ = cr(p, m, c, o);
      $ !== null && (u.has($) || u.set($, []), u.get($).push({ name: g, entry: p }));
    }
  }
  Tt(a, u.get(-1));
  for (let m = 0; m < c; m++) {
    const y = l[m];
    if (y && !y.is_user) {
      const p = ue(y, n);
      if (p) {
        p.time && (i = p.time);
        const g = J(y, n);
        for (const $ of p.chars) {
          const w = $.name.trim();
          if (!w) continue;
          const j = a.get(w), R = $.appearance || (j == null ? void 0 : j.appearance) || "", S = $.birthday || (j == null ? void 0 : j.birthday) || "";
          !j && !R && !S || a.set(w, {
            name: w,
            appearance: R,
            birthday: S,
            updatedFloor: m,
            updatedUid: g
          });
        }
        for (const $ of p.clues) {
          const w = $.name.trim();
          w && ($.op === "remove" ? s.delete(w) : s.set(w, {
            name: w,
            detail: $.detail,
            direction: $.direction,
            // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
            updatedFloor: m,
            updatedUid: g
          }));
        }
      }
    }
    Tt(a, u.get(m));
  }
  if (t && typeof t == "object") {
    typeof t.timeOverride == "string" && t.timeOverride.trim().length > 0 && (i = De(t.timeOverride));
    const m = t.clueOverrides;
    if (m && typeof m == "object")
      for (const [y, p] of Object.entries(m)) {
        const g = String((p == null ? void 0 : p.name) || y || "").trim();
        g && (p != null && p.deleted ? s.delete(g) : p && typeof p == "object" && s.set(g, {
          name: g,
          detail: String(p.detail || "").trim(),
          direction: String(p.direction || "").trim(),
          updatedFloor: ((d = s.get(g)) == null ? void 0 : d.updatedFloor) ?? null,
          updatedUid: ((b = s.get(g)) == null ? void 0 : b.updatedUid) || "",
          manual: !0
        }));
      }
  }
  return {
    time: i,
    characters: Array.from(a.values()),
    clues: Array.from(s.values())
  };
}
let We = 0;
function qe(e = "m") {
  return We = (We + 1) % 1e5, `${e}_${Date.now().toString(36)}_${We.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function ze(e) {
  if (!e || typeof e != "object") return null;
  (!e.extra || typeof e.extra != "object") && (e.extra = {});
  let t = e.extra[G];
  return !t || typeof t != "object" ? (t = {
    uid: qe("m"),
    swipes: {}
  }, e.extra[G] = t) : ((!t.uid || typeof t.uid != "string") && (t.uid = qe("m")), (!t.swipes || typeof t.swipes != "object") && (t.swipes = {})), t;
}
function ur(e) {
  var r, i;
  if (!Array.isArray(e)) return !1;
  let t = !1;
  const n = /* @__PURE__ */ new Set();
  for (const a of e) {
    if (!a || typeof a != "object") continue;
    const s = !!((i = (r = a.extra) == null ? void 0 : r[G]) != null && i.uid), o = ze(a);
    s || (t = !0), n.has(o.uid) && (o.uid = qe("m"), t = !0), n.add(o.uid);
  }
  return t;
}
function dr(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].name !== t[n].name || e[n].appearance !== t[n].appearance || e[n].birthday !== t[n].birthday)
      return !1;
  return !0;
}
function fr(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].op !== t[n].op || e[n].name !== t[n].name || e[n].detail !== t[n].detail || e[n].direction !== t[n].direction)
      return !1;
  return !0;
}
function tn(e, t = H, n = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = ze(e), i = de(e), a = Ge(r.swipes[i]), s = typeof n == "function" ? n(e) : void 0, o = lr(e, a, t, s);
  return a && a.sourceHash === o.sourceHash && a.hasRecord === o.hasRecord && a.raw === o.raw && a.time === o.time && a.mem === o.mem && a.memEdited === o.memEdited && a.timeEdited === o.timeEdited && dr(a.chars, o.chars) && fr(a.clues, o.clues) ? !1 : o.hasRecord || o.mem || o.time || o.chars.length > 0 || o.clues.length > 0 || a ? (r.swipes[i] = o, !0) : !1;
}
function mr(e, t = H, n = null) {
  if (!Array.isArray(e)) return !1;
  let r = ur(e);
  for (const i of e)
    !i || i.is_user || tn(i, t, n) && (r = !0);
  return r;
}
function pr(e, t, n = void 0) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = ze(e), i = de(e), a = Ge(r.swipes[i]), s = xe(e.mes || ""), o = String(t ?? "").trim(), l = n !== void 0 ? De(n) : (a == null ? void 0 : a.time) || "", c = n !== void 0 ? !0 : !!(a != null && a.timeEdited), u = {
    time: l,
    chars: (a == null ? void 0 : a.chars) || [],
    clues: (a == null ? void 0 : a.clues) || [],
    mem: o,
    raw: (a == null ? void 0 : a.raw) || "",
    hasRecord: !!(a != null && a.hasRecord || o || l),
    memEdited: !0,
    timeEdited: c,
    sourceHash: s,
    updatedAt: Date.now()
  };
  return r.swipes[i] = u, !0;
}
function kt(e, t, n = H, r = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const i = ze(e), a = de(e), s = Number(a), o = Qn(e.mes || "", t, n);
  e.mes = o, Array.isArray(e.swipes) && s >= 0 && s < e.swipes.length && (e.swipes[s] = o);
  const l = typeof r == "function" ? r(e) : o, c = ut(l, n);
  return i.swipes[a] = {
    time: c.time,
    chars: c.chars,
    clues: c.clues,
    mem: c.mem,
    raw: c.raw,
    hasRecord: c.hasRecord,
    memEdited: !1,
    timeEdited: !1,
    sourceHash: xe(o),
    updatedAt: Date.now()
  }, !0;
}
function At(e) {
  var i;
  if (!e || e.is_user) return !1;
  const t = (i = e == null ? void 0 : e.extra) == null ? void 0 : i[G];
  if (!(t != null && t.swipes)) return !1;
  const n = de(e), r = Ge(t.swipes[n]);
  return r ? (t.swipes[n] = {
    ...r,
    mem: "",
    memEdited: !0,
    sourceHash: xe(e.mes || ""),
    updatedAt: Date.now()
  }, !0) : !1;
}
function ne(e) {
  const t = e.getChatMetadata();
  if (!t || typeof t != "object") return null;
  (!t[G] || typeof t[G] != "object") && (t[G] = {
    version: Yt,
    manualState: { timeOverride: null, charOverrides: {}, clueOverrides: {} },
    rollups: [],
    hiddenByPluginUids: []
  });
  const n = t[G];
  return (!n.manualState || typeof n.manualState != "object") && (n.manualState = { timeOverride: null, charOverrides: {}, clueOverrides: {} }), (!n.manualState.charOverrides || typeof n.manualState.charOverrides != "object") && (n.manualState.charOverrides = {}), (!n.manualState.clueOverrides || typeof n.manualState.clueOverrides != "object") && (n.manualState.clueOverrides = {}), Array.isArray(n.rollups) || (n.rollups = []), Array.isArray(n.hiddenByPluginUids) || (n.hiddenByPluginUids = []), n;
}
function gr(e, t) {
  const n = ne(e);
  if (!n) return;
  const r = De(t);
  n.manualState.timeOverride = r || null, e.saveMetadata();
}
function Et(e, { name: t, detail: n, direction: r }, i = "") {
  const a = ne(e);
  if (!a) return;
  const s = String(t || "").trim();
  s && (i && i !== s && (a.manualState.clueOverrides[i] = { name: i, deleted: !0 }), a.manualState.clueOverrides[s] = {
    name: s,
    detail: String(n || "").trim(),
    direction: String(r || "").trim(),
    deleted: !1
  }, e.saveMetadata());
}
function yr(e, t) {
  const n = ne(e);
  if (!n) return;
  const r = String(t || "").trim();
  r && (n.manualState.clueOverrides[r] = { name: r, deleted: !0 }, e.saveMetadata());
}
function nn(e) {
  if (!Array.isArray(e)) return { afterUid: "", afterFloor: -1 };
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (!n || n.is_user) continue;
    const r = J(n);
    if (r) return { afterUid: r, afterFloor: t };
  }
  return { afterUid: "", afterFloor: -1 };
}
function Mt(e, { name: t, appearance: n, birthday: r }, i = "") {
  var c;
  const a = ne(e);
  if (!a) return;
  const s = String(t || "").trim();
  if (!s) return;
  const o = String(i || "").trim(), l = nn((c = e.getChat) == null ? void 0 : c.call(e));
  o && o !== s && (a.manualState.charOverrides[o] = { name: o, deleted: !0, ...l }), a.manualState.charOverrides[s] = {
    name: s,
    appearance: String(n || "").trim(),
    birthday: Pe(r),
    deleted: !1,
    ...l
  }, e.saveMetadata();
}
function hr(e, t) {
  var a;
  const n = ne(e);
  if (!n) return;
  const r = String(t || "").trim();
  if (!r) return;
  const i = nn((a = e.getChat) == null ? void 0 : a.call(e));
  n.manualState.charOverrides[r] = { name: r, deleted: !0, ...i }, e.saveMetadata();
}
function Oe(e, t, n = H) {
  const r = typeof t == "function" ? t(e) : (e == null ? void 0 : e.mes) || "";
  return Ye(r, n).trim();
}
function St(e, t = null) {
  if (!Array.isArray(e) || e.length === 0) return [];
  const n = [];
  for (let r = 0; r < e.length; r++) {
    const i = e[r];
    if (!i || i.is_user) continue;
    const a = J(i);
    if (!a) continue;
    const s = ue(i, G);
    s != null && s.mem || Oe(i, t) && n.push({ index: r, floor: r, uid: a, swipeId: de(i) });
  }
  return n;
}
function br(e, t, n = H, r = {}, i = null) {
  if (!Array.isArray(e) || t < 0 || t >= e.length) return "";
  let a = t;
  for (; a > 0; ) {
    const c = e[a - 1];
    if (!c || !c.is_user) break;
    a -= 1;
  }
  const s = r.user || "用户", o = r.char || "角色", l = [];
  for (let c = a; c <= t; c++) {
    const u = e[c];
    if (!u) continue;
    const f = Oe(u, i, n);
    if (!f) continue;
    const d = u.name || (u.is_user ? s : o);
    l.push(`[${d}]
${f}`);
  }
  return l.join(`

`);
}
function Ct(e, t, n) {
  var r;
  for (let i = t; i >= 0 && i < e.length; i += n) {
    const a = e[i];
    if (!a || a.is_user) continue;
    const s = (r = ue(a, G)) == null ? void 0 : r.time;
    if (s) return { floor: i, time: s };
  }
  return null;
}
function vr(e, t, n = H, r = {}, i = null) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0) return "";
  const a = new Set(t.map((m) => m.index)), s = t[0].index, o = t[t.length - 1].index;
  let l = s;
  for (; l > 0; ) {
    const m = e[l - 1];
    if (!m || !m.is_user) break;
    l -= 1;
  }
  const c = r.user || "用户", u = r.char || "角色", f = [], d = Ct(e, l - 1, -1);
  d && f.push(`[第${d.floor}层 · 已知时间：${d.time}]`);
  for (let m = l; m <= o; m++) {
    const y = e[m];
    if (!y) continue;
    const p = y.name || (y.is_user ? c : u);
    if (!y.is_user && !a.has(m)) {
      const w = ue(y, G);
      if (w != null && w.time || w != null && w.mem) {
        const j = w.time ? ` · 已知时间：${w.time}` : "", R = w.mem || Oe(y, i, n);
        R && f.push(`[第${m}层 ${p}${j} · 已有摘要]
${R}`);
        continue;
      }
    }
    const g = Oe(y, i, n);
    if (!g) continue;
    const $ = a.has(m) ? `[第${m}层 ${p} · 需输出摘要]` : `[第${m}层 ${p}]`;
    f.push(`${$}
${g}`);
  }
  const b = Ct(e, o + 1, 1);
  return b && f.push(`[第${b.floor}层 · 已知时间：${b.time}]`), f.join(`

`);
}
function $r({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onAfterFloor: i,
  onQueueDrained: a
}) {
  const s = [], o = /* @__PURE__ */ new Set();
  let l = !1, c = null, u = 0, f = 0, d = 0;
  function b(k) {
    return e.getPromptMessageText(k);
  }
  function m() {
    return l;
  }
  function y(k, E, M = !1) {
    const P = de(E);
    return {
      key: `${k}:${P}`,
      uid: k,
      swipeId: P,
      force: M,
      sourceHash: xe(E.mes || "")
    };
  }
  function p() {
    return St(e.getChat(), b).length;
  }
  function g(k) {
    const E = e.getChat();
    for (let M = 0; M < E.length; M++)
      if (J(E[M]) === k)
        return { index: M, message: E[M] };
    return null;
  }
  function $(k) {
    const E = g(k.uid);
    return !E || de(E.message) !== k.swipeId || xe(E.message.mes || "") !== k.sourceHash ? null : E;
  }
  function w({ silent: k = !0 } = {}) {
    u += 1, s.length = 0, o.clear(), c && (c.abort(), c = null), l = !1, f = 0, d = 0, k || r == null || r({ type: "idle", text: "" });
  }
  async function j(k, E = !1) {
    var x, Y;
    l = !0;
    let M = E, P = null, v = 0;
    try {
      for (; s.length > 0 && k === u; ) {
        const B = s.shift();
        o.delete(B.key);
        const U = $(B);
        if (!U) continue;
        const { index: h, message: A } = U;
        if (!B.force && ((x = ue(A, G)) != null && x.mem)) continue;
        const O = e.getChat(), _ = br(O, h, H, e.getNames(), b);
        if (!_) continue;
        const q = n(), C = ne(e), D = h === O.length - 1 && (C == null ? void 0 : C.manualState) || null, L = it(O, D, G, { excludeTail: O.length - h }), F = jn(q, {
          time: L.time,
          characters: L.characters,
          clues: L.clues,
          exchangeText: _
        });
        f += 1;
        const z = d > 1 ? ` (${f}/${d})` : "";
        r == null || r({
          type: "busy",
          text: `摘要生成中 · 第 ${h} 层${z}`
        });
        const Q = new AbortController();
        c = Q;
        try {
          const se = await t.complete({
            messages: [{ role: "system", content: F }],
            maxTokens: q.summary.maxTokens,
            signal: Q.signal,
            useSecondary: !!((Y = q == null ? void 0 : q.secondaryApi) != null && Y.useForDigest),
            settings: q
          });
          if (k !== u || Q.signal.aborted) break;
          const X = Qt(String(se || ""), H), ie = X ? ut(X.raw, H) : null;
          if (!X || !(ie != null && ie.hasRecord) || !ie.mem)
            throw new Error(`未返回有效 <${H}> 摘要`);
          const he = $(B);
          if (!he) continue;
          kt(he.message, X.raw, H, b), await e.saveChat(), M = !0, v += 1, await (i == null ? void 0 : i());
        } catch (se) {
          if (k !== u || Q.signal.aborted) break;
          P = se instanceof Error ? se.message : String(se), r == null || r({ type: "error", text: `第 ${h} 层摘要失败：${P}` });
        } finally {
          c === Q && (c = null);
        }
      }
    } finally {
      if (k === u) {
        l = !1;
        const B = d > 1;
        f = 0, d = 0, v > 0 && !P && (r == null || r({
          type: "done",
          text: B ? `已补全 ${v} 层摘要` : "已更新摘要"
        })), await (a == null ? void 0 : a({ wroteAny: M }));
      }
    }
  }
  function R(k, { force: E = !1 } = {}) {
    var v;
    if (!k) return !1;
    const M = g(k);
    if (!M || M.message.is_user || !Oe(M.message, b) || !E && ((v = ue(M.message, G)) != null && v.mem)) return !1;
    const P = y(k, M.message, E);
    return o.has(P.key) ? !1 : (o.add(P.key), s.push(P), d += 1, l || j(u), !0);
  }
  function S(k) {
    return R(k, { force: !0 });
  }
  async function N(k) {
    var Q, se;
    if (l)
      return { ok: !1, reason: "busy" };
    const E = e.getChat(), M = St(E, b);
    if (M.length === 0)
      return r == null || r({ type: "warn", text: "没有缺失摘要的楼层" }), { ok: !1, reason: "empty", succeeded: 0 };
    const P = k === void 0 ? M.length : Math.min(Math.max(1, Math.round(Number(k) || 1)), M.length), v = M.slice(0, P), x = vr(E, v, H, e.getNames(), b);
    if (!x)
      return r == null || r({ type: "warn", text: "所选楼层内容为空" }), { ok: !1, reason: "empty-text", succeeded: 0 };
    const Y = /* @__PURE__ */ new Map(), B = [];
    for (const X of v) {
      const ie = E[X.index];
      ie && (Y.set(X.floor, y(X.uid, ie, !1)), B.push(X.floor));
    }
    const U = n(), h = ne(e), A = it(
      E,
      (Q = h == null ? void 0 : h.manualState) != null && Q.charOverrides ? { charOverrides: h.manualState.charOverrides } : null,
      G,
      { excludeTail: E.length - v[0].index }
    ), O = Bn({
      targetFloors: B,
      itemsText: x,
      characters: A.characters,
      time: A.time
    }), _ = u, q = new AbortController();
    c = q, l = !0;
    const C = B.length === 1 ? `第 ${B[0]} 层` : `第 ${B[0]}-${B[B.length - 1]} 层（${B.length} 层）`;
    r == null || r({ type: "busy", text: `批量补全中 · ${C}` });
    let D = !1, L = 0;
    const F = [];
    let z = null;
    try {
      const X = await t.complete({
        messages: [{ role: "system", content: O }],
        maxTokens: U.summary.maxTokens,
        signal: q.signal,
        useSecondary: !!((se = U == null ? void 0 : U.secondaryApi) != null && se.useForDigest),
        settings: U
      });
      if (_ !== u || q.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      const ie = ar(String(X || ""), H), he = /* @__PURE__ */ new Map();
      for (const ae of ie)
        ae.floor === null || !ae.mem || Y.has(ae.floor) && he.set(ae.floor, ae);
      if (he.size === 0)
        throw new Error(`未返回有效的批量 <${H} floor="N"> 摘要`);
      for (const ae of B) {
        const ft = he.get(ae);
        if (!ft) {
          F.push(ae);
          continue;
        }
        const mn = Y.get(ae), mt = $(mn);
        mt && (kt(mt.message, ft.raw, H, b), D = !0, L += 1);
      }
      D && (await e.saveChat(), await (i == null ? void 0 : i())), F.length > 0 ? r == null || r({
        type: "warn",
        text: `已补全 ${L}/${B.length} 层，未返回：${F.map((ae) => `#${ae}`).join(", ")}`
      }) : r == null || r({
        type: "done",
        text: `已补全 ${L} 层摘要`
      });
    } catch (X) {
      if (_ !== u || q.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      z = X;
      const ie = X instanceof Error ? X.message : String(X);
      r == null || r({ type: "error", text: `批量补全失败：${ie}` });
    } finally {
      c === q && (c = null), _ === u && (s.length > 0 ? j(u, D) : (l = !1, await (a == null ? void 0 : a({ wroteAny: D }))));
    }
    return z ? { ok: !1, reason: "error", error: z, succeeded: L } : { ok: !0, succeeded: L, missingFloors: F };
  }
  return {
    enqueue: R,
    regenerate: S,
    backfillMissing: N,
    cancelAll: w,
    isRunning: m,
    getMissingCount: p
  };
}
function Ke(e) {
  const t = /* @__PURE__ */ new Map();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.set(r, n);
  return t;
}
function Xe(e, t) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0)
    return "";
  const n = new Set(t);
  let r = 1 / 0, i = -1;
  for (let a = 0; a < e.length; a++) {
    const s = J(e[a]);
    if (s && n.has(s)) {
      const o = a;
      o < r && (r = o), o > i && (i = o);
    }
  }
  return i < 0 ? "" : r === i ? `${r}` : `${r}-${i}`;
}
function xr(e, t) {
  if (!Array.isArray(t) || t.length === 0) return { rollups: [], changed: !1 };
  const n = /* @__PURE__ */ new Set();
  if (Array.isArray(e))
    for (const a of e) {
      const s = J(a);
      s && n.add(s);
    }
  let r = !1;
  const i = [];
  for (const a of t) {
    if (!a || !Array.isArray(a.messageUids)) {
      r = !0;
      continue;
    }
    const s = a.messageUids.filter((l) => n.has(l));
    if (s.length === 0) {
      r = !0;
      continue;
    }
    const o = Xe(e, s);
    s.length !== a.messageUids.length || o !== a.floorRangeLabel ? (r = !0, i.push({ ...a, messageUids: s, floorRangeLabel: o })) : i.push(a);
  }
  return { rollups: i, changed: r };
}
function rn(e, t, n = null) {
  var l, c;
  const r = Ke(t), i = [];
  if (!Array.isArray(e) || e.length === 0) return i;
  const a = !!((l = n == null ? void 0 : n.visibility) != null && l.enableKeepRecent), s = Math.max(0, Number((c = n == null ? void 0 : n.visibility) == null ? void 0 : c.keepRecentCount) || 0), o = a ? Math.max(0, e.length - s) : e.length;
  for (let u = 0; u < o; u++) {
    const f = e[u];
    if (!f || f.is_user) continue;
    const d = J(f);
    if (!d || r.has(d)) continue;
    const b = ue(f, G);
    !b || !b.mem || i.push({
      index: u,
      floor: u,
      uid: d,
      time: b.time,
      mem: b.mem,
      message: f
    });
  }
  return i;
}
function wr(e, t, n, r = null) {
  const i = Math.max(1, Math.round(Number(n) || 0)), a = rn(e, t, r);
  if (a.length === 0) return null;
  const s = a.slice(0, i), o = s[0].index, l = s[s.length - 1].index, c = Ke(t);
  let u = o;
  for (; u > 0; ) {
    const p = e[u - 1];
    if (!p || !p.is_user) break;
    const g = J(p);
    if (g && c.has(g)) break;
    u -= 1;
  }
  const f = [], d = [];
  for (let p = u; p <= l; p++) {
    const g = e[p];
    if (!g) continue;
    const $ = J(g);
    !$ || c.has($) || (f.push({ index: p, floor: p, uid: $, message: g }), d.push($));
  }
  const b = u, m = l, y = b === m ? `${b}` : `${b}-${m}`;
  return {
    targets: s,
    includedMessages: f,
    messageUids: d,
    floorStart: b,
    floorEnd: m,
    floorRangeLabel: y,
    targetCount: s.length,
    availableCount: a.length
  };
}
function Tr(e, t = te.DIGEST, n = H, r = {}, i = null) {
  if (!e) return "";
  if (t === te.BODY) {
    const a = r.user || "用户", s = r.char || "角色";
    return e.includedMessages.map((o) => {
      const l = o.message.name || (o.message.is_user ? a : s), c = typeof i == "function" ? i(o.message) : o.message.mes || "", u = Ye(c, n).trim();
      return u ? `[第${o.floor}层 ${l}]
${u}` : "";
    }).filter(Boolean).join(`

`);
  }
  return e.targets.map((a) => `${a.time ? `[第${a.floor}层 ${a.time}] ` : `[第${a.floor}层] `}${a.mem}`).join(`
`);
}
function kr(e, t, n, r = {}) {
  var d, b;
  if (!Array.isArray(e) || e.length === 0) return [];
  const i = Ke(t), a = !!((d = n == null ? void 0 : n.visibility) != null && d.enableKeepRecent), s = Math.max(0, Number((b = n == null ? void 0 : n.visibility) == null ? void 0 : b.keepRecentCount) || 0), o = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), l = Math.max(0, e.length - o), c = a ? Math.max(0, l - s) : 0, u = /* @__PURE__ */ new Set(), f = [];
  for (let m = 0; m < l; m++) {
    const y = e[m];
    if (!y) continue;
    const p = J(y), g = p ? i.get(p) : null;
    if (g) {
      if (g.collapsed) {
        if (!u.has(g.id)) {
          u.add(g.id);
          const w = String(g.text || "").trim();
          w && f.push({
            kind: "rollup",
            id: g.id,
            floorRangeLabel: Xe(e, g.messageUids),
            text: w
          });
        }
        continue;
      }
    } else if (!a || m >= c)
      continue;
    if (y.is_user) continue;
    const $ = ue(y, G);
    $ != null && $.mem && f.push({
      kind: "digest",
      uid: p,
      floor: m,
      time: $.time,
      text: $.mem
    });
  }
  return f;
}
function Ar(e, t, n = "") {
  const r = String(n || "").trim().toLowerCase(), i = Ke(t), a = /* @__PURE__ */ new Set(), s = [], o = (...c) => r ? c.some((u) => String(u || "").toLowerCase().includes(r)) : !0;
  if (!Array.isArray(e)) return s;
  const l = /* @__PURE__ */ new Map();
  for (let c = 0; c < e.length; c++) {
    const u = e[c];
    if (!u || u.is_user) continue;
    const f = J(u), d = ue(u, G);
    !f || !(d != null && d.mem) || l.set(f, {
      uid: f,
      floor: c,
      time: d.time,
      mem: d.mem,
      memEdited: d.memEdited
    });
  }
  for (let c = 0; c < e.length; c++) {
    const u = e[c];
    if (!u) continue;
    const f = J(u), d = f ? i.get(f) : null;
    if (d) {
      if (a.has(d.id)) continue;
      a.add(d.id);
      const m = d.messageUids.map((g) => l.get(g)).filter(Boolean).reverse(), y = Xe(e, d.messageUids), p = m.some((g) => o(g.mem, g.time, `第${g.floor}层`));
      (o(d.text, y) || p) && s.push({
        kind: "rollup",
        id: d.id,
        floorRangeLabel: y,
        text: d.text,
        collapsed: !!d.collapsed,
        sourceMode: d.sourceMode || te.DIGEST,
        digestCount: m.length,
        children: p && !o(d.text, y) && r ? m.filter((g) => o(g.mem, g.time, `第${g.floor}层`)) : m,
        forceOpen: !!(r && p && !o(d.text, y))
      });
      continue;
    }
    const b = f ? l.get(f) : null;
    b && o(b.mem, b.time, `第${b.floor}层`) && s.push({
      kind: "digest",
      ...b
    });
  }
  return s.reverse();
}
function Fe(e) {
  const t = ne(e);
  return t ? t.rollups : [];
}
function Er(e) {
  const t = ne(e);
  if (!t) return !1;
  const { rollups: n, changed: r } = xr(e.getChat(), t.rollups);
  return r && (t.rollups = n, e.saveMetadata()), r;
}
function Mr(e, { messageUids: t, text: n, sourceMode: r }) {
  const i = ne(e);
  if (!i) return null;
  const a = e.getChat(), s = {
    id: qe("r"),
    messageUids: [...t],
    floorRangeLabel: Xe(a, t),
    text: String(n || "").trim(),
    collapsed: !0,
    sourceMode: r || te.DIGEST,
    createdAt: Date.now()
  };
  return i.rollups.push(s), e.saveMetadata(), s;
}
function Sr(e, t, n) {
  const r = ne(e);
  if (!r) return !1;
  const i = r.rollups.find((a) => a.id === t);
  return i ? (i.text = String(n ?? "").trim(), e.saveMetadata(), !0) : !1;
}
function Cr(e, t) {
  const n = ne(e);
  if (!n) return null;
  const r = n.rollups.find((i) => i.id === t);
  return r ? (r.collapsed = !r.collapsed, e.saveMetadata(), r.collapsed) : null;
}
function Rr(e, t) {
  const n = ne(e);
  if (!n) return !1;
  const r = n.rollups.filter((i) => i.id !== t);
  return r.length === n.rollups.length ? !1 : (n.rollups = r, e.saveMetadata(), !0);
}
function Lr(e, t) {
  const n = ne(e);
  if (!n || !(t != null && t.length)) return 0;
  const r = new Set(t), i = n.rollups.length;
  n.rollups = n.rollups.filter((s) => !r.has(s.id));
  const a = i - n.rollups.length;
  return a > 0 && e.saveMetadata(), a;
}
function Ir({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onStateChange: i,
  onAfterChange: a
}) {
  let s = !1, o = null, l = 0;
  function c() {
    return s;
  }
  function u({ silent: m = !0 } = {}) {
    l += 1, o && (o.abort(), o = null);
    const y = s;
    s = !1, y && (i == null || i()), m || r == null || r({ type: "idle", text: "" });
  }
  function f() {
    return rn(e.getChat(), Fe(e), n()).length;
  }
  async function d({ count: m, mode: y, trigger: p = "manual" }) {
    var Y, B;
    if (s)
      return { ok: !1, reason: "busy" };
    const g = n(), $ = y || ((Y = g == null ? void 0 : g.summary) == null ? void 0 : Y.sourceMode) || te.DIGEST, w = e.getChat(), j = Fe(e), R = wr(w, j, m, g);
    if (!R)
      return p === "manual" && (r == null || r({ type: "warn", text: "没有可总结的未总结摘要" })), { ok: !1, reason: "empty" };
    const S = Tr(
      R,
      $,
      H,
      e.getNames(),
      (U) => e.getPromptMessageText(U)
    );
    if (!S.trim())
      return r == null || r({ type: "warn", text: "所选区间内容为空" }), { ok: !1, reason: "empty-text" };
    const N = Gn(g, {
      rangeLabel: R.floorRangeLabel,
      mode: $,
      itemsText: S
    }), k = l, E = new AbortController();
    o = E, s = !0, i == null || i();
    const M = p === "auto" ? "自动总结中" : "总结中", P = $ === te.BODY ? "正文" : "摘要";
    r == null || r({
      type: "busy",
      text: `${M} · 第 ${R.floorRangeLabel} 层（${R.targetCount} 条 · ${P}）`
    });
    let v = null, x = null;
    try {
      const U = await t.complete({
        messages: [{ role: "system", content: N }],
        maxTokens: g.summary.maxTokens,
        signal: E.signal,
        useSecondary: !!((B = g == null ? void 0 : g.secondaryApi) != null && B.useForRollup),
        settings: g
      });
      if (k !== l || E.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      const h = String(U || "").trim();
      if (!h)
        throw new Error("模型返回为空");
      v = Mr(e, {
        messageUids: R.messageUids,
        text: h,
        sourceMode: $
      }), r == null || r({
        type: "done",
        text: `已总结第 ${v.floorRangeLabel} 层（${R.targetCount} 条）`
      });
    } catch (U) {
      if (k !== l || E.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      x = U;
      const h = U instanceof Error ? U.message : String(U);
      r == null || r({ type: "error", text: `总结失败：${h}` });
    } finally {
      o === E && (o = null), k === l && (s = !1);
    }
    return v ? (await (a == null ? void 0 : a()), { ok: !0, rollup: v }) : (i == null || i(), { ok: !1, reason: "error", error: x });
  }
  async function b() {
    var p;
    if (s) return null;
    const m = n();
    if (!(m != null && m.enabled) || !((p = m == null ? void 0 : m.summary) != null && p.autoEnabled)) return null;
    const y = f();
    return y < m.summary.autoTriggerCount ? null : d({
      count: y,
      mode: m.summary.sourceMode || te.DIGEST,
      trigger: "auto"
    });
  }
  return { run: d, maybeAutoRun: b, cancelAll: u, isRunning: c, getAvailableCount: f };
}
function Pr(e) {
  const t = /* @__PURE__ */ new Set();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.add(r);
  return t;
}
function Or(e, t, n, r = [], i = {}) {
  var m, y;
  const a = new Set(Array.isArray(r) ? r : []), s = /* @__PURE__ */ new Set(), o = [];
  if (!Array.isArray(e) || e.length === 0)
    return { targetHiddenSet: s, nextPluginHiddenUids: o, prevSet: a };
  if (!(n != null && n.enabled))
    return { targetHiddenSet: s, nextPluginHiddenUids: o, prevSet: a };
  const l = !!((m = n == null ? void 0 : n.visibility) != null && m.enableKeepRecent), c = Math.max(0, Number((y = n == null ? void 0 : n.visibility) == null ? void 0 : y.keepRecentCount) || 0), u = Math.max(0, Number(i == null ? void 0 : i.excludeTail) || 0), f = Math.max(0, e.length - u), d = l ? Math.max(0, f - c) : 0, b = Pr(t);
  for (let p = 0; p < e.length; p++) {
    const g = e[p];
    if (!g) continue;
    const $ = J(g);
    if (!$) continue;
    const w = b.has($), j = l && p < d;
    (w || j) && (s.add($), (a.has($) || !g.is_system) && o.push($));
  }
  return { targetHiddenSet: s, nextPluginHiddenUids: o, prevSet: a };
}
function Rt(e) {
  if (!e.length) return [];
  const t = [];
  let n = e[0], r = e[0];
  for (let i = 1; i < e.length; i++) {
    const a = e[i];
    a === r + 1 || (t.push([n, r]), n = a), r = a;
  }
  return t.push([n, r]), t;
}
function _r(e, t, n, r = [], i = {}) {
  const { targetHiddenSet: a, nextPluginHiddenUids: s, prevSet: o } = Or(
    e,
    t,
    n,
    r,
    i
  ), l = [], c = [];
  if (Array.isArray(e))
    for (let u = 0; u < e.length; u++) {
      const f = e[u];
      if (!f) continue;
      const d = J(f);
      if (!d) continue;
      const b = a.has(d), m = !!f.is_system;
      b && !m ? l.push(u) : !b && m && o.has(d) && c.push(u);
    }
  return {
    hideRanges: Rt(l),
    unhideRanges: Rt(c),
    nextPluginHiddenUids: s,
    targetHiddenSet: a
  };
}
const K = (e, t = "", n = "1.55") => `<svg class="fg-icon${t ? ` ${t}` : ""}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`, I = {
  // 粼粼水光：几何居中对称圆镜与双涟漪（r=9 填满标准图标可视区）
  glimmer: K(
    '<circle cx="12" cy="12" r="9"/><path d="M3.8 10.1c2.5-1.5 5.2-1.5 8.2 0s5.7 1.5 8.2 0"/><path d="M4.2 13.9c2.4-1.4 4.9-1.4 7.8 0s5.4 1.4 7.8 0"/>',
    "fg-icon-glimmer",
    "1.6"
  ),
  // 时辰 / 钟面
  state: K(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.8V12l2.8 1.6"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>'
  ),
  // 书卷 / 记忆
  memory: K(
    '<path d="M4.5 5.8c2.2-.9 5.2-.9 7.5.8 2.3-1.7 5.3-1.7 7.5-.8v11.8c-2.2-.9-5.2-.9-7.5.8-2.3-1.7-5.3-1.7-7.5-.8z"/><path d="M12 6.6v11.8"/>'
  ),
  // 调校 / 设置
  settings: K(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.75" fill="currentColor"/><circle cx="15" cy="12" r="1.75" fill="currentColor"/><circle cx="10" cy="17.5" r="1.75" fill="currentColor"/>'
  ),
  close: K('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  // 多苹果之地 · 简笔苹果与果柄（整体光学重心对齐 y=12）
  apple: K(
    '<path d="M12 8.2C10.2 6.5 5.4 7.1 5.4 11.9c0 4.4 2.8 6.7 4.9 6.5.9-.1 1.2-.6 1.7-.6s.8.5 1.7.6c2.1.2 4.9-2.1 4.9-6.5 0-4.8-4.8-5.4-6.6-3.7z"/><path d="M12 8.2c.1-2 1.2-3.1 2.5-3.5"/>'
  ),
  // 命运无新意 · 极简三角与星点（适度光学微提，底边与苹果齐平）
  fate: K(
    '<polygon points="12,4.9 19.4,18.5 4.6,18.5"/><circle cx="12" cy="13.8" r="1.25" fill="currentColor" stroke="none"/>'
  ),
  plus: K('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
  edit: K('<path d="M4.5 19.5l3.6-.8L18.8 8a2.12 2.12 0 0 0-3-3L5.3 15.7z"/>'),
  trash: K('<path d="M4.5 7h15M9.5 4.5h5M7.2 7l.9 11.4a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4L16.8 7"/>'),
  chevron: K('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  arrowRight: K('<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>'),
  check: K('<path d="M5.5 12.5l4.2 4.2L18.5 8"/>', "fg-check-svg", "2.2"),
  selectAll: K(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M7.6 10.6l2.2 2.2 3.8-4.2"/>'
  ),
  deselectAll: K(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M8.2 8.2l4.6 4.6M12.8 8.2l-4.6 4.6"/>'
  ),
  // 沙漏 · 凝缩一刻（总结按钮）
  sparkle: K(
    '<path d="M7 4.2h10M7 19.8h10"/><path d="M8.2 4.2c0 4 3.8 5.6 3.8 7.8s-3.8 3.8-3.8 7.8"/><path d="M15.8 4.2c0 4-3.8 5.6-3.8 7.8s3.8 3.8 3.8 7.8"/>'
  ),
  reset: K('<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.8 9"/><path d="M4.8 4.8V9H9"/>'),
  // 羽笔 · 伏笔（居中填满可视区，与中文字高平衡）
  clue: K(
    '<path d="M20.2 3.8c-4.7.5-9.1 3-12 7.4L4.2 20l8.8-4c4.4-2.9 6.9-7.3 7.2-12.2z"/><path d="M4.2 20l7.6-7.6"/><path d="M10.8 13.4l3.6.6"/>'
  ),
  spinner: K('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>', "fg-spin"),
  empty: K('<path d="M5.5 7.5c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 8.1v10"/>')
};
function T(e) {
  return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function re(e) {
  return Math.max(0, Math.min(255, Math.round(e)));
}
function je(e) {
  if (!e) return null;
  const t = String(e).trim().toLowerCase();
  if (t === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (t === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const n = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (n) {
    const a = n[4], s = a === void 0 ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : Number(a);
    return {
      r: re(Number(n[1])),
      g: re(Number(n[2])),
      b: re(Number(n[3])),
      a: Number.isFinite(s) ? Math.max(0, Math.min(1, s)) : 1
    };
  }
  const r = t.match(/^#([0-9a-f]{3,8})$/);
  if (!r) return null;
  const i = r[1];
  return i.length === 3 || i.length === 4 ? {
    r: parseInt(i[0] + i[0], 16),
    g: parseInt(i[1] + i[1], 16),
    b: parseInt(i[2] + i[2], 16),
    a: i.length === 4 ? parseInt(i[3] + i[3], 16) / 255 : 1
  } : i.length === 6 || i.length === 8 ? {
    r: parseInt(i.slice(0, 2), 16),
    g: parseInt(i.slice(2, 4), 16),
    b: parseInt(i.slice(4, 6), 16),
    a: i.length === 8 ? parseInt(i.slice(6, 8), 16) / 255 : 1
  } : null;
}
function Se(e) {
  const t = (n) => {
    const r = n / 255;
    return r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(e.r) + 0.7152 * t(e.g) + 0.0722 * t(e.b);
}
function Lt(e, t) {
  const n = Se(e), r = Se(t);
  return (Math.max(n, r) + 0.05) / (Math.min(n, r) + 0.05);
}
function pe(e, t, n) {
  const r = 1 - n;
  return {
    r: re(e.r * n + t.r * r),
    g: re(e.g * n + t.g * r),
    b: re(e.b * n + t.b * r),
    a: 1
  };
}
function Je(e, t) {
  return { r: re(e.r * t), g: re(e.g * t), b: re(e.b * t), a: 1 };
}
function Qe(e, t) {
  return {
    r: re(e.r + (255 - e.r) * t),
    g: re(e.g + (255 - e.g) * t),
    b: re(e.b + (255 - e.b) * t),
    a: 1
  };
}
const oe = (e) => `rgb(${e.r}, ${e.g}, ${e.b})`;
function Dr({ body: e, blur: t, quote: n, em: r } = {}) {
  const i = je(e), a = je(t);
  if (!i && !a)
    return { isDark: null, vars: {} };
  let s = a ? { ...a } : null, o = i ? { ...i } : null;
  o || (o = Se(s) < 0.45 ? Qe(s, 0.78) : Je(s, 0.24)), (!s || Lt(o, s) < 2.5) && (s = Se(o) > 0.35 ? Je(o, 0.14) : Qe(o, 0.88));
  const l = Se(s) < 0.45, c = [je(n), je(r)].find(
    (b) => b && b.a >= 0.4 && Lt(b, s) >= 3
  ), u = c ? pe(c, o, 0.36) : o, f = Je(l ? s : o, l ? 0.18 : 0.3), d = Qe(l ? o : s, l ? 0.52 : 0.35);
  return {
    isDark: l,
    vars: {
      "--fg-text": oe(o),
      "--fg-accent": oe(u),
      "--fg-surface": oe(s),
      "--fg-shadow": oe(f),
      "--fg-lit": oe(d),
      "--fg-clock-ink": oe(l ? f : pe(o, f, 0.6)),
      "--fg-clock-rim": oe(l ? pe(u, o, 0.5) : d),
      "--fg-title-hi": oe(l ? pe(o, d, 0.58) : pe(o, u, 0.65)),
      "--fg-title-mid": oe(l ? pe(u, d, 0.72) : o),
      "--fg-title-lo": oe(l ? o : pe(o, u, 0.5))
    }
  };
}
function an(e) {
  if (!e || typeof getComputedStyle != "function") return null;
  const t = getComputedStyle(document.documentElement), n = t.getPropertyValue("--SmartThemeBodyColor").trim() || getComputedStyle(document.body).color, r = Dr({
    body: n,
    blur: t.getPropertyValue("--SmartThemeBlurTintColor"),
    quote: t.getPropertyValue("--SmartThemeQuoteColor"),
    em: t.getPropertyValue("--SmartThemeEmColor")
  });
  r.isDark === null ? delete e.dataset.fgPolarity : e.dataset.fgPolarity = r.isDark ? "dark" : "light";
  for (const [i, a] of Object.entries(r.vars))
    e.style.setProperty(i, a);
  return r;
}
function sn(e) {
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
function ke(e, { select: t = !1 } = {}) {
  var n;
  !e || (n = window.matchMedia) != null && n.call(window, "(pointer: coarse)").matches || (e.focus({ preventScroll: !0 }), t && typeof e.select == "function" && e.select());
}
function fe(e) {
  let t = !1;
  return (n) => {
    t || (t = !0, e(n));
  };
}
function me(e, t, n, r, i = "") {
  var f;
  const a = document.createElement("div");
  a.className = "fg-dialog-backdrop", an(a), a.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${T(e)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${T(e)}</span>
          ${i}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${I.close}</button>
      </div>
      <div class="fg-dialog-body">${t}</div>
      <div class="fg-dialog-foot">${n}</div>
    </div>
  `, document.body.appendChild(a);
  const s = sn(a);
  requestAnimationFrame(() => a.classList.add("is-open"));
  let o = !1;
  function l(d) {
    o || (o = !0, document.removeEventListener("keydown", u), a.classList.remove("is-open"), setTimeout(() => {
      s(), a.remove(), d == null || d();
    }, 180));
  }
  function c() {
    l(() => r == null ? void 0 : r());
  }
  function u(d) {
    d.key === "Escape" && (d.preventDefault(), d.stopPropagation(), c());
  }
  return document.addEventListener("keydown", u), a.addEventListener("click", (d) => {
    d.target === a && c();
  }), (f = a.querySelector("[data-fg-close]")) == null || f.addEventListener("click", c), { backdrop: a, close: l };
}
function It({
  availableCount: e,
  defaultCount: t,
  title: n = "执行总结",
  unit: r = "条数",
  confirmText: i = "开始",
  confirmIcon: a = I.sparkle
}) {
  return new Promise((s) => {
    var b;
    const o = Math.min(
      Math.max(1, Number(t) || 1),
      Math.max(1, e)
    ), l = fe(s), { backdrop: c, close: u } = me(
      n,
      `
        <label class="fg-field">
          <span class="fg-field-label">${T(r)}（可选 1–${e}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, e)}" value="${o}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${a}<span>${T(i)}</span></button>
      `,
      () => l(null)
    ), f = c.querySelector("[data-fg-count]");
    ke(f, { select: !0 });
    const d = () => {
      const m = Number(f == null ? void 0 : f.value), y = Math.min(
        Math.max(1, Math.round(Number.isFinite(m) ? m : o)),
        Math.max(1, e)
      );
      u(() => l({ count: y }));
    };
    (b = c.querySelector("[data-fg-confirm]")) == null || b.addEventListener("click", d), f == null || f.addEventListener("keydown", (m) => {
      m.key === "Enter" && (m.preventDefault(), d());
    });
  });
}
function on({ title: e, label: t, value: n, rows: r = 6, placeholder: i = "" }) {
  return new Promise((a) => {
    var u;
    const s = fe(a), { backdrop: o, close: l } = me(
      e,
      `
        <label class="fg-field">
          ${t ? `<span class="fg-field-label">${T(t)}</span>` : ""}
          <textarea class="fg-textarea" data-fg-text rows="${r}" placeholder="${T(i)}">${T(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), c = o.querySelector("[data-fg-text]");
    ke(c), (u = o.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
      const f = c ? c.value : "";
      l(() => s(f));
    });
  });
}
function Nr({ title: e = "编辑摘要", time: t = "", mem: n = "" }) {
  return new Promise((r) => {
    var c;
    const i = fe(r), { backdrop: a, close: s } = me(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">时间</span>
          <input type="text" class="fg-input" data-fg-time value="${T(t)}" placeholder="${T(Le)}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">摘要</span>
          <textarea class="fg-textarea" data-fg-mem rows="5">${T(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => i(null)
    ), o = a.querySelector("[data-fg-time]"), l = a.querySelector("[data-fg-mem]");
    ke(l), (c = a.querySelector("[data-fg-confirm]")) == null || c.addEventListener("click", () => {
      s(() => i({
        time: o ? o.value : "",
        mem: l ? l.value : ""
      }));
    });
  });
}
function Pt({ title: e = "伏笔", initial: t = null }) {
  return new Promise((n) => {
    var c;
    const r = fe(n), { backdrop: i, close: a } = me(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">名称</span>
          <input type="text" class="fg-input" data-fg-name value="${T((t == null ? void 0 : t.name) || "")}" placeholder="如：铁箱钥匙">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">核心线索</span>
          <textarea class="fg-textarea" data-fg-detail rows="2" placeholder="一句影响主线或关系的线索">${T((t == null ? void 0 : t.detail) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">可能走向</span>
          <textarea class="fg-textarea" data-fg-direction rows="2" placeholder="一句可能的后续方向">${T((t == null ? void 0 : t.direction) || "")}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => r(null)
    ), s = i.querySelector("[data-fg-name]"), o = i.querySelector("[data-fg-detail]"), l = i.querySelector("[data-fg-direction]");
    ke(s), (c = i.querySelector("[data-fg-confirm]")) == null || c.addEventListener("click", () => {
      const u = ((s == null ? void 0 : s.value) || "").trim();
      if (!u) {
        s == null || s.focus();
        return;
      }
      a(() => r({
        name: u,
        detail: ((o == null ? void 0 : o.value) || "").trim(),
        direction: ((l == null ? void 0 : l.value) || "").trim()
      }));
    });
  });
}
function Ot({ title: e, initial: t = null } = {}) {
  const n = !!t, r = e || (n ? `编辑 · ${t.name}` : "新增角色");
  return new Promise((i) => {
    var f;
    const a = fe(i), { backdrop: s, close: o } = me(
      r,
      `
        <label class="fg-field">
          <span class="fg-field-label">姓名</span>
          <input type="text" class="fg-input" data-fg-name value="${T((t == null ? void 0 : t.name) || "")}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">外貌</span>
          <textarea class="fg-textarea" data-fg-appearance rows="2">${T((t == null ? void 0 : t.appearance) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">生日</span>
          <input type="text" class="fg-input" data-fg-birthday value="${T((t == null ? void 0 : t.birthday) || "")}" placeholder="${T(Mn)} 或 MM-DD，可留空">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => a(null)
    ), l = s.querySelector("[data-fg-name]"), c = s.querySelector("[data-fg-appearance]"), u = s.querySelector("[data-fg-birthday]");
    ke(n ? c : l), (f = s.querySelector("[data-fg-confirm]")) == null || f.addEventListener("click", () => {
      const d = ((l == null ? void 0 : l.value) || "").trim();
      if (!d) {
        l == null || l.focus();
        return;
      }
      o(() => a({
        name: d,
        appearance: ((c == null ? void 0 : c.value) || "").trim(),
        birthday: ((u == null ? void 0 : u.value) || "").trim()
      }));
    });
  });
}
function Ce({ title: e, message: t, confirmText: n = "删除" }) {
  return new Promise((r) => {
    var o;
    const i = fe(r), { backdrop: a, close: s } = me(
      e,
      `<p class="fg-dialog-text">${T(t)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${T(n)}</button>
      `,
      () => i(!1)
    );
    (o = a.querySelector("[data-fg-confirm]")) == null || o.addEventListener("click", () => s(() => i(!0)));
  });
}
function Ur({ baseUrl: e = "", apiKey: t = "", model: n = "", onFetchModels: r }) {
  return new Promise((i) => {
    var m;
    const a = fe(i), s = String(n || "").trim(), { backdrop: o, close: l } = me(
      "副 API 配置",
      `
        <label class="fg-field">
          <span class="fg-field-label">地址</span>
          <input type="url" class="fg-input" data-fg-url value="${T(e)}" placeholder="https://api.openai.com/v1" autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">密钥</span>
          <input type="password" class="fg-input" data-fg-key value="${T(t)}" placeholder="sk-..." autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">模型</span>
          <div class="fg-model-row">
            <select class="fg-select" data-fg-model></select>
            <button type="button" class="fg-icon-btn" data-fg-fetch aria-label="拉取模型" title="拉取模型">${I.reset}</button>
          </div>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => a(null)
    ), c = o.querySelector("[data-fg-url]"), u = o.querySelector("[data-fg-key]"), f = o.querySelector("[data-fg-model]"), d = o.querySelector("[data-fg-fetch]");
    function b(y, p) {
      if (!f) return;
      const g = [], $ = /* @__PURE__ */ new Set();
      p && !$.has(p) && ($.add(p), g.push(p));
      for (const w of y)
        !w || $.has(w) || ($.add(w), g.push(w));
      if (g.length === 0) {
        f.innerHTML = '<option value="">请拉取模型</option>', f.value = "";
        return;
      }
      f.innerHTML = g.map((w) => `<option value="${T(w)}">${T(w)}</option>`).join(""), f.value = p || g[0];
    }
    b([], s), ke(c), d == null || d.addEventListener("click", async () => {
      if (typeof r == "function") {
        d.disabled = !0, d.innerHTML = I.spinner;
        try {
          const y = await r({
            baseUrl: String((c == null ? void 0 : c.value) || "").trim(),
            apiKey: String((u == null ? void 0 : u.value) || "").trim()
          });
          if (!d.isConnected) return;
          const p = String((f == null ? void 0 : f.value) || "").trim();
          b(y, p && y.includes(p) ? p : y[0] || p);
        } catch {
        } finally {
          d.isConnected && (d.disabled = !1, d.innerHTML = I.reset);
        }
      }
    }), (m = o.querySelector("[data-fg-confirm]")) == null || m.addEventListener("click", () => {
      l(() => a({
        baseUrl: String((c == null ? void 0 : c.value) || "").trim(),
        apiKey: String((u == null ? void 0 : u.value) || "").trim(),
        model: String((f == null ? void 0 : f.value) || "").trim()
      }));
    });
  });
}
function jr({ localVersion: e, remoteVersion: t, changelogText: n, onUpdate: r }) {
  return new Promise((i) => {
    var d;
    const a = fe(i), s = n && n.trim() ? n.trim() : "未找到 CHANGELOG.md，可直接从仓库拉取更新。", { backdrop: o, close: l } = me(
      "发现新版本",
      `
        <div class="fg-update-log">${T(s)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => a(!1),
      `
        <div class="fg-update-meta">
          <span class="fg-version-num">v${T(e)}</span>
          ${I.arrowRight}
          <span class="fg-version-num">v${T(t)}</span>
        </div>
      `
    );
    (d = o.querySelector(".fg-dialog")) == null || d.classList.add("fg-dialog-wide");
    const c = o.querySelector("[data-fg-confirm]"), u = o.querySelector("[data-fg-error]");
    let f = !1;
    c == null || c.addEventListener("click", async () => {
      if (!f) {
        f = !0, c.disabled = !0, c.innerHTML = `${I.spinner}<span>更新中</span>`, u && (u.textContent = "");
        try {
          await r(), l(() => a(!0)), window.location.reload();
        } catch (b) {
          f = !1, c.disabled = !1, c.textContent = "更新", u && (u.textContent = (b == null ? void 0 : b.message) || String(b));
        }
      }
    });
  });
}
const Br = "0.1.3", Hr = "https://github.com/Lorenzzz-Elio/fate-glimmer", ln = {
  version: Br,
  homePage: Hr
}, at = "main";
function _e(e) {
  return typeof e != "string" ? "" : e.trim().replace(/^[vV]/, "").trim();
}
function _t(e) {
  const n = _e(e).match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return n ? [
    parseInt(n[1] ?? "0", 10),
    parseInt(n[2] ?? "0", 10),
    parseInt(n[3] ?? "0", 10)
  ] : null;
}
function st(e, t) {
  const n = _t(e), r = _t(t);
  if (!n || !r) return 0;
  for (let i = 0; i < 3; i++) {
    if (n[i] > r[i]) return 1;
    if (n[i] < r[i]) return -1;
  }
  return 0;
}
function qr(e) {
  try {
    const t = new URL(e);
    if (t.hostname !== "github.com") return null;
    const n = t.pathname.split("/").filter(Boolean);
    return n.length < 2 ? null : { owner: n[0], repo: n[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}
function Dt({ owner: e, repo: t, branch: n = at, filePath: r }) {
  return `https://raw.githubusercontent.com/${e}/${t}/${n}/${r}`;
}
function Fr(e, t = "fate-glimmer") {
  if (typeof e != "string" || !e) return t;
  const n = e.match(/\/third-party\/([^/?#]+)\//);
  return n != null && n[1] ? decodeURIComponent(n[1]) : t;
}
function Vr(e) {
  const n = String(e || "").trim().match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return n ? n[1] : "";
}
function Yr(e) {
  const t = String(e || "").split(/\r?\n/), n = [];
  let r = null;
  for (const i of t) {
    const a = i.match(/^##\s+(.+)\s*$/);
    if (a) {
      r && n.push(r), r = { version: Vr(a[1]), lines: [] };
      continue;
    }
    r && r.lines.push(i);
  }
  return r && n.push(r), n.map((i) => ({
    version: i.version,
    body: i.lines.join(`
`).trim()
  }));
}
function Gr(e, t, n) {
  const r = String(e || "").trim();
  if (!r) return { mode: "empty", text: "" };
  const i = Yr(r);
  if (!i.length)
    return { mode: "raw", text: r };
  const a = _e(t), s = _e(n), l = i.filter((u) => u.version ? st(u.version, a) > 0 && (s ? st(u.version, s) <= 0 : !0) : !1).map((u) => `## ${u.version}
${u.body}`.trim()).filter(Boolean).join(`

`).trim();
  if (l)
    return { mode: "delta", text: l };
  const c = i[0];
  return {
    mode: "latest",
    text: `## ${c.version}
${c.body}`.trim()
  };
}
const Ve = _e(ln.version), zr = ln.homePage, Kr = Fr(import.meta.url, "fate-glimmer");
let ot = {
  status: "idle",
  localVersion: Ve,
  remoteVersion: "",
  changelogText: "",
  error: ""
}, Ae = null;
function Ee(e, t = {}) {
  return ot = {
    status: e,
    localVersion: Ve,
    remoteVersion: "",
    changelogText: "",
    error: "",
    ...t
  }, ot;
}
async function Nt(e, t = !1) {
  const n = await fetch(e, { cache: "no-store" });
  if (!n.ok) throw new Error(`HTTP ${n.status}`);
  return t ? n.json() : n.text();
}
function Ut() {
  return ot;
}
function Xr() {
  return Ae || (Ae = (async () => {
    Ee("checking");
    const e = qr(zr);
    if (!e) return Ee("error", { error: "未配置 GitHub 仓库地址" });
    try {
      const t = await Nt(
        Dt({ ...e, branch: at, filePath: "manifest.json" }),
        !0
      ), n = _e(t == null ? void 0 : t.version);
      if (!n) throw new Error("远端版本号无效");
      if (st(n, Ve) <= 0)
        return Ee("up-to-date", { remoteVersion: n });
      const r = await Nt(
        Dt({ ...e, branch: at, filePath: "CHANGELOG.md" })
      ).catch(() => "");
      return Ee("update-available", {
        remoteVersion: n,
        changelogText: Gr(r, Ve, n).text
      });
    } catch (t) {
      return Ee("error", { error: (t == null ? void 0 : t.message) || String(t) });
    }
  })().finally(() => {
    Ae = null;
  }), Ae);
}
function Zr(e) {
  return e.updateExtension(Kr);
}
function ge(e, t, n) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${T(e)}</span>
      <label class="fg-switch">
        <input type="checkbox" class="fg-native-hidden" ${n}${t ? " checked" : ""}>
        <span class="fg-switch-track"><span class="fg-switch-thumb"></span></span>
      </label>
    </div>
  `;
}
function et(e, t, n, r = 0, i = 1e4) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${T(e)}</span>
      <input type="number" class="fg-input fg-input-num" ${n} value="${t}" min="${r}" max="${i}">
    </div>
  `;
}
function cn(e, t) {
  var P, v, x, Y, B, U;
  const n = t.getSettings(), r = Ut(), i = n.inject.protocolTarget === le.PRESET, a = i ? n.inject.protocolPresetDepth : n.inject.protocolChatDepth, s = !!((P = n.secondaryApi) != null && P.useForDigest);
  function o(h) {
    var q;
    const A = ((q = n.prompts) == null ? void 0 : q[h.key]) || "", O = A || h.defaultText, _ = A.trim().length > 0;
    return `
      <div class="fg-prompt-item" data-prompt-key="${T(h.key)}">
        <div class="fg-card-row">
          <div class="fg-card-title-group">
            <span class="fg-setting-label">${T(h.label)}</span>
            ${_ ? '<span class="fg-pill">已自定义</span>' : ""}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${T(h.key)}" aria-label="还原默认" title="还原默认">${I.reset}</button>
        </div>
        <textarea id="${T(h.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${T(h.key)}" rows="${h.rows}">${T(O)}</textarea>
      </div>
    `;
  }
  const l = ve.find((h) => h.key === ee.EXTRACT_PROTOCOL), c = ve.find((h) => h.key === ee.EXTRACT_STANDALONE), u = ve.filter(
    (h) => h.key !== ee.EXTRACT_PROTOCOL && h.key !== ee.EXTRACT_STANDALONE
  ), d = (l && c ? `
    <div class="fg-prompt-swap${s ? " is-secondary" : ""}" data-fg-prompt-swap>
      <div class="fg-prompt-slot is-protocol" data-fg-slot="protocol"${s ? ' aria-hidden="true" inert' : ""}>
        <div class="fg-prompt-slot-inner">${o(l)}</div>
      </div>
      <div class="fg-prompt-slot is-secondary" data-fg-slot="secondary"${s ? "" : ' aria-hidden="true" inert'}>
        <div class="fg-prompt-slot-inner">${o(c)}</div>
      </div>
    </div>
  ` : "") + u.map(o).join("");
  e.innerHTML = `
    <div class="fg-view-stack">
      <div class="fg-settings-grid">
        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">扩展</div>
            ${ge("启用扩展", n.enabled, 'data-bind="enabled"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>版本</span>
                <span class="fg-version-num">v${T(r.localVersion || "0.0.0")}</span>
                <span class="fg-version-status" data-fg-update-status></span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="check-update"></button>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${ge("保留最近 N 层", n.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${et("保留层数", n.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">副 API</div>
            ${ge("摘要", !!((v = n.secondaryApi) != null && v.useForDigest), 'data-bind="secondaryApi.useForDigest"')}
            ${ge("总结", !!((x = n.secondaryApi) != null && x.useForRollup), 'data-bind="secondaryApi.useForRollup"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>接口</span>
                <span class="fg-version-status" data-fg-api-summary title="${T(((Y = n.secondaryApi) == null ? void 0 : Y.model) || "")}">${T(((B = n.secondaryApi) == null ? void 0 : B.model) || "")}</span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="config-secondary-api"><span>配置</span></button>
            </div>
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">注入</div>
            ${ge("角色记录", n.inject.characters, 'data-bind="inject.characters"')}
            ${ge("当前状态", n.inject.state, 'data-bind="inject.state"')}
            <div class="fg-setting-row${s ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target${s ? " disabled" : ""}>
                  <option value="${le.CHAT}"${i ? "" : " selected"}>聊天中</option>
                  <option value="${le.PRESET}"${i ? " selected" : ""}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${I.chevron}</span>
              </div>
            </div>
            <div class="fg-setting-row${s ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式深度</span>
              <input type="number" class="fg-input fg-input-num" data-protocol-depth value="${a}" min="0" max="10000"${s ? " disabled" : ""}>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">总结</div>
            ${ge("自动总结", n.summary.autoEnabled, 'data-bind="summary.autoEnabled"')}
            ${et("触发条数", n.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === te.DIGEST ? " is-active" : ""}" data-mode="${te.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === te.BODY ? " is-active" : ""}" data-mode="${te.BODY}">通过正文</button>
              </div>
            </div>
            ${et("输出上限", n.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 64e3)}
          </section>
        </div>
      </div>

      <section class="fg-group-card">
        <div class="fg-group-head">提示词</div>
        <div class="fg-prompt-list">${d}</div>
      </section>
    </div>
  `;
  function b(h, A, O) {
    const _ = A.split(".");
    let q = h;
    for (let C = 0; C < _.length - 1; C++)
      q = q[_[C]];
    q[_[_.length - 1]] = O;
  }
  const m = e.querySelector("[data-fg-prompt-swap]"), y = e.querySelector('[data-fg-slot="protocol"]'), p = e.querySelector('[data-fg-slot="secondary"]'), g = e.querySelector("[data-protocol-target]"), $ = e.querySelector("[data-protocol-depth]"), w = e.querySelector("[data-fg-api-summary]");
  function j(h) {
    e.querySelectorAll("[data-protocol-row]").forEach((A) => {
      A.classList.toggle("is-disabled", h);
    }), g && (g.disabled = h), $ && ($.disabled = h), m == null || m.classList.toggle("is-secondary", h), y && (y.toggleAttribute("aria-hidden", h), y.inert = h), p && (p.toggleAttribute("aria-hidden", !h), p.inert = !h);
  }
  e.querySelectorAll("[data-bind]").forEach((h) => {
    const A = h.getAttribute("data-bind"), O = h.type === "checkbox", _ = h.type === "number";
    h.addEventListener("change", async () => {
      const q = O ? h.checked : _ ? Number(h.value) : h.value.trim();
      if (t.updateSettings((L) => b(L, A, q)), A === "secondaryApi.useForDigest" && j(!!q), A === "enabled" && !q) {
        const L = t.extractRunner.isRunning() || t.summaryRunner.isRunning();
        t.extractRunner.cancelAll({ silent: !L }), t.summaryRunner.cancelAll({ silent: !L });
      }
      const C = A === "enabled" || A.startsWith("visibility."), D = A === "enabled";
      await t.reconcile({
        syncVisibility: C,
        rerenderBubbles: D,
        refreshUI: !1
      });
    });
  }), (U = e.querySelector('[data-action="config-secondary-api"]')) == null || U.addEventListener("click", async () => {
    const h = t.getSettings().secondaryApi || {}, A = await Ur({
      baseUrl: h.baseUrl,
      apiKey: h.apiKey,
      model: h.model,
      onFetchModels: (_) => t.llmService.fetchModels(_)
    });
    if (!A) return;
    const O = t.updateSettings((_) => {
      _.secondaryApi.baseUrl = A.baseUrl, _.secondaryApi.apiKey = A.apiKey, _.secondaryApi.model = A.model;
    });
    w && (w.textContent = O.secondaryApi.model || "", w.title = O.secondaryApi.model || "");
  }), g == null || g.addEventListener("change", async () => {
    const h = g.value, A = t.updateSettings((O) => {
      O.inject.protocolTarget = h;
    });
    $ && ($.value = String(
      A.inject.protocolTarget === le.PRESET ? A.inject.protocolPresetDepth : A.inject.protocolChatDepth
    )), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  }), $ == null || $.addEventListener("change", async () => {
    const h = Number($.value), A = t.updateSettings((O) => {
      O.inject.protocolTarget === le.PRESET ? O.inject.protocolPresetDepth = h : O.inject.protocolChatDepth = h;
    });
    $.value = String(
      A.inject.protocolTarget === le.PRESET ? A.inject.protocolPresetDepth : A.inject.protocolChatDepth
    ), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  });
  const R = e.querySelectorAll("[data-source-mode] [data-mode]");
  R.forEach((h) => {
    h.addEventListener("click", () => {
      const A = h.getAttribute("data-mode");
      t.updateSettings((O) => {
        O.summary.sourceMode = A;
      }), R.forEach((O) => O.classList.toggle("is-active", O === h));
    });
  }), e.querySelectorAll("[data-prompt-input]").forEach((h) => {
    const A = h.getAttribute("data-prompt-input"), O = ve.find((_) => _.key === A);
    h.addEventListener("input", () => {
      const _ = h.value;
      t.updateSettings((q) => {
        q.prompts[A] = O && _ === O.defaultText ? "" : _;
      }), t.refreshTokensOnly();
    });
  }), e.querySelectorAll('[data-action="reset-prompt"]').forEach((h) => {
    h.addEventListener("click", async () => {
      const A = h.getAttribute("data-key");
      t.resetPrompt(A), await t.refreshTokensOnly(), cn(e, t);
    });
  });
  const S = e.querySelector('[data-action="check-update"]'), N = e.querySelector("[data-fg-update-status]"), k = {
    "up-to-date": () => "已是最新",
    "update-available": (h) => `发现 v${h.remoteVersion}`,
    error: (h) => h.error || "检查失败"
  };
  function E(h) {
    var _;
    if (!S) return;
    const A = h.status === "checking";
    if (S.disabled = A, S.innerHTML = A ? `${I.spinner}<span>检查中</span>` : `<span>${h.status === "update-available" ? "查看更新" : "检查更新"}</span>`, !N) return;
    const O = ((_ = k[h.status]) == null ? void 0 : _.call(k, h)) || "";
    N.textContent = O, N.title = O;
  }
  function M(h) {
    jr({
      localVersion: h.localVersion,
      remoteVersion: h.remoteVersion,
      changelogText: h.changelogText,
      onUpdate: () => Zr(t.host)
    });
  }
  E(r), S == null || S.addEventListener("click", async () => {
    const h = Ut();
    if (h.status === "update-available") {
      M(h);
      return;
    }
    E({ ...h, status: "checking" });
    const A = await Xr();
    S.isConnected && (E(A), A.status === "update-available" && M(A));
  });
}
function Wr(e, t) {
  const n = Gt(e.birthday, t), r = n !== null ? `<span class="fg-pill">${n}岁</span>` : "", i = e.birthday ? `<span class="fg-meta">${T(e.birthday)}</span>` : "";
  return `
    <article class="fg-card fg-char-card" data-char-name="${T(e.name)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-card-title">${T(e.name)}</span>
          ${r}
          ${i}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-char" aria-label="编辑">${I.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-char" aria-label="删除">${I.trash}</button>
        </div>
      </div>
      ${e.appearance ? `<div class="fg-item-text">${T(e.appearance)}</div>` : ""}
    </article>
  `;
}
function Jr(e, t) {
  const n = String(t || "").trim().toLowerCase();
  return n ? e.filter(
    (r) => [r.name, r.appearance, r.birthday].some(
      (i) => String(i || "").toLowerCase().includes(n)
    )
  ) : e;
}
function Qr(e, { onToggleRealm: t } = {}) {
  let n = "", r = [], i = null;
  function a() {
    n = "", i && (clearTimeout(i), i = null);
  }
  function s(u) {
    i && clearTimeout(i), i = setTimeout(() => {
      i = null, l(u);
    }, 80);
  }
  function o(u) {
    var b, m, y;
    u.innerHTML = `
      <div class="fg-view-stack" data-fg-characters-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="命运无新意" title="命运无新意">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${T(n)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="add-char" aria-label="新增角色" title="新增角色">${I.plus}</button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-characters-content></div>
      </div>
    `, (b = u.querySelector('[data-action="toggle-realm"]')) == null || b.addEventListener("click", () => {
      t == null || t();
    });
    const f = u.querySelector(".fg-search-input");
    let d = !1;
    f == null || f.addEventListener("compositionstart", () => {
      d = !0, i && (clearTimeout(i), i = null);
    }), f == null || f.addEventListener("compositionend", () => {
      d = !1, n = f.value, l(u);
    }), f == null || f.addEventListener("input", () => {
      d || (n = f.value, s(u));
    }), (m = u.querySelector('[data-action="add-char"]')) == null || m.addEventListener("click", async () => {
      const p = await Ot();
      p && (Mt(e.host, p), await e.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    }), (y = u.querySelector("[data-fg-characters-content]")) == null || y.addEventListener("click", async (p) => {
      const g = p.target.closest("[data-action]");
      if (!g) return;
      const $ = g.closest("[data-char-name]"), w = $ == null ? void 0 : $.getAttribute("data-char-name");
      if (!w) return;
      const j = r.find((S) => S.name === w);
      if (!j) return;
      const R = g.getAttribute("data-action");
      if (R === "edit-char") {
        const S = await Ot({ initial: j });
        if (!S) return;
        Mt(e.host, S, w), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
      } else if (R === "del-char") {
        if (!await Ce({
          title: "删除角色",
          message: `确认移除「${w}」？`
        })) return;
        hr(e.host, w), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
      }
    });
  }
  function l(u) {
    const f = u.querySelector("[data-fg-characters-content]");
    if (!f) return;
    const d = e.getState();
    r = d.characters || [];
    const b = Jr(r, n), m = n.trim().length > 0, y = b.length ? b.map((p) => Wr(p, d.time)).join("") : m ? `
          <div class="fg-empty">
            ${I.empty}
            <span>无匹配角色</span>
          </div>
        ` : `
          <div class="fg-empty" aria-label="暂无角色">
            <span class="fg-sigil fg-sigil-avalon fg-empty-sigil" aria-hidden="true"></span>
          </div>
        `;
    f.innerHTML = `<div class="fg-char-grid">${y}</div>`;
  }
  function c(u, { animateRealmFrom: f = null } = {}) {
    u.querySelector("[data-fg-characters-view]") || o(u);
    const d = u.querySelector("[data-fg-realm-stage]");
    d && (f === "timeline" ? d.innerHTML = `<span class="fg-realm-glyph is-leaving">${I.apple}</span><span class="fg-realm-glyph is-entering">${I.fate}</span>` : d.children.length || (d.innerHTML = `<span class="fg-realm-glyph is-current">${I.fate}</span>`));
    const b = u.querySelector(".fg-search-input");
    b && document.activeElement !== b && b.value !== n && (b.value = n), l(u);
  }
  return { render: c, resetQuery: a };
}
function Me(e, t) {
  return String(e).padStart(t, "0");
}
function jt(e, t, n, r, i, a, s, o) {
  const l = n - e, c = r - t, u = Math.hypot(l, c), f = -c / u * o, d = l / u * o, b = [];
  for (let m = 0; m < i; m++) {
    const y = m / (i - 1), p = e + l * y, g = t + c * y, $ = m % 5 === 0, w = $ ? s : a;
    b.push(
      `<line x1="${p.toFixed(1)}" y1="${g.toFixed(1)}" x2="${(p + f * w).toFixed(1)}" y2="${(g + d * w).toFixed(1)}" stroke-width="${$ ? "0.9" : "0.65"}"/>`
    );
  }
  return b.join("");
}
const ei = `<svg class="fg-time-geo" viewBox="0 0 323 298" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g transform="translate(323 0) rotate(90)">
    <polygon points="149,6 237,161 149,316 61,161" stroke-width="0.95" opacity="0.68"/>
    <polygon points="149,19 229,161 149,303 69,161" stroke-width="2.1" opacity="0.9"/>
    <g opacity="0.66" stroke-width="0.9">
    <line x1="52" y1="224.5" x2="103" y2="134"/>
    <line x1="105.5" y1="129.5" x2="107" y2="127"/>
    <line x1="108.5" y1="124.5" x2="110" y2="122"/>
    <line x1="52" y1="224.5" x2="143.5" y2="224.5"/>
    <polyline points="132,220 60,220 101,148"/>
    <line x1="82" y1="197" x2="94" y2="218" stroke-width="0.8"/>
  </g>
  <g opacity="0.64" stroke-width="0.9">
    <line x1="2" y1="161" x2="8" y2="161"/>
    <line x1="14" y1="161" x2="37" y2="161"/>
    <line x1="49" y1="161" x2="61" y2="161"/>
    <line x1="43" y1="132" x2="43" y2="134"/>
    <line x1="43" y1="138" x2="43" y2="155"/>
    <line x1="43" y1="168" x2="43" y2="185"/>
    <line x1="43" y1="188" x2="43" y2="191"/>
    <polygon points="43,155 49,161 43,168 37,161"/>
    <polygon points="43,158 46,161 43,165 40,161" fill="currentColor" stroke="none"/>
  </g>
  <g opacity="0.68" stroke-width="0.95">
    <line x1="237" y1="161" x2="284" y2="161"/>
    <line x1="290" y1="161" x2="296" y2="161"/>
    <line x1="240" y1="165" x2="259" y2="165" stroke-width="0.85"/>
    <path d="M263 155v3M266 155v3M269 156v2M273 155v3M277 154v4" stroke-width="0.8"/>
  </g>
  <g opacity="0.84">
    <line x1="205" y1="73" x2="205" y2="259" stroke-width="0.9"/>
    <line x1="205" y1="263" x2="205" y2="266" stroke-width="0.9"/>
    <line x1="205" y1="273" x2="205" y2="279" stroke-width="0.9"/>
    <polygon points="205,44 206.5,59 205,64 203.5,59" fill="currentColor" stroke="none"/>
    <polygon points="205,64 209,68 205,72 201,68" fill="currentColor" stroke="none"/>
    <polygon points="205,74 206.5,77 205,80 203.5,77" fill="currentColor" stroke="none"/>
  </g>
  <g opacity="0.52">
    ${jt(113.5, 58.5, 75, 126, 26, 3.5, 6.2, 1)}
    ${jt(226.5, 189, 183.5, 264.5, 27, 3.5, 6.2, -1)}
  </g>
  <g opacity="0.62">
    <line x1="174" y1="47" x2="196" y2="86" stroke-width="0.72"/>
    <line x1="160" y1="71" x2="187" y2="119" stroke-width="0.85"/>
    <line x1="201" y1="99" x2="218" y2="127" stroke-width="1.1" stroke-dasharray="0.1 2.9"/>
  </g>
  <g opacity="0.66" stroke-width="0.8">
    <path d="M144.5 56h9M149 51.5v9M144.5 246.5h9M149 242v9M63.5 100.5h5M66 98v5M86.8 258h8.4M91 253.8v8.4"/>
  </g>
  <g fill="currentColor" stroke="none" opacity="0.9">
    <polygon points="149,39.5 151,41.5 149,43.5 147,41.5"/>
    <polygon points="149,279.5 151,281.5 149,283.5 147,281.5"/>
    <circle cx="160" cy="71" r="1.5"/>
    <circle cx="187" cy="119" r="1.5"/>
    <circle cx="149" cy="96.5" r="1.6"/>
    <circle cx="149" cy="224.5" r="1.6"/>
    <circle cx="78.5" cy="161.5" r="1.8"/>
    <circle cx="219" cy="161.2" r="1.8"/>
    <circle cx="229.5" cy="102" r="1.6"/>
  </g>
  </g>
  <polygon points="162,40 262,216 62,216" stroke-width="2.1" opacity="0.9"/>
  <polyline points="155,210.5 252.5,210.5 204.8,126.5" stroke-width="0.9" opacity="0.68"/>
  <g fill="currentColor" stroke="none" font-family="Georgia, 'Times New Roman', serif" font-size="6.4" letter-spacing="0.06em" opacity="0.72">
    <text x="151" y="28" text-anchor="end">01</text>
    <text x="151" y="59" text-anchor="end">02</text>
    <text x="168" y="246">IX</text>
  </g>
</svg>`;
function ti(e) {
  const t = Ie(e);
  if (!t)
    return `<span class="fg-time-text fg-time-plaster">${T(e || "未记录")}</span>`;
  const n = Me(t.year, 4), r = Me(t.month, 2), i = Me(t.day, 2), a = `${Me(t.hour, 2)}:${Me(t.minute, 2)}`;
  return `
    <span class="fg-time-compose">
      <span class="fg-time-year">${n}</span>
      <span class="fg-time-date-hero">
        <span class="fg-time-plaster">${r}</span><span class="fg-time-slash">/</span><span class="fg-time-plaster">${i}</span>
      </span>
      <span class="fg-time-clock-sub">${a}</span>
    </span>
  `;
}
function ni(e, t) {
  var i, a;
  const n = t.getState(), r = n.clues.length ? n.clues.map(
    (s) => `
        <article class="fg-card fg-clue-card" data-clue-name="${T(s.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${T(s.name)}</span>
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${I.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${I.trash}</button>
            </div>
          </div>
          ${s.detail ? `<div class="fg-clue-detail">${T(s.detail)}</div>` : ""}
          ${s.direction ? `<div class="fg-clue-dir">${T(s.direction)}</div>` : ""}
        </article>
      `
  ).join("") : `
      <div class="fg-empty">
        ${I.empty}
        <span>暂无伏笔</span>
      </div>
    `;
  e.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${ei}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${ti(n.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title">
          <span class="fg-accent-icon">${I.clue}</span>
          <span class="fg-section-text">伏笔</span>
        </div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${I.plus}</button>
      </div>

      <div class="fg-clue-grid">${r}</div>
    </div>
  `, (i = e.querySelector('[data-action="edit-time"]')) == null || i.addEventListener("click", async () => {
    const s = await on({
      title: "编辑时间",
      value: n.time || "",
      rows: 2,
      placeholder: `${Le}（留空恢复自动记录）`
    });
    s !== null && (gr(t.host, s), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), (a = e.querySelector('[data-action="add-clue"]')) == null || a.addEventListener("click", async () => {
    const s = await Pt({ title: "新增伏笔" });
    s && (Et(t.host, s), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), e.querySelectorAll("[data-clue-name]").forEach((s) => {
    var c, u;
    const o = s.getAttribute("data-clue-name"), l = n.clues.find((f) => f.name === o);
    (c = s.querySelector('[data-action="edit-clue"]')) == null || c.addEventListener("click", async () => {
      const f = await Pt({ title: "编辑伏笔", initial: l });
      f && (Et(t.host, f, o), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    }), (u = s.querySelector('[data-action="del-clue"]')) == null || u.addEventListener("click", async () => {
      await Ce({
        title: "删除伏笔",
        message: `确认移除「${o}」？`
      }) && (yr(t.host, o), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    });
  });
}
function un(e, t, n) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${T(e)}" data-select-kind="${t}"${n ? " checked" : ""}>
      <span class="fg-check-box">${I.check}</span>
    </label>
  `;
}
function ri(e, t) {
  return `
    <div class="fg-child-item" data-digest-uid="${T(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${T(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${t ? " disabled" : ""}>${I.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${I.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${I.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${T(e.mem)}</div>
    </div>
  `;
}
function ii(e, t, n) {
  const r = `r:${e.id}`, i = t.has(r), a = !e.collapsed || e.forceOpen, s = e.sourceMode === te.BODY ? "正文" : "摘要";
  return `
    <article class="fg-card fg-rollup-card${a ? " is-open" : ""}${i ? " is-selected" : ""}" data-rollup-id="${T(e.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${un(r, "rollup", i)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${a}">
            <span class="fg-chevron">${I.chevron}</span>
            <span class="fg-card-title">第 ${T(e.floorRangeLabel)} 层</span>
          </button>
          <span class="fg-pill">${e.digestCount} 条</span>
          <span class="fg-pill">${s}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${I.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${I.trash}</button>
        </div>
      </div>

      <div class="fg-preview-grid">
        <div class="fg-collapse-inner">
          <div class="fg-item-text fg-rollup-preview">${T(e.text)}</div>
        </div>
      </div>

      <div class="fg-collapse-grid">
        <div class="fg-collapse-inner">
          <div class="fg-child-list">
            ${e.children.map((o) => ri(o, n)).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}
function ai(e, t, n) {
  const r = `d:${e.uid}`, i = t.has(r);
  return `
    <article class="fg-card fg-digest-card${i ? " is-selected" : ""}" data-digest-uid="${T(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${un(r, "digest", i)}
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${T(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${n ? " disabled" : ""}>${I.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${I.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${I.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${T(e.mem)}</div>
    </article>
  `;
}
function si(e, { onToggleRealm: t } = {}) {
  let n = "";
  const r = /* @__PURE__ */ new Set();
  let i = [], a = /* @__PURE__ */ new Set(), s = null;
  function o() {
    n = "", r.clear(), s && (clearTimeout(s), s = null);
  }
  function l(m) {
    s && clearTimeout(s), s = setTimeout(() => {
      s = null, d(m);
    }, 80);
  }
  function c(m) {
    return e.host.getChat().find((p) => J(p) === m) || null;
  }
  function u(m, { busy: y, disabled: p, label: g, idleIcon: $ }) {
    if (!m) return;
    m.disabled = p, m.setAttribute("aria-label", g), m.title = g;
    const w = y ? "busy" : "idle";
    m.dataset.iconState !== w && (m.dataset.iconState = w, m.innerHTML = y ? I.spinner : $);
  }
  function f(m) {
    var $, w, j;
    m.innerHTML = `
      <div class="fg-view-stack" data-fg-memory-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="多苹果之地" title="多苹果之地">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${T(n)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="backfill"></button>
              <button type="button" class="fg-icon-btn" data-action="summarize"></button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-memory-content></div>
      </div>
    `, ($ = m.querySelector('[data-action="toggle-realm"]')) == null || $.addEventListener("click", () => {
      t == null || t();
    });
    const y = m.querySelector(".fg-search-input");
    let p = !1;
    y == null || y.addEventListener("compositionstart", () => {
      p = !0, s && (clearTimeout(s), s = null);
    }), y == null || y.addEventListener("compositionend", () => {
      p = !1, n = y.value, d(m);
    }), y == null || y.addEventListener("input", () => {
      p || (n = y.value, l(m));
    }), (w = m.querySelector('[data-action="backfill"]')) == null || w.addEventListener("click", async () => {
      const R = e.getSettings(), S = e.extractRunner.getMissingCount();
      if (S <= 0 || e.extractRunner.isRunning()) return;
      const N = await It({
        title: "补全缺失摘要",
        unit: "层数",
        availableCount: S,
        defaultCount: R.summary.defaultManualBatch,
        confirmIcon: I.memory
      });
      if (!N) return;
      const k = e.extractRunner.backfillMissing(N.count);
      b(m), await k;
    }), (j = m.querySelector('[data-action="summarize"]')) == null || j.addEventListener("click", async () => {
      const R = e.getSettings(), S = e.summaryRunner.getAvailableCount();
      if (S <= 0) return;
      const N = await It({
        availableCount: S,
        defaultCount: R.summary.defaultManualBatch
      });
      N && (e.updateSettings((k) => {
        k.summary.defaultManualBatch = N.count;
      }), await e.summaryRunner.run({
        count: N.count,
        mode: R.summary.sourceMode,
        trigger: "manual"
      }));
    });
    const g = m.querySelector("[data-fg-memory-content]");
    g == null || g.addEventListener("change", (R) => {
      const S = R.target.closest("[data-select-key]");
      if (!S) return;
      const N = S.getAttribute("data-select-key");
      S.checked ? r.add(N) : r.delete(N), d(m);
    }), g == null || g.addEventListener("click", async (R) => {
      const S = R.target.closest("[data-action]");
      if (!S) return;
      const N = S.getAttribute("data-action");
      if (N === "toggle-all") {
        r.size === a.size ? r.clear() : a.forEach((k) => r.add(k)), d(m);
        return;
      }
      if (N === "batch-delete") {
        if (!await Ce({
          title: "批量删除",
          message: `确认删除选中的 ${r.size} 项？`
        })) return;
        const E = [];
        let M = !1;
        for (const P of r)
          if (P.startsWith("r:"))
            E.push(P.slice(2));
          else if (P.startsWith("d:")) {
            const v = c(P.slice(2));
            v && At(v) && (M = !0);
          }
        E.length > 0 && Lr(e.host, E), r.clear(), M && await e.host.saveChat(), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        return;
      }
      if (N === "toggle-rollup" || N === "edit-rollup" || N === "del-rollup") {
        const k = S.closest("[data-rollup-id]"), E = k == null ? void 0 : k.getAttribute("data-rollup-id"), M = E ? i.find((P) => P.id === E) : null;
        if (!M) return;
        if (N === "toggle-rollup") {
          const P = Cr(e.host, E);
          if (P === null) return;
          const v = !P;
          k.classList.toggle("is-open", v), S.setAttribute("aria-expanded", String(v)), await e.reconcile({ syncVisibility: !1, refreshUI: !1 });
        } else if (N === "edit-rollup") {
          const P = await on({
            title: `编辑第 ${M.floorRangeLabel} 层总结`,
            value: M.text,
            rows: 8
          });
          if (P === null) return;
          Sr(e.host, E, P), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await Ce({
            title: "删除总结",
            message: `删除后将恢复第 ${M.floorRangeLabel} 层的摘要列表。`
          })) return;
          Rr(e.host, E), r.delete(`r:${E}`), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        }
        return;
      }
      if (N === "regen-digest" || N === "edit-digest" || N === "del-digest") {
        const k = S.closest("[data-digest-uid]"), E = k == null ? void 0 : k.getAttribute("data-digest-uid"), M = E ? c(E) : null;
        if (!M) return;
        if (N === "regen-digest")
          e.extractRunner.regenerate(E) && b(m);
        else if (N === "edit-digest") {
          const P = ue(M, G), v = await Nr({
            title: "编辑摘要",
            time: (P == null ? void 0 : P.time) || "",
            mem: (P == null ? void 0 : P.mem) || ""
          });
          if (!v) return;
          pr(M, v.mem, v.time), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await Ce({
            title: "删除摘要",
            message: "确认删除该楼层摘要？"
          })) return;
          At(M), r.delete(`d:${E}`), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        }
      }
    });
  }
  function d(m) {
    const y = m.querySelector("[data-fg-memory-content]");
    if (!y) return;
    const p = e.host.getChat();
    i = Fe(e.host);
    const g = Ar(p, i, n), $ = e.extractRunner.isRunning(), w = /* @__PURE__ */ new Set();
    for (const S of g)
      w.add(S.kind === "rollup" ? `r:${S.id}` : `d:${S.uid}`);
    a = w;
    for (const S of Array.from(r))
      w.has(S) || r.delete(S);
    const j = g.length ? g.map((S) => S.kind === "rollup" ? ii(S, r, $) : ai(S, r, $)).join("") : n.trim() ? `
        <div class="fg-empty">
          ${I.empty}
          <span>无匹配记录</span>
        </div>
      ` : `
        <div class="fg-empty" aria-label="暂无摘要">
          <span class="fg-sigil fg-sigil-fate fg-empty-sigil" aria-hidden="true"></span>
        </div>
      `, R = w.size > 0 && r.size === w.size;
    y.innerHTML = `
      ${r.size > 0 ? `
        <div class="fg-batch-bar">
          <span class="fg-meta">已选 ${r.size} 项</span>
          <div class="fg-row-actions">
            <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="${R ? "取消全选" : "全选"}" title="${R ? "取消全选" : "全选"}">${R ? I.deselectAll : I.selectAll}</button>
            <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${I.trash}</button>
          </div>
        </div>
      ` : ""}

      <div class="fg-list">${j}</div>
    `;
  }
  function b(m, { animateRealmFrom: y = null } = {}) {
    m.querySelector("[data-fg-memory-view]") || f(m);
    const p = m.querySelector("[data-fg-realm-stage]");
    p && (y === "characters" ? p.innerHTML = `<span class="fg-realm-glyph is-leaving">${I.fate}</span><span class="fg-realm-glyph is-entering">${I.apple}</span>` : p.children.length || (p.innerHTML = `<span class="fg-realm-glyph is-current">${I.apple}</span>`));
    const g = m.querySelector(".fg-search-input");
    g && document.activeElement !== g && g.value !== n && (g.value = n);
    const $ = e.summaryRunner.getAvailableCount(), w = e.summaryRunner.isRunning(), j = e.extractRunner.getMissingCount(), R = e.extractRunner.isRunning();
    u(m.querySelector('[data-action="backfill"]'), {
      busy: R,
      disabled: j === 0 || R,
      label: `补全缺失摘要（${j}）`,
      idleIcon: I.memory
    }), u(m.querySelector('[data-action="summarize"]'), {
      busy: w,
      disabled: $ === 0 || w,
      label: "总结",
      idleIcon: I.sparkle
    }), d(m);
  }
  return { render: b, resetSelection: o };
}
const oi = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], we = 560, V = 280, W = 280;
function dn(e, t) {
  return [
    `<defs><g id="${e}">${t}</g></defs>`,
    `<use href="#${e}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${e}" class="fg-carve-groove"/>`,
    `<use href="#${e}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`
  ].join("");
}
function fn(e, t, n, r, i, a, s, o, l) {
  const c = n - r;
  return `<path d="${[
    `M${e - i} ${n}`,
    `C${e - i * 1.25} ${n - r * 0.4}, ${e + a * i * 1.55} ${n - r * 0.62}, ${e + a * i * 0.32} ${c}`,
    `C${e + a * i * 0.75} ${n - r * 0.54}, ${e + i * 0.52} ${n - r * 0.27}, ${e + i} ${n}`,
    "Z"
  ].join(" ")}" fill="currentColor" fill-opacity="${o}" stroke-width="${l}" transform="rotate(${s} ${e} ${t})"/>`;
}
const ye = {
  solarEye: '<path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" stroke-width="1.05"/><circle r="3.2" fill="currentColor" stroke="none"/><line x1="0" y1="-11" x2="0" y2="-6.5" stroke-width="0.85"/><line x1="0" y1="6.5" x2="0" y2="11" stroke-width="0.85"/>',
  crescent: '<path d="M3 -9 A9 9 0 1 0 3 9 A6.8 6.8 0 1 1 3 -9 Z" fill="currentColor" fill-opacity="0.32" stroke-width="0.95"/><path d="M8 -3 L9.5 0 L8 3 L6.5 0 Z" fill="currentColor" stroke="none"/>',
  triangle: '<polygon points="0,-10 9,7 -9,7" stroke-width="1"/><line x1="-11" y1="-1" x2="11" y2="-1" stroke-width="0.9"/><circle cx="0" cy="2" r="1.6" fill="currentColor" stroke="none"/>',
  planetary: '<circle cx="0" cy="-4" r="5" stroke-width="1"/><line x1="0" y1="1" x2="0" y2="11" stroke-width="1"/><line x1="-5.5" y1="6.5" x2="5.5" y2="6.5" stroke-width="0.95"/><path d="M-6 -10 Q0 -6 6 -10" stroke-width="0.85"/>',
  eclipse: '<circle r="7.5" stroke-width="0.95"/><circle cx="3" cy="0" r="4.5" stroke-width="0.8"/><line x1="0" y1="-12" x2="0" y2="12" stroke-width="0.85"/>',
  diamondStar: '<path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.8"/>',
  dottedNode: '<circle r="2.2" fill="currentColor" stroke="none"/><circle r="6" stroke-width="0.7" stroke-dasharray="2 3"/>'
};
function dt(e, t, n, r, i = 10, a = "0.32") {
  const s = [`<circle cx="${e}" cy="${t}" r="${n}" stroke-width="1.1"/>`], o = r - n, l = t - n + 0.6;
  for (let c = 0; c < i; c++) {
    const u = c % 2 === 0, f = u ? o : o * 0.68, d = u ? n * 0.42 : n * 0.3;
    s.push(fn(e, t, l, f, d, u ? 1 : -1, c * 360 / i, a, "0.9"));
  }
  return s.join("");
}
function li() {
  const e = [];
  for (let n = 0; n < 24; n++) {
    const r = n % 2 === 0, i = n % 6 === 0, a = i ? 44 : r ? 33 : 19, s = i ? 11.5 : r ? 8.5 : 5.5;
    e.push(
      fn(V, W, W - 185, a, s, r ? 1 : -1, n * 15, r ? "0.26" : "0.18", i ? "1.1" : "0.85")
    );
  }
  e.push(
    '<path d="M 74 344 A 216 216 0 0 1 258 65" stroke-width="0.85" stroke-dasharray="14 6 3 6" opacity="0.72"/>',
    '<path d="M 52 296 A 229 229 0 0 1 214 60" stroke-width="0.6" opacity="0.48"/>'
  );
  const t = [
    { deg: 318, r: 228, svg: ye.solarEye },
    { deg: 288, r: 224, svg: ye.crescent },
    { deg: 342, r: 226, svg: ye.triangle },
    { deg: 262, r: 220, svg: ye.planetary },
    { deg: 14, r: 226, svg: ye.eclipse },
    { deg: 302, r: 238, svg: ye.diamondStar },
    { deg: 330, r: 210, svg: ye.dottedNode }
  ];
  for (const n of t) {
    const r = (n.deg - 90) * Math.PI / 180, i = (V + Math.cos(r) * n.r).toFixed(1), a = (W + Math.sin(r) * n.r).toFixed(1);
    e.push(`<g transform="translate(${i} ${a}) rotate(${n.deg})">${n.svg}</g>`);
  }
  return e.join("");
}
function ci() {
  const e = [];
  for (let a = 0; a < 60; a++) {
    const s = a * 6, o = a % 15 === 0, l = a % 5 === 0;
    o ? e.push(
      `<path d="M${V} 99 L${V + 3.2} 108 L${V} 115 L${V - 3.2} 108 Z" fill="currentColor" stroke="none" transform="rotate(${s} ${V} ${W})"/>`
    ) : l ? e.push(
      `<line x1="${V}" y1="101" x2="${V}" y2="112" stroke-width="1.35" transform="rotate(${s} ${V} ${W})"/>`
    ) : e.push(
      `<line x1="${V}" y1="102.5" x2="${V}" y2="107.5" stroke-width="0.7" opacity="0.55" transform="rotate(${s} ${V} ${W})"/>`
    );
  }
  const t = [0, 45, 90, 135].map((a) => `<line x1="${V}" y1="166" x2="${V}" y2="394" stroke-width="0.55" opacity="${a % 90 === 0 ? "0.35" : "0.2"}" transform="rotate(${a} ${V} ${W})"/>`).join(""), n = oi.map(
    (a, s) => `<text x="${V}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${s * 30} ${V} ${W})">${a}</text>`
  ).join(""), r = Array.from({ length: 12 }, (a, s) => {
    const o = s * 30 + 15;
    return `<circle cx="${V}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${o} ${V} ${W})"/>`;
  }).join(""), i = [
    li(),
    `<circle cx="${V}" cy="${W}" r="186" stroke-width="1.5"/>`,
    `<circle cx="${V}" cy="${W}" r="179" stroke-width="0.7" opacity="0.6"/>`,
    `<circle cx="${V}" cy="${W}" r="174" stroke-width="0.95" opacity="0.82"/>`,
    `<circle cx="${V}" cy="${W}" r="122" stroke-width="1.15" opacity="0.85"/>`,
    `<circle cx="${V}" cy="${W}" r="115" stroke-width="0.65" stroke-dasharray="2 5.5" opacity="0.62"/>`,
    `<circle cx="${V}" cy="${W}" r="82" stroke-width="0.65" opacity="0.4"/>`,
    t,
    e.join(""),
    n,
    r
  ].join("");
  return [
    `<svg class="fg-clock-layer fg-clock-dial" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    dn("fg-clock-dial-def", i),
    "</svg>"
  ].join("");
}
function Bt(e, t) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${e}" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t}</svg>`,
    "</div>"
  ].join("");
}
const ui = [
  '<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>',
  '<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>',
  dt(V, 168, 7.5, 22, 8, "0.32"),
  `<circle cx="${V}" cy="338" r="5" stroke-width="1.1"/>`
].join(""), di = [
  '<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>',
  dt(V, 134, 6.2, 20, 10, "0.3"),
  '<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>',
  '<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>'
].join(""), fi = [
  dt(V, W, 8.5, 19, 8, "0.26"),
  `<circle cx="${V}" cy="${W}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${V}" cy="${W}" r="2.2" fill="currentColor" stroke="none"/>`
].join(""), mi = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  ci(),
  Bt("fg-clock-hour", ui),
  Bt("fg-clock-minute", di),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" aria-hidden="true">${dn("fg-clock-pivot-def", fi)}</svg>`,
  "</div>"
].join(""), Re = [
  { id: "state", num: "I", label: "状态", title: Be, sub: "FATE · GLIMMER", icon: I.state },
  { id: "memory", num: "II", label: "记忆", title: "命运无新意", sub: "NIHIL NOVI SUB SOLE", icon: I.memory },
  { id: "settings", num: "III", label: "设置", title: "在故事之外", sub: "BEYOND THE TALE", icon: I.settings }
], pi = 1400;
function Ht(e) {
  return Re.find((t) => t.id === e) || Re[0];
}
function gi(e, t) {
  const n = document.createElement(t ? "h2" : "div");
  n.className = `fg-title-layer${t ? " is-current" : " is-leaving"}`, t || n.setAttribute("aria-hidden", "true");
  const r = T(e);
  return n.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${r}</span></span><span class="fg-title-reflect" aria-hidden="true">${r}</span>`, n;
}
function qt(e, t, n) {
  const r = document.createElement("span");
  return r.className = `${e}${n ? " is-current" : " is-leaving"}`, r.setAttribute("aria-hidden", "true"), r.textContent = t, r;
}
function tt(e, t, n, r, i) {
  if (!e) return;
  if (!i || n === null) {
    e.replaceChildren(t(r, !0));
    return;
  }
  const a = t(r, !0);
  a.classList.add("is-entering"), e.replaceChildren(t(n, !1), a);
}
function yi(e) {
  let t = "memory", n = "timeline", r = null, i = !1, a = null, s = null, o = null, l = null, c = null, u = null, f = null, d = null, b = null, m = null, y = null, p = null, g = null, $ = null;
  function w() {
    const C = n;
    n = C === "characters" ? "timeline" : "characters", r = C, E("memory", !0), P(!0);
  }
  const j = si(e, { onToggleRealm: w }), R = Qr(e, { onToggleRealm: w });
  function S(C) {
    return C === "memory" && n === "characters" ? { title: "多苹果之地", sub: "PARADISUS IN EREMO" } : Ht(C);
  }
  function N() {
    g && clearTimeout(g), g = setTimeout(() => {
      s == null || s.querySelectorAll(".is-leaving").forEach((C) => C.remove()), s == null || s.querySelectorAll(".is-entering").forEach((C) => C.classList.remove("is-entering")), o == null || o.classList.remove("is-rippling"), g = null;
    }, pi);
  }
  function k(C = !1) {
    if (!m) return;
    const D = Math.max(0, Re.findIndex((z) => z.id === t)), L = Re[D];
    m.style.transform = `translateX(${D * 100}%)`, s == null || s.querySelectorAll(".fg-tab").forEach((z) => {
      const Q = z.getAttribute("data-tab") === t;
      z.classList.toggle("is-active", Q), z.setAttribute("aria-selected", String(Q));
    });
    const F = y == null ? void 0 : y.querySelector(".fg-tab-indicator-num.is-current");
    tt(
      y,
      (z, Q) => qt("fg-tab-indicator-num", z, Q),
      F ? F.textContent || "" : null,
      L.num,
      C
    );
  }
  function E(C, D) {
    var Q;
    if (!l || !c) return;
    const L = S(C), F = l.querySelector(".fg-title-layer.is-current"), z = c.querySelector(".fg-masthead-sub.is-current");
    if (l.style.setProperty("--fg-title-chars", String(Array.from(L.title).length)), tt(
      l,
      gi,
      F ? ((Q = F.querySelector(".fg-title-main")) == null ? void 0 : Q.textContent) || "" : null,
      L.title,
      D
    ), tt(
      c,
      (se, X) => qt("fg-masthead-sub", se, X),
      z ? z.textContent || "" : null,
      L.sub,
      D
    ), !D || !F) {
      o == null || o.classList.remove("is-rippling");
      return;
    }
    o && (o.classList.remove("is-rippling"), o.offsetWidth, o.classList.add("is-rippling")), N();
  }
  function M() {
    if (!u) return;
    const C = u.querySelectorAll(".fg-card, .fg-group-card, .fg-empty"), D = Math.min(C.length, 12);
    let L = !1;
    for (let F = 0; F < D; F++) {
      const z = C[F];
      z.classList.contains("fg-stagger") && (z.classList.remove("fg-stagger"), L = !0), z.style.setProperty("--fg-i", String(Math.min(F, 10)));
    }
    L && u.offsetWidth;
    for (let F = 0; F < D; F++)
      C[F].classList.add("fg-stagger");
  }
  function P(C = !1) {
    if (!u) return;
    const D = r;
    r = null, C && (u.classList.remove("is-entered"), u.offsetWidth), t === "state" ? ni(u, e) : t === "memory" ? n === "characters" ? R.render(u, { animateRealmFrom: D }) : j.render(u, { animateRealmFrom: D }) : cn(u, e), C ? (M(), requestAnimationFrame(() => u.classList.add("is-entered"))) : u.classList.add("is-entered");
  }
  function v(C) {
    if (!f || !C) return;
    const D = Number(C.total) || 0, L = Number(C.state) || 0, F = Number(C.memory) || 0;
    f.innerHTML = `总计 <strong>${D}</strong> tok`, d && (d.textContent = `记忆 ${F} · 状态 ${L}`);
  }
  function x(C) {
    if (!b) return;
    const D = (C == null ? void 0 : C.type) || "idle", L = (C == null ? void 0 : C.text) || "";
    b.className = `fg-status-bar${D !== "idle" && L ? ` is-visible is-${D}` : ""}`, b.innerHTML = L ? `${D === "busy" ? I.spinner : ""}<span>${T(L)}</span>` : "";
  }
  function Y() {
    var D;
    if (a) return;
    const C = Ht(t);
    a = document.createElement("div"), a.className = "fg-overlay", a.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${T(Be)}">
        ${mi}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${I.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${Re.map(
      (L) => `
              <button type="button" class="fg-tab" role="tab" data-tab="${L.id}">
                <span class="fg-btn-icon">${L.icon}</span>
                <span class="fg-btn-label">${L.label}</span>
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
    `, document.body.appendChild(a), s = a.querySelector(".fg-panel"), o = a.querySelector("[data-fg-masthead]"), l = a.querySelector("[data-fg-title-stage]"), c = a.querySelector("[data-fg-sub-stage]"), u = a.querySelector("[data-fg-body]"), f = a.querySelector("[data-fg-tokens]"), d = a.querySelector("[data-fg-token-breakdown]"), b = a.querySelector("[data-fg-status]"), m = a.querySelector("[data-fg-indicator]"), y = a.querySelector("[data-fg-indicator-num]"), a.addEventListener("click", (L) => {
      L.target === a && U();
    }), (D = a.querySelector("[data-fg-close]")) == null || D.addEventListener("click", U), a.querySelectorAll(".fg-tab").forEach((L) => {
      L.addEventListener("click", () => {
        const F = L.getAttribute("data-tab");
        if (F) {
          if (F === t) {
            F === "memory" && n === "characters" && w();
            return;
          }
          t = F, k(!0), E(F, !0), P(!0);
        }
      });
    }), document.addEventListener("keydown", (L) => {
      L.key === "Escape" && i && !document.querySelector(".fg-dialog-backdrop") && U();
    }), k(), E(C.id, !1), v(e.getTokenStats()), x(e.getStatus());
  }
  function B() {
    Y(), an(a), i = !0, $ == null || $(), $ = sn(a), P(!0), v(e.getTokenStats()), x(e.getStatus()), requestAnimationFrame(() => a.classList.add("is-open"));
  }
  function U() {
    !a || !i || (i = !1, $ == null || $(), $ = null, a.classList.remove("is-open"));
  }
  function h() {
    i ? U() : B();
  }
  function A() {
    const C = document.getElementById("extensionsMenu");
    if (!C) return !1;
    if (document.getElementById("fg-extensions-menu-btn")) return !0;
    const D = document.createElement("div");
    D.id = "fg-extensions-menu-btn", D.className = "list-group-item flex-container flexGap5 fg-menu-entry", D.setAttribute("role", "button"), D.setAttribute("tabindex", "0"), D.innerHTML = `<span class="fg-menu-icon">${I.glimmer}</span><span class="fg-menu-text">${T(Be)}</span>`;
    const L = () => {
      C.style.display = "none", h();
    };
    return D.addEventListener("click", L), D.addEventListener("keydown", (F) => {
      (F.key === "Enter" || F.key === " ") && (F.preventDefault(), L());
    }), C.appendChild(D), !0;
  }
  function O() {
    A() || (p = new MutationObserver(() => {
      A() && p && (p.disconnect(), p = null);
    }), p.observe(document.body, { childList: !0, subtree: !0 }));
  }
  function _() {
    i && P(!1);
  }
  function q() {
    !i || t !== "memory" || !u || n !== "timeline" || j.render(u);
  }
  return {
    mount: O,
    open: B,
    close: U,
    refresh: _,
    refreshMemory: q,
    updateTokens: v,
    updateStatus: x,
    resetSelection: () => {
      j.resetSelection(), R.resetQuery();
    }
  };
}
function hi({ host: e }) {
  const t = En((v) => e.countTokens(v)), n = An({ host: e });
  let r = $e(e), i = { type: "idle", text: "" }, a = { state: 0, memory: 0, total: 0 }, s = null, o = null, l = null, c = null, u = null, f = 0, d = null;
  function b(v = {}) {
    const x = ne(e);
    return it(e.getChat(), (x == null ? void 0 : x.manualState) || null, G, v);
  }
  function m(v) {
    var x;
    u && (clearTimeout(u), u = null), i = v || { type: "idle", text: "" }, d == null || d.updateStatus(i), i.type !== "idle" && i.text && ((x = e.notify) == null || x.call(e, i.type, i.text, Be)), i.type !== "idle" && i.type !== "busy" && (u = setTimeout(() => {
      i = { type: "idle", text: "" }, d == null || d.updateStatus(i);
    }, 4500));
  }
  async function y() {
    r = $e(e);
    const v = e.getChat(), x = Fe(e), Y = { excludeTail: f }, B = b(Y), U = kr(v, x, r, Y), { characters: h, memory: A, state: O, text: _ } = Yn(
      r,
      B,
      U
    ), q = wt(r), { protocolTarget: C, protocolChatDepth: D } = r.inject;
    _ ? e.setPrompt(Ue.CONTEXT, _, ht, vn, bt) : e.clearPrompt(Ue.CONTEXT), q && C === le.CHAT ? e.setPrompt(Ue.PROTOCOL, q, ht, D, bt) : e.clearPrompt(Ue.PROTOCOL);
    const L = await t.measureSections({
      characters: h,
      memory: A,
      state: O,
      protocol: q
    });
    a = {
      memory: L.characters + L.memory + L.protocol,
      state: L.state,
      total: L.total
    }, d == null || d.updateTokens(a);
  }
  async function p() {
    const v = ne(e);
    if (!v) return;
    const x = e.getChat(), Y = _r(
      x,
      v.rollups,
      r,
      v.hiddenByPluginUids,
      { excludeTail: f }
    ), B = v.hiddenByPluginUids.join(","), U = Y.nextPluginHiddenUids.join(",");
    v.hiddenByPluginUids = Y.nextPluginHiddenUids;
    let h = B !== U;
    for (const [A, O] of Y.hideRanges)
      await e.hideRange(A, O, !1), h = !0;
    for (const [A, O] of Y.unhideRanges)
      await e.hideRange(A, O, !0), h = !0;
    h && e.saveMetadata();
  }
  function g(v, x) {
    return v ? {
      syncAll: !!(v.syncAll || x.syncAll),
      messageId: x.syncAll || v.syncAll ? null : x.messageId ?? v.messageId ?? null,
      extractMessageId: x.extractMessageId ?? v.extractMessageId ?? null,
      syncVisibility: !!(v.syncVisibility || x.syncVisibility),
      rerenderBubbles: !!(v.rerenderBubbles || x.rerenderBubbles),
      checkAuto: !!(v.checkAuto || x.checkAuto),
      checkExtract: !!(v.checkExtract || x.checkExtract),
      persistChat: !!(v.persistChat || x.persistChat),
      refreshUI: !!(v.refreshUI || x.refreshUI)
    } : { ...x };
  }
  async function $(v) {
    var Y, B;
    let x = v;
    for (; x; ) {
      r = $e(e);
      const U = e.getChat();
      let h = !1;
      const A = (_) => e.getPromptMessageText(_);
      if (x.syncAll ? h = mr(U, H, A) : Number.isInteger(x.messageId) && U[x.messageId] && (h = tn(U[x.messageId], H, A)), Er(e), x.syncVisibility && await p(), x.rerenderBubbles && e.rerenderAiMessages(), await y(), h && x.persistChat && await e.saveChat(), x.refreshUI && (d == null || d.refresh()), o) {
        x = o, o = null;
        continue;
      }
      let O = !1;
      if (x.checkExtract && f === 0 && r.enabled && ((Y = r.secondaryApi) != null && Y.useForDigest) && Number.isInteger(x.extractMessageId)) {
        const _ = U[x.extractMessageId], q = _ && !_.is_user ? J(_) : "";
        q && (O = k.enqueue(q, { force: !1 }));
      }
      x.checkAuto && ((B = r.secondaryApi) != null && B.useForDigest && (O || k.isRunning()) || N.maybeAutoRun()), x = null;
    }
  }
  function w(v = {}) {
    const x = {
      syncAll: !1,
      messageId: null,
      extractMessageId: null,
      syncVisibility: !0,
      rerenderBubbles: !1,
      checkAuto: !1,
      checkExtract: !1,
      persistChat: !1,
      refreshUI: !0,
      ...v
    };
    return s ? (o = g(o, x), s) : (s = $(x).finally(() => {
      s = null;
    }), s);
  }
  function j() {
    c && (clearTimeout(c), c = null), l = null;
  }
  function R(v = {}, x = 30) {
    l = g(l, v), !c && (c = setTimeout(() => {
      c = null;
      const Y = l;
      l = null, Y && w(Y);
    }, x));
  }
  const S = () => w({
    syncAll: !1,
    syncVisibility: !0,
    checkAuto: !1,
    refreshUI: !0
  }), N = Ir({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onStateChange: () => d == null ? void 0 : d.refreshMemory(),
    onAfterChange: S
  }), k = $r({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onAfterFloor: S,
    onQueueDrained: ({ wroteAny: v }) => {
      var x;
      d == null || d.refresh(), v && ((x = r.secondaryApi) != null && x.useForDigest) && N.maybeAutoRun();
    }
  }), E = {
    host: e,
    llmService: n,
    getSettings: () => r,
    updateSettings(v) {
      return r = Xn(e, v), r;
    },
    resetPrompt(v) {
      return r = Zn(e, v), r;
    },
    getState: b,
    getTokenStats: () => a,
    getStatus: () => i,
    summaryRunner: N,
    extractRunner: k,
    reconcile: w,
    refreshTokensOnly: y,
    saveChatAndReconcile: async (v = {}) => {
      await e.saveChat(), await w(v);
    }
  };
  d = yi(E), d.mount();
  const M = e.eventTypes;
  e.on(M.CHAT_CHANGED, () => {
    f = 0, j(), N.cancelAll(), k.cancelAll(), d == null || d.resetSelection(), R({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 50);
  }), e.on(M.CHAT_COMPLETION_PROMPT_READY, (v) => {
    if (n.isMainCallActive() || (r = $e(e), r.inject.protocolTarget !== le.PRESET)) return;
    const x = wt(r);
    x && Hn(v == null ? void 0 : v.chat, x, r.inject.protocolPresetDepth);
  }), e.on(M.GENERATION_AFTER_COMMANDS, (v, x, Y) => {
    var U;
    if (Y || v !== "swipe") return;
    const B = e.getChat();
    if (!(!B.length || (U = B[B.length - 1]) != null && U.is_user))
      return f = 1, j(), w({
        syncAll: !1,
        syncVisibility: !0,
        refreshUI: !1
      });
  });
  const P = () => {
    f !== 0 && (f = 0, R({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !0
    }, 30));
  };
  return e.on(M.GENERATION_ENDED, P), e.on(M.GENERATION_STOPPED, P), e.on(M.MESSAGE_RECEIVED, (v) => {
    f = 0;
    const x = Number(v);
    R({
      syncAll: !Number.isInteger(x),
      messageId: Number.isInteger(x) ? x : null,
      extractMessageId: Number.isInteger(x) ? x : null,
      syncVisibility: !0,
      checkExtract: !0,
      checkAuto: !0,
      persistChat: !0,
      refreshUI: !0
    }, 40);
  }), e.on(M.MESSAGE_SENT, () => {
    R({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 40);
  }), e.on(M.MESSAGE_SWIPED, (v) => {
    const x = Number(v);
    R({
      syncAll: !Number.isInteger(x),
      messageId: Number.isInteger(x) ? x : null,
      extractMessageId: Number.isInteger(x) ? x : null,
      syncVisibility: !0,
      checkExtract: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_SWIPE_DELETED, (v) => {
    const x = Number(v == null ? void 0 : v.messageId);
    R({
      syncAll: !Number.isInteger(x),
      messageId: Number.isInteger(x) ? x : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_EDITED, (v) => {
    const x = Number(v);
    R({
      syncAll: !Number.isInteger(x),
      messageId: Number.isInteger(x) ? x : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(M.MESSAGE_DELETED, () => (f = 0, N.cancelAll(), k.cancelAll(), j(), w({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }))), e.on(M.CHARACTER_MESSAGE_RENDERED, () => {
    R({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 80);
  }), e.on(M.USER_MESSAGE_RENDERED, () => {
    R({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !1
    }, 80);
  }), e.installPromptTagFilter({
    tagName: H,
    shouldStrip: () => !!r.enabled
  }), e.installTagFilter({
    tagName: H,
    shouldHide: () => !!r.enabled
  }), w({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }), E;
}
const Ft = Symbol.for("fateGlimmer.preparePromptPatched");
function bi() {
  var e, t;
  return globalThis.DOMPurify || ((t = (e = globalThis.SillyTavern) == null ? void 0 : e.libs) == null ? void 0 : t.DOMPurify) || null;
}
function vi(e, t) {
  if (e.tagName !== "P" || e.children.length !== 1 || e.children[0].tagName !== t) return !1;
  for (const n of e.childNodes)
    if (n.nodeType === 3 && n.data.trim()) return !1;
  return !0;
}
function $i(e) {
  if (e.nextSibling) return;
  let t = e.previousSibling;
  for (; t && t.nodeType === 3 && !t.data.trim(); )
    t = t.previousSibling;
  t && t.nodeName === "BR" && t.remove();
}
function xi(e) {
  return !e || e.role !== "assistant" || !e.name ? !1 : typeof e.identifier == "string" ? e.identifier.startsWith("chatHistory-") : !e.system_prompt && !e.marker;
}
function wi() {
  let e = !1, t = !1;
  function n() {
    return bn();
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
      var r, i;
      (i = (r = n()).saveSettingsDebounced) == null || i.call(r);
    },
    saveMetadata() {
      var r, i;
      (i = (r = n()).saveMetadataDebounced) == null || i.call(r);
    },
    async saveChat() {
      const r = n().saveChat;
      typeof r == "function" && await r();
    },
    async hideRange(r, i, a) {
      await gn(r, i, a);
    },
    setPrompt(r, i, a, s, o) {
      var l, c;
      (c = (l = n()).setExtensionPrompt) == null || c.call(l, r, i, a, s, !1, o);
    },
    clearPrompt(r) {
      var i, a;
      (a = (i = n()).setExtensionPrompt) == null || a.call(i, r, "", -1, 0, !1, 0);
    },
    getRequestHeaders() {
      return pt();
    },
    async generateRaw(r) {
      return n().generateRaw(r);
    },
    async countTokens(r) {
      const i = n().getTokenCountAsync;
      if (typeof i == "function")
        return i(r);
    },
    // Apply ST's prompt-side regex pipeline so parsing & body rollups share the same cleaned view as prompts.
    getPromptMessageText(r) {
      const i = typeof (r == null ? void 0 : r.mes) == "string" ? r.mes : "";
      if (!i) return "";
      const a = r != null && r.is_user ? yt.USER_INPUT : yt.AI_OUTPUT;
      return yn(i, a, { isPrompt: !0 });
    },
    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName: r, shouldStrip: i }) {
      var l;
      if (t) return !1;
      const a = (l = hn) == null ? void 0 : l.prototype;
      if (!a || typeof a.preparePrompt != "function") return !1;
      if (a.preparePrompt[Ft])
        return t = !0, !0;
      const s = a.preparePrompt, o = function(u, f = null) {
        const d = s.call(this, u, f);
        return i() && xi(d) && typeof d.content == "string" && (d.content = Ye(d.content, r)), d;
      };
      return o[Ft] = !0, a.preparePrompt = o, t = !0, !0;
    },
    // Strip the record element during ST's own DOMPurify pass (before mount & before JS-Slash-Runner runs).
    installTagFilter({ tagName: r, shouldHide: i }) {
      if (e) return !1;
      const a = bi();
      if (!(a != null && a.addHook)) return !1;
      const s = String(r || "").toUpperCase();
      return s ? (a.addHook("beforeSanitizeElements", (o, l, c) => {
        var u;
        if (!(!(c != null && c.MESSAGE_SANITIZE) || !i()) && !(!o || o.nodeType !== 1) && !((u = o.closest) != null && u.call(o, "pre, code"))) {
          if (vi(o, s)) {
            o.textContent = "", o.remove();
            return;
          }
          o.tagName === s && ($i(o), o.textContent = "", o.remove());
        }
      }), e = !0, !0) : !1;
    },
    // Only invoked when the user explicitly toggles tag hiding so live JS-Slash-Runner iframes stay untouched otherwise.
    rerenderAiMessages() {
      var a, s;
      const r = n(), i = document.querySelectorAll(".mes[mesid]");
      for (const o of i) {
        const l = Number(o.getAttribute("mesid")), c = (a = r.chat) == null ? void 0 : a[l];
        !Number.isInteger(l) || l < 0 || !c || c.is_user || (pn(l, c, { rerenderMessage: !0 }), (s = r.eventSource) == null || s.emit(r.eventTypes.CHARACTER_MESSAGE_RENDERED, l));
      }
    },
    async updateExtension(r) {
      var o, l;
      const i = ((o = gt) == null ? void 0 : o[`third-party/${r}`]) ?? ((l = gt) == null ? void 0 : l[r]), a = i ? i === "global" : !0, s = await fetch("/api/extensions/update", {
        method: "POST",
        headers: pt(),
        credentials: "same-origin",
        body: JSON.stringify({ extensionName: r, global: a })
      });
      if (!s.ok) {
        const c = await s.text().catch(() => "");
        throw s.status === 403 ? new Error(
          c.trim() || "更新被拒绝（403），请确认当前账号有权限更新全局扩展"
        ) : new Error(c.trim() || `更新失败：HTTP ${s.status}`);
      }
      return s.json().catch(() => ({}));
    },
    notify(r, i, a = "") {
      var l;
      const s = globalThis.toastr;
      if (!s || !i) return;
      (l = s[r === "done" ? "success" : r === "error" ? "error" : r === "warn" ? "warning" : "info"]) == null || l.call(s, i, a);
    },
    on(r, i) {
      var a;
      r && ((a = n().eventSource) == null || a.on(r, i));
    }
  };
}
function Vt() {
  const e = wi();
  hi({ host: e });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", Vt, { once: !0 }) : Vt();
