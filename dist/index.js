import { getRequestHeaders as ht, updateMessageBlock as vn } from "/script.js";
import { hideChatMessageRange as $n } from "/scripts/chats.js";
import { extensionTypes as bt } from "/scripts/extensions.js";
import { regex_placement as vt, getRegexedString as xn } from "/scripts/extensions/regex/engine.js";
import { PromptManager as wn } from "/scripts/PromptManager.js";
import { getContext as kn } from "/scripts/st-context.js";
const G = "fateGlimmer", Be = "一刻命运粼粼", _ = "fgrec", Kt = 1, Ue = {
  CONTEXT: `${G}_context`,
  PROTOCOL: `${G}_protocol`
}, $t = 1, xt = 0, Tn = 9999, ce = {
  CHAT: "chat",
  PRESET: "preset"
}, ne = {
  DIGEST: "digest",
  BODY: "body"
}, te = {
  EXTRACT_PROTOCOL: "promptExtractProtocol",
  EXTRACT_STANDALONE: "promptExtractStandalone",
  ROLLUP: "promptRollup",
  CHARACTERS_TEMPLATE: "promptCharactersTemplate",
  STATE_TEMPLATE: "promptStateTemplate",
  MEMORY_TEMPLATE: "promptMemoryTemplate"
}, W = {
  enabled: !0,
  inject: {
    characters: !0,
    state: !0,
    protocolTarget: ce.CHAT,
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
    sourceMode: ne.DIGEST,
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
}, Mn = 9e4, An = "/api/backends/chat-completions/status", En = "/api/backends/chat-completions/generate";
function wt(e) {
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
function Sn(e) {
  var n, r, i;
  const t = (i = (r = (n = e == null ? void 0 : e.choices) == null ? void 0 : n[0]) == null ? void 0 : r.message) == null ? void 0 : i.content;
  return typeof t == "string" ? t : Array.isArray(t) ? t.map((s) => typeof s == "string" ? s : (s == null ? void 0 : s.type) === "text" && s.text || "").join("") : "";
}
function Cn(e, t) {
  const n = new AbortController();
  let r = !1;
  const i = () => n.abort(e.reason);
  e && (e.aborted ? n.abort(e.reason) : e.addEventListener("abort", i, { once: !0 }));
  const s = t > 0 ? setTimeout(() => {
    r = !0, n.abort(new Error("请求超时"));
  }, t) : null;
  return {
    signal: n.signal,
    didTimeout: () => r,
    cleanup() {
      s !== null && clearTimeout(s), e && e.removeEventListener("abort", i);
    }
  };
}
function kt(e, t) {
  var r;
  const n = ((r = e == null ? void 0 : e.error) == null ? void 0 : r.message) ?? (e == null ? void 0 : e.error) ?? (e == null ? void 0 : e.message);
  return typeof n == "string" && n.trim() ? n.trim() : t;
}
function Rn({ host: e, fetchImpl: t = globalThis.fetch, timeoutMs: n = Mn }) {
  let r = 0;
  function i() {
    return r > 0;
  }
  async function s(c, u, l) {
    const f = Cn(l, n);
    try {
      const d = await t(c, {
        method: "POST",
        headers: e.getRequestHeaders(),
        credentials: "same-origin",
        body: JSON.stringify(u),
        signal: f.signal
      }), b = await d.text().catch(() => "");
      let g = null;
      if (b)
        try {
          g = JSON.parse(b);
        } catch {
          g = null;
        }
      if (!d.ok)
        throw new Error(kt(g, b.trim() || `HTTP ${d.status}`));
      if (g != null && g.error)
        throw new Error(kt(g, "副 API 请求失败"));
      return g;
    } catch (d) {
      throw f.didTimeout() ? new Error("副 API 请求超时") : d;
    } finally {
      f.cleanup();
    }
  }
  async function o({ messages: c, maxTokens: u, signal: l, useSecondary: f, settings: d }) {
    if (!f) {
      r += 1;
      try {
        return await e.generateRaw({
          prompt: c,
          responseLength: u,
          trimNames: !1
        });
      } finally {
        r -= 1;
      }
    }
    const b = (d == null ? void 0 : d.secondaryApi) || {}, g = wt(b.baseUrl), $ = String(b.model || "").trim();
    if (!$)
      throw new Error("请填写副 API 模型");
    const m = String(b.apiKey || "").trim(), y = {
      chat_completion_source: "openai",
      reverse_proxy: g,
      proxy_password: m,
      model: $,
      messages: c,
      stream: !1
    };
    Number.isFinite(Number(u)) && Number(u) > 0 && (y.max_tokens = Math.round(Number(u)));
    const v = await s(En, y, l);
    return Sn(v);
  }
  async function a({ baseUrl: c, apiKey: u, signal: l }) {
    const f = wt(c), d = await s(
      An,
      {
        chat_completion_source: "openai",
        reverse_proxy: f,
        proxy_password: String(u || "").trim()
      },
      l
    ), b = Array.isArray(d == null ? void 0 : d.data) ? d.data : [], g = /* @__PURE__ */ new Set(), $ = [];
    for (const m of b) {
      const y = typeof m == "string" ? m.trim() : String((m == null ? void 0 : m.id) || "").trim();
      !y || g.has(y) || (g.add(y), $.push(y));
    }
    return $.sort((m, y) => m.localeCompare(y));
  }
  return { complete: o, fetchModels: a, isMainCallActive: i };
}
function Ln(e) {
  const t = /* @__PURE__ */ new Map(), n = 240;
  function r() {
    if (t.size <= n) return;
    const o = t.keys(), a = t.size - n;
    for (let c = 0; c < a; c++) {
      const u = o.next();
      if (u.done) break;
      t.delete(u.value);
    }
  }
  async function i(o) {
    const a = String(o ?? "");
    if (!a) return 0;
    if (t.has(a))
      return t.get(a);
    const c = await e(a);
    if (!Number.isFinite(c) || c < 0)
      return 0;
    const u = Math.round(c);
    return t.set(a, u), r(), u;
  }
  async function s(o) {
    const a = Object.entries(o || {}), c = {};
    let u = 0;
    for (const [l, f] of a) {
      const d = await i(f);
      c[l] = d, u += d;
    }
    return { ...c, total: u };
  }
  return { count: i, measureSections: s };
}
const Le = "YYYY-MM-DD HH:mm", Pn = "YYYY-MM-DD", In = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/, On = /^生日\s*[:：]?\s*(?=\d)/, _n = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/, Dn = /^(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/;
function le(e, t) {
  return String(e).padStart(t, "0");
}
function nt(e, t, n) {
  if (!Number.isInteger(e) || e < 0 || t < 1 || t > 12 || n < 1 || n > 31)
    return !1;
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.getUTCFullYear() === e && r.getUTCMonth() === t - 1 && r.getUTCDate() === n;
}
function Pe(e) {
  const t = String(e ?? "").trim();
  if (!t) return null;
  const n = t.match(In);
  if (!n) return null;
  const r = Number(n[1]), i = Number(n[2]), s = Number(n[3]), o = n[4] !== void 0 ? Number(n[4]) : 0, a = n[5] ?? n[6], c = a !== void 0 ? Number(a) : 0;
  return o < 0 || o > 23 || c < 0 || c > 59 || !nt(r, i, s) ? null : { year: r, month: i, day: s, hour: o, minute: c };
}
function ke(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = Pe(t);
  return n ? `${le(n.year, 4)}-${le(n.month, 2)}-${le(n.day, 2)} ${le(n.hour, 2)}:${le(n.minute, 2)}` : t;
}
function ct(e) {
  const t = String(e ?? "").trim().replace(On, "");
  if (!t) return null;
  const n = t.match(_n);
  if (n) {
    const i = Number(n[1]), s = Number(n[2]), o = Number(n[3]);
    return nt(i, s, o) ? { kind: "full", year: i, month: s, day: o } : null;
  }
  const r = t.match(Dn);
  if (r) {
    const i = Number(r[1]), s = Number(r[2]);
    return nt(2e3, i, s) ? { kind: "monthDay", month: i, day: s } : null;
  }
  return null;
}
function Ie(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = ct(t);
  return n ? n.kind === "full" ? `${le(n.year, 4)}-${le(n.month, 2)}-${le(n.day, 2)}` : `${le(n.month, 2)}-${le(n.day, 2)}` : t;
}
function Xt(e, t) {
  const n = ct(e);
  if (!n || n.kind !== "full") return null;
  const r = Pe(t);
  if (!r) return null;
  let i = r.year - n.year;
  return (r.month < n.month || r.month === n.month && r.day < n.day) && (i -= 1), i >= 0 ? i : null;
}
const rt = "char仅记录重要角色，首次登场必须输出，生日不确定时可留空；后续仅在外貌发生永久改变时按需输出对应项更新（如char:名|外貌:），已记录角色无变化不输出", ve = [
  {
    key: te.EXTRACT_PROTOCOL,
    label: "随正文摘要",
    domId: "fg-prompt-extract-protocol",
    rows: 11,
    defaultText: [
      "[记忆格式]",
      `正文结束后，在回复末尾输出 <${_}> 格式。time、mem每次必填；char、clue为选填，无变化/无更新时省略。`,
      `1.time须具体填写 ${Le}，禁止模糊表达`,
      `2.${rt}`,
      "3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
      "4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。",
      "格式：",
      `<${_}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${_}>`
    ].join(`
`)
  },
  {
    key: te.EXTRACT_STANDALONE,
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
      `<${_}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${_}>`,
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
    key: te.ROLLUP,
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
    key: te.CHARACTERS_TEMPLATE,
    label: "角色注入",
    domId: "fg-prompt-characters-template",
    rows: 4,
    defaultText: `[已知角色]
{{characters}}`
  },
  {
    key: te.MEMORY_TEMPLATE,
    label: "记忆注入",
    domId: "fg-prompt-memory-template",
    rows: 4,
    defaultText: `[前情记忆]
{{memory}}`
  },
  {
    key: te.STATE_TEMPLATE,
    label: "状态注入",
    domId: "fg-prompt-state-template",
    rows: 6,
    defaultText: `[当前状态]
时间：{{time}}
伏笔：
{{clues}}`
  }
], Un = new Map(ve.map((e) => [e.key, e]));
function Te(e, t) {
  var i;
  const n = Un.get(t);
  if (!n) return "";
  const r = (i = e == null ? void 0 : e.prompts) == null ? void 0 : i[t];
  return typeof r == "string" && r.trim().length > 0 ? r : n.defaultText;
}
const Nn = 864e5, Zt = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
function Tt(e) {
  return String(e).padStart(2, "0");
}
function He({ year: e, month: t, day: n }) {
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.setUTCHours(0, 0, 0, 0), Math.round(r.getTime() / Nn);
}
function jn(e, t) {
  let n = (t.year - e.year) * 12 + (t.month - e.month), r;
  if (t.day < e.day) {
    n -= 1;
    const i = /* @__PURE__ */ new Date(0), s = new Date(Date.UTC(t.year, t.month - 1, 0)).getUTCDate();
    i.setUTCFullYear(t.year, t.month - 2, Math.min(e.day, s)), r = He(t) - He({
      year: i.getUTCFullYear(),
      month: i.getUTCMonth() + 1,
      day: i.getUTCDate()
    });
  } else
    r = t.day - e.day;
  return r >= 15 && (n += 1), n;
}
function Bn(e, t) {
  let n = t.year - e.year;
  return (t.month < e.month || t.month === e.month && t.day < e.day) && (n -= 1), Math.max(1, n);
}
function Hn(e) {
  return e <= 11 ? `${Zt[e]}年前` : `${e}年前`;
}
function qn(e, t) {
  const n = String(e ?? "").trim();
  if (!n) return "";
  const r = Pe(n), i = Pe(t);
  if (!r || !i) return n;
  const s = He(i) - He(r);
  if (s < 0) return n;
  if (s === 0)
    return `今天 ${Tt(r.hour)}:${Tt(r.minute)}`;
  if (s === 1) return "昨天";
  if (s === 2) return "前天";
  if (s <= 5) return "几天前";
  if (s <= 11) return "一周前";
  if (s <= 20) return "半月前";
  if (s < 30) return "一个月前";
  if (s < 365) {
    const o = jn(r, i);
    return o <= 1 ? "一个月前" : o === 6 ? "半年前" : o >= 12 ? "一年前" : `${Zt[o]}个月前`;
  }
  return Hn(Bn(r, i));
}
function De(e, t = {}) {
  return String(e || "").replace(/\{\{(\w+)\}\}/g, (n, r) => t[r] !== void 0 && t[r] !== null ? String(t[r]) : "");
}
function lt(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((n) => {
    const r = Xt(n.birthday, t), i = n.birthday ? r !== null ? `${n.birthday}(${r}岁)` : n.birthday : "";
    return `- ${[n.name, n.appearance, i].filter(Boolean).join("|")}`;
  }).join(`
`);
}
function Wt(e) {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((t) => {
    const n = [t.name];
    return t.detail && n.push(t.detail), t.direction && n.push(`走向：${t.direction}`), `- ${n.join("｜")}`;
  }).join(`
`);
}
function Fn(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "" : e.map((n) => {
    if (n.kind === "rollup")
      return `${n.floorRangeLabel ? `[第${n.floorRangeLabel}层]` : "[阶段总结]"}
${n.text}`;
    const r = n.time ? qn(n.time, t) : "";
    return `${r ? `[${r}] ` : ""}${n.text}`;
  }).join(`

`);
}
function Mt(e) {
  var t;
  return !(e != null && e.enabled) || (t = e == null ? void 0 : e.secondaryApi) != null && t.useForDigest ? "" : Te(e, te.EXTRACT_PROTOCOL).trim();
}
function Vn(e, { time: t, characters: n, clues: r, exchangeText: i }) {
  return De(Te(e, te.EXTRACT_STANDALONE), {
    time: t || "未知",
    characters: lt(n || [], t || ""),
    clues: Wt(r || []),
    exchange: i || ""
  }).trim();
}
function Yn({ targetFloors: e = [], itemsText: t = "", characters: n = [], time: r = "" }) {
  const i = e.join(", "), s = [
    "你是剧情记忆批量提取员。按顺序阅读下列对话正文，为指定的每个楼层各输出一个记忆标签块，不加任何解释。",
    "输出格式：",
    `<${_} floor="楼层编号">`,
    "time:具体时间",
    "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
    "clue:伏笔名|一句关键线索|可能走向",
    "-clue:伏笔名 （用于删除回收伏笔）",
    "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
    `</${_}>`,
    "规则：",
    `1.只为下列楼层编号输出，每个编号恰好输出一个 <${_} floor="编号"> 块：${i}`,
    `2.time必须使用 ${Le} 格式，禁止模糊表达；按楼层顺序自然推进，若文中出现“已知时间”标记，须与其前后衔接保持连续。`,
    `3.${rt}`,
    "4.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
    "5.mem只写该层已发生事实，约100字，不堆砌修辞，不推测心理与后续。"
  ];
  return Array.isArray(n) && n.length > 0 && s.push("", "已知角色：", lt(n, r)), s.push("", "按顺序的对话正文：", t), s.join(`
`).trim();
}
function Gn(e, t, n = 0) {
  if (!Array.isArray(e) || !t) return !1;
  const r = Math.max(0, Math.round(Number(n) || 0)), i = Math.max(0, e.length - r);
  return e.splice(i, 0, { role: "system", content: t }), !0;
}
function zn(e, t) {
  var i;
  if (!(e != null && e.enabled) || !((i = e == null ? void 0 : e.inject) != null && i.state)) return "";
  const n = !!(t != null && t.time), r = Array.isArray(t == null ? void 0 : t.clues) && t.clues.length > 0;
  return !n && !r ? "" : De(Te(e, te.STATE_TEMPLATE), {
    time: n ? t.time : "未知",
    clues: Wt((t == null ? void 0 : t.clues) || [])
  }).trim();
}
function Kn(e, t, n = "") {
  var r;
  return !(e != null && e.enabled) || !((r = e == null ? void 0 : e.inject) != null && r.characters) || !Array.isArray(t) || t.length === 0 ? "" : De(Te(e, te.CHARACTERS_TEMPLATE), {
    characters: lt(t, n)
  }).trim();
}
function Xn(e, t, n = "") {
  if (!(e != null && e.enabled)) return "";
  const r = Fn(t, n);
  return r ? De(Te(e, te.MEMORY_TEMPLATE), {
    memory: r
  }).trim() : "";
}
function Zn(e, t, n) {
  const r = Kn(e, t == null ? void 0 : t.characters, (t == null ? void 0 : t.time) || ""), i = Xn(e, n, (t == null ? void 0 : t.time) || ""), s = zn(e, t), o = [r, i, s].filter(Boolean).join(`

`);
  return { characters: r, memory: i, state: s, text: o };
}
function Wn(e, { rangeLabel: t, mode: n, itemsText: r }) {
  const i = n === ne.BODY ? "正文" : "摘要";
  return De(Te(e, te.ROLLUP), {
    range: t ? `第 ${t} 层` : "所选区间",
    sourceLabel: i,
    items: r || ""
  }).trim();
}
function be(e, t, n, r) {
  const i = Number(e);
  return Number.isFinite(i) ? Math.min(n, Math.max(t, Math.round(i))) : r;
}
function Jn(e, t) {
  return e === ne.BODY || e === ne.DIGEST ? e : t;
}
function Jt(e) {
  const t = e && typeof e == "object" ? e : {}, n = t.inject && typeof t.inject == "object" ? t.inject : {}, r = t.visibility && typeof t.visibility == "object" ? t.visibility : {}, i = t.summary && typeof t.summary == "object" ? t.summary : {}, s = t.secondaryApi && typeof t.secondaryApi == "object" ? t.secondaryApi : {}, o = t.prompts && typeof t.prompts == "object" ? t.prompts : {}, a = Object.values(ce), c = {};
  for (const u of ve)
    c[u.key] = typeof o[u.key] == "string" ? o[u.key] : "";
  return {
    version: Kt,
    enabled: typeof t.enabled == "boolean" ? t.enabled : W.enabled,
    inject: {
      characters: typeof n.characters == "boolean" ? n.characters : W.inject.characters,
      state: typeof n.state == "boolean" ? n.state : W.inject.state,
      protocolTarget: a.includes(n.protocolTarget) ? n.protocolTarget : W.inject.protocolTarget,
      protocolChatDepth: be(n.protocolChatDepth, 0, 1e4, W.inject.protocolChatDepth),
      protocolPresetDepth: be(n.protocolPresetDepth, 0, 1e4, W.inject.protocolPresetDepth)
    },
    visibility: {
      enableKeepRecent: typeof r.enableKeepRecent == "boolean" ? r.enableKeepRecent : W.visibility.enableKeepRecent,
      keepRecentCount: be(r.keepRecentCount, 0, 500, W.visibility.keepRecentCount)
    },
    summary: {
      autoEnabled: typeof i.autoEnabled == "boolean" ? i.autoEnabled : W.summary.autoEnabled,
      autoTriggerCount: be(i.autoTriggerCount, 2, 500, W.summary.autoTriggerCount),
      sourceMode: Jn(i.sourceMode, W.summary.sourceMode),
      defaultManualBatch: be(i.defaultManualBatch, 1, 500, W.summary.defaultManualBatch),
      maxTokens: be(i.maxTokens, 100, 64e3, W.summary.maxTokens)
    },
    secondaryApi: {
      baseUrl: typeof s.baseUrl == "string" ? s.baseUrl.trim() : W.secondaryApi.baseUrl,
      apiKey: typeof s.apiKey == "string" ? s.apiKey.trim() : W.secondaryApi.apiKey,
      model: typeof s.model == "string" ? s.model.trim() : W.secondaryApi.model,
      useForDigest: typeof s.useForDigest == "boolean" ? s.useForDigest : W.secondaryApi.useForDigest,
      useForRollup: typeof s.useForRollup == "boolean" ? s.useForRollup : W.secondaryApi.useForRollup
    },
    prompts: c
  };
}
function Qn(e, t) {
  return !(e != null && e.prompts) || !(t in e.prompts) ? e : {
    ...e,
    prompts: {
      ...e.prompts,
      [t]: ""
    }
  };
}
function $e(e) {
  const t = e.getExtensionSettings(), n = Jt(t == null ? void 0 : t[G]);
  return t && typeof t == "object" && (t[G] = n), n;
}
function Qt(e, t) {
  const n = Jt(t), r = e.getExtensionSettings();
  return r && typeof r == "object" && (r[G] = n), e.saveSettings(), n;
}
function er(e, t) {
  const n = $e(e), r = structuredClone(n);
  return t(r), Qt(e, r);
}
function tr(e, t) {
  const n = $e(e);
  return Qt(e, Qn(n, t));
}
function nr(e) {
  return String(e).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function en(e = _) {
  const t = nr(e);
  return new RegExp(`<${t}\\b([^>]*)>((?:(?!<${t}\\b[^>]*>)[\\s\\S])*?)<\\/${t}>`, "gi");
}
function rr(e) {
  const t = String(e || "").match(/\bfloor\s*=\s*["']?(\d+)["']?/i);
  if (!t) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) ? n : null;
}
function ut(e, t = _) {
  if (typeof e != "string" || !e) return [];
  const n = en(t), r = [];
  let i;
  for (; (i = n.exec(e)) !== null; )
    r.push({
      raw: i[0],
      inner: i[2] || "",
      floor: rr(i[1] || ""),
      index: i.index,
      end: i.index + i[0].length
    });
  return r;
}
function Ge(e, t = _) {
  const n = ut(e, t);
  return n.length > 0 ? n[n.length - 1] : null;
}
function ze(e, t = _) {
  if (typeof e != "string" || !e) return e ?? "";
  const n = en(t);
  return n.test(e) ? (n.lastIndex = 0, e.replace(n, "").replace(/\n{3,}/g, `

`).trim()) : e;
}
function ir(e, t, n = _) {
  const r = String(t || "").trim(), i = ze(typeof e == "string" ? e : "", n).trimEnd();
  return r ? i ? `${i}

${r}` : r : i;
}
function sr(e, { mem: t, time: n }) {
  const r = n !== void 0, i = t !== void 0, s = r ? ke(n) : "", o = i ? String(t ?? "").trim() : "", a = [];
  let c = null;
  const u = String(e || "").replace(/\r\n?/g, `
`).split(`
`);
  for (const f of u) {
    const d = f.trim();
    if (!d) continue;
    const b = tn(d);
    if (b) {
      if (c = b.key === "-clue" ? null : b.key, b.key === "time" && r || b.key === "mem" && i) continue;
      a.push(d);
      continue;
    }
    c === "time" && r || c === "mem" && i || a.push(d);
  }
  const l = [];
  return r && s && l.push(`time:${s}`), l.push(...a), i && o && l.push(`mem:${o}`), l.join(`
`);
}
function or(e, t, n) {
  const r = e.slice(0, t), i = e.slice(n);
  return r.trim() ? i.trim() ? `${r.trimEnd()}

${i.replace(/^\s+/, "")}` : r.trimEnd() : i.replace(/^\s+/, "");
}
function ar(e, t = {}, n = _, r = {}) {
  const i = typeof e == "string" ? e : "", { targetRaw: s = void 0 } = r;
  let o = null;
  if (s !== void 0) {
    if (typeof s == "string" && s) {
      const l = ut(i, n);
      for (let f = l.length - 1; f >= 0; f--)
        if (l[f].raw === s) {
          o = l[f];
          break;
        }
      !o && l.length > 0 && (o = l[l.length - 1]);
    }
  } else
    o = Ge(i, n);
  const a = sr(o ? o.inner : "", t);
  if (!a)
    return o ? or(i, o.index, o.end) : i;
  if (o) {
    const l = o.raw.indexOf(">"), d = `${l >= 0 ? o.raw.slice(0, l + 1) : `<${n}>`}
${a}
</${n}>`;
    return `${i.slice(0, o.index)}${d}${i.slice(o.end)}`;
  }
  const c = `<${n}>
${a}
</${n}>`, u = i.trimEnd();
  return u ? `${u}

${c}` : c;
}
const Ze = /^(?:无|未知|不详|暂无|略|-+|—+|none|null|n\/a)$/i, cr = /^外貌\s*[:：=]\s*(.*)$/, lr = /^生日\s*[:：=]\s*(.*)$/;
function ur(e) {
  const t = String(e || "").split(/[|｜]/).map((s) => s.trim()), n = t[0] || "";
  if (!n) return null;
  let r = "", i = "";
  for (const s of t.slice(1)) {
    if (!s || Ze.test(s)) continue;
    const o = s.match(cr);
    if (o) {
      const c = o[1].trim();
      c && !Ze.test(c) && (r = r ? `${r}｜${c}` : c);
      continue;
    }
    const a = s.match(lr);
    if (a) {
      const c = a[1].trim();
      c && !Ze.test(c) && (i = Ie(c));
      continue;
    }
    if (ct(s)) {
      i = Ie(s);
      continue;
    }
    r = r ? `${r}｜${s}` : s;
  }
  return { name: n, appearance: r, birthday: i };
}
function dr(e) {
  const t = String(e || "").split(/[|｜]/).map((r) => r.trim()), n = t[0] || "";
  return n ? {
    op: "upsert",
    name: n,
    detail: t[1] || "",
    direction: t.slice(2).join("｜").trim()
  } : null;
}
function tn(e) {
  const t = e.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!t) return null;
  const n = t[1].replace(/\s+/g, "").toLowerCase(), r = t[2] ?? "";
  return n === "time" || n === "char" || n === "clue" || n === "-clue" || n === "mem" ? { key: n, value: r } : null;
}
function nn(e, t) {
  let n = "", r = "";
  const i = [], s = [];
  let o = null;
  const a = String(e || "").replace(/\r\n?/g, `
`).split(`
`);
  for (const l of a) {
    const f = l.trim();
    if (!f) continue;
    const d = tn(f);
    if (d) {
      if (d.key === "time")
        n = d.value.trim(), o = "time";
      else if (d.key === "char")
        i.push(d.value.trim()), o = "char";
      else if (d.key === "clue")
        s.push({ type: "upsert", raw: d.value.trim() }), o = "clue";
      else if (d.key === "-clue") {
        const b = d.value.trim();
        b && s.push({ type: "remove", raw: b }), o = null;
      } else d.key === "mem" && (r = d.value.trim(), o = "mem");
      continue;
    }
    o === "mem" ? r = r ? `${r}
${f}` : f : o === "char" && i.length > 0 ? i[i.length - 1] += ` ${f}` : o === "clue" && s.length > 0 ? s[s.length - 1].raw += ` ${f}` : o === "time" && (n = n ? `${n} ${f}` : f);
  }
  const c = i.map(ur).filter(Boolean), u = [];
  for (const l of s) {
    if (l.type === "remove") {
      const d = l.raw.split(/[|｜]/)[0].trim();
      d && u.push({ op: "remove", name: d, detail: "", direction: "" });
      continue;
    }
    const f = dr(l.raw);
    f && u.push(f);
  }
  return {
    hasRecord: !0,
    raw: t,
    time: ke(n),
    chars: c,
    clues: u,
    mem: r.trim()
  };
}
function dt(e, t = _) {
  const n = Ge(e, t);
  return n ? nn(n.inner, n.raw) : {
    hasRecord: !1,
    raw: "",
    time: "",
    chars: [],
    clues: [],
    mem: ""
  };
}
function fr(e, t = _) {
  return ut(e, t).map((n) => {
    const r = `<${t}>${n.inner}</${t}>`;
    return {
      floor: n.floor,
      ...nn(n.inner, r)
    };
  });
}
function Q(e, t = G) {
  var n, r;
  return ((r = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[t]) == null ? void 0 : r.uid) || "";
}
function ye(e) {
  return String(Number.isInteger(e == null ? void 0 : e.swipe_id) && e.swipe_id >= 0 ? e.swipe_id : 0);
}
function pr(e) {
  const t = String((e == null ? void 0 : e.name) || "").trim();
  return t ? {
    name: t,
    appearance: String((e == null ? void 0 : e.appearance) || "").trim(),
    birthday: Ie(e == null ? void 0 : e.birthday)
  } : null;
}
function mr(e) {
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
function ft(e) {
  if (!e || typeof e != "object") return null;
  const t = Array.isArray(e.chars) ? e.chars.map(pr).filter(Boolean) : [], n = Array.isArray(e.clues) ? e.clues.map(mr).filter(Boolean) : [];
  return {
    time: ke(e.time),
    chars: t,
    clues: n,
    mem: String(e.mem || "").trim(),
    raw: String(e.raw || ""),
    hasRecord: !!e.hasRecord,
    sourceHash: String(e.sourceHash || ""),
    updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : 0
  };
}
function qe(e) {
  const t = String(e || "");
  let n = 2166136261;
  for (let r = 0; r < t.length; r++)
    n ^= t.charCodeAt(r), n = Math.imul(n, 16777619);
  return `${t.length}:${(n >>> 0).toString(36)}`;
}
function gr(e, t = _, n = void 0) {
  const r = typeof (e == null ? void 0 : e.mes) == "string" ? e.mes : "", i = qe(r), o = dt(typeof n == "string" ? n : r, t);
  return {
    time: o.time,
    chars: o.chars,
    clues: o.clues,
    mem: o.mem,
    raw: o.raw,
    hasRecord: o.hasRecord,
    sourceHash: i,
    updatedAt: Date.now()
  };
}
function ue(e, t) {
  var i;
  const n = (i = e == null ? void 0 : e.extra) == null ? void 0 : i[t];
  if (!n || !n.swipes || typeof n.swipes != "object") return null;
  const r = n.swipes[ye(e)];
  return ft(r);
}
function yr(e, t, n, r) {
  if (e.afterUid === "") return -1;
  if (typeof e.afterUid == "string" && t.has(e.afterUid)) {
    const i = t.get(e.afterUid);
    return i < n ? i : null;
  }
  return Number.isInteger(e.afterFloor) ? e.afterFloor >= n && r > 0 ? null : Math.min(e.afterFloor - 1, n - 1) : n - 1;
}
function At(e, t) {
  if (t)
    for (const { name: n, entry: r } of t)
      if (r.deleted)
        e.delete(n);
      else {
        const i = e.get(n);
        e.set(n, {
          name: n,
          appearance: String(r.appearance || "").trim(),
          birthday: Ie(r.birthday),
          updatedFloor: (i == null ? void 0 : i.updatedFloor) ?? null,
          updatedUid: (i == null ? void 0 : i.updatedUid) || "",
          manual: !0
        });
      }
}
function it(e, t = null, n = G, r = {}) {
  var d, b;
  let i = "";
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), a = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), c = Array.isArray(e) ? e : [], u = Math.max(0, c.length - a), l = /* @__PURE__ */ new Map(), f = t && typeof t == "object" ? t.charOverrides : null;
  if (f && typeof f == "object") {
    const g = /* @__PURE__ */ new Map();
    for (let $ = 0; $ < c.length; $++) {
      const m = c[$];
      if (!m || m.is_user) continue;
      const y = Q(m, n);
      y && g.set(y, $);
    }
    for (const [$, m] of Object.entries(f)) {
      if (!m || typeof m != "object") continue;
      const y = String(m.name || $ || "").trim();
      if (!y) continue;
      const v = yr(m, g, u, a);
      v !== null && (l.has(v) || l.set(v, []), l.get(v).push({ name: y, entry: m }));
    }
  }
  At(s, l.get(-1));
  for (let g = 0; g < u; g++) {
    const $ = c[g];
    if ($ && !$.is_user) {
      const m = ue($, n);
      if (m) {
        m.time && (i = m.time);
        const y = Q($, n);
        for (const v of m.chars) {
          const x = v.name.trim();
          if (!x) continue;
          const U = s.get(x), N = v.appearance || (U == null ? void 0 : U.appearance) || "", j = v.birthday || (U == null ? void 0 : U.birthday) || "";
          !U && !N && !j || s.set(x, {
            name: x,
            appearance: N,
            birthday: j,
            updatedFloor: g,
            updatedUid: y
          });
        }
        for (const v of m.clues) {
          const x = v.name.trim();
          x && (v.op === "remove" ? o.delete(x) : o.set(x, {
            name: x,
            detail: v.detail,
            direction: v.direction,
            // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
            updatedFloor: g,
            updatedUid: y
          }));
        }
      }
    }
    At(s, l.get(g));
  }
  if (t && typeof t == "object") {
    typeof t.timeOverride == "string" && t.timeOverride.trim().length > 0 && (i = ke(t.timeOverride));
    const g = t.clueOverrides;
    if (g && typeof g == "object")
      for (const [$, m] of Object.entries(g)) {
        const y = String((m == null ? void 0 : m.name) || $ || "").trim();
        y && (m != null && m.deleted ? o.delete(y) : m && typeof m == "object" && o.set(y, {
          name: y,
          detail: String(m.detail || "").trim(),
          direction: String(m.direction || "").trim(),
          updatedFloor: ((d = o.get(y)) == null ? void 0 : d.updatedFloor) ?? null,
          updatedUid: ((b = o.get(y)) == null ? void 0 : b.updatedUid) || "",
          manual: !0
        }));
      }
  }
  return {
    time: i,
    characters: Array.from(s.values()),
    clues: Array.from(o.values())
  };
}
let We = 0;
function Fe(e = "m") {
  return We = (We + 1) % 1e5, `${e}_${Date.now().toString(36)}_${We.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function pt(e) {
  if (!e || typeof e != "object") return null;
  (!e.extra || typeof e.extra != "object") && (e.extra = {});
  let t = e.extra[G];
  return !t || typeof t != "object" ? (t = {
    uid: Fe("m"),
    swipes: {}
  }, e.extra[G] = t) : ((!t.uid || typeof t.uid != "string") && (t.uid = Fe("m")), (!t.swipes || typeof t.swipes != "object") && (t.swipes = {})), t;
}
function rn(e) {
  var r, i;
  if (!Array.isArray(e)) return !1;
  let t = !1;
  const n = /* @__PURE__ */ new Set();
  for (const s of e) {
    if (!s || typeof s != "object") continue;
    const o = !!((i = (r = s.extra) == null ? void 0 : r[G]) != null && i.uid), a = pt(s);
    o || (t = !0), n.has(a.uid) && (a.uid = Fe("m"), t = !0), n.add(a.uid);
  }
  return t;
}
function hr(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].name !== t[n].name || e[n].appearance !== t[n].appearance || e[n].birthday !== t[n].birthday)
      return !1;
  return !0;
}
function br(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].op !== t[n].op || e[n].name !== t[n].name || e[n].detail !== t[n].detail || e[n].direction !== t[n].direction)
      return !1;
  return !0;
}
function sn(e, t = _, n = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = pt(e), i = ye(e), s = ft(r.swipes[i]), o = typeof n == "function" ? n(e) : void 0, a = gr(e, t, o);
  return s && s.sourceHash === a.sourceHash && s.hasRecord === a.hasRecord && s.raw === a.raw && s.time === a.time && s.mem === a.mem && hr(s.chars, a.chars) && br(s.clues, a.clues) ? !1 : a.hasRecord || a.mem || a.time || a.chars.length > 0 || a.clues.length > 0 || s ? (r.swipes[i] = a, !0) : !1;
}
function vr(e, t = _, n = null) {
  if (!Array.isArray(e)) return !1;
  let r = rn(e);
  for (const i of e)
    !i || i.is_user || sn(i, t, n) && (r = !0);
  return r;
}
function on(e, t, n = _, r = null) {
  const i = pt(e), s = ye(e), o = Number(s);
  e.mes = t, Array.isArray(e.swipes) && o >= 0 && o < e.swipes.length && (e.swipes[o] = t);
  const a = typeof r == "function" ? r(e) : t, c = dt(a, n);
  return i.swipes[s] = {
    time: c.time,
    chars: c.chars,
    clues: c.clues,
    mem: c.mem,
    raw: c.raw,
    hasRecord: c.hasRecord,
    sourceHash: qe(t),
    updatedAt: Date.now()
  }, !0;
}
function an(e, t, n = _, r = null) {
  const i = typeof e.mes == "string" ? e.mes : "";
  let s;
  if (typeof r == "function") {
    const a = Ge(r(e), n);
    s = { targetRaw: a ? a.raw : "" };
  }
  const o = ar(i, t, n, s);
  return on(e, o, n, r);
}
function $r(e, t, n = void 0, r = _, i = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const s = { mem: String(t ?? "").trim() };
  return n !== void 0 && (s.time = ke(n)), an(e, s, r, i);
}
function Et(e, t, n = _, r = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const i = ir(e.mes || "", t, n);
  return on(e, i, n, r);
}
function St(e, t = _, n = null) {
  var o;
  if (!e || e.is_user) return !1;
  const r = (o = e == null ? void 0 : e.extra) == null ? void 0 : o[G];
  if (!(r != null && r.swipes)) return !1;
  const i = ye(e);
  return ft(r.swipes[i]) ? an(e, { mem: "" }, t, n) : !1;
}
function re(e) {
  const t = e.getChatMetadata();
  if (!t || typeof t != "object") return null;
  (!t[G] || typeof t[G] != "object") && (t[G] = {
    version: Kt,
    manualState: { timeOverride: null, charOverrides: {}, clueOverrides: {} },
    rollups: [],
    hiddenByPluginUids: []
  });
  const n = t[G];
  return (!n.manualState || typeof n.manualState != "object") && (n.manualState = { timeOverride: null, charOverrides: {}, clueOverrides: {} }), (!n.manualState.charOverrides || typeof n.manualState.charOverrides != "object") && (n.manualState.charOverrides = {}), (!n.manualState.clueOverrides || typeof n.manualState.clueOverrides != "object") && (n.manualState.clueOverrides = {}), Array.isArray(n.rollups) || (n.rollups = []), Array.isArray(n.hiddenByPluginUids) || (n.hiddenByPluginUids = []), n;
}
function xr(e, t) {
  const n = re(e);
  if (!n) return;
  const r = ke(t);
  n.manualState.timeOverride = r || null, e.saveMetadata();
}
function Ct(e, { name: t, detail: n, direction: r }, i = "") {
  const s = re(e);
  if (!s) return;
  const o = String(t || "").trim();
  o && (i && i !== o && (s.manualState.clueOverrides[i] = { name: i, deleted: !0 }), s.manualState.clueOverrides[o] = {
    name: o,
    detail: String(n || "").trim(),
    direction: String(r || "").trim(),
    deleted: !1
  }, e.saveMetadata());
}
function wr(e, t) {
  const n = re(e);
  if (!n) return;
  const r = String(t || "").trim();
  r && (n.manualState.clueOverrides[r] = { name: r, deleted: !0 }, e.saveMetadata());
}
function cn(e) {
  if (!Array.isArray(e)) return { afterUid: "", afterFloor: -1 };
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (!n || n.is_user) continue;
    const r = Q(n);
    if (r) return { afterUid: r, afterFloor: t };
  }
  return { afterUid: "", afterFloor: -1 };
}
function Rt(e, { name: t, appearance: n, birthday: r }, i = "") {
  var u;
  const s = re(e);
  if (!s) return;
  const o = String(t || "").trim();
  if (!o) return;
  const a = String(i || "").trim(), c = cn((u = e.getChat) == null ? void 0 : u.call(e));
  a && a !== o && (s.manualState.charOverrides[a] = { name: a, deleted: !0, ...c }), s.manualState.charOverrides[o] = {
    name: o,
    appearance: String(n || "").trim(),
    birthday: Ie(r),
    deleted: !1,
    ...c
  }, e.saveMetadata();
}
function kr(e, t) {
  var s;
  const n = re(e);
  if (!n) return;
  const r = String(t || "").trim();
  if (!r) return;
  const i = cn((s = e.getChat) == null ? void 0 : s.call(e));
  n.manualState.charOverrides[r] = { name: r, deleted: !0, ...i }, e.saveMetadata();
}
function Oe(e, t, n = _) {
  const r = typeof t == "function" ? t(e) : (e == null ? void 0 : e.mes) || "";
  return ze(r, n).trim();
}
function Lt(e, t = null) {
  if (!Array.isArray(e) || e.length === 0) return [];
  const n = [];
  for (let r = 0; r < e.length; r++) {
    const i = e[r];
    if (!i || i.is_user) continue;
    const s = Q(i);
    if (!s) continue;
    const o = ue(i, G);
    o != null && o.mem || Oe(i, t) && n.push({ index: r, floor: r, uid: s, swipeId: ye(i) });
  }
  return n;
}
function Tr(e, t, n = _, r = {}, i = null) {
  if (!Array.isArray(e) || t < 0 || t >= e.length) return "";
  let s = t;
  for (; s > 0; ) {
    const u = e[s - 1];
    if (!u || !u.is_user) break;
    s -= 1;
  }
  const o = r.user || "用户", a = r.char || "角色", c = [];
  for (let u = s; u <= t; u++) {
    const l = e[u];
    if (!l) continue;
    const f = Oe(l, i, n);
    if (!f) continue;
    const d = l.name || (l.is_user ? o : a);
    c.push(`[${d}]
${f}`);
  }
  return c.join(`

`);
}
function Pt(e, t, n) {
  var r;
  for (let i = t; i >= 0 && i < e.length; i += n) {
    const s = e[i];
    if (!s || s.is_user) continue;
    const o = (r = ue(s, G)) == null ? void 0 : r.time;
    if (o) return { floor: i, time: o };
  }
  return null;
}
function Mr(e, t, n = _, r = {}, i = null) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0) return "";
  const s = new Set(t.map((g) => g.index)), o = t[0].index, a = t[t.length - 1].index;
  let c = o;
  for (; c > 0; ) {
    const g = e[c - 1];
    if (!g || !g.is_user) break;
    c -= 1;
  }
  const u = r.user || "用户", l = r.char || "角色", f = [], d = Pt(e, c - 1, -1);
  d && f.push(`[第${d.floor}层 · 已知时间：${d.time}]`);
  for (let g = c; g <= a; g++) {
    const $ = e[g];
    if (!$) continue;
    const m = $.name || ($.is_user ? u : l);
    if (!$.is_user && !s.has(g)) {
      const x = ue($, G);
      if (x != null && x.time || x != null && x.mem) {
        const U = x.time ? ` · 已知时间：${x.time}` : "", N = x.mem || Oe($, i, n);
        N && f.push(`[第${g}层 ${m}${U} · 已有摘要]
${N}`);
        continue;
      }
    }
    const y = Oe($, i, n);
    if (!y) continue;
    const v = s.has(g) ? `[第${g}层 ${m} · 需输出摘要]` : `[第${g}层 ${m}]`;
    f.push(`${v}
${y}`);
  }
  const b = Pt(e, a + 1, 1);
  return b && f.push(`[第${b.floor}层 · 已知时间：${b.time}]`), f.join(`

`);
}
function Ar({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onAfterFloor: i,
  onQueueDrained: s
}) {
  const o = [], a = /* @__PURE__ */ new Set();
  let c = !1, u = null, l = 0, f = 0, d = 0;
  function b(M) {
    return e.getPromptMessageText(M);
  }
  function g() {
    return c;
  }
  function $(M, k, E = !1) {
    const D = ye(k);
    return {
      key: `${M}:${D}`,
      uid: M,
      swipeId: D,
      force: E,
      sourceHash: qe(k.mes || "")
    };
  }
  function m() {
    return Lt(e.getChat(), b).length;
  }
  function y(M) {
    const k = e.getChat();
    for (let E = 0; E < k.length; E++)
      if (Q(k[E]) === M)
        return { index: E, message: k[E] };
    return null;
  }
  function v(M) {
    const k = y(M.uid);
    return !k || ye(k.message) !== M.swipeId || qe(k.message.mes || "") !== M.sourceHash ? null : k;
  }
  function x({ silent: M = !0 } = {}) {
    l += 1, o.length = 0, a.clear(), u && (u.abort(), u = null), c = !1, f = 0, d = 0, M || r == null || r({ type: "idle", text: "" });
  }
  async function U(M, k = !1) {
    var C, V;
    c = !0;
    let E = k, D = null, H = 0;
    try {
      for (; o.length > 0 && M === l; ) {
        const q = o.shift();
        a.delete(q.key);
        const h = v(q);
        if (!h) continue;
        const { index: p, message: w } = h;
        if (!q.force && ((C = ue(w, G)) != null && C.mem)) continue;
        const S = e.getChat(), O = Tr(S, p, _, e.getNames(), b);
        if (!O) continue;
        const B = n(), A = re(e), P = p === S.length - 1 && (A == null ? void 0 : A.manualState) || null, R = it(S, P, G, { excludeTail: S.length - p }), I = Vn(B, {
          time: R.time,
          characters: R.characters,
          clues: R.clues,
          exchangeText: O
        });
        f += 1;
        const z = d > 1 ? ` (${f}/${d})` : "";
        r == null || r({
          type: "busy",
          text: `摘要生成中 · 第 ${p} 层${z}`
        });
        const X = new AbortController();
        u = X;
        try {
          const ee = await t.complete({
            messages: [{ role: "system", content: I }],
            maxTokens: B.summary.maxTokens,
            signal: X.signal,
            useSecondary: !!((V = B == null ? void 0 : B.secondaryApi) != null && V.useForDigest),
            settings: B
          });
          if (M !== l || X.signal.aborted) break;
          const Z = Ge(String(ee || ""), _), se = Z ? dt(Z.raw, _) : null;
          if (!Z || !(se != null && se.hasRecord) || !se.mem)
            throw new Error(`未返回有效 <${_}> 摘要`);
          const he = v(q);
          if (!he) continue;
          Et(he.message, Z.raw, _, b), await e.saveChat(), E = !0, H += 1, await (i == null ? void 0 : i());
        } catch (ee) {
          if (M !== l || X.signal.aborted) break;
          D = ee instanceof Error ? ee.message : String(ee), r == null || r({ type: "error", text: `第 ${p} 层摘要失败：${D}` });
        } finally {
          u === X && (u = null);
        }
      }
    } finally {
      if (M === l) {
        c = !1;
        const q = d > 1;
        f = 0, d = 0, H > 0 && !D && (r == null || r({
          type: "done",
          text: q ? `已补全 ${H} 层摘要` : "已更新摘要"
        })), await (s == null ? void 0 : s({ wroteAny: E }));
      }
    }
  }
  function N(M, { force: k = !1 } = {}) {
    var H;
    if (!M) return !1;
    const E = y(M);
    if (!E || E.message.is_user || !Oe(E.message, b) || !k && ((H = ue(E.message, G)) != null && H.mem)) return !1;
    const D = $(M, E.message, k);
    return a.has(D.key) ? !1 : (a.add(D.key), o.push(D), d += 1, c || U(l), !0);
  }
  function j(M) {
    return N(M, { force: !0 });
  }
  async function F(M) {
    var X, ee;
    if (c)
      return { ok: !1, reason: "busy" };
    const k = e.getChat(), E = Lt(k, b);
    if (E.length === 0)
      return r == null || r({ type: "warn", text: "没有缺失摘要的楼层" }), { ok: !1, reason: "empty", succeeded: 0 };
    const D = M === void 0 ? E.length : Math.min(Math.max(1, Math.round(Number(M) || 1)), E.length), H = E.slice(0, D), C = Mr(k, H, _, e.getNames(), b);
    if (!C)
      return r == null || r({ type: "warn", text: "所选楼层内容为空" }), { ok: !1, reason: "empty-text", succeeded: 0 };
    const V = /* @__PURE__ */ new Map(), q = [];
    for (const Z of H) {
      const se = k[Z.index];
      se && (V.set(Z.floor, $(Z.uid, se, !1)), q.push(Z.floor));
    }
    const h = n(), p = re(e), w = it(
      k,
      (X = p == null ? void 0 : p.manualState) != null && X.charOverrides ? { charOverrides: p.manualState.charOverrides } : null,
      G,
      { excludeTail: k.length - H[0].index }
    ), S = Yn({
      targetFloors: q,
      itemsText: C,
      characters: w.characters,
      time: w.time
    }), O = l, B = new AbortController();
    u = B, c = !0;
    const A = q.length === 1 ? `第 ${q[0]} 层` : `第 ${q[0]}-${q[q.length - 1]} 层（${q.length} 层）`;
    r == null || r({ type: "busy", text: `批量补全中 · ${A}` });
    let P = !1, R = 0;
    const I = [];
    let z = null;
    try {
      const Z = await t.complete({
        messages: [{ role: "system", content: S }],
        maxTokens: h.summary.maxTokens,
        signal: B.signal,
        useSecondary: !!((ee = h == null ? void 0 : h.secondaryApi) != null && ee.useForDigest),
        settings: h
      });
      if (O !== l || B.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      const se = fr(String(Z || ""), _), he = /* @__PURE__ */ new Map();
      for (const oe of se)
        oe.floor === null || !oe.mem || V.has(oe.floor) && he.set(oe.floor, oe);
      if (he.size === 0)
        throw new Error(`未返回有效的批量 <${_} floor="N"> 摘要`);
      for (const oe of q) {
        const gt = he.get(oe);
        if (!gt) {
          I.push(oe);
          continue;
        }
        const bn = V.get(oe), yt = v(bn);
        yt && (Et(yt.message, gt.raw, _, b), P = !0, R += 1);
      }
      P && (await e.saveChat(), await (i == null ? void 0 : i())), I.length > 0 ? r == null || r({
        type: "warn",
        text: `已补全 ${R}/${q.length} 层，未返回：${I.map((oe) => `#${oe}`).join(", ")}`
      }) : r == null || r({
        type: "done",
        text: `已补全 ${R} 层摘要`
      });
    } catch (Z) {
      if (O !== l || B.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      z = Z;
      const se = Z instanceof Error ? Z.message : String(Z);
      r == null || r({ type: "error", text: `批量补全失败：${se}` });
    } finally {
      u === B && (u = null), O === l && (o.length > 0 ? U(l, P) : (c = !1, await (s == null ? void 0 : s({ wroteAny: P }))));
    }
    return z ? { ok: !1, reason: "error", error: z, succeeded: R } : { ok: !0, succeeded: R, missingFloors: I };
  }
  return {
    enqueue: N,
    regenerate: j,
    backfillMissing: F,
    cancelAll: x,
    isRunning: g,
    getMissingCount: m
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
  for (let s = 0; s < e.length; s++) {
    const o = Q(e[s]);
    if (o && n.has(o)) {
      const a = s;
      a < r && (r = a), a > i && (i = a);
    }
  }
  return i < 0 ? "" : r === i ? `${r}` : `${r}-${i}`;
}
function Er(e, t) {
  if (!Array.isArray(t) || t.length === 0) return { rollups: [], changed: !1 };
  const n = /* @__PURE__ */ new Set();
  if (Array.isArray(e))
    for (const s of e) {
      const o = Q(s);
      o && n.add(o);
    }
  let r = !1;
  const i = [];
  for (const s of t) {
    if (!s || !Array.isArray(s.messageUids)) {
      r = !0;
      continue;
    }
    const o = s.messageUids.filter((c) => n.has(c));
    if (o.length === 0) {
      r = !0;
      continue;
    }
    const a = Xe(e, o);
    o.length !== s.messageUids.length || a !== s.floorRangeLabel ? (r = !0, i.push({ ...s, messageUids: o, floorRangeLabel: a })) : i.push(s);
  }
  return { rollups: i, changed: r };
}
function ln(e, t, n = null) {
  var c, u;
  const r = Ke(t), i = [];
  if (!Array.isArray(e) || e.length === 0) return i;
  const s = !!((c = n == null ? void 0 : n.visibility) != null && c.enableKeepRecent), o = Math.max(0, Number((u = n == null ? void 0 : n.visibility) == null ? void 0 : u.keepRecentCount) || 0), a = s ? Math.max(0, e.length - o) : e.length;
  for (let l = 0; l < a; l++) {
    const f = e[l];
    if (!f || f.is_user) continue;
    const d = Q(f);
    if (!d || r.has(d)) continue;
    const b = ue(f, G);
    !b || !b.mem || i.push({
      index: l,
      floor: l,
      uid: d,
      time: b.time,
      mem: b.mem,
      message: f
    });
  }
  return i;
}
function Sr(e, t, n, r = null) {
  const i = Math.max(1, Math.round(Number(n) || 0)), s = ln(e, t, r);
  if (s.length === 0) return null;
  const o = s.slice(0, i), a = o[0].index, c = o[o.length - 1].index, u = Ke(t);
  let l = a;
  for (; l > 0; ) {
    const m = e[l - 1];
    if (!m || !m.is_user) break;
    const y = Q(m);
    if (y && u.has(y)) break;
    l -= 1;
  }
  const f = [], d = [];
  for (let m = l; m <= c; m++) {
    const y = e[m];
    if (!y) continue;
    const v = Q(y);
    !v || u.has(v) || (f.push({ index: m, floor: m, uid: v, message: y }), d.push(v));
  }
  const b = l, g = c, $ = b === g ? `${b}` : `${b}-${g}`;
  return {
    targets: o,
    includedMessages: f,
    messageUids: d,
    floorStart: b,
    floorEnd: g,
    floorRangeLabel: $,
    targetCount: o.length,
    availableCount: s.length
  };
}
function Cr(e, t = ne.DIGEST, n = _, r = {}, i = null) {
  if (!e) return "";
  if (t === ne.BODY) {
    const s = r.user || "用户", o = r.char || "角色";
    return e.includedMessages.map((a) => {
      const c = a.message.name || (a.message.is_user ? s : o), u = typeof i == "function" ? i(a.message) : a.message.mes || "", l = ze(u, n).trim();
      return l ? `[第${a.floor}层 ${c}]
${l}` : "";
    }).filter(Boolean).join(`

`);
  }
  return e.targets.map((s) => `${s.time ? `[第${s.floor}层 ${s.time}] ` : `[第${s.floor}层] `}${s.mem}`).join(`
`);
}
function Rr(e, t, n, r = {}) {
  var d, b;
  if (!Array.isArray(e) || e.length === 0) return [];
  const i = Ke(t), s = !!((d = n == null ? void 0 : n.visibility) != null && d.enableKeepRecent), o = Math.max(0, Number((b = n == null ? void 0 : n.visibility) == null ? void 0 : b.keepRecentCount) || 0), a = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), c = Math.max(0, e.length - a), u = s ? Math.max(0, c - o) : 0, l = /* @__PURE__ */ new Set(), f = [];
  for (let g = 0; g < c; g++) {
    const $ = e[g];
    if (!$) continue;
    const m = Q($), y = m ? i.get(m) : null;
    if (y) {
      if (y.collapsed) {
        if (!l.has(y.id)) {
          l.add(y.id);
          const x = String(y.text || "").trim();
          x && f.push({
            kind: "rollup",
            id: y.id,
            floorRangeLabel: Xe(e, y.messageUids),
            text: x
          });
        }
        continue;
      }
    } else if (!s || g >= u)
      continue;
    if ($.is_user) continue;
    const v = ue($, G);
    v != null && v.mem && f.push({
      kind: "digest",
      uid: m,
      floor: g,
      time: v.time,
      text: v.mem
    });
  }
  return f;
}
function Lr(e, t, n = "") {
  const r = String(n || "").trim().toLowerCase(), i = Ke(t), s = /* @__PURE__ */ new Set(), o = [], a = (...u) => r ? u.some((l) => String(l || "").toLowerCase().includes(r)) : !0;
  if (!Array.isArray(e)) return o;
  const c = /* @__PURE__ */ new Map();
  for (let u = 0; u < e.length; u++) {
    const l = e[u];
    if (!l || l.is_user) continue;
    const f = Q(l), d = ue(l, G);
    !f || !(d != null && d.mem) || c.set(f, {
      uid: f,
      floor: u,
      time: d.time,
      mem: d.mem
    });
  }
  for (let u = 0; u < e.length; u++) {
    const l = e[u];
    if (!l) continue;
    const f = Q(l), d = f ? i.get(f) : null;
    if (d) {
      if (s.has(d.id)) continue;
      s.add(d.id);
      const g = d.messageUids.map((y) => c.get(y)).filter(Boolean).reverse(), $ = Xe(e, d.messageUids), m = g.some((y) => a(y.mem, y.time, `第${y.floor}层`));
      (a(d.text, $) || m) && o.push({
        kind: "rollup",
        id: d.id,
        floorRangeLabel: $,
        text: d.text,
        collapsed: !!d.collapsed,
        sourceMode: d.sourceMode || ne.DIGEST,
        digestCount: g.length,
        children: m && !a(d.text, $) && r ? g.filter((y) => a(y.mem, y.time, `第${y.floor}层`)) : g,
        forceOpen: !!(r && m && !a(d.text, $))
      });
      continue;
    }
    const b = f ? c.get(f) : null;
    b && a(b.mem, b.time, `第${b.floor}层`) && o.push({
      kind: "digest",
      ...b
    });
  }
  return o.reverse();
}
function Ve(e) {
  const t = re(e);
  return t ? t.rollups : [];
}
function Pr(e) {
  const t = re(e);
  if (!t) return !1;
  const { rollups: n, changed: r } = Er(e.getChat(), t.rollups);
  return r && (t.rollups = n, e.saveMetadata()), r;
}
function Ir(e, { messageUids: t, text: n, sourceMode: r }) {
  const i = re(e);
  if (!i) return null;
  const s = e.getChat(), o = {
    id: Fe("r"),
    messageUids: [...t],
    floorRangeLabel: Xe(s, t),
    text: String(n || "").trim(),
    collapsed: !0,
    sourceMode: r || ne.DIGEST,
    createdAt: Date.now()
  };
  return i.rollups.push(o), e.saveMetadata(), o;
}
function Or(e, t, n) {
  const r = re(e);
  if (!r) return !1;
  const i = r.rollups.find((s) => s.id === t);
  return i ? (i.text = String(n ?? "").trim(), e.saveMetadata(), !0) : !1;
}
function _r(e, t) {
  const n = re(e);
  if (!n) return null;
  const r = n.rollups.find((i) => i.id === t);
  return r ? (r.collapsed = !r.collapsed, e.saveMetadata(), r.collapsed) : null;
}
function Dr(e, t) {
  const n = re(e);
  if (!n) return !1;
  const r = n.rollups.filter((i) => i.id !== t);
  return r.length === n.rollups.length ? !1 : (n.rollups = r, e.saveMetadata(), !0);
}
function Ur(e, t) {
  const n = re(e);
  if (!n || !(t != null && t.length)) return 0;
  const r = new Set(t), i = n.rollups.length;
  n.rollups = n.rollups.filter((o) => !r.has(o.id));
  const s = i - n.rollups.length;
  return s > 0 && e.saveMetadata(), s;
}
function Nr({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onStateChange: i,
  onAfterChange: s
}) {
  let o = !1, a = null, c = 0;
  function u() {
    return o;
  }
  function l({ silent: g = !0 } = {}) {
    c += 1, a && (a.abort(), a = null);
    const $ = o;
    o = !1, $ && (i == null || i()), g || r == null || r({ type: "idle", text: "" });
  }
  function f() {
    return ln(e.getChat(), Ve(e), n()).length;
  }
  async function d({ count: g, mode: $, trigger: m = "manual" }) {
    var V, q;
    if (o)
      return { ok: !1, reason: "busy" };
    const y = n(), v = $ || ((V = y == null ? void 0 : y.summary) == null ? void 0 : V.sourceMode) || ne.DIGEST, x = e.getChat(), U = Ve(e), N = Sr(x, U, g, y);
    if (!N)
      return m === "manual" && (r == null || r({ type: "warn", text: "没有可总结的未总结摘要" })), { ok: !1, reason: "empty" };
    const j = Cr(
      N,
      v,
      _,
      e.getNames(),
      (h) => e.getPromptMessageText(h)
    );
    if (!j.trim())
      return r == null || r({ type: "warn", text: "所选区间内容为空" }), { ok: !1, reason: "empty-text" };
    const F = Wn(y, {
      rangeLabel: N.floorRangeLabel,
      mode: v,
      itemsText: j
    }), M = c, k = new AbortController();
    a = k, o = !0, i == null || i();
    const E = m === "auto" ? "自动总结中" : "总结中", D = v === ne.BODY ? "正文" : "摘要";
    r == null || r({
      type: "busy",
      text: `${E} · 第 ${N.floorRangeLabel} 层（${N.targetCount} 条 · ${D}）`
    });
    let H = null, C = null;
    try {
      const h = await t.complete({
        messages: [{ role: "system", content: F }],
        maxTokens: y.summary.maxTokens,
        signal: k.signal,
        useSecondary: !!((q = y == null ? void 0 : y.secondaryApi) != null && q.useForRollup),
        settings: y
      });
      if (M !== c || k.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      const p = String(h || "").trim();
      if (!p)
        throw new Error("模型返回为空");
      H = Ir(e, {
        messageUids: N.messageUids,
        text: p,
        sourceMode: v
      }), r == null || r({
        type: "done",
        text: `已总结第 ${H.floorRangeLabel} 层（${N.targetCount} 条）`
      });
    } catch (h) {
      if (M !== c || k.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      C = h;
      const p = h instanceof Error ? h.message : String(h);
      r == null || r({ type: "error", text: `总结失败：${p}` });
    } finally {
      a === k && (a = null), M === c && (o = !1);
    }
    return H ? (await (s == null ? void 0 : s()), { ok: !0, rollup: H }) : (i == null || i(), { ok: !1, reason: "error", error: C });
  }
  async function b() {
    var m;
    if (o) return null;
    const g = n();
    if (!(g != null && g.enabled) || !((m = g == null ? void 0 : g.summary) != null && m.autoEnabled)) return null;
    const $ = f();
    return $ < g.summary.autoTriggerCount ? null : d({
      count: $,
      mode: g.summary.sourceMode || ne.DIGEST,
      trigger: "auto"
    });
  }
  return { run: d, maybeAutoRun: b, cancelAll: l, isRunning: u, getAvailableCount: f };
}
function jr(e) {
  const t = /* @__PURE__ */ new Set();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.add(r);
  return t;
}
function Br(e, t, n, r = [], i = {}) {
  var g, $;
  const s = new Set(Array.isArray(r) ? r : []), o = /* @__PURE__ */ new Set(), a = [];
  if (!Array.isArray(e) || e.length === 0)
    return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
  if (!(n != null && n.enabled))
    return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
  const c = !!((g = n == null ? void 0 : n.visibility) != null && g.enableKeepRecent), u = Math.max(0, Number(($ = n == null ? void 0 : n.visibility) == null ? void 0 : $.keepRecentCount) || 0), l = Math.max(0, Number(i == null ? void 0 : i.excludeTail) || 0), f = Math.max(0, e.length - l), d = c ? Math.max(0, f - u) : 0, b = jr(t);
  for (let m = 0; m < e.length; m++) {
    const y = e[m];
    if (!y) continue;
    const v = Q(y);
    if (!v) continue;
    const x = b.has(v), U = c && m < d;
    (x || U) && (o.add(v), (s.has(v) || !y.is_system) && a.push(v));
  }
  return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
}
function It(e) {
  if (!e.length) return [];
  const t = [];
  let n = e[0], r = e[0];
  for (let i = 1; i < e.length; i++) {
    const s = e[i];
    s === r + 1 || (t.push([n, r]), n = s), r = s;
  }
  return t.push([n, r]), t;
}
function Hr(e, t, n, r = [], i = {}) {
  const { targetHiddenSet: s, nextPluginHiddenUids: o, prevSet: a } = Br(
    e,
    t,
    n,
    r,
    i
  ), c = [], u = [];
  if (Array.isArray(e))
    for (let l = 0; l < e.length; l++) {
      const f = e[l];
      if (!f) continue;
      const d = Q(f);
      if (!d) continue;
      const b = s.has(d), g = !!f.is_system;
      b && !g ? c.push(l) : !b && g && a.has(d) && u.push(l);
    }
  return {
    hideRanges: It(c),
    unhideRanges: It(u),
    nextPluginHiddenUids: o,
    targetHiddenSet: s
  };
}
const K = (e, t = "", n = "1.55") => `<svg class="fg-icon${t ? ` ${t}` : ""}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`, L = {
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
  // 书卷 / 记忆（外框与中缝对齐 y=12，视觉高度与钟面/调校齐平）
  memory: K(
    '<path d="M4.2 5.55c2.3-.9 5.4-.9 7.8.8 2.4-1.7 5.5-1.7 7.8-.8v12.8c-2.3-.9-5.4-.9-7.8.8-2.4-1.7-5.5-1.7-7.8-.8z"/><path d="M12 6.35v12.8"/>'
  ),
  // 调校 / 设置（圆钮显式 stroke="none" 避免小字号下描边粘连）
  settings: K(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.95" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.95" fill="currentColor" stroke="none"/><circle cx="10" cy="17.5" r="1.95" fill="currentColor" stroke="none"/>'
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
  check: K('<path d="M5.5 12.1l4.2 4.2L18.5 7.6"/>', "fg-check-svg", "2.2"),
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
  empty: K('<path d="M5.5 7.1c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 7.7v10"/>')
};
function T(e) {
  return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function ie(e) {
  return Math.max(0, Math.min(255, Math.round(e)));
}
function Ne(e) {
  if (!e) return null;
  const t = String(e).trim().toLowerCase();
  if (t === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (t === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const n = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (n) {
    const s = n[4], o = s === void 0 ? 1 : s.endsWith("%") ? parseFloat(s) / 100 : Number(s);
    return {
      r: ie(Number(n[1])),
      g: ie(Number(n[2])),
      b: ie(Number(n[3])),
      a: Number.isFinite(o) ? Math.max(0, Math.min(1, o)) : 1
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
function Ce(e) {
  const t = (n) => {
    const r = n / 255;
    return r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(e.r) + 0.7152 * t(e.g) + 0.0722 * t(e.b);
}
function je(e, t) {
  const n = Ce(e), r = Ce(t);
  return (Math.max(n, r) + 0.05) / (Math.min(n, r) + 0.05);
}
function de(e, t, n) {
  const r = 1 - n;
  return {
    r: ie(e.r * n + t.r * r),
    g: ie(e.g * n + t.g * r),
    b: ie(e.b * n + t.b * r),
    a: 1
  };
}
function Je(e, t) {
  return { r: ie(e.r * t), g: ie(e.g * t), b: ie(e.b * t), a: 1 };
}
function Qe(e, t) {
  return {
    r: ie(e.r + (255 - e.r) * t),
    g: ie(e.g + (255 - e.g) * t),
    b: ie(e.b + (255 - e.b) * t),
    a: 1
  };
}
function Ot(e, t) {
  return e.a < 1 ? de(e, t, e.a) : { r: e.r, g: e.g, b: e.b, a: 1 };
}
const ae = (e) => `rgb(${e.r}, ${e.g}, ${e.b})`;
function qr({ body: e, blur: t, quote: n, em: r } = {}) {
  const i = Ne(e), s = Ne(t);
  if (!i && !s)
    return { isDark: null, vars: {} };
  let o = s ? { ...s } : null, a = i ? { ...i } : null;
  if (a || (a = Ce(o) < 0.45 ? Qe(o, 0.78) : Je(o, 0.24)), (!o || je(a, o) < 2.5) && (o = Ce(a) > 0.35 ? Je(a, 0.14) : Qe(a, 0.88)), i && i.a >= 0.4 && i.a < 1) {
    const b = Ot(i, o);
    je(b, o) >= 4.5 && (a = b);
  }
  je(a, o) > 14.5 && (a = de(a, o, 0.84));
  const c = Ce(o) < 0.45, u = [Ne(n), Ne(r)].filter((b) => b && b.a >= 0.4).map((b) => Ot(b, o)).find((b) => je(b, o) >= 3), l = u ? de(u, a, 0.36) : a, f = Je(c ? o : a, c ? 0.18 : 0.3), d = Qe(c ? a : o, c ? 0.52 : 0.35);
  return {
    isDark: c,
    vars: {
      "--fg-text": ae(a),
      "--fg-accent": ae(l),
      "--fg-surface": ae(o),
      "--fg-shadow": ae(f),
      "--fg-lit": ae(d),
      "--fg-clock-ink": ae(c ? f : de(a, f, 0.6)),
      "--fg-clock-rim": ae(c ? de(l, a, 0.5) : d),
      "--fg-title-hi": ae(c ? de(a, d, 0.58) : de(a, l, 0.65)),
      "--fg-title-mid": ae(c ? de(l, d, 0.72) : a),
      "--fg-title-lo": ae(c ? a : de(a, l, 0.5))
    }
  };
}
function un(e) {
  if (!e || typeof getComputedStyle != "function") return null;
  const t = getComputedStyle(document.documentElement), n = t.getPropertyValue("--SmartThemeBodyColor").trim() || getComputedStyle(document.body).color, r = qr({
    body: n,
    blur: t.getPropertyValue("--SmartThemeBlurTintColor"),
    quote: t.getPropertyValue("--SmartThemeQuoteColor"),
    em: t.getPropertyValue("--SmartThemeEmColor")
  });
  r.isDark === null ? delete e.dataset.fgPolarity : e.dataset.fgPolarity = r.isDark ? "dark" : "light";
  for (const [i, s] of Object.entries(r.vars))
    e.style.setProperty(i, s);
  return r;
}
function dn(e) {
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
function Me(e, { select: t = !1 } = {}) {
  var n;
  !e || (n = window.matchMedia) != null && n.call(window, "(pointer: coarse)").matches || (e.focus({ preventScroll: !0 }), t && typeof e.select == "function" && e.select());
}
function fe(e) {
  let t = !1;
  return (n) => {
    t || (t = !0, e(n));
  };
}
function pe(e, t, n, r, i = "") {
  var f;
  const s = document.createElement("div");
  s.className = "fg-dialog-backdrop", un(s), s.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${T(e)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${T(e)}</span>
          ${i}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${L.close}</button>
      </div>
      <div class="fg-dialog-body">${t}</div>
      <div class="fg-dialog-foot">${n}</div>
    </div>
  `, document.body.appendChild(s);
  const o = dn(s);
  requestAnimationFrame(() => s.classList.add("is-open"));
  let a = !1;
  function c(d) {
    a || (a = !0, document.removeEventListener("keydown", l), s.classList.remove("is-open"), setTimeout(() => {
      o(), s.remove(), d == null || d();
    }, 180));
  }
  function u() {
    c(() => r == null ? void 0 : r());
  }
  function l(d) {
    d.key === "Escape" && (d.preventDefault(), d.stopPropagation(), u());
  }
  return document.addEventListener("keydown", l), s.addEventListener("click", (d) => {
    d.target === s && u();
  }), (f = s.querySelector("[data-fg-close]")) == null || f.addEventListener("click", u), { backdrop: s, close: c };
}
function _t({
  availableCount: e,
  defaultCount: t,
  title: n = "执行总结",
  unit: r = "条数",
  confirmText: i = "开始",
  confirmIcon: s = L.sparkle
}) {
  return new Promise((o) => {
    var b;
    const a = Math.min(
      Math.max(1, Number(t) || 1),
      Math.max(1, e)
    ), c = fe(o), { backdrop: u, close: l } = pe(
      n,
      `
        <label class="fg-field">
          <span class="fg-field-label">${T(r)}（可选 1–${e}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, e)}" value="${a}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${s}<span>${T(i)}</span></button>
      `,
      () => c(null)
    ), f = u.querySelector("[data-fg-count]");
    Me(f, { select: !0 });
    const d = () => {
      const g = Number(f == null ? void 0 : f.value), $ = Math.min(
        Math.max(1, Math.round(Number.isFinite(g) ? g : a)),
        Math.max(1, e)
      );
      l(() => c({ count: $ }));
    };
    (b = u.querySelector("[data-fg-confirm]")) == null || b.addEventListener("click", d), f == null || f.addEventListener("keydown", (g) => {
      g.key === "Enter" && (g.preventDefault(), d());
    });
  });
}
function fn({ title: e, label: t, value: n, rows: r = 6, placeholder: i = "" }) {
  return new Promise((s) => {
    var l;
    const o = fe(s), { backdrop: a, close: c } = pe(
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
      () => o(null)
    ), u = a.querySelector("[data-fg-text]");
    Me(u), (l = a.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      const f = u ? u.value : "";
      c(() => o(f));
    });
  });
}
function Fr({ title: e = "编辑摘要", time: t = "", mem: n = "" }) {
  return new Promise((r) => {
    var u;
    const i = fe(r), { backdrop: s, close: o } = pe(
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
    ), a = s.querySelector("[data-fg-time]"), c = s.querySelector("[data-fg-mem]");
    Me(c), (u = s.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
      o(() => i({
        time: a ? a.value : "",
        mem: c ? c.value : ""
      }));
    });
  });
}
function Dt({ title: e = "伏笔", initial: t = null }) {
  return new Promise((n) => {
    var u;
    const r = fe(n), { backdrop: i, close: s } = pe(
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
    ), o = i.querySelector("[data-fg-name]"), a = i.querySelector("[data-fg-detail]"), c = i.querySelector("[data-fg-direction]");
    Me(o), (u = i.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
      const l = ((o == null ? void 0 : o.value) || "").trim();
      if (!l) {
        o == null || o.focus();
        return;
      }
      s(() => r({
        name: l,
        detail: ((a == null ? void 0 : a.value) || "").trim(),
        direction: ((c == null ? void 0 : c.value) || "").trim()
      }));
    });
  });
}
function Ut({ title: e, initial: t = null } = {}) {
  const n = !!t, r = e || (n ? `编辑 · ${t.name}` : "新增角色");
  return new Promise((i) => {
    var f;
    const s = fe(i), { backdrop: o, close: a } = pe(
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
          <input type="text" class="fg-input" data-fg-birthday value="${T((t == null ? void 0 : t.birthday) || "")}" placeholder="${T(Pn)} 或 MM-DD，可留空">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), c = o.querySelector("[data-fg-name]"), u = o.querySelector("[data-fg-appearance]"), l = o.querySelector("[data-fg-birthday]");
    Me(n ? u : c), (f = o.querySelector("[data-fg-confirm]")) == null || f.addEventListener("click", () => {
      const d = ((c == null ? void 0 : c.value) || "").trim();
      if (!d) {
        c == null || c.focus();
        return;
      }
      a(() => s({
        name: d,
        appearance: ((u == null ? void 0 : u.value) || "").trim(),
        birthday: ((l == null ? void 0 : l.value) || "").trim()
      }));
    });
  });
}
function xe({ title: e, message: t, confirmText: n = "删除" }) {
  return new Promise((r) => {
    var a;
    const i = fe(r), { backdrop: s, close: o } = pe(
      e,
      `<p class="fg-dialog-text">${T(t)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${T(n)}</button>
      `,
      () => i(!1)
    );
    (a = s.querySelector("[data-fg-confirm]")) == null || a.addEventListener("click", () => o(() => i(!0)));
  });
}
function Vr({ baseUrl: e = "", apiKey: t = "", model: n = "", onFetchModels: r }) {
  return new Promise((i) => {
    var g;
    const s = fe(i), o = String(n || "").trim(), { backdrop: a, close: c } = pe(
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
            <button type="button" class="fg-icon-btn" data-fg-fetch aria-label="拉取模型" title="拉取模型">${L.reset}</button>
          </div>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), u = a.querySelector("[data-fg-url]"), l = a.querySelector("[data-fg-key]"), f = a.querySelector("[data-fg-model]"), d = a.querySelector("[data-fg-fetch]");
    function b($, m) {
      if (!f) return;
      const y = [], v = /* @__PURE__ */ new Set();
      m && !v.has(m) && (v.add(m), y.push(m));
      for (const x of $)
        !x || v.has(x) || (v.add(x), y.push(x));
      if (y.length === 0) {
        f.innerHTML = '<option value="">请拉取模型</option>', f.value = "";
        return;
      }
      f.innerHTML = y.map((x) => `<option value="${T(x)}">${T(x)}</option>`).join(""), f.value = m || y[0];
    }
    b([], o), Me(u), d == null || d.addEventListener("click", async () => {
      if (typeof r == "function") {
        d.disabled = !0, d.innerHTML = L.spinner;
        try {
          const $ = await r({
            baseUrl: String((u == null ? void 0 : u.value) || "").trim(),
            apiKey: String((l == null ? void 0 : l.value) || "").trim()
          });
          if (!d.isConnected) return;
          const m = String((f == null ? void 0 : f.value) || "").trim();
          b($, m && $.includes(m) ? m : $[0] || m);
        } catch {
        } finally {
          d.isConnected && (d.disabled = !1, d.innerHTML = L.reset);
        }
      }
    }), (g = a.querySelector("[data-fg-confirm]")) == null || g.addEventListener("click", () => {
      c(() => s({
        baseUrl: String((u == null ? void 0 : u.value) || "").trim(),
        apiKey: String((l == null ? void 0 : l.value) || "").trim(),
        model: String((f == null ? void 0 : f.value) || "").trim()
      }));
    });
  });
}
function Yr({ localVersion: e, remoteVersion: t, changelogText: n, onUpdate: r }) {
  return new Promise((i) => {
    var d;
    const s = fe(i), o = n && n.trim() ? n.trim() : "未找到 CHANGELOG.md，可直接从仓库拉取更新。", { backdrop: a, close: c } = pe(
      "发现新版本",
      `
        <div class="fg-update-log">${T(o)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => s(!1),
      `
        <div class="fg-update-meta"><span class="fg-version-num">v${T(e)}</span>${L.arrowRight}<span class="fg-version-num">v${T(t)}</span></div>
      `
    );
    (d = a.querySelector(".fg-dialog")) == null || d.classList.add("fg-dialog-wide");
    const u = a.querySelector("[data-fg-confirm]"), l = a.querySelector("[data-fg-error]");
    let f = !1;
    u == null || u.addEventListener("click", async () => {
      if (!f) {
        f = !0, u.disabled = !0, u.innerHTML = `${L.spinner}<span>更新中</span>`, l && (l.textContent = "");
        try {
          await r(), c(() => s(!0)), window.location.reload();
        } catch (b) {
          f = !1, u.disabled = !1, u.textContent = "更新", l && (l.textContent = (b == null ? void 0 : b.message) || String(b));
        }
      }
    });
  });
}
const Gr = "0.1.4", zr = "https://github.com/Lorenzzz-Elio/fate-glimmer", pn = {
  version: Gr,
  homePage: zr
}, st = "main";
function _e(e) {
  return typeof e != "string" ? "" : e.trim().replace(/^[vV]/, "").trim();
}
function Nt(e) {
  const n = _e(e).match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return n ? [
    parseInt(n[1] ?? "0", 10),
    parseInt(n[2] ?? "0", 10),
    parseInt(n[3] ?? "0", 10)
  ] : null;
}
function ot(e, t) {
  const n = Nt(e), r = Nt(t);
  if (!n || !r) return 0;
  for (let i = 0; i < 3; i++) {
    if (n[i] > r[i]) return 1;
    if (n[i] < r[i]) return -1;
  }
  return 0;
}
function Kr(e) {
  try {
    const t = new URL(e);
    if (t.hostname !== "github.com") return null;
    const n = t.pathname.split("/").filter(Boolean);
    return n.length < 2 ? null : { owner: n[0], repo: n[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}
function jt({ owner: e, repo: t, branch: n = st, filePath: r }) {
  return `https://raw.githubusercontent.com/${e}/${t}/${n}/${r}`;
}
function Xr(e, t = "fate-glimmer") {
  if (typeof e != "string" || !e) return t;
  const n = e.match(/\/third-party\/([^/?#]+)\//);
  return n != null && n[1] ? decodeURIComponent(n[1]) : t;
}
function Zr(e) {
  const n = String(e || "").trim().match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return n ? n[1] : "";
}
function Wr(e) {
  const t = String(e || "").split(/\r?\n/), n = [];
  let r = null;
  for (const i of t) {
    const s = i.match(/^##\s+(.+)\s*$/);
    if (s) {
      r && n.push(r), r = { version: Zr(s[1]), lines: [] };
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
function Jr(e, t, n) {
  const r = String(e || "").trim();
  if (!r) return { mode: "empty", text: "" };
  const i = Wr(r);
  if (!i.length)
    return { mode: "raw", text: r };
  const s = _e(t), o = _e(n), c = i.filter((l) => l.version ? ot(l.version, s) > 0 && (o ? ot(l.version, o) <= 0 : !0) : !1).map((l) => `## ${l.version}
${l.body}`.trim()).filter(Boolean).join(`

`).trim();
  if (c)
    return { mode: "delta", text: c };
  const u = i[0];
  return {
    mode: "latest",
    text: `## ${u.version}
${u.body}`.trim()
  };
}
const Ye = _e(pn.version), Qr = pn.homePage, ei = Xr(import.meta.url, "fate-glimmer");
let at = {
  status: "idle",
  localVersion: Ye,
  remoteVersion: "",
  changelogText: "",
  error: ""
}, Ae = null;
function Ee(e, t = {}) {
  return at = {
    status: e,
    localVersion: Ye,
    remoteVersion: "",
    changelogText: "",
    error: "",
    ...t
  }, at;
}
async function Bt(e, t = !1) {
  const n = await fetch(e, { cache: "no-store" });
  if (!n.ok) throw new Error(`HTTP ${n.status}`);
  return t ? n.json() : n.text();
}
function Ht() {
  return at;
}
function ti() {
  return Ae || (Ae = (async () => {
    Ee("checking");
    const e = Kr(Qr);
    if (!e) return Ee("error", { error: "未配置 GitHub 仓库地址" });
    try {
      const t = await Bt(
        jt({ ...e, branch: st, filePath: "manifest.json" }),
        !0
      ), n = _e(t == null ? void 0 : t.version);
      if (!n) throw new Error("远端版本号无效");
      if (ot(n, Ye) <= 0)
        return Ee("up-to-date", { remoteVersion: n });
      const r = await Bt(
        jt({ ...e, branch: st, filePath: "CHANGELOG.md" })
      ).catch(() => "");
      return Ee("update-available", {
        remoteVersion: n,
        changelogText: Jr(r, Ye, n).text
      });
    } catch (t) {
      return Ee("error", { error: (t == null ? void 0 : t.message) || String(t) });
    }
  })().finally(() => {
    Ae = null;
  }), Ae);
}
function ni(e) {
  return e.updateExtension(ei);
}
function me(e, t, n) {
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
function mn(e, t) {
  var D, H, C, V, q, h;
  const n = t.getSettings(), r = Ht(), i = n.inject.protocolTarget === ce.PRESET, s = i ? n.inject.protocolPresetDepth : n.inject.protocolChatDepth, o = !!((D = n.secondaryApi) != null && D.useForDigest);
  function a(p) {
    var B;
    const w = ((B = n.prompts) == null ? void 0 : B[p.key]) || "", S = w || p.defaultText, O = w.trim().length > 0;
    return `
      <div class="fg-prompt-item" data-prompt-key="${T(p.key)}">
        <div class="fg-card-row">
          <div class="fg-card-title-group">
            <span class="fg-setting-label">${T(p.label)}</span>
            ${O ? '<span class="fg-pill">已自定义</span>' : ""}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${T(p.key)}" aria-label="还原默认" title="还原默认">${L.reset}</button>
        </div>
        <textarea id="${T(p.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${T(p.key)}" rows="${p.rows}">${T(S)}</textarea>
      </div>
    `;
  }
  const c = ve.find((p) => p.key === te.EXTRACT_PROTOCOL), u = ve.find((p) => p.key === te.EXTRACT_STANDALONE), l = ve.filter(
    (p) => p.key !== te.EXTRACT_PROTOCOL && p.key !== te.EXTRACT_STANDALONE
  ), d = (c && u ? `
    <div class="fg-prompt-swap${o ? " is-secondary" : ""}" data-fg-prompt-swap>
      <div class="fg-prompt-slot is-protocol" data-fg-slot="protocol"${o ? ' aria-hidden="true" inert' : ""}>
        <div class="fg-prompt-slot-inner">${a(c)}</div>
      </div>
      <div class="fg-prompt-slot is-secondary" data-fg-slot="secondary"${o ? "" : ' aria-hidden="true" inert'}>
        <div class="fg-prompt-slot-inner">${a(u)}</div>
      </div>
    </div>
  ` : "") + l.map(a).join("");
  e.innerHTML = `
    <div class="fg-view-stack">
      <div class="fg-settings-grid">
        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">扩展</div>
            ${me("启用扩展", n.enabled, 'data-bind="enabled"')}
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
            ${me("保留最近 N 层", n.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${et("保留层数", n.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">副 API</div>
            ${me("摘要", !!((H = n.secondaryApi) != null && H.useForDigest), 'data-bind="secondaryApi.useForDigest"')}
            ${me("总结", !!((C = n.secondaryApi) != null && C.useForRollup), 'data-bind="secondaryApi.useForRollup"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>接口</span>
                <span class="fg-version-status" data-fg-api-summary title="${T(((V = n.secondaryApi) == null ? void 0 : V.model) || "")}">${T(((q = n.secondaryApi) == null ? void 0 : q.model) || "")}</span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="config-secondary-api"><span>配置</span></button>
            </div>
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">注入</div>
            ${me("角色记录", n.inject.characters, 'data-bind="inject.characters"')}
            ${me("当前状态", n.inject.state, 'data-bind="inject.state"')}
            <div class="fg-setting-row${o ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target${o ? " disabled" : ""}>
                  <option value="${ce.CHAT}"${i ? "" : " selected"}>聊天中</option>
                  <option value="${ce.PRESET}"${i ? " selected" : ""}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${L.chevron}</span>
              </div>
            </div>
            <div class="fg-setting-row${o ? " is-disabled" : ""}" data-protocol-row>
              <span class="fg-setting-label">格式深度</span>
              <input type="number" class="fg-input fg-input-num" data-protocol-depth value="${s}" min="0" max="10000"${o ? " disabled" : ""}>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">总结</div>
            ${me("自动总结", n.summary.autoEnabled, 'data-bind="summary.autoEnabled"')}
            ${et("触发条数", n.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === ne.DIGEST ? " is-active" : ""}" data-mode="${ne.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === ne.BODY ? " is-active" : ""}" data-mode="${ne.BODY}">通过正文</button>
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
  function b(p, w, S) {
    const O = w.split(".");
    let B = p;
    for (let A = 0; A < O.length - 1; A++)
      B = B[O[A]];
    B[O[O.length - 1]] = S;
  }
  const g = e.querySelector("[data-fg-prompt-swap]"), $ = e.querySelector('[data-fg-slot="protocol"]'), m = e.querySelector('[data-fg-slot="secondary"]'), y = e.querySelector("[data-protocol-target]"), v = e.querySelector("[data-protocol-depth]"), x = e.querySelector("[data-fg-api-summary]");
  function U(p) {
    e.querySelectorAll("[data-protocol-row]").forEach((w) => {
      w.classList.toggle("is-disabled", p);
    }), y && (y.disabled = p), v && (v.disabled = p), g == null || g.classList.toggle("is-secondary", p), $ && ($.toggleAttribute("aria-hidden", p), $.inert = p), m && (m.toggleAttribute("aria-hidden", !p), m.inert = !p);
  }
  e.querySelectorAll("[data-bind]").forEach((p) => {
    const w = p.getAttribute("data-bind"), S = p.type === "checkbox", O = p.type === "number";
    p.addEventListener("change", async () => {
      const B = S ? p.checked : O ? Number(p.value) : p.value.trim();
      if (t.updateSettings((R) => b(R, w, B)), w === "secondaryApi.useForDigest" && U(!!B), w === "enabled" && !B) {
        const R = t.extractRunner.isRunning() || t.summaryRunner.isRunning();
        t.extractRunner.cancelAll({ silent: !R }), t.summaryRunner.cancelAll({ silent: !R });
      }
      const A = w === "enabled" || w.startsWith("visibility."), P = w === "enabled";
      await t.reconcile({
        syncVisibility: A,
        rerenderBubbles: P,
        refreshUI: !1
      });
    });
  }), (h = e.querySelector('[data-action="config-secondary-api"]')) == null || h.addEventListener("click", async () => {
    const p = t.getSettings().secondaryApi || {}, w = await Vr({
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      model: p.model,
      onFetchModels: (O) => t.llmService.fetchModels(O)
    });
    if (!w) return;
    const S = t.updateSettings((O) => {
      O.secondaryApi.baseUrl = w.baseUrl, O.secondaryApi.apiKey = w.apiKey, O.secondaryApi.model = w.model;
    });
    x && (x.textContent = S.secondaryApi.model || "", x.title = S.secondaryApi.model || "");
  }), y == null || y.addEventListener("change", async () => {
    const p = y.value, w = t.updateSettings((S) => {
      S.inject.protocolTarget = p;
    });
    v && (v.value = String(
      w.inject.protocolTarget === ce.PRESET ? w.inject.protocolPresetDepth : w.inject.protocolChatDepth
    )), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  }), v == null || v.addEventListener("change", async () => {
    const p = Number(v.value), w = t.updateSettings((S) => {
      S.inject.protocolTarget === ce.PRESET ? S.inject.protocolPresetDepth = p : S.inject.protocolChatDepth = p;
    });
    v.value = String(
      w.inject.protocolTarget === ce.PRESET ? w.inject.protocolPresetDepth : w.inject.protocolChatDepth
    ), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  });
  const N = e.querySelectorAll("[data-source-mode] [data-mode]");
  N.forEach((p) => {
    p.addEventListener("click", () => {
      const w = p.getAttribute("data-mode");
      t.updateSettings((S) => {
        S.summary.sourceMode = w;
      }), N.forEach((S) => S.classList.toggle("is-active", S === p));
    });
  }), e.querySelectorAll("[data-prompt-input]").forEach((p) => {
    const w = p.getAttribute("data-prompt-input"), S = ve.find((O) => O.key === w);
    p.addEventListener("input", () => {
      const O = p.value;
      t.updateSettings((B) => {
        B.prompts[w] = S && O === S.defaultText ? "" : O;
      }), t.refreshTokensOnly();
    });
  }), e.querySelectorAll('[data-action="reset-prompt"]').forEach((p) => {
    p.addEventListener("click", async () => {
      const w = p.getAttribute("data-key");
      t.resetPrompt(w), await t.refreshTokensOnly(), mn(e, t);
    });
  });
  const j = e.querySelector('[data-action="check-update"]'), F = e.querySelector("[data-fg-update-status]"), M = {
    "up-to-date": () => "已是最新",
    "update-available": (p) => `发现 v${p.remoteVersion}`,
    error: (p) => p.error || "检查失败"
  };
  function k(p) {
    var O;
    if (!j) return;
    const w = p.status === "checking";
    if (j.disabled = w, j.innerHTML = w ? `${L.spinner}<span>检查中</span>` : `<span>${p.status === "update-available" ? "查看更新" : "检查更新"}</span>`, !F) return;
    const S = ((O = M[p.status]) == null ? void 0 : O.call(M, p)) || "";
    F.textContent = S, F.title = S;
  }
  function E(p) {
    Yr({
      localVersion: p.localVersion,
      remoteVersion: p.remoteVersion,
      changelogText: p.changelogText,
      onUpdate: () => ni(t.host)
    });
  }
  k(r), j == null || j.addEventListener("click", async () => {
    const p = Ht();
    if (p.status === "update-available") {
      E(p);
      return;
    }
    k({ ...p, status: "checking" });
    const w = await ti();
    j.isConnected && (k(w), w.status === "update-available" && E(w));
  });
}
function ri(e, t) {
  const n = Xt(e.birthday, t), r = n !== null ? `<span class="fg-pill">${n}岁</span>` : "", i = e.birthday ? `<span class="fg-meta">${T(e.birthday)}</span>` : "";
  return `
    <article class="fg-card fg-char-card" data-char-name="${T(e.name)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-card-title">${T(e.name)}</span>
          ${r}
          ${i}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-char" aria-label="编辑">${L.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-char" aria-label="删除">${L.trash}</button>
        </div>
      </div>
      ${e.appearance ? `<div class="fg-item-text">${T(e.appearance)}</div>` : ""}
    </article>
  `;
}
function ii(e, t) {
  const n = String(t || "").trim().toLowerCase();
  return n ? e.filter(
    (r) => [r.name, r.appearance, r.birthday].some(
      (i) => String(i || "").toLowerCase().includes(n)
    )
  ) : e;
}
function si(e, { onToggleRealm: t } = {}) {
  let n = "", r = [], i = null;
  function s() {
    n = "", i && (clearTimeout(i), i = null);
  }
  function o(l) {
    i && clearTimeout(i), i = setTimeout(() => {
      i = null, c(l);
    }, 80);
  }
  function a(l) {
    var b, g, $;
    l.innerHTML = `
      <div class="fg-view-stack" data-fg-characters-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="命运无新意" title="命运无新意">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${T(n)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="add-char" aria-label="新增角色" title="新增角色">${L.plus}</button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-characters-content></div>
      </div>
    `, (b = l.querySelector('[data-action="toggle-realm"]')) == null || b.addEventListener("click", () => {
      t == null || t();
    });
    const f = l.querySelector(".fg-search-input");
    let d = !1;
    f == null || f.addEventListener("compositionstart", () => {
      d = !0, i && (clearTimeout(i), i = null);
    }), f == null || f.addEventListener("compositionend", () => {
      d = !1, n = f.value, c(l);
    }), f == null || f.addEventListener("input", () => {
      d || (n = f.value, o(l));
    }), (g = l.querySelector('[data-action="add-char"]')) == null || g.addEventListener("click", async () => {
      const m = await Ut();
      m && (Rt(e.host, m), await e.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    }), ($ = l.querySelector("[data-fg-characters-content]")) == null || $.addEventListener("click", async (m) => {
      const y = m.target.closest("[data-action]");
      if (!y) return;
      const v = y.closest("[data-char-name]"), x = v == null ? void 0 : v.getAttribute("data-char-name");
      if (!x) return;
      const U = r.find((j) => j.name === x);
      if (!U) return;
      const N = y.getAttribute("data-action");
      if (N === "edit-char") {
        const j = await Ut({ initial: U });
        if (!j) return;
        Rt(e.host, j, x), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
      } else if (N === "del-char") {
        if (!await xe({
          title: "删除角色",
          message: `确认移除「${x}」？`
        })) return;
        kr(e.host, x), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
      }
    });
  }
  function c(l) {
    const f = l.querySelector("[data-fg-characters-content]");
    if (!f) return;
    const d = e.getState();
    r = d.characters || [];
    const b = ii(r, n), g = n.trim().length > 0, $ = b.length ? b.map((m) => ri(m, d.time)).join("") : g ? `
          <div class="fg-empty">
            ${L.empty}
            <span>无匹配角色</span>
          </div>
        ` : `
          <div class="fg-empty" aria-label="暂无角色">
            <span class="fg-sigil fg-sigil-avalon fg-empty-sigil" aria-hidden="true"></span>
          </div>
        `;
    f.innerHTML = `<div class="fg-char-grid">${$}</div>`;
  }
  function u(l, { animateRealmFrom: f = null } = {}) {
    l.querySelector("[data-fg-characters-view]") || a(l);
    const d = l.querySelector("[data-fg-realm-stage]");
    d && (f === "timeline" ? d.innerHTML = `<span class="fg-realm-glyph is-leaving">${L.apple}</span><span class="fg-realm-glyph is-entering">${L.fate}</span>` : d.children.length || (d.innerHTML = `<span class="fg-realm-glyph is-current">${L.fate}</span>`));
    const b = l.querySelector(".fg-search-input");
    b && document.activeElement !== b && b.value !== n && (b.value = n), c(l);
  }
  return { render: u, resetQuery: s };
}
function Se(e, t) {
  return String(e).padStart(t, "0");
}
function qt(e, t, n, r, i, s, o, a) {
  const c = n - e, u = r - t, l = Math.hypot(c, u), f = -u / l * a, d = c / l * a, b = [];
  for (let g = 0; g < i; g++) {
    const $ = g / (i - 1), m = e + c * $, y = t + u * $, v = g % 5 === 0, x = v ? o : s;
    b.push(
      `<line x1="${m.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(m + f * x).toFixed(1)}" y2="${(y + d * x).toFixed(1)}" stroke-width="${v ? "0.9" : "0.65"}"/>`
    );
  }
  return b.join("");
}
const oi = `<svg class="fg-time-geo" viewBox="0 0 323 298" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
    ${qt(113.5, 58.5, 75, 126, 26, 3.5, 6.2, 1)}
    ${qt(226.5, 189, 183.5, 264.5, 27, 3.5, 6.2, -1)}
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
function ai(e) {
  const t = Pe(e);
  if (!t)
    return `<span class="fg-time-text fg-time-plaster">${T(e || "未记录")}</span>`;
  const n = Se(t.year, 4), r = Se(t.month, 2), i = Se(t.day, 2), s = `${Se(t.hour, 2)}:${Se(t.minute, 2)}`;
  return `
    <span class="fg-time-compose">
      <span class="fg-time-year">${n}</span>
      <span class="fg-time-date-hero">
        <span class="fg-time-plaster">${r}</span><span class="fg-time-slash">/</span><span class="fg-time-plaster">${i}</span>
      </span>
      <span class="fg-time-clock-sub">${s}</span>
    </span>
  `;
}
function ci(e, t) {
  var i, s, o;
  const n = t.getState(), r = n.clues.length ? n.clues.map(
    (a) => `
        <article class="fg-card fg-clue-card" data-clue-name="${T(a.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${T(a.name)}</span>
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${L.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${L.trash}</button>
            </div>
          </div>
          ${a.detail ? `<div class="fg-clue-detail">${T(a.detail)}</div>` : ""}
          ${a.direction ? `<div class="fg-clue-dir">${T(a.direction)}</div>` : ""}
        </article>
      `
  ).join("") : `
      <div class="fg-empty">
        ${L.empty}
        <span>暂无伏笔</span>
      </div>
    `;
  e.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${oi}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${ai(n.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title"><span class="fg-accent-icon">${L.clue}</span><span class="fg-section-text">伏笔</span></div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${L.plus}</button>
      </div>

      <div class="fg-clue-grid">${r}</div>
    </div>
  `, (i = e.querySelector('[data-action="edit-time"]')) == null || i.addEventListener("click", async () => {
    const a = await fn({
      title: "编辑时间",
      value: n.time || "",
      rows: 2,
      placeholder: `${Le}（留空恢复自动记录）`
    });
    a !== null && (xr(t.host, a), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), (s = e.querySelector('[data-action="add-clue"]')) == null || s.addEventListener("click", async () => {
    const a = await Dt({ title: "新增伏笔" });
    a && (Ct(t.host, a), await t.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), (o = e.querySelector(".fg-clue-grid")) == null || o.addEventListener("click", async (a) => {
    var d;
    const c = a.target.closest("[data-action]");
    if (!c) return;
    const u = (d = c.closest("[data-clue-name]")) == null ? void 0 : d.getAttribute("data-clue-name");
    if (!u) return;
    const l = n.clues.find((b) => b.name === u);
    if (!l) return;
    const f = c.getAttribute("data-action");
    if (f === "edit-clue") {
      const b = await Dt({ title: "编辑伏笔", initial: l });
      if (!b) return;
      Ct(t.host, b, u), await t.reconcile({ syncVisibility: !1, refreshUI: !0 });
    } else if (f === "del-clue") {
      if (!await xe({
        title: "删除伏笔",
        message: `确认移除「${u}」？`
      })) return;
      wr(t.host, u), await t.reconcile({ syncVisibility: !1, refreshUI: !0 });
    }
  });
}
function gn(e, t, n) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${T(e)}" data-select-kind="${t}"${n ? " checked" : ""}>
      <span class="fg-check-box">${L.check}</span>
    </label>
  `;
}
function li(e, t) {
  return `
    <div class="fg-child-item" data-digest-uid="${T(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${T(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${t ? " disabled" : ""}>${L.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${L.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${L.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${T(e.mem)}</div>
    </div>
  `;
}
function ui(e, t, n) {
  const r = `r:${e.id}`, i = t.has(r), s = !e.collapsed || e.forceOpen, o = e.sourceMode === ne.BODY ? "正文" : "摘要";
  return `
    <article class="fg-card fg-rollup-card${s ? " is-open" : ""}${i ? " is-selected" : ""}" data-rollup-id="${T(e.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${gn(r, "rollup", i)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${s}"><span class="fg-chevron">${L.chevron}</span><span class="fg-card-title">第 ${T(e.floorRangeLabel)} 层</span></button>
          <span class="fg-pill">${e.digestCount} 条</span>
          <span class="fg-pill">${o}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${L.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${L.trash}</button>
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
            ${e.children.map((a) => li(a, n)).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}
function di(e, t, n) {
  const r = `d:${e.uid}`, i = t.has(r);
  return `
    <article class="fg-card fg-digest-card${i ? " is-selected" : ""}" data-digest-uid="${T(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${gn(r, "digest", i)}
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${T(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${n ? " disabled" : ""}>${L.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${L.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${L.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${T(e.mem)}</div>
    </article>
  `;
}
function fi(e, { onToggleRealm: t } = {}) {
  let n = "";
  const r = /* @__PURE__ */ new Set();
  let i = [], s = /* @__PURE__ */ new Set(), o = null;
  function a() {
    n = "", r.clear(), o && (clearTimeout(o), o = null);
  }
  function c(m) {
    o && clearTimeout(o), o = setTimeout(() => {
      o = null, g(m);
    }, 80);
  }
  function u(m) {
    return e.host.getChat().find((v) => Q(v) === m) || null;
  }
  function l(m, { busy: y, disabled: v, label: x, idleIcon: U }) {
    if (!m) return;
    m.disabled = v, m.setAttribute("aria-label", x), m.title = x;
    const N = y ? "busy" : "idle";
    m.dataset.iconState !== N && (m.dataset.iconState = N, m.innerHTML = y ? L.spinner : U);
  }
  function f(m) {
    var U, N, j;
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
        <div class="fg-view-stack" data-fg-memory-content>
          <div data-fg-batch-slot hidden></div>
          <div class="fg-list" data-fg-memory-list></div>
        </div>
      </div>
    `, (U = m.querySelector('[data-action="toggle-realm"]')) == null || U.addEventListener("click", () => {
      t == null || t();
    });
    const y = m.querySelector(".fg-search-input");
    let v = !1;
    y == null || y.addEventListener("compositionstart", () => {
      v = !0, o && (clearTimeout(o), o = null);
    }), y == null || y.addEventListener("compositionend", () => {
      v = !1, n = y.value, g(m);
    }), y == null || y.addEventListener("input", () => {
      v || (n = y.value, c(m));
    }), (N = m.querySelector('[data-action="backfill"]')) == null || N.addEventListener("click", async () => {
      const F = e.getSettings(), M = e.extractRunner.getMissingCount();
      if (M <= 0 || e.extractRunner.isRunning()) return;
      const k = await _t({
        title: "补全缺失摘要",
        unit: "层数",
        availableCount: M,
        defaultCount: F.summary.defaultManualBatch,
        confirmIcon: L.memory
      });
      if (!k) return;
      const E = e.extractRunner.backfillMissing(k.count);
      $(m), await E;
    }), (j = m.querySelector('[data-action="summarize"]')) == null || j.addEventListener("click", async () => {
      const F = e.getSettings(), M = e.summaryRunner.getAvailableCount();
      if (M <= 0) return;
      const k = await _t({
        availableCount: M,
        defaultCount: F.summary.defaultManualBatch
      });
      k && (e.updateSettings((E) => {
        E.summary.defaultManualBatch = k.count;
      }), await e.summaryRunner.run({
        count: k.count,
        mode: F.summary.sourceMode,
        trigger: "manual"
      }));
    });
    const x = m.querySelector("[data-fg-memory-content]");
    x == null || x.addEventListener("change", (F) => {
      var E;
      const M = F.target.closest("[data-select-key]");
      if (!M) return;
      const k = M.getAttribute("data-select-key");
      M.checked ? r.add(k) : r.delete(k), (E = M.closest(".fg-card")) == null || E.classList.toggle("is-selected", M.checked), d(m);
    }), x == null || x.addEventListener("click", async (F) => {
      const M = F.target.closest("[data-action]");
      if (!M) return;
      const k = M.getAttribute("data-action");
      if (k === "toggle-all") {
        r.size === s.size ? r.clear() : s.forEach((E) => r.add(E)), b(m);
        return;
      }
      if (k === "batch-delete") {
        if (!await xe({
          title: "批量删除",
          message: `确认删除选中的 ${r.size} 项？`
        })) return;
        const D = [];
        let H = !1;
        const C = (V) => e.host.getPromptMessageText(V);
        for (const V of r)
          if (V.startsWith("r:"))
            D.push(V.slice(2));
          else if (V.startsWith("d:")) {
            const q = u(V.slice(2));
            q && St(q, _, C) && (H = !0);
          }
        D.length > 0 && Ur(e.host, D), r.clear(), H && await e.host.saveChat(), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        return;
      }
      if (k === "toggle-rollup" || k === "edit-rollup" || k === "del-rollup") {
        const E = M.closest("[data-rollup-id]"), D = E == null ? void 0 : E.getAttribute("data-rollup-id"), H = D ? i.find((C) => C.id === D) : null;
        if (!H) return;
        if (k === "toggle-rollup") {
          const C = _r(e.host, D);
          if (C === null) return;
          const V = !C;
          E.classList.toggle("is-open", V), M.setAttribute("aria-expanded", String(V)), await e.reconcile({ syncVisibility: !1, refreshUI: !1 });
        } else if (k === "edit-rollup") {
          const C = await fn({
            title: `编辑第 ${H.floorRangeLabel} 层总结`,
            value: H.text,
            rows: 8
          });
          if (C === null) return;
          Or(e.host, D, C), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await xe({
            title: "删除总结",
            message: `删除后将恢复第 ${H.floorRangeLabel} 层的摘要列表。`
          })) return;
          Dr(e.host, D), r.delete(`r:${D}`), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        }
        return;
      }
      if (k === "regen-digest" || k === "edit-digest" || k === "del-digest") {
        const E = M.closest("[data-digest-uid]"), D = E == null ? void 0 : E.getAttribute("data-digest-uid"), H = D ? u(D) : null;
        if (!H) return;
        if (k === "regen-digest") {
          if (!await xe({
            title: "重新生成",
            message: "确认重新生成该楼层摘要？将覆盖当前摘要。",
            confirmText: "生成"
          })) return;
          e.extractRunner.regenerate(D) && $(m);
        } else if (k === "edit-digest") {
          const C = ue(H, G), V = await Fr({
            title: "编辑摘要",
            time: (C == null ? void 0 : C.time) || "",
            mem: (C == null ? void 0 : C.mem) || ""
          });
          if (!V) return;
          $r(H, V.mem, V.time, _, (q) => e.host.getPromptMessageText(q)), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await xe({
            title: "删除摘要",
            message: "确认删除该楼层摘要？"
          })) return;
          St(H, _, (V) => e.host.getPromptMessageText(V)), r.delete(`d:${D}`), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        }
      }
    });
  }
  function d(m) {
    const y = m.querySelector("[data-fg-batch-slot]");
    if (!y) return;
    if (r.size === 0) {
      y.hidden = !0, y.innerHTML = "";
      return;
    }
    const v = s.size > 0 && r.size === s.size;
    y.hidden = !1, y.innerHTML = `
      <div class="fg-batch-bar">
        <span class="fg-meta">已选 ${r.size} 项</span>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="${v ? "取消全选" : "全选"}" title="${v ? "取消全选" : "全选"}">${v ? L.deselectAll : L.selectAll}</button>
          <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${L.trash}</button>
        </div>
      </div>
    `;
  }
  function b(m) {
    const y = m.querySelector("[data-fg-memory-list]");
    y && y.querySelectorAll("[data-select-key]").forEach((v) => {
      var U;
      const x = r.has(v.getAttribute("data-select-key"));
      v.checked !== x && (v.checked = x), (U = v.closest(".fg-card")) == null || U.classList.toggle("is-selected", x);
    }), d(m);
  }
  function g(m) {
    const y = m.querySelector("[data-fg-memory-list]");
    if (!y) return;
    const v = e.host.getChat();
    i = Ve(e.host);
    const x = Lr(v, i, n), U = e.extractRunner.isRunning(), N = /* @__PURE__ */ new Set();
    for (const F of x)
      N.add(F.kind === "rollup" ? `r:${F.id}` : `d:${F.uid}`);
    s = N;
    for (const F of Array.from(r))
      N.has(F) || r.delete(F);
    const j = x.length ? x.map((F) => F.kind === "rollup" ? ui(F, r, U) : di(F, r, U)).join("") : n.trim() ? `
        <div class="fg-empty">
          ${L.empty}
          <span>无匹配记录</span>
        </div>
      ` : `
        <div class="fg-empty" aria-label="暂无摘要">
          <span class="fg-sigil fg-sigil-fate fg-empty-sigil" aria-hidden="true"></span>
        </div>
      `;
    y.innerHTML = j, d(m);
  }
  function $(m, { animateRealmFrom: y = null } = {}) {
    m.querySelector("[data-fg-memory-view]") || f(m);
    const v = m.querySelector("[data-fg-realm-stage]");
    v && (y === "characters" ? v.innerHTML = `<span class="fg-realm-glyph is-leaving">${L.fate}</span><span class="fg-realm-glyph is-entering">${L.apple}</span>` : v.children.length || (v.innerHTML = `<span class="fg-realm-glyph is-current">${L.apple}</span>`));
    const x = m.querySelector(".fg-search-input");
    x && document.activeElement !== x && x.value !== n && (x.value = n);
    const U = e.summaryRunner.getAvailableCount(), N = e.summaryRunner.isRunning(), j = e.extractRunner.getMissingCount(), F = e.extractRunner.isRunning();
    l(m.querySelector('[data-action="backfill"]'), {
      busy: F,
      disabled: j === 0 || F,
      label: `补全缺失摘要（${j}）`,
      idleIcon: L.memory
    }), l(m.querySelector('[data-action="summarize"]'), {
      busy: N,
      disabled: U === 0 || N,
      label: "总结",
      idleIcon: L.sparkle
    }), g(m);
  }
  return { render: $, resetSelection: a };
}
const pi = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], we = 560, Y = 280, J = 280;
function yn(e, t) {
  return [
    `<defs><g id="${e}">${t}</g></defs>`,
    `<use href="#${e}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${e}" class="fg-carve-groove"/>`,
    `<use href="#${e}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`
  ].join("");
}
function hn(e, t, n, r, i, s, o, a, c) {
  const u = n - r;
  return `<path d="${[
    `M${e - i} ${n}`,
    `C${e - i * 1.25} ${n - r * 0.4}, ${e + s * i * 1.55} ${n - r * 0.62}, ${e + s * i * 0.32} ${u}`,
    `C${e + s * i * 0.75} ${n - r * 0.54}, ${e + i * 0.52} ${n - r * 0.27}, ${e + i} ${n}`,
    "Z"
  ].join(" ")}" fill="currentColor" fill-opacity="${a}" stroke-width="${c}" transform="rotate(${o} ${e} ${t})"/>`;
}
const ge = {
  solarEye: '<path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" stroke-width="1.05"/><circle r="3.2" fill="currentColor" stroke="none"/><line x1="0" y1="-11" x2="0" y2="-6.5" stroke-width="0.85"/><line x1="0" y1="6.5" x2="0" y2="11" stroke-width="0.85"/>',
  crescent: '<path d="M3 -9 A9 9 0 1 0 3 9 A6.8 6.8 0 1 1 3 -9 Z" fill="currentColor" fill-opacity="0.32" stroke-width="0.95"/><path d="M8 -3 L9.5 0 L8 3 L6.5 0 Z" fill="currentColor" stroke="none"/>',
  triangle: '<polygon points="0,-10 9,7 -9,7" stroke-width="1"/><line x1="-11" y1="-1" x2="11" y2="-1" stroke-width="0.9"/><circle cx="0" cy="2" r="1.6" fill="currentColor" stroke="none"/>',
  planetary: '<circle cx="0" cy="-4" r="5" stroke-width="1"/><line x1="0" y1="1" x2="0" y2="11" stroke-width="1"/><line x1="-5.5" y1="6.5" x2="5.5" y2="6.5" stroke-width="0.95"/><path d="M-6 -10 Q0 -6 6 -10" stroke-width="0.85"/>',
  eclipse: '<circle r="7.5" stroke-width="0.95"/><circle cx="3" cy="0" r="4.5" stroke-width="0.8"/><line x1="0" y1="-12" x2="0" y2="12" stroke-width="0.85"/>',
  diamondStar: '<path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.8"/>',
  dottedNode: '<circle r="2.2" fill="currentColor" stroke="none"/><circle r="6" stroke-width="0.7" stroke-dasharray="2 3"/>'
};
function mt(e, t, n, r, i = 10, s = "0.32") {
  const o = [`<circle cx="${e}" cy="${t}" r="${n}" stroke-width="1.1"/>`], a = r - n, c = t - n + 0.6;
  for (let u = 0; u < i; u++) {
    const l = u % 2 === 0, f = l ? a : a * 0.68, d = l ? n * 0.42 : n * 0.3;
    o.push(hn(e, t, c, f, d, l ? 1 : -1, u * 360 / i, s, "0.9"));
  }
  return o.join("");
}
function mi() {
  const e = [];
  for (let n = 0; n < 24; n++) {
    const r = n % 2 === 0, i = n % 6 === 0, s = i ? 44 : r ? 33 : 19, o = i ? 11.5 : r ? 8.5 : 5.5;
    e.push(
      hn(Y, J, J - 185, s, o, r ? 1 : -1, n * 15, r ? "0.26" : "0.18", i ? "1.1" : "0.85")
    );
  }
  e.push(
    '<path d="M 74 344 A 216 216 0 0 1 258 65" stroke-width="0.85" stroke-dasharray="14 6 3 6" opacity="0.72"/>',
    '<path d="M 52 296 A 229 229 0 0 1 214 60" stroke-width="0.6" opacity="0.48"/>'
  );
  const t = [
    { deg: 318, r: 228, svg: ge.solarEye },
    { deg: 288, r: 224, svg: ge.crescent },
    { deg: 342, r: 226, svg: ge.triangle },
    { deg: 262, r: 220, svg: ge.planetary },
    { deg: 14, r: 226, svg: ge.eclipse },
    { deg: 302, r: 238, svg: ge.diamondStar },
    { deg: 330, r: 210, svg: ge.dottedNode }
  ];
  for (const n of t) {
    const r = (n.deg - 90) * Math.PI / 180, i = (Y + Math.cos(r) * n.r).toFixed(1), s = (J + Math.sin(r) * n.r).toFixed(1);
    e.push(`<g transform="translate(${i} ${s}) rotate(${n.deg})">${n.svg}</g>`);
  }
  return e.join("");
}
function gi() {
  const e = [];
  for (let s = 0; s < 60; s++) {
    const o = s * 6, a = s % 15 === 0, c = s % 5 === 0;
    a ? e.push(
      `<path d="M${Y} 99 L${Y + 3.2} 108 L${Y} 115 L${Y - 3.2} 108 Z" fill="currentColor" stroke="none" transform="rotate(${o} ${Y} ${J})"/>`
    ) : c ? e.push(
      `<line x1="${Y}" y1="101" x2="${Y}" y2="112" stroke-width="1.35" transform="rotate(${o} ${Y} ${J})"/>`
    ) : e.push(
      `<line x1="${Y}" y1="102.5" x2="${Y}" y2="107.5" stroke-width="0.7" opacity="0.55" transform="rotate(${o} ${Y} ${J})"/>`
    );
  }
  const t = [0, 45, 90, 135].map((s) => `<line x1="${Y}" y1="166" x2="${Y}" y2="394" stroke-width="0.55" opacity="${s % 90 === 0 ? "0.35" : "0.2"}" transform="rotate(${s} ${Y} ${J})"/>`).join(""), n = pi.map(
    (s, o) => `<text x="${Y}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${o * 30} ${Y} ${J})">${s}</text>`
  ).join(""), r = Array.from({ length: 12 }, (s, o) => {
    const a = o * 30 + 15;
    return `<circle cx="${Y}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${a} ${Y} ${J})"/>`;
  }).join(""), i = [
    mi(),
    `<circle cx="${Y}" cy="${J}" r="186" stroke-width="1.5"/>`,
    `<circle cx="${Y}" cy="${J}" r="179" stroke-width="0.7" opacity="0.6"/>`,
    `<circle cx="${Y}" cy="${J}" r="174" stroke-width="0.95" opacity="0.82"/>`,
    `<circle cx="${Y}" cy="${J}" r="122" stroke-width="1.15" opacity="0.85"/>`,
    `<circle cx="${Y}" cy="${J}" r="115" stroke-width="0.65" stroke-dasharray="2 5.5" opacity="0.62"/>`,
    `<circle cx="${Y}" cy="${J}" r="82" stroke-width="0.65" opacity="0.4"/>`,
    t,
    e.join(""),
    n,
    r
  ].join("");
  return [
    `<svg class="fg-clock-layer fg-clock-dial" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    yn("fg-clock-dial-def", i),
    "</svg>"
  ].join("");
}
function Ft(e, t) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${e}" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t}</svg>`,
    "</div>"
  ].join("");
}
const yi = [
  '<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>',
  '<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>',
  mt(Y, 168, 7.5, 22, 8, "0.32"),
  `<circle cx="${Y}" cy="338" r="5" stroke-width="1.1"/>`
].join(""), hi = [
  '<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>',
  mt(Y, 134, 6.2, 20, 10, "0.3"),
  '<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>',
  '<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>'
].join(""), bi = [
  mt(Y, J, 8.5, 19, 8, "0.26"),
  `<circle cx="${Y}" cy="${J}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${Y}" cy="${J}" r="2.2" fill="currentColor" stroke="none"/>`
].join(""), vi = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  gi(),
  Ft("fg-clock-hour", yi),
  Ft("fg-clock-minute", hi),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" aria-hidden="true">${yn("fg-clock-pivot-def", bi)}</svg>`,
  "</div>"
].join(""), Re = [
  { id: "state", num: "I", label: "状态", title: Be, sub: "FATE · GLIMMER", icon: L.state },
  { id: "memory", num: "II", label: "记忆", title: "命运无新意", sub: "NIHIL NOVI SUB SOLE", icon: L.memory },
  { id: "settings", num: "III", label: "设置", title: "在故事之外", sub: "BEYOND THE TALE", icon: L.settings }
], $i = 1400;
function Vt(e) {
  return Re.find((t) => t.id === e) || Re[0];
}
function xi(e, t) {
  const n = document.createElement(t ? "h2" : "div");
  n.className = `fg-title-layer${t ? " is-current" : " is-leaving"}`, t || n.setAttribute("aria-hidden", "true");
  const r = T(e);
  return n.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${r}</span></span><span class="fg-title-reflect" aria-hidden="true">${r}</span>`, n;
}
function Yt(e, t, n) {
  const r = document.createElement("span");
  return r.className = `${e}${n ? " is-current" : " is-leaving"}`, r.setAttribute("aria-hidden", "true"), r.textContent = t, r;
}
function tt(e, t, n, r, i) {
  if (!e) return;
  if (!i || n === null) {
    e.replaceChildren(t(r, !0));
    return;
  }
  const s = t(r, !0);
  s.classList.add("is-entering"), e.replaceChildren(t(n, !1), s);
}
function wi(e) {
  let t = "memory", n = "timeline", r = null, i = !1, s = null, o = null, a = null, c = null, u = null, l = null, f = null, d = null, b = null, g = null, $ = null, m = null, y = null, v = null;
  function x() {
    const A = n;
    n = A === "characters" ? "timeline" : "characters", r = A, k("memory", !0), D(!0);
  }
  const U = fi(e, { onToggleRealm: x }), N = si(e, { onToggleRealm: x });
  function j(A) {
    return A === "memory" && n === "characters" ? { title: "多苹果之地", sub: "PARADISUS IN EREMO" } : Vt(A);
  }
  function F() {
    y && clearTimeout(y), y = setTimeout(() => {
      o == null || o.querySelectorAll(".is-leaving").forEach((A) => A.remove()), o == null || o.querySelectorAll(".is-entering").forEach((A) => A.classList.remove("is-entering")), a == null || a.classList.remove("is-rippling"), y = null;
    }, $i);
  }
  function M(A = !1) {
    if (!g) return;
    const P = Math.max(0, Re.findIndex((z) => z.id === t)), R = Re[P];
    g.style.transform = `translateX(${P * 100}%)`, o == null || o.querySelectorAll(".fg-tab").forEach((z) => {
      const X = z.getAttribute("data-tab") === t;
      z.classList.toggle("is-active", X), z.setAttribute("aria-selected", String(X));
    });
    const I = $ == null ? void 0 : $.querySelector(".fg-tab-indicator-num.is-current");
    tt(
      $,
      (z, X) => Yt("fg-tab-indicator-num", z, X),
      I ? I.textContent || "" : null,
      R.num,
      A
    );
  }
  function k(A, P) {
    var X;
    if (!c || !u) return;
    const R = j(A), I = c.querySelector(".fg-title-layer.is-current"), z = u.querySelector(".fg-masthead-sub.is-current");
    if (c.style.setProperty("--fg-title-chars", String(Array.from(R.title).length)), tt(
      c,
      xi,
      I ? ((X = I.querySelector(".fg-title-main")) == null ? void 0 : X.textContent) || "" : null,
      R.title,
      P
    ), tt(
      u,
      (ee, Z) => Yt("fg-masthead-sub", ee, Z),
      z ? z.textContent || "" : null,
      R.sub,
      P
    ), !P || !I) {
      a == null || a.classList.remove("is-rippling");
      return;
    }
    a && (a.classList.remove("is-rippling"), a.offsetWidth, a.classList.add("is-rippling")), F();
  }
  function E() {
    if (!l) return;
    const A = l.querySelectorAll(".fg-card, .fg-group-card, .fg-empty"), P = Math.min(A.length, 12);
    let R = !1;
    for (let I = 0; I < P; I++) {
      const z = A[I];
      z.classList.contains("fg-stagger") && (z.classList.remove("fg-stagger"), R = !0), z.style.setProperty("--fg-i", String(Math.min(I, 10)));
    }
    R && l.offsetWidth;
    for (let I = 0; I < P; I++)
      A[I].classList.add("fg-stagger");
  }
  function D(A = !1) {
    if (!l) return;
    const P = r;
    r = null, A && (l.classList.remove("is-entered"), l.offsetWidth), t === "state" ? ci(l, e) : t === "memory" ? n === "characters" ? N.render(l, { animateRealmFrom: P }) : U.render(l, { animateRealmFrom: P }) : mn(l, e), A ? (E(), requestAnimationFrame(() => l.classList.add("is-entered"))) : l.classList.add("is-entered");
  }
  function H(A) {
    if (!f || !A) return;
    const P = Number(A.total) || 0, R = Number(A.state) || 0, I = Number(A.memory) || 0;
    f.innerHTML = `总计 <strong>${P}</strong> tok`, d && (d.textContent = `记忆 ${I} · 状态 ${R}`);
  }
  function C(A) {
    if (!b) return;
    const P = (A == null ? void 0 : A.type) || "idle", R = (A == null ? void 0 : A.text) || "";
    b.className = `fg-status-bar${P !== "idle" && R ? ` is-visible is-${P}` : ""}`, b.innerHTML = R ? `${P === "busy" ? L.spinner : ""}<span>${T(R)}</span>` : "";
  }
  function V() {
    var P;
    if (s) return;
    const A = Vt(t);
    s = document.createElement("div"), s.className = "fg-overlay", s.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${T(Be)}">
        ${vi}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${L.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${Re.map(
      (R) => `
              <button type="button" class="fg-tab" role="tab" data-tab="${R.id}"><span class="fg-btn-icon">${R.icon}</span><span class="fg-btn-label">${R.label}</span></button>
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
    `, document.body.appendChild(s), o = s.querySelector(".fg-panel"), a = s.querySelector("[data-fg-masthead]"), c = s.querySelector("[data-fg-title-stage]"), u = s.querySelector("[data-fg-sub-stage]"), l = s.querySelector("[data-fg-body]"), f = s.querySelector("[data-fg-tokens]"), d = s.querySelector("[data-fg-token-breakdown]"), b = s.querySelector("[data-fg-status]"), g = s.querySelector("[data-fg-indicator]"), $ = s.querySelector("[data-fg-indicator-num]"), s.addEventListener("click", (R) => {
      R.target === s && h();
    }), (P = s.querySelector("[data-fg-close]")) == null || P.addEventListener("click", h), s.querySelectorAll(".fg-tab").forEach((R) => {
      R.addEventListener("click", () => {
        const I = R.getAttribute("data-tab");
        if (I) {
          if (I === t) {
            I === "memory" && n === "characters" && x();
            return;
          }
          t = I, M(!0), k(I, !0), D(!0);
        }
      });
    }), document.addEventListener("keydown", (R) => {
      R.key === "Escape" && i && !document.querySelector(".fg-dialog-backdrop") && h();
    }), M(), k(A.id, !1), H(e.getTokenStats()), C(e.getStatus());
  }
  function q() {
    V(), un(s), i = !0, v == null || v(), v = dn(s), D(!0), H(e.getTokenStats()), C(e.getStatus()), requestAnimationFrame(() => s.classList.add("is-open"));
  }
  function h() {
    !s || !i || (i = !1, v == null || v(), v = null, s.classList.remove("is-open"));
  }
  function p() {
    i ? h() : q();
  }
  function w() {
    const A = document.getElementById("extensionsMenu");
    if (!A) return !1;
    if (document.getElementById("fg-extensions-menu-btn")) return !0;
    const P = document.createElement("div");
    P.id = "fg-extensions-menu-btn", P.className = "fg-menu-entry", P.setAttribute("role", "button"), P.setAttribute("tabindex", "0"), P.innerHTML = `<span class="fg-menu-icon">${L.glimmer}</span><span class="fg-menu-text">${T(Be)}</span>`;
    const R = () => {
      A.style.display = "none", p();
    };
    return P.addEventListener("click", R), P.addEventListener("keydown", (I) => {
      (I.key === "Enter" || I.key === " ") && (I.preventDefault(), R());
    }), A.appendChild(P), !0;
  }
  function S() {
    w() || (m = new MutationObserver(() => {
      w() && m && (m.disconnect(), m = null);
    }), m.observe(document.body, { childList: !0, subtree: !0 }));
  }
  function O() {
    i && D(!1);
  }
  function B() {
    !i || t !== "memory" || !l || n !== "timeline" || U.render(l);
  }
  return {
    mount: S,
    open: q,
    close: h,
    refresh: O,
    refreshMemory: B,
    updateTokens: H,
    updateStatus: C,
    resetSelection: () => {
      U.resetSelection(), N.resetQuery();
    }
  };
}
function ki({ host: e }) {
  const t = Ln((h) => e.countTokens(h)), n = Rn({ host: e });
  let r = $e(e), i = { type: "idle", text: "" }, s = { state: 0, memory: 0, total: 0 }, o = null, a = null, c = null, u = null, l = null, f = 0, d = 0, b = !1, g = null;
  function $(h = {}) {
    const p = re(e);
    return it(e.getChat(), (p == null ? void 0 : p.manualState) || null, G, h);
  }
  function m(h) {
    var p;
    l && (clearTimeout(l), l = null), i = h || { type: "idle", text: "" }, g == null || g.updateStatus(i), i.type !== "idle" && i.text && ((p = e.notify) == null || p.call(e, i.type, i.text, Be)), i.type !== "idle" && i.type !== "busy" && (l = setTimeout(() => {
      i = { type: "idle", text: "" }, g == null || g.updateStatus(i);
    }, 4500));
  }
  async function y() {
    r = $e(e);
    const h = e.getChat(), p = Ve(e), w = { excludeTail: f }, S = $(w), O = Rr(h, p, r, w), { characters: B, memory: A, state: P, text: R } = Zn(
      r,
      S,
      O
    ), I = Mt(r), { protocolTarget: z, protocolChatDepth: X } = r.inject;
    R ? e.setPrompt(Ue.CONTEXT, R, $t, Tn, xt) : e.clearPrompt(Ue.CONTEXT), I && z === ce.CHAT ? e.setPrompt(Ue.PROTOCOL, I, $t, X, xt) : e.clearPrompt(Ue.PROTOCOL);
    const ee = await t.measureSections({
      characters: B,
      memory: A,
      state: P,
      protocol: I
    });
    s = {
      memory: ee.characters + ee.memory + ee.protocol,
      state: ee.state,
      total: ee.total
    }, g == null || g.updateTokens(s);
  }
  async function v() {
    const h = re(e);
    if (!h) return;
    const p = e.getChat(), w = Hr(
      p,
      h.rollups,
      r,
      h.hiddenByPluginUids,
      { excludeTail: f }
    ), S = h.hiddenByPluginUids.join(","), O = w.nextPluginHiddenUids.join(",");
    h.hiddenByPluginUids = w.nextPluginHiddenUids;
    let B = S !== O;
    for (const [A, P] of w.hideRanges)
      await e.hideRange(A, P, !1), B = !0;
    for (const [A, P] of w.unhideRanges)
      await e.hideRange(A, P, !0), B = !0;
    B && e.saveMetadata();
  }
  function x(h) {
    const p = Array.isArray(h == null ? void 0 : h.messageIds) ? h.messageIds.filter(Number.isInteger) : [];
    return Number.isInteger(h == null ? void 0 : h.messageId) && p.push(h.messageId), p;
  }
  function U(h, p) {
    const w = !!(h != null && h.syncAll || p.syncAll);
    return {
      syncAll: w,
      ensureUids: !!(h != null && h.ensureUids || p.ensureUids),
      messageId: null,
      messageIds: w ? [] : Array.from(/* @__PURE__ */ new Set([...x(h), ...x(p)])),
      extractMessageId: p.extractMessageId ?? (h == null ? void 0 : h.extractMessageId) ?? null,
      syncVisibility: !!(h != null && h.syncVisibility || p.syncVisibility),
      rerenderBubbles: !!(h != null && h.rerenderBubbles || p.rerenderBubbles),
      checkAuto: !!(h != null && h.checkAuto || p.checkAuto),
      checkExtract: !!(h != null && h.checkExtract || p.checkExtract),
      persistChat: !!(h != null && h.persistChat || p.persistChat),
      refreshUI: !!(h != null && h.refreshUI || p.refreshUI)
    };
  }
  async function N(h) {
    var w, S;
    let p = h;
    for (; p; ) {
      const O = d;
      r = $e(e);
      const B = e.getChat();
      let A = !1;
      const P = (I) => e.getPromptMessageText(I);
      if (p.syncAll)
        A = vr(B, _, P);
      else {
        p.ensureUids && (A = rn(B));
        for (const I of x(p))
          B[I] && sn(B[I], _, P) && (A = !0);
      }
      if (Pr(e), p.syncVisibility && (await v(), O !== d)) {
        p = a, a = null;
        continue;
      }
      if (p.rerenderBubbles) {
        b = !0;
        try {
          e.rerenderAiMessages();
        } finally {
          b = !1;
        }
      }
      if (await y(), O !== d) {
        p = a, a = null;
        continue;
      }
      if (A && p.persistChat && (await e.saveChat(), O !== d)) {
        p = a, a = null;
        continue;
      }
      if (p.refreshUI && (g == null || g.refresh()), a) {
        p = a, a = null;
        continue;
      }
      let R = !1;
      if (p.checkExtract && f === 0 && r.enabled && ((w = r.secondaryApi) != null && w.useForDigest) && Number.isInteger(p.extractMessageId)) {
        const I = B[p.extractMessageId], z = I && !I.is_user ? Q(I) : "";
        z && (R = D.enqueue(z, { force: !1 }));
      }
      p.checkAuto && ((S = r.secondaryApi) != null && S.useForDigest && (R || D.isRunning()) || E.maybeAutoRun()), p = null;
    }
  }
  function j(h = {}) {
    const p = {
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
    return o ? (a = U(a, p), o) : (o = N(p).finally(() => {
      o = null;
    }), o);
  }
  function F() {
    u && (clearTimeout(u), u = null), c = null;
  }
  function M(h = {}, p = 30) {
    c = U(c, h), !u && (u = setTimeout(() => {
      u = null;
      const w = c;
      c = null, w && j(w);
    }, p));
  }
  const k = () => j({
    syncAll: !1,
    syncVisibility: !0,
    checkAuto: !1,
    refreshUI: !0
  }), E = Nr({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onStateChange: () => g == null ? void 0 : g.refreshMemory(),
    onAfterChange: k
  }), D = Ar({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: m,
    onAfterFloor: k,
    onQueueDrained: ({ wroteAny: h }) => {
      var p;
      g == null || g.refresh(), h && ((p = r.secondaryApi) != null && p.useForDigest) && E.maybeAutoRun();
    }
  }), H = {
    host: e,
    llmService: n,
    getSettings: () => r,
    updateSettings(h) {
      return r = er(e, h), r;
    },
    resetPrompt(h) {
      return r = tr(e, h), r;
    },
    getState: $,
    getTokenStats: () => s,
    getStatus: () => i,
    summaryRunner: E,
    extractRunner: D,
    reconcile: j,
    refreshTokensOnly: y,
    saveChatAndReconcile: async (h = {}) => {
      await e.saveChat(), await j(h);
    }
  };
  g = wi(H), g.mount();
  const C = e.eventTypes;
  e.on(C.CHAT_CHANGED, () => {
    d += 1, a = null, f = 0, F(), E.cancelAll(), D.cancelAll(), g == null || g.resetSelection(), M({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 50);
  }), e.on(C.CHAT_COMPLETION_PROMPT_READY, (h) => {
    if (n.isMainCallActive() || (r = $e(e), r.inject.protocolTarget !== ce.PRESET)) return;
    const p = Mt(r);
    p && Gn(h == null ? void 0 : h.chat, p, r.inject.protocolPresetDepth);
  }), e.on(C.GENERATION_AFTER_COMMANDS, (h, p, w) => {
    var O;
    if (w || h !== "swipe") return;
    const S = e.getChat();
    if (!(!S.length || (O = S[S.length - 1]) != null && O.is_user))
      return f = 1, F(), j({
        syncAll: !1,
        syncVisibility: !0,
        refreshUI: !1
      });
  });
  const V = () => {
    f !== 0 && (f = 0, M({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !0
    }, 30));
  };
  e.on(C.GENERATION_ENDED, V), e.on(C.GENERATION_STOPPED, V);
  function q(h, p = {}, w = 30) {
    const S = typeof h == "number" || typeof h == "string" && h.trim() !== "" ? Number(h) : NaN, O = Number.isInteger(S) && S >= 0;
    M({
      syncAll: !O,
      messageId: O ? S : null,
      syncVisibility: !0,
      refreshUI: !0,
      ...p,
      ...p.checkExtract ? { extractMessageId: O ? S : null } : {}
    }, w);
  }
  return e.on(C.MESSAGE_RECEIVED, (h) => {
    f = 0, q(h, { checkExtract: !0, checkAuto: !0, persistChat: !0 }, 40);
  }), e.on(C.MESSAGE_SENT, () => {
    M({ ensureUids: !0, syncVisibility: !0, refreshUI: !0 }, 40);
  }), e.on(C.MESSAGE_SWIPED, (h) => {
    q(h, { checkExtract: !0, persistChat: !0 });
  }), e.on(C.MESSAGE_SWIPE_DELETED, (h) => {
    q(h == null ? void 0 : h.messageId, { persistChat: !0 });
  }), e.on(C.MESSAGE_EDITED, (h) => {
    q(h, { persistChat: !0 });
  }), e.on(C.MESSAGE_DELETED, () => (f = 0, E.cancelAll(), D.cancelAll(), F(), j({ syncAll: !0, syncVisibility: !0, refreshUI: !0 }))), e.on(C.CHARACTER_MESSAGE_RENDERED, (h) => {
    b || q(h, {}, 80);
  }), e.on(C.USER_MESSAGE_RENDERED, () => {
    M({ syncAll: !1, syncVisibility: !0, refreshUI: !1 }, 80);
  }), e.installPromptTagFilter({
    tagName: _,
    shouldStrip: () => !!r.enabled
  }), e.installTagFilter({
    tagName: _,
    shouldHide: () => !!r.enabled
  }), j({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }), H;
}
const Gt = Symbol.for("fateGlimmer.preparePromptPatched");
function Ti() {
  var e, t;
  return globalThis.DOMPurify || ((t = (e = globalThis.SillyTavern) == null ? void 0 : e.libs) == null ? void 0 : t.DOMPurify) || null;
}
function Mi(e, t) {
  if (e.tagName !== "P" || e.children.length !== 1 || e.children[0].tagName !== t) return !1;
  for (const n of e.childNodes)
    if (n.nodeType === 3 && n.data.trim()) return !1;
  return !0;
}
function Ai(e) {
  if (e.nextSibling) return;
  let t = e.previousSibling;
  for (; t && t.nodeType === 3 && !t.data.trim(); )
    t = t.previousSibling;
  t && t.nodeName === "BR" && t.remove();
}
function Ei(e) {
  return !e || e.role !== "assistant" || !e.name ? !1 : typeof e.identifier == "string" ? e.identifier.startsWith("chatHistory-") : !e.system_prompt && !e.marker;
}
function Si() {
  let e = !1, t = !1;
  function n() {
    return kn();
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
    async hideRange(r, i, s) {
      await $n(r, i, s);
    },
    setPrompt(r, i, s, o, a) {
      var c, u;
      (u = (c = n()).setExtensionPrompt) == null || u.call(c, r, i, s, o, !1, a);
    },
    clearPrompt(r) {
      var i, s;
      (s = (i = n()).setExtensionPrompt) == null || s.call(i, r, "", -1, 0, !1, 0);
    },
    getRequestHeaders() {
      return ht();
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
      const s = r != null && r.is_user ? vt.USER_INPUT : vt.AI_OUTPUT;
      return xn(i, s, { isPrompt: !0 });
    },
    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName: r, shouldStrip: i }) {
      var c;
      if (t) return !1;
      const s = (c = wn) == null ? void 0 : c.prototype;
      if (!s || typeof s.preparePrompt != "function") return !1;
      if (s.preparePrompt[Gt])
        return t = !0, !0;
      const o = s.preparePrompt, a = function(l, f = null) {
        const d = o.call(this, l, f);
        return i() && Ei(d) && typeof d.content == "string" && (d.content = ze(d.content, r)), d;
      };
      return a[Gt] = !0, s.preparePrompt = a, t = !0, !0;
    },
    // Strip the record element during ST's own DOMPurify pass before message mount.
    installTagFilter({ tagName: r, shouldHide: i }) {
      if (e) return !1;
      const s = Ti();
      if (!(s != null && s.addHook)) return !1;
      const o = String(r || "").toUpperCase();
      return o ? (s.addHook("beforeSanitizeElements", (a, c, u) => {
        var l;
        if (!(!(u != null && u.MESSAGE_SANITIZE) || !i()) && !(!a || a.nodeType !== 1) && !((l = a.closest) != null && l.call(a, "pre, code"))) {
          if (Mi(a, o)) {
            a.textContent = "", a.remove();
            return;
          }
          a.tagName === o && (Ai(a), a.textContent = "", a.remove());
        }
      }), e = !0, !0) : !1;
    },
    // Only invoked when the user explicitly toggles tag hiding so live message DOM/iframes stay untouched otherwise.
    rerenderAiMessages() {
      var s, o;
      const r = n(), i = document.querySelectorAll(".mes[mesid]");
      for (const a of i) {
        const c = Number(a.getAttribute("mesid")), u = (s = r.chat) == null ? void 0 : s[c];
        !Number.isInteger(c) || c < 0 || !u || u.is_user || (vn(c, u, { rerenderMessage: !0 }), (o = r.eventSource) == null || o.emit(r.eventTypes.CHARACTER_MESSAGE_RENDERED, c));
      }
    },
    async updateExtension(r) {
      var a, c;
      const i = ((a = bt) == null ? void 0 : a[`third-party/${r}`]) ?? ((c = bt) == null ? void 0 : c[r]), s = i ? i === "global" : !0, o = await fetch("/api/extensions/update", {
        method: "POST",
        headers: ht(),
        credentials: "same-origin",
        body: JSON.stringify({ extensionName: r, global: s })
      });
      if (!o.ok) {
        const u = await o.text().catch(() => "");
        throw o.status === 403 ? new Error(
          u.trim() || "更新被拒绝（403），请确认当前账号有权限更新全局扩展"
        ) : new Error(u.trim() || `更新失败：HTTP ${o.status}`);
      }
      return o.json().catch(() => ({}));
    },
    notify(r, i, s = "") {
      var c;
      const o = globalThis.toastr;
      if (!o || !i) return;
      (c = o[r === "done" ? "success" : r === "error" ? "error" : r === "warn" ? "warning" : "info"]) == null || c.call(o, i, s);
    },
    on(r, i) {
      var s;
      r && ((s = n().eventSource) == null || s.on(r, i));
    }
  };
}
function zt() {
  const e = Si();
  ki({ host: e });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", zt, { once: !0 }) : zt();
