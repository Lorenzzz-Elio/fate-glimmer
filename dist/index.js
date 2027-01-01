import { getRequestHeaders as vt, updateMessageBlock as Tn } from "/script.js";
import { hideChatMessageRange as kn } from "/scripts/chats.js";
import { extensionTypes as $t } from "/scripts/extensions.js";
import { regex_placement as xt, getRegexedString as An } from "/scripts/extensions/regex/engine.js";
import { PromptManager as Mn } from "/scripts/PromptManager.js";
import { getContext as En } from "/scripts/st-context.js";
const K = "fateGlimmer", qe = "一刻命运粼粼", N = "fgrec", Xt = 1, Oe = {
  CONTEXT: `${K}_context`,
  PROTOCOL: `${K}_protocol`
}, wt = 1, Tt = 0, Sn = 9999, ae = {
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
}, W = {
  enabled: !0,
  inject: {
    characters: !0,
    state: !0,
    protocolTarget: ae.CHAT,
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
}, Cn = 9e4, Rn = "/api/backends/chat-completions/status", Ln = "/api/backends/chat-completions/generate";
function kt(e) {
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
function Pn(e) {
  var n, r, i;
  const t = (i = (r = (n = e == null ? void 0 : e.choices) == null ? void 0 : n[0]) == null ? void 0 : r.message) == null ? void 0 : i.content;
  return typeof t == "string" ? t : Array.isArray(t) ? t.map((s) => typeof s == "string" ? s : (s == null ? void 0 : s.type) === "text" && s.text || "").join("") : "";
}
function In(e, t) {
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
function At(e, t) {
  var r;
  const n = ((r = e == null ? void 0 : e.error) == null ? void 0 : r.message) ?? (e == null ? void 0 : e.error) ?? (e == null ? void 0 : e.message);
  return typeof n == "string" && n.trim() ? n.trim() : t;
}
function _n({ host: e, fetchImpl: t = globalThis.fetch, timeoutMs: n = Cn }) {
  let r = 0;
  function i() {
    return r > 0;
  }
  async function s(c, u, l) {
    const d = In(l, n);
    try {
      const f = await t(c, {
        method: "POST",
        headers: e.getRequestHeaders(),
        credentials: "same-origin",
        body: JSON.stringify(u),
        signal: d.signal
      }), y = await f.text().catch(() => "");
      let p = null;
      if (y)
        try {
          p = JSON.parse(y);
        } catch {
          p = null;
        }
      if (!f.ok)
        throw new Error(At(p, y.trim() || `HTTP ${f.status}`));
      if (p != null && p.error)
        throw new Error(At(p, "副 API 请求失败"));
      return p;
    } catch (f) {
      throw d.didTimeout() ? new Error("副 API 请求超时") : f;
    } finally {
      d.cleanup();
    }
  }
  async function o({ messages: c, maxTokens: u, signal: l, useSecondary: d, settings: f }) {
    if (!d) {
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
    const y = (f == null ? void 0 : f.secondaryApi) || {}, p = kt(y.baseUrl), w = String(y.model || "").trim();
    if (!w)
      throw new Error("请填写副 API 模型");
    const g = String(y.apiKey || "").trim(), m = {
      chat_completion_source: "openai",
      reverse_proxy: p,
      proxy_password: g,
      model: w,
      messages: c,
      stream: !1
    };
    Number.isFinite(Number(u)) && Number(u) > 0 && (m.max_tokens = Math.round(Number(u)));
    const $ = await s(Ln, m, l);
    return Pn($);
  }
  async function a({ baseUrl: c, apiKey: u, signal: l }) {
    const d = kt(c), f = await s(
      Rn,
      {
        chat_completion_source: "openai",
        reverse_proxy: d,
        proxy_password: String(u || "").trim()
      },
      l
    ), y = Array.isArray(f == null ? void 0 : f.data) ? f.data : [], p = /* @__PURE__ */ new Set(), w = [];
    for (const g of y) {
      const m = typeof g == "string" ? g.trim() : String((g == null ? void 0 : g.id) || "").trim();
      !m || p.has(m) || (p.add(m), w.push(m));
    }
    return w.sort((g, m) => g.localeCompare(m));
  }
  return { complete: o, fetchModels: a, isMainCallActive: i };
}
function Dn(e) {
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
    for (const [l, d] of a) {
      const f = await i(d);
      c[l] = f, u += f;
    }
    return { ...c, total: u };
  }
  return { count: i, measureSections: s };
}
const Re = "YYYY-MM-DD HH:mm", Nn = "YYYY-MM-DD", Un = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/, On = /^生日\s*[:：]?\s*(?=\d)/, Bn = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/, jn = /^(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/;
function ce(e, t) {
  return String(e).padStart(t, "0");
}
function it(e, t, n) {
  if (!Number.isInteger(e) || e < 0 || t < 1 || t > 12 || n < 1 || n > 31)
    return !1;
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.getUTCFullYear() === e && r.getUTCMonth() === t - 1 && r.getUTCDate() === n;
}
function Le(e) {
  const t = String(e ?? "").trim();
  if (!t) return null;
  const n = t.match(Un);
  if (!n) return null;
  const r = Number(n[1]), i = Number(n[2]), s = Number(n[3]), o = n[4] !== void 0 ? Number(n[4]) : 0, a = n[5] ?? n[6], c = a !== void 0 ? Number(a) : 0;
  return o < 0 || o > 23 || c < 0 || c > 59 || !it(r, i, s) ? null : { year: r, month: i, day: s, hour: o, minute: c };
}
function De(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = Le(t);
  return n ? `${ce(n.year, 4)}-${ce(n.month, 2)}-${ce(n.day, 2)} ${ce(n.hour, 2)}:${ce(n.minute, 2)}` : t;
}
function ut(e) {
  const t = String(e ?? "").trim().replace(On, "");
  if (!t) return null;
  const n = t.match(Bn);
  if (n) {
    const i = Number(n[1]), s = Number(n[2]), o = Number(n[3]);
    return it(i, s, o) ? { kind: "full", year: i, month: s, day: o } : null;
  }
  const r = t.match(jn);
  if (r) {
    const i = Number(r[1]), s = Number(r[2]);
    return it(2e3, i, s) ? { kind: "monthDay", month: i, day: s } : null;
  }
  return null;
}
function Pe(e) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const n = ut(t);
  return n ? n.kind === "full" ? `${ce(n.year, 4)}-${ce(n.month, 2)}-${ce(n.day, 2)}` : `${ce(n.month, 2)}-${ce(n.day, 2)}` : t;
}
function Zt(e, t) {
  const n = ut(e);
  if (!n || n.kind !== "full") return null;
  const r = Le(t);
  if (!r) return null;
  let i = r.year - n.year;
  return (r.month < n.month || r.month === n.month && r.day < n.day) && (i -= 1), i >= 0 ? i : null;
}
const st = "char仅记录重要角色，首次登场必须输出，生日不确定时可留空；后续仅在外貌发生永久改变时按需输出对应项更新（如char:名|外貌:），已记录角色无变化不输出", ye = [
  {
    key: ee.EXTRACT_PROTOCOL,
    label: "随正文摘要",
    domId: "fg-prompt-extract-protocol",
    rows: 11,
    defaultText: [
      "[记忆格式]",
      `正文结束后，在回复末尾输出 <${N}> 格式。time、mem每次必填；char、clue为选填，无变化/无更新时省略。`,
      `1.time须具体填写 ${Re}，禁止模糊表达`,
      `2.${st}`,
      "3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
      "4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。",
      "格式：",
      `<${N}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${N}>`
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
      `1.time须具体填写 ${Re}，禁止模糊表达；结合已有时间推进`,
      `2.${st}`,
      "3.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
      "4.mem只写已发生事实，约100字，不堆砌修辞，不推测心理与后续。",
      "格式：",
      `<${N}>`,
      "time:具体时间",
      "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${N}>`,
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
], qn = new Map(ye.map((e) => [e.key, e]));
function Te(e, t) {
  var i;
  const n = qn.get(t);
  if (!n) return "";
  const r = (i = e == null ? void 0 : e.prompts) == null ? void 0 : i[t];
  return typeof r == "string" && r.trim().length > 0 ? r : n.defaultText;
}
const Hn = 864e5, Wt = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
function Mt(e) {
  return String(e).padStart(2, "0");
}
function He({ year: e, month: t, day: n }) {
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, t - 1, n), r.setUTCHours(0, 0, 0, 0), Math.round(r.getTime() / Hn);
}
function Fn(e, t) {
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
function Vn(e, t) {
  let n = t.year - e.year;
  return (t.month < e.month || t.month === e.month && t.day < e.day) && (n -= 1), Math.max(1, n);
}
function Yn(e) {
  return e <= 11 ? `${Wt[e]}年前` : `${e}年前`;
}
function zn(e, t) {
  const n = String(e ?? "").trim();
  if (!n) return "";
  const r = Le(n), i = Le(t);
  if (!r || !i) return n;
  const s = He(i) - He(r);
  if (s < 0) return n;
  if (s === 0)
    return `今天 ${Mt(r.hour)}:${Mt(r.minute)}`;
  if (s === 1) return "昨天";
  if (s === 2) return "前天";
  if (s <= 5) return "几天前";
  if (s <= 11) return "一周前";
  if (s <= 20) return "半月前";
  if (s < 30) return "一个月前";
  if (s < 365) {
    const o = Fn(r, i);
    return o <= 1 ? "一个月前" : o === 6 ? "半年前" : o >= 12 ? "一年前" : `${Wt[o]}个月前`;
  }
  return Yn(Vn(r, i));
}
function Ne(e, t = {}) {
  return String(e || "").replace(/\{\{(\w+)\}\}/g, (n, r) => t[r] !== void 0 && t[r] !== null ? String(t[r]) : "");
}
function ft(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((n) => {
    const r = Zt(n.birthday, t), i = n.birthday ? r !== null ? `${n.birthday}(${r}岁)` : n.birthday : "";
    return `- ${[n.name, n.appearance, i].filter(Boolean).join("|")}`;
  }).join(`
`);
}
function Jt(e) {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((t) => {
    const n = [t.name];
    return t.detail && n.push(t.detail), t.direction && n.push(`走向：${t.direction}`), `- ${n.join("｜")}`;
  }).join(`
`);
}
function Gn(e, t = "") {
  return !Array.isArray(e) || e.length === 0 ? "" : e.map((n) => {
    if (n.kind === "rollup")
      return `${n.floorRangeLabel ? `[第${n.floorRangeLabel}层]` : "[阶段总结]"}
${n.text}`;
    const r = n.time ? zn(n.time, t) : "";
    return `${r ? `[${r}] ` : ""}${n.text}`;
  }).join(`

`);
}
function Et(e) {
  var t;
  return !(e != null && e.enabled) || (t = e == null ? void 0 : e.secondaryApi) != null && t.useForDigest ? "" : Te(e, ee.EXTRACT_PROTOCOL).trim();
}
function Kn(e, { time: t, characters: n, clues: r, exchangeText: i }) {
  return Ne(Te(e, ee.EXTRACT_STANDALONE), {
    time: t || "未知",
    characters: ft(n || [], t || ""),
    clues: Jt(r || []),
    exchange: i || ""
  }).trim();
}
function Xn({ targetFloors: e = [], itemsText: t = "", characters: n = [], time: r = "" }) {
  const i = e.join(", "), s = [
    "你是剧情记忆批量提取员。按顺序阅读下列对话正文，为指定的每个楼层各输出一个记忆标签块，不加任何解释。",
    "输出格式：",
    `<${N} floor="楼层编号">`,
    "time:具体时间",
    "char:角色名|外貌:一句话固定外貌|生日:YYYY-MM-DD",
    "clue:伏笔名|一句关键线索|可能走向",
    "-clue:伏笔名 （用于删除回收伏笔）",
    "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
    `</${N}>`,
    "规则：",
    `1.只为下列楼层编号输出，每个编号恰好输出一个 <${N} floor="编号"> 块：${i}`,
    `2.time必须使用 ${Re} 格式，禁止模糊表达；按楼层顺序自然推进，若文中出现“已知时间”标记，须与其前后衔接保持连续。`,
    `3.${st}`,
    "4.clue保持高门槛，仅记录明显影响主线或关系的伏笔，同一伏笔进展/回收删除时复用原伏笔名重新输出即可更新",
    "5.mem只写该层已发生事实，约100字，不堆砌修辞，不推测心理与后续。"
  ];
  return Array.isArray(n) && n.length > 0 && s.push("", "已知角色：", ft(n, r)), s.push("", "按顺序的对话正文：", t), s.join(`
`).trim();
}
function Zn(e, t, n = 0) {
  if (!Array.isArray(e) || !t) return !1;
  const r = Math.max(0, Math.round(Number(n) || 0)), i = Math.max(0, e.length - r);
  return e.splice(i, 0, { role: "system", content: t }), !0;
}
function Wn(e, t) {
  var i;
  if (!(e != null && e.enabled) || !((i = e == null ? void 0 : e.inject) != null && i.state)) return "";
  const n = !!(t != null && t.time), r = Array.isArray(t == null ? void 0 : t.clues) && t.clues.length > 0;
  return !n && !r ? "" : Ne(Te(e, ee.STATE_TEMPLATE), {
    time: n ? t.time : "未知",
    clues: Jt((t == null ? void 0 : t.clues) || [])
  }).trim();
}
function Jn(e, t, n = "") {
  var r;
  return !(e != null && e.enabled) || !((r = e == null ? void 0 : e.inject) != null && r.characters) || !Array.isArray(t) || t.length === 0 ? "" : Ne(Te(e, ee.CHARACTERS_TEMPLATE), {
    characters: ft(t, n)
  }).trim();
}
function Qn(e, t, n = "") {
  if (!(e != null && e.enabled)) return "";
  const r = Gn(t, n);
  return r ? Ne(Te(e, ee.MEMORY_TEMPLATE), {
    memory: r
  }).trim() : "";
}
function er(e, t, n) {
  const r = Jn(e, t == null ? void 0 : t.characters, (t == null ? void 0 : t.time) || ""), i = Qn(e, n, (t == null ? void 0 : t.time) || ""), s = Wn(e, t), o = [r, i, s].filter(Boolean).join(`

`);
  return { characters: r, memory: i, state: s, text: o };
}
function tr(e, { rangeLabel: t, mode: n, itemsText: r }) {
  const i = n === te.BODY ? "正文" : "摘要";
  return Ne(Te(e, ee.ROLLUP), {
    range: t ? `第 ${t} 层` : "所选区间",
    sourceLabel: i,
    items: r || ""
  }).trim();
}
function he(e, t, n, r) {
  const i = Number(e);
  return Number.isFinite(i) ? Math.min(n, Math.max(t, Math.round(i))) : r;
}
function nr(e, t) {
  return e === te.BODY || e === te.DIGEST ? e : t;
}
function Qt(e) {
  const t = e && typeof e == "object" ? e : {}, n = t.inject && typeof t.inject == "object" ? t.inject : {}, r = t.visibility && typeof t.visibility == "object" ? t.visibility : {}, i = t.summary && typeof t.summary == "object" ? t.summary : {}, s = t.secondaryApi && typeof t.secondaryApi == "object" ? t.secondaryApi : {}, o = t.prompts && typeof t.prompts == "object" ? t.prompts : {}, a = Object.values(ae), c = {};
  for (const u of ye)
    c[u.key] = typeof o[u.key] == "string" ? o[u.key] : "";
  return {
    version: Xt,
    enabled: typeof t.enabled == "boolean" ? t.enabled : W.enabled,
    inject: {
      characters: typeof n.characters == "boolean" ? n.characters : W.inject.characters,
      state: typeof n.state == "boolean" ? n.state : W.inject.state,
      protocolTarget: a.includes(n.protocolTarget) ? n.protocolTarget : W.inject.protocolTarget,
      protocolChatDepth: he(n.protocolChatDepth, 0, 1e4, W.inject.protocolChatDepth),
      protocolPresetDepth: he(n.protocolPresetDepth, 0, 1e4, W.inject.protocolPresetDepth)
    },
    visibility: {
      enableKeepRecent: typeof r.enableKeepRecent == "boolean" ? r.enableKeepRecent : W.visibility.enableKeepRecent,
      keepRecentCount: he(r.keepRecentCount, 0, 500, W.visibility.keepRecentCount)
    },
    summary: {
      autoEnabled: typeof i.autoEnabled == "boolean" ? i.autoEnabled : W.summary.autoEnabled,
      autoTriggerCount: he(i.autoTriggerCount, 2, 500, W.summary.autoTriggerCount),
      sourceMode: nr(i.sourceMode, W.summary.sourceMode),
      defaultManualBatch: he(i.defaultManualBatch, 1, 500, W.summary.defaultManualBatch),
      maxTokens: he(i.maxTokens, 100, 64e3, W.summary.maxTokens)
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
function rr(e, t) {
  return !(e != null && e.prompts) || !(t in e.prompts) ? e : {
    ...e,
    prompts: {
      ...e.prompts,
      [t]: ""
    }
  };
}
function be(e) {
  const t = e.getExtensionSettings(), n = Qt(t == null ? void 0 : t[K]);
  return t && typeof t == "object" && (t[K] = n), n;
}
function en(e, t) {
  const n = Qt(t), r = e.getExtensionSettings();
  return r && typeof r == "object" && (r[K] = n), e.saveSettings(), n;
}
function ir(e, t) {
  const n = be(e), r = structuredClone(n);
  return t(r), en(e, r);
}
function sr(e, t) {
  const n = be(e);
  return en(e, rr(n, t));
}
function or(e) {
  return String(e).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function tn(e = N) {
  const t = or(e);
  return new RegExp(`<${t}\\b([^>]*)>((?:(?!<${t}\\b[^>]*>)[\\s\\S])*?)<\\/${t}>`, "gi");
}
function ar(e) {
  const t = String(e || "").match(/\bfloor\s*=\s*["']?(\d+)["']?/i);
  if (!t) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) ? n : null;
}
function dt(e, t = N) {
  if (typeof e != "string" || !e) return [];
  const n = tn(t), r = [];
  let i;
  for (; (i = n.exec(e)) !== null; )
    r.push({
      raw: i[0],
      inner: i[2] || "",
      floor: ar(i[1] || ""),
      index: i.index,
      end: i.index + i[0].length
    });
  return r;
}
function Ge(e, t = N) {
  const n = dt(e, t);
  return n.length > 0 ? n[n.length - 1] : null;
}
function Ke(e, t = N) {
  if (typeof e != "string" || !e) return e ?? "";
  const n = tn(t);
  return n.test(e) ? (n.lastIndex = 0, e.replace(n, "").replace(/\n{3,}/g, `

`).trim()) : e;
}
function cr(e, t, n = N) {
  const r = String(t || "").trim(), i = Ke(typeof e == "string" ? e : "", n).trimEnd();
  return r ? i ? `${i}

${r}` : r : i;
}
function $e(e, t = !1) {
  const n = String(e ?? "").replace(/\s*\r?\n\s*/g, " ").trim();
  return t ? n.replace(/[|｜]+/g, "，") : n;
}
function lr(e) {
  const t = $e(e == null ? void 0 : e.name, !0), n = $e(e == null ? void 0 : e.appearance), r = Pe($e(e == null ? void 0 : e.birthday, !0));
  if (!t || !n && !r) return "";
  const i = [t];
  return n && i.push(`外貌:${n}`), r && i.push(`生日:${r}`), `char:${i.join("|")}`;
}
function ur(e) {
  const t = $e(e == null ? void 0 : e.name, !0);
  if (!t) return "";
  if ((e == null ? void 0 : e.op) === "remove") return `-clue:${t}`;
  const n = $e(e == null ? void 0 : e.detail, !0), r = $e(e == null ? void 0 : e.direction).replace(nn, "").trim();
  return r ? `clue:${t}|${n}|${r}` : n ? `clue:${t}|${n}` : `clue:${t}`;
}
function fr(e, { mem: t, time: n, chars: r, clues: i }) {
  const s = { other: [], time: [], char: [], clue: [], mem: [] };
  let o = "other";
  for (const c of String(e || "").replace(/\r\n?/g, `
`).split(`
`)) {
    const u = c.trim();
    if (!u) continue;
    const l = rn(u);
    if (l) {
      const d = l.key === "-clue" ? "clue" : l.key;
      s[d].push(u), o = l.key === "-clue" ? "other" : d;
    } else
      s[o].push(u);
  }
  const a = r !== void 0 || i !== void 0 ? pt(e, "") : null;
  if (n !== void 0) {
    const c = De(n);
    s.time = c ? [`time:${c}`] : [];
  }
  if (r !== void 0) {
    const c = typeof r == "function" ? r(a.chars) : r;
    s.char = (Array.isArray(c) ? c : []).map(lr).filter(Boolean);
  }
  if (i !== void 0) {
    const c = typeof i == "function" ? i(a.clues) : i;
    s.clue = (Array.isArray(c) ? c : []).map(ur).filter(Boolean);
  }
  if (t !== void 0) {
    const c = String(t ?? "").trim();
    s.mem = c ? [`mem:${c}`] : [];
  }
  return [
    ...s.other,
    ...s.time,
    ...s.char,
    ...s.clue,
    ...s.mem
  ].join(`
`);
}
function dr(e, t, n) {
  const r = e.slice(0, t), i = e.slice(n);
  return r.trim() ? i.trim() ? `${r.trimEnd()}

${i.replace(/^\s+/, "")}` : r.trimEnd() : i.replace(/^\s+/, "");
}
function pr(e, t = {}, n = N, r = {}) {
  const i = typeof e == "string" ? e : "", { targetRaw: s = void 0 } = r;
  let o = null;
  if (s !== void 0) {
    if (typeof s == "string" && s) {
      const l = dt(i, n);
      for (let d = l.length - 1; d >= 0; d--)
        if (l[d].raw === s) {
          o = l[d];
          break;
        }
      !o && l.length > 0 && (o = l[l.length - 1]);
    }
  } else
    o = Ge(i, n);
  const a = fr(o ? o.inner : "", t);
  if (!a)
    return o ? dr(i, o.index, o.end) : i;
  if (o) {
    const l = o.raw.indexOf(">"), f = `${l >= 0 ? o.raw.slice(0, l + 1) : `<${n}>`}
${a}
</${n}>`;
    return `${i.slice(0, o.index)}${f}${i.slice(o.end)}`;
  }
  const c = `<${n}>
${a}
</${n}>`, u = i.trimEnd();
  return u ? `${u}

${c}` : c;
}
const Je = /^(?:无|未知|不详|暂无|略|-+|—+|none|null|n\/a)$/i, mr = /^外貌\s*[:：=]\s*(.*)$/, gr = /^生日\s*[:：=]\s*(.*)$/, nn = /^走向\s*[:：=]\s*/;
function yr(e) {
  const t = String(e || "").split(/[|｜]/).map((s) => s.trim()), n = t[0] || "";
  if (!n) return null;
  let r = "", i = "";
  for (const s of t.slice(1)) {
    if (!s || Je.test(s)) continue;
    const o = s.match(mr);
    if (o) {
      const c = o[1].trim();
      c && !Je.test(c) && (r = r ? `${r}｜${c}` : c);
      continue;
    }
    const a = s.match(gr);
    if (a) {
      const c = a[1].trim();
      c && !Je.test(c) && (i = Pe(c));
      continue;
    }
    if (ut(s)) {
      i = Pe(s);
      continue;
    }
    r = r ? `${r}｜${s}` : s;
  }
  return { name: n, appearance: r, birthday: i };
}
function hr(e) {
  const t = String(e || "").split(/[|｜]/).map((r) => r.trim()), n = t[0] || "";
  return n ? {
    op: "upsert",
    name: n,
    detail: t[1] || "",
    direction: t.slice(2).join("｜").replace(nn, "").trim()
  } : null;
}
function rn(e) {
  const t = e.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!t) return null;
  const n = t[1].replace(/\s+/g, "").toLowerCase(), r = t[2] ?? "";
  return n === "time" || n === "char" || n === "clue" || n === "-clue" || n === "mem" ? { key: n, value: r } : null;
}
function pt(e, t) {
  let n = "", r = "";
  const i = [], s = [];
  let o = null;
  const a = String(e || "").replace(/\r\n?/g, `
`).split(`
`);
  for (const l of a) {
    const d = l.trim();
    if (!d) continue;
    const f = rn(d);
    if (f) {
      if (f.key === "time")
        n = f.value.trim(), o = "time";
      else if (f.key === "char")
        i.push(f.value.trim()), o = "char";
      else if (f.key === "clue")
        s.push({ type: "upsert", raw: f.value.trim() }), o = "clue";
      else if (f.key === "-clue") {
        const y = f.value.trim();
        y && s.push({ type: "remove", raw: y }), o = null;
      } else f.key === "mem" && (r = f.value.trim(), o = "mem");
      continue;
    }
    o === "mem" ? r = r ? `${r}
${d}` : d : o === "char" && i.length > 0 ? i[i.length - 1] += ` ${d}` : o === "clue" && s.length > 0 ? s[s.length - 1].raw += ` ${d}` : o === "time" && (n = n ? `${n} ${d}` : d);
  }
  const c = i.map(yr).filter(Boolean), u = [];
  for (const l of s) {
    if (l.type === "remove") {
      const f = l.raw.split(/[|｜]/)[0].trim();
      f && u.push({ op: "remove", name: f, detail: "", direction: "" });
      continue;
    }
    const d = hr(l.raw);
    d && u.push(d);
  }
  return {
    hasRecord: !0,
    raw: t,
    time: De(n),
    chars: c,
    clues: u,
    mem: r.trim()
  };
}
function sn(e, t = N) {
  const n = Ge(e, t);
  return n ? pt(n.inner, n.raw) : {
    hasRecord: !1,
    raw: "",
    time: "",
    chars: [],
    clues: [],
    mem: ""
  };
}
function br(e, t = N) {
  return dt(e, t).map((n) => {
    const r = `<${t}>${n.inner}</${t}>`;
    return {
      floor: n.floor,
      ...pt(n.inner, r)
    };
  });
}
function re(e, t = K) {
  var n, r;
  return ((r = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[t]) == null ? void 0 : r.uid) || "";
}
function xe(e) {
  return String(Number.isInteger(e == null ? void 0 : e.swipe_id) && e.swipe_id >= 0 ? e.swipe_id : 0);
}
function vr(e) {
  const t = String((e == null ? void 0 : e.name) || "").trim();
  return t ? {
    name: t,
    appearance: String((e == null ? void 0 : e.appearance) || "").trim(),
    birthday: Pe(e == null ? void 0 : e.birthday)
  } : null;
}
const $r = /^走向\s*[:：=]\s*/;
function xr(e) {
  const t = String((e == null ? void 0 : e.name) || "").trim();
  if (!t) return null;
  const n = (e == null ? void 0 : e.op) === "remove" ? "remove" : "upsert";
  return {
    op: n,
    name: t,
    detail: n === "remove" ? "" : String((e == null ? void 0 : e.detail) || "").trim(),
    direction: n === "remove" ? "" : String((e == null ? void 0 : e.direction) || "").replace($r, "").trim()
  };
}
function on(e) {
  if (!e || typeof e != "object") return null;
  const t = Array.isArray(e.chars) ? e.chars.map(vr).filter(Boolean) : [], n = Array.isArray(e.clues) ? e.clues.map(xr).filter(Boolean) : [];
  return {
    time: De(e.time),
    chars: t,
    clues: n,
    mem: String(e.mem || "").trim(),
    raw: String(e.raw || ""),
    hasRecord: !!e.hasRecord,
    sourceHash: String(e.sourceHash || "")
  };
}
function Fe(e) {
  const t = String(e || "");
  let n = 2166136261;
  for (let r = 0; r < t.length; r++)
    n ^= t.charCodeAt(r), n = Math.imul(n, 16777619);
  return `${t.length}:${(n >>> 0).toString(36)}`;
}
function an(e, t = N, n = void 0) {
  const r = typeof (e == null ? void 0 : e.mes) == "string" ? e.mes : "", i = Fe(r), o = sn(typeof n == "string" ? n : r, t);
  return {
    time: o.time,
    chars: o.chars,
    clues: o.clues,
    mem: o.mem,
    raw: o.raw,
    hasRecord: o.hasRecord,
    sourceHash: i
  };
}
function ie(e, t) {
  var i;
  const n = (i = e == null ? void 0 : e.extra) == null ? void 0 : i[t];
  if (!n || !n.swipes || typeof n.swipes != "object") return null;
  const r = n.swipes[xe(e)];
  return on(r);
}
function ot(e, t = K, n = {}) {
  let r = "";
  const i = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = Math.max(0, Number(n == null ? void 0 : n.excludeTail) || 0), a = Array.isArray(e) ? e : [], c = Math.max(0, a.length - o);
  for (let u = 0; u < c; u++) {
    const l = a[u];
    if (!l || l.is_user) continue;
    const d = ie(l, t);
    if (!d) continue;
    d.time && (r = d.time);
    const f = re(l, t);
    for (const y of d.chars) {
      const p = y.name.trim();
      if (!p) continue;
      const w = i.get(p), g = y.appearance || (w == null ? void 0 : w.appearance) || "", m = y.birthday || (w == null ? void 0 : w.birthday) || "";
      !w && !g && !m || i.set(p, {
        name: p,
        appearance: g,
        birthday: m,
        updatedFloor: u,
        updatedUid: f
      });
    }
    for (const y of d.clues) {
      const p = y.name.trim();
      p && (y.op === "remove" ? s.delete(p) : s.set(p, {
        name: p,
        detail: y.detail,
        direction: y.direction,
        // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
        updatedFloor: u,
        updatedUid: f
      }));
    }
  }
  return {
    time: r,
    characters: Array.from(i.values()),
    clues: Array.from(s.values())
  };
}
let Qe = 0;
function Ve(e = "m") {
  return Qe = (Qe + 1) % 1e5, `${e}_${Date.now().toString(36)}_${Qe.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function mt(e) {
  if (!e || typeof e != "object") return null;
  (!e.extra || typeof e.extra != "object") && (e.extra = {});
  let t = e.extra[K];
  return !t || typeof t != "object" ? (t = {
    uid: Ve("m"),
    swipes: {}
  }, e.extra[K] = t) : ((!t.uid || typeof t.uid != "string") && (t.uid = Ve("m")), (!t.swipes || typeof t.swipes != "object") && (t.swipes = {})), t;
}
function cn(e) {
  var r, i;
  if (!Array.isArray(e)) return !1;
  let t = !1;
  const n = /* @__PURE__ */ new Set();
  for (const s of e) {
    if (!s || typeof s != "object") continue;
    const o = !!((i = (r = s.extra) == null ? void 0 : r[K]) != null && i.uid), a = mt(s);
    o || (t = !0), n.has(a.uid) && (a.uid = Ve("m"), t = !0), n.add(a.uid);
  }
  return t;
}
function ln(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].name !== t[n].name || e[n].appearance !== t[n].appearance || e[n].birthday !== t[n].birthday)
      return !1;
  return !0;
}
function un(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++)
    if (e[n].op !== t[n].op || e[n].name !== t[n].name || e[n].detail !== t[n].detail || e[n].direction !== t[n].direction)
      return !1;
  return !0;
}
function fn(e, t = N, n = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const r = mt(e), i = xe(e), s = on(r.swipes[i]), o = typeof n == "function" ? n(e) : void 0, a = an(e, t, o);
  return s && s.sourceHash === a.sourceHash && s.hasRecord === a.hasRecord && s.raw === a.raw && s.time === a.time && s.mem === a.mem && ln(s.chars, a.chars) && un(s.clues, a.clues) ? !1 : a.hasRecord || a.mem || a.time || a.chars.length > 0 || a.clues.length > 0 || s ? (r.swipes[i] = a, !0) : !1;
}
function wr(e, t = N, n = null) {
  if (!Array.isArray(e)) return !1;
  let r = cn(e);
  for (const i of e)
    !i || i.is_user || fn(i, t, n) && (r = !0);
  return r;
}
function dn(e, t, n = N, r = null) {
  const i = mt(e), s = xe(e), o = Number(s);
  e.mes = t, Array.isArray(e.swipes) && o >= 0 && o < e.swipes.length && (e.swipes[o] = t);
  const a = typeof r == "function" ? r(e) : t;
  return i.swipes[s] = an(e, n, a), !0;
}
function ue(e, t, n = N, r = null) {
  var a;
  const i = typeof e.mes == "string" ? e.mes : "";
  let s;
  if (typeof r == "function") {
    const c = Ge(r(e), n);
    s = { targetRaw: c ? c.raw : "" };
  }
  const o = pr(i, t, n, s);
  return o === i && ((a = ie(e, K)) == null ? void 0 : a.sourceHash) === Fe(i) ? !1 : dn(e, o, n, r);
}
function Tr(e, t, n = void 0, r = N, i = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const s = { mem: String(t ?? "").trim() };
  return n !== void 0 && (s.time = De(n)), ue(e, s, r, i);
}
function St(e, t, n = N, r = null) {
  if (!e || typeof e != "object" || e.is_user) return !1;
  const i = cr(e.mes || "", t, n);
  return dn(e, i, n, r);
}
function Ct(e, t = N, n = null) {
  return !e || e.is_user || !ie(e, K) ? !1 : ue(e, { mem: "" }, t, n);
}
function fe(e) {
  const t = e.getChatMetadata();
  if (!t || typeof t != "object") return null;
  (!t[K] || typeof t[K] != "object") && (t[K] = {
    version: Xt,
    rollups: [],
    hiddenByPluginUids: []
  });
  const n = t[K];
  return Array.isArray(n.rollups) || (n.rollups = []), Array.isArray(n.hiddenByPluginUids) || (n.hiddenByPluginUids = []), n;
}
function Xe(e) {
  return typeof (e == null ? void 0 : e.getPromptMessageText) == "function" ? (t) => e.getPromptMessageText(t) : null;
}
function gt(e) {
  if (!Array.isArray(e)) return -1;
  for (let t = e.length - 1; t >= 0; t--)
    if (e[t] && !e[t].is_user) return t;
  return -1;
}
function yt(e, t) {
  if (Array.isArray(e))
    for (let n = 0; n < e.length; n++) {
      const r = e[n];
      if (!r || r.is_user) continue;
      const i = ie(r, K);
      i && t(i, r, n);
    }
}
function pn(e, t, n) {
  var o;
  const r = String(n || "").trim();
  if (!r) return !1;
  const i = Xe(e);
  let s = !1;
  return yt((o = e.getChat) == null ? void 0 : o.call(e), (a, c) => {
    a[t].some((u) => u.name === r) && ue(c, { [t]: (u) => u.filter((l) => l.name !== r) }, N, i) && (s = !0);
  }), s;
}
function kr(e, t) {
  var i;
  const n = (i = e.getChat) == null ? void 0 : i.call(e), r = gt(n);
  return r < 0 ? !1 : ue(
    n[r],
    { time: De(t) },
    N,
    Xe(e)
  );
}
function Rt(e, { name: t, detail: n, direction: r }, i = "") {
  var g;
  const s = (g = e.getChat) == null ? void 0 : g.call(e), o = String(t || "").trim();
  if (!Array.isArray(s) || !o) return !1;
  const a = String(i || "").trim(), c = String(n || "").trim(), u = String(r || "").trim(), l = /* @__PURE__ */ new Set([o, ...a ? [a] : []]), d = Xe(e), f = [];
  let y = -1, p = null;
  if (yt(s, (m, $, x) => {
    let _ = !1;
    for (const L of m.clues)
      l.has(L.name) && (_ = !0, p = L.op, L.op !== "remove" && (y = x));
    _ && f.push({ idx: x, msg: $, slot: m });
  }), p === "upsert" && y >= 0) {
    let m = !1;
    for (const { idx: $, msg: x, slot: _ } of f) {
      let L = !1;
      const H = [];
      for (const U of _.clues) {
        if (!l.has(U.name)) {
          H.push(U);
          continue;
        }
        if ($ === y && U.op !== "remove") {
          L || (H.push({ op: "upsert", name: o, detail: c, direction: u }), L = !0);
          continue;
        }
        H.push({ ...U, name: o });
      }
      !un(_.clues, H) && ue(x, { clues: H }, N, d) && (m = !0);
    }
    return m;
  }
  const w = gt(s);
  return w < 0 ? !1 : ue(
    s[w],
    {
      clues: (m) => [
        ...m.filter(($) => !l.has($.name)),
        { op: "upsert", name: o, detail: c, direction: u }
      ]
    },
    N,
    d
  );
}
function Ar(e, t) {
  return pn(e, "clues", t);
}
function Lt(e, { name: t, appearance: n, birthday: r }, i = "") {
  var g;
  const s = (g = e.getChat) == null ? void 0 : g.call(e), o = String(t || "").trim();
  if (!Array.isArray(s) || !o) return !1;
  const a = String(i || "").trim(), c = String(n || "").trim(), u = Pe(r), l = /* @__PURE__ */ new Set([o, ...a ? [a] : []]), d = Xe(e), f = [];
  let y = -1, p = -1;
  if (yt(s, (m, $, x) => {
    let _ = !1;
    for (const L of m.chars)
      l.has(L.name) && (_ = !0, L.appearance && (y = x), L.birthday && (p = x));
    _ && f.push({ idx: x, msg: $, slot: m });
  }), f.length > 0) {
    const m = f[f.length - 1].idx, $ = y >= 0 ? y : m, x = p >= 0 ? p : m;
    let _ = !1;
    for (const { idx: L, msg: H, slot: U } of f) {
      let C = "", E = "";
      for (const j of U.chars)
        l.has(j.name) && (j.appearance && (C = j.appearance), j.birthday && (E = j.birthday));
      const S = c ? L === $ ? c : C : "", O = u ? L === x ? u : E : "";
      let q = !1;
      const P = [];
      for (const j of U.chars) {
        if (!l.has(j.name)) {
          P.push(j);
          continue;
        }
        !q && (S || O) && (P.push({ name: o, appearance: S, birthday: O }), q = !0);
      }
      !ln(U.chars, P) && ue(H, { chars: P }, N, d) && (_ = !0);
    }
    return _;
  }
  if (!c && !u) return !1;
  const w = gt(s);
  return w < 0 ? !1 : ue(
    s[w],
    {
      chars: (m) => [
        ...m,
        { name: o, appearance: c, birthday: u }
      ]
    },
    N,
    d
  );
}
function Mr(e, t) {
  return pn(e, "chars", t);
}
function Ie(e, t, n = N) {
  const r = typeof t == "function" ? t(e) : (e == null ? void 0 : e.mes) || "";
  return Ke(r, n).trim();
}
function Pt(e, t = null) {
  if (!Array.isArray(e) || e.length === 0) return [];
  const n = [];
  for (let r = 0; r < e.length; r++) {
    const i = e[r];
    if (!i || i.is_user) continue;
    const s = re(i);
    if (!s) continue;
    const o = ie(i, K);
    o != null && o.mem || Ie(i, t) && n.push({ index: r, floor: r, uid: s, swipeId: xe(i) });
  }
  return n;
}
function Er(e, t, n = N, r = {}, i = null) {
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
    const d = Ie(l, i, n);
    if (!d) continue;
    const f = l.name || (l.is_user ? o : a);
    c.push(`[${f}]
${d}`);
  }
  return c.join(`

`);
}
function It(e, t, n) {
  var r;
  for (let i = t; i >= 0 && i < e.length; i += n) {
    const s = e[i];
    if (!s || s.is_user) continue;
    const o = (r = ie(s, K)) == null ? void 0 : r.time;
    if (o) return { floor: i, time: o };
  }
  return null;
}
function Sr(e, t, n = N, r = {}, i = null) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0) return "";
  const s = new Set(t.map((p) => p.index)), o = t[0].index, a = t[t.length - 1].index;
  let c = o;
  for (; c > 0; ) {
    const p = e[c - 1];
    if (!p || !p.is_user) break;
    c -= 1;
  }
  const u = r.user || "用户", l = r.char || "角色", d = [], f = It(e, c - 1, -1);
  f && d.push(`[第${f.floor}层 · 已知时间：${f.time}]`);
  for (let p = c; p <= a; p++) {
    const w = e[p];
    if (!w) continue;
    const g = w.name || (w.is_user ? u : l);
    if (!w.is_user && !s.has(p)) {
      const x = ie(w, K);
      if (x != null && x.time || x != null && x.mem) {
        const _ = x.time ? ` · 已知时间：${x.time}` : "", L = x.mem || Ie(w, i, n);
        L && d.push(`[第${p}层 ${g}${_} · 已有摘要]
${L}`);
        continue;
      }
    }
    const m = Ie(w, i, n);
    if (!m) continue;
    const $ = s.has(p) ? `[第${p}层 ${g} · 需输出摘要]` : `[第${p}层 ${g}]`;
    d.push(`${$}
${m}`);
  }
  const y = It(e, a + 1, 1);
  return y && d.push(`[第${y.floor}层 · 已知时间：${y.time}]`), d.join(`

`);
}
function Cr({
  host: e,
  llmService: t,
  getSettings: n,
  onStatus: r,
  onAfterFloor: i,
  onQueueDrained: s
}) {
  const o = [], a = /* @__PURE__ */ new Set();
  let c = !1, u = null, l = 0, d = 0, f = 0;
  function y(C) {
    return e.getPromptMessageText(C);
  }
  function p() {
    return c;
  }
  function w(C, E, S = !1) {
    const O = xe(E);
    return {
      key: `${C}:${O}`,
      uid: C,
      swipeId: O,
      force: S,
      sourceHash: Fe(E.mes || "")
    };
  }
  function g() {
    return Pt(e.getChat(), y).length;
  }
  function m(C) {
    const E = e.getChat();
    for (let S = 0; S < E.length; S++)
      if (re(E[S]) === C)
        return { index: S, message: E[S] };
    return null;
  }
  function $(C) {
    const E = m(C.uid);
    return !E || xe(E.message) !== C.swipeId || Fe(E.message.mes || "") !== C.sourceHash ? null : E;
  }
  function x({ silent: C = !0 } = {}) {
    l += 1, o.length = 0, a.clear(), u && (u.abort(), u = null), c = !1, d = 0, f = 0, C || r == null || r({ type: "idle", text: "" });
  }
  async function _(C, E = !1) {
    var P, j;
    c = !0;
    let S = E, O = null, q = 0;
    try {
      for (; o.length > 0 && C === l; ) {
        const F = o.shift();
        a.delete(F.key);
        const h = $(F);
        if (!h) continue;
        const { index: k, message: z } = h;
        if (!F.force && ((P = ie(z, K)) != null && P.mem)) continue;
        const G = e.getChat(), X = Er(G, k, N, e.getNames(), y);
        if (!X) continue;
        const v = n(), A = ot(G, K, { excludeTail: G.length - k }), b = Kn(v, {
          time: A.time,
          characters: A.characters,
          clues: A.clues,
          exchangeText: X
        });
        d += 1;
        const T = f > 1 ? ` (${d}/${f})` : "";
        r == null || r({
          type: "busy",
          text: `摘要生成中 · 第 ${k} 层${T}`
        });
        const M = new AbortController();
        u = M;
        try {
          const I = await t.complete({
            messages: [{ role: "system", content: b }],
            maxTokens: v.summary.maxTokens,
            signal: M.signal,
            useSecondary: !!((j = v == null ? void 0 : v.secondaryApi) != null && j.useForDigest),
            settings: v
          });
          if (C !== l || M.signal.aborted) break;
          const B = Ge(String(I || ""), N), V = B ? sn(B.raw, N) : null;
          if (!B || !(V != null && V.hasRecord) || !V.mem)
            throw new Error(`未返回有效 <${N}> 摘要`);
          const ne = $(F);
          if (!ne) continue;
          St(ne.message, B.raw, N, y), await e.saveChat(), S = !0, q += 1, await (i == null ? void 0 : i());
        } catch (I) {
          if (C !== l || M.signal.aborted) break;
          O = I instanceof Error ? I.message : String(I), r == null || r({ type: "error", text: `第 ${k} 层摘要失败：${O}` });
        } finally {
          u === M && (u = null);
        }
      }
    } finally {
      if (C === l) {
        c = !1;
        const F = f > 1;
        d = 0, f = 0, q > 0 && !O && (r == null || r({
          type: "done",
          text: F ? `已补全 ${q} 层摘要` : "已更新摘要"
        })), await (s == null ? void 0 : s({ wroteAny: S }));
      }
    }
  }
  function L(C, { force: E = !1 } = {}) {
    var q;
    if (!C) return !1;
    const S = m(C);
    if (!S || S.message.is_user || !Ie(S.message, y) || !E && ((q = ie(S.message, K)) != null && q.mem)) return !1;
    const O = w(C, S.message, E);
    return a.has(O.key) ? !1 : (a.add(O.key), o.push(O), f += 1, c || _(l), !0);
  }
  function H(C) {
    return L(C, { force: !0 });
  }
  async function U(C) {
    var I;
    if (c)
      return { ok: !1, reason: "busy" };
    const E = e.getChat(), S = Pt(E, y);
    if (S.length === 0)
      return r == null || r({ type: "warn", text: "没有缺失摘要的楼层" }), { ok: !1, reason: "empty", succeeded: 0 };
    const O = C === void 0 ? S.length : Math.min(Math.max(1, Math.round(Number(C) || 1)), S.length), q = S.slice(0, O), P = Sr(E, q, N, e.getNames(), y);
    if (!P)
      return r == null || r({ type: "warn", text: "所选楼层内容为空" }), { ok: !1, reason: "empty-text", succeeded: 0 };
    const j = /* @__PURE__ */ new Map(), F = [];
    for (const B of q) {
      const V = E[B.index];
      V && (j.set(B.floor, w(B.uid, V, !1)), F.push(B.floor));
    }
    const h = n(), k = ot(E, K, { excludeTail: E.length - q[0].index }), z = Xn({
      targetFloors: F,
      itemsText: P,
      characters: k.characters,
      time: k.time
    }), G = l, X = new AbortController();
    u = X, c = !0;
    const v = F.length === 1 ? `第 ${F[0]} 层` : `第 ${F[0]}-${F[F.length - 1]} 层（${F.length} 层）`;
    r == null || r({ type: "busy", text: `批量补全中 · ${v}` });
    let A = !1, b = 0;
    const T = [];
    let M = null;
    try {
      const B = await t.complete({
        messages: [{ role: "system", content: z }],
        maxTokens: h.summary.maxTokens,
        signal: X.signal,
        useSecondary: !!((I = h == null ? void 0 : h.secondaryApi) != null && I.useForDigest),
        settings: h
      });
      if (G !== l || X.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      const V = br(String(B || ""), N), ne = /* @__PURE__ */ new Map();
      for (const Q of V)
        Q.floor === null || !Q.mem || j.has(Q.floor) && ne.set(Q.floor, Q);
      if (ne.size === 0)
        throw new Error(`未返回有效的批量 <${N} floor="N"> 摘要`);
      for (const Q of F) {
        const Ue = ne.get(Q);
        if (!Ue) {
          T.push(Q);
          continue;
        }
        const wn = j.get(Q), bt = $(wn);
        bt && (St(bt.message, Ue.raw, N, y), A = !0, b += 1);
      }
      A && (await e.saveChat(), await (i == null ? void 0 : i())), T.length > 0 ? r == null || r({
        type: "warn",
        text: `已补全 ${b}/${F.length} 层，未返回：${T.map((Q) => `#${Q}`).join(", ")}`
      }) : r == null || r({
        type: "done",
        text: `已补全 ${b} 层摘要`
      });
    } catch (B) {
      if (G !== l || X.signal.aborted)
        return { ok: !1, reason: "cancelled", succeeded: 0 };
      M = B;
      const V = B instanceof Error ? B.message : String(B);
      r == null || r({ type: "error", text: `批量补全失败：${V}` });
    } finally {
      u === X && (u = null), G === l && (o.length > 0 ? _(l, A) : (c = !1, await (s == null ? void 0 : s({ wroteAny: A }))));
    }
    return M ? { ok: !1, reason: "error", error: M, succeeded: b } : { ok: !0, succeeded: b, missingFloors: T };
  }
  return {
    enqueue: L,
    regenerate: H,
    backfillMissing: U,
    cancelAll: x,
    isRunning: p,
    getMissingCount: g
  };
}
function Ze(e) {
  const t = /* @__PURE__ */ new Map();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.set(r, n);
  return t;
}
function We(e, t) {
  if (!Array.isArray(e) || !Array.isArray(t) || t.length === 0)
    return "";
  const n = new Set(t);
  let r = 1 / 0, i = -1;
  for (let s = 0; s < e.length; s++) {
    const o = re(e[s]);
    if (o && n.has(o)) {
      const a = s;
      a < r && (r = a), a > i && (i = a);
    }
  }
  return i < 0 ? "" : r === i ? `${r}` : `${r}-${i}`;
}
function Rr(e, t) {
  if (!Array.isArray(t) || t.length === 0) return { rollups: [], changed: !1 };
  const n = /* @__PURE__ */ new Set();
  if (Array.isArray(e))
    for (const s of e) {
      const o = re(s);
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
    const a = We(e, o);
    o.length !== s.messageUids.length || a !== s.floorRangeLabel ? (r = !0, i.push({ ...s, messageUids: o, floorRangeLabel: a })) : i.push(s);
  }
  return { rollups: i, changed: r };
}
function mn(e, t, n = null) {
  var c, u;
  const r = Ze(t), i = [];
  if (!Array.isArray(e) || e.length === 0) return i;
  const s = !!((c = n == null ? void 0 : n.visibility) != null && c.enableKeepRecent), o = Math.max(0, Number((u = n == null ? void 0 : n.visibility) == null ? void 0 : u.keepRecentCount) || 0), a = s ? Math.max(0, e.length - o) : e.length;
  for (let l = 0; l < a; l++) {
    const d = e[l];
    if (!d || d.is_user) continue;
    const f = re(d);
    if (!f || r.has(f)) continue;
    const y = ie(d, K);
    !y || !y.mem || i.push({
      index: l,
      floor: l,
      uid: f,
      time: y.time,
      mem: y.mem,
      message: d
    });
  }
  return i;
}
function Lr(e, t, n, r = null) {
  const i = Math.max(1, Math.round(Number(n) || 0)), s = mn(e, t, r);
  if (s.length === 0) return null;
  const o = s.slice(0, i), a = o[0].index, c = o[o.length - 1].index, u = Ze(t);
  let l = a;
  for (; l > 0; ) {
    const g = e[l - 1];
    if (!g || !g.is_user) break;
    const m = re(g);
    if (m && u.has(m)) break;
    l -= 1;
  }
  const d = [], f = [];
  for (let g = l; g <= c; g++) {
    const m = e[g];
    if (!m) continue;
    const $ = re(m);
    !$ || u.has($) || (d.push({ index: g, floor: g, uid: $, message: m }), f.push($));
  }
  const y = l, p = c, w = y === p ? `${y}` : `${y}-${p}`;
  return {
    targets: o,
    includedMessages: d,
    messageUids: f,
    floorStart: y,
    floorEnd: p,
    floorRangeLabel: w,
    targetCount: o.length,
    availableCount: s.length
  };
}
function Pr(e, t = te.DIGEST, n = N, r = {}, i = null) {
  if (!e) return "";
  if (t === te.BODY) {
    const s = r.user || "用户", o = r.char || "角色";
    return e.includedMessages.map((a) => {
      const c = a.message.name || (a.message.is_user ? s : o), u = typeof i == "function" ? i(a.message) : a.message.mes || "", l = Ke(u, n).trim();
      return l ? `[第${a.floor}层 ${c}]
${l}` : "";
    }).filter(Boolean).join(`

`);
  }
  return e.targets.map((s) => `${s.time ? `[第${s.floor}层 ${s.time}] ` : `[第${s.floor}层] `}${s.mem}`).join(`
`);
}
function Ir(e, t, n, r = {}) {
  var f, y;
  if (!Array.isArray(e) || e.length === 0) return [];
  const i = Ze(t), s = !!((f = n == null ? void 0 : n.visibility) != null && f.enableKeepRecent), o = Math.max(0, Number((y = n == null ? void 0 : n.visibility) == null ? void 0 : y.keepRecentCount) || 0), a = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), c = Math.max(0, e.length - a), u = s ? Math.max(0, c - o) : 0, l = /* @__PURE__ */ new Set(), d = [];
  for (let p = 0; p < c; p++) {
    const w = e[p];
    if (!w) continue;
    const g = re(w), m = g ? i.get(g) : null;
    if (m) {
      if (m.collapsed) {
        if (!l.has(m.id)) {
          l.add(m.id);
          const x = String(m.text || "").trim();
          x && d.push({
            kind: "rollup",
            id: m.id,
            floorRangeLabel: We(e, m.messageUids),
            text: x
          });
        }
        continue;
      }
    } else if (!s || p >= u)
      continue;
    if (w.is_user) continue;
    const $ = ie(w, K);
    $ != null && $.mem && d.push({
      kind: "digest",
      uid: g,
      floor: p,
      time: $.time,
      text: $.mem
    });
  }
  return d;
}
function _r(e, t, n = "") {
  const r = String(n || "").trim().toLowerCase(), i = Ze(t), s = /* @__PURE__ */ new Set(), o = [], a = (...u) => r ? u.some((l) => String(l || "").toLowerCase().includes(r)) : !0;
  if (!Array.isArray(e)) return o;
  const c = /* @__PURE__ */ new Map();
  for (let u = 0; u < e.length; u++) {
    const l = e[u];
    if (!l || l.is_user) continue;
    const d = re(l), f = ie(l, K);
    !d || !(f != null && f.mem) || c.set(d, {
      uid: d,
      floor: u,
      time: f.time,
      mem: f.mem
    });
  }
  for (let u = 0; u < e.length; u++) {
    const l = e[u];
    if (!l) continue;
    const d = re(l), f = d ? i.get(d) : null;
    if (f) {
      if (s.has(f.id)) continue;
      s.add(f.id);
      const p = f.messageUids.map((m) => c.get(m)).filter(Boolean).reverse(), w = We(e, f.messageUids), g = p.some((m) => a(m.mem, m.time, `第${m.floor}层`));
      (a(f.text, w) || g) && o.push({
        kind: "rollup",
        id: f.id,
        floorRangeLabel: w,
        text: f.text,
        collapsed: !!f.collapsed,
        sourceMode: f.sourceMode || te.DIGEST,
        digestCount: p.length,
        children: g && !a(f.text, w) && r ? p.filter((m) => a(m.mem, m.time, `第${m.floor}层`)) : p,
        forceOpen: !!(r && g && !a(f.text, w))
      });
      continue;
    }
    const y = d ? c.get(d) : null;
    y && a(y.mem, y.time, `第${y.floor}层`) && o.push({
      kind: "digest",
      ...y
    });
  }
  return o.reverse();
}
function Ye(e) {
  const t = fe(e);
  return t ? t.rollups : [];
}
function Dr(e) {
  const t = fe(e);
  if (!t) return !1;
  const { rollups: n, changed: r } = Rr(e.getChat(), t.rollups);
  return r && (t.rollups = n, e.saveMetadata()), r;
}
function Nr(e, { messageUids: t, text: n, sourceMode: r }) {
  const i = fe(e);
  if (!i) return null;
  const s = e.getChat(), o = {
    id: Ve("r"),
    messageUids: [...t],
    floorRangeLabel: We(s, t),
    text: String(n || "").trim(),
    collapsed: !0,
    sourceMode: r || te.DIGEST,
    createdAt: Date.now()
  };
  return i.rollups.push(o), e.saveMetadata(), o;
}
function Ur(e, t, n) {
  const r = fe(e);
  if (!r) return !1;
  const i = r.rollups.find((s) => s.id === t);
  return i ? (i.text = String(n ?? "").trim(), e.saveMetadata(), !0) : !1;
}
function Or(e, t) {
  const n = fe(e);
  if (!n) return null;
  const r = n.rollups.find((i) => i.id === t);
  return r ? (r.collapsed = !r.collapsed, e.saveMetadata(), r.collapsed) : null;
}
function Br(e, t) {
  const n = fe(e);
  if (!n) return !1;
  const r = n.rollups.filter((i) => i.id !== t);
  return r.length === n.rollups.length ? !1 : (n.rollups = r, e.saveMetadata(), !0);
}
function jr(e, t) {
  const n = fe(e);
  if (!n || !(t != null && t.length)) return 0;
  const r = new Set(t), i = n.rollups.length;
  n.rollups = n.rollups.filter((o) => !r.has(o.id));
  const s = i - n.rollups.length;
  return s > 0 && e.saveMetadata(), s;
}
function qr({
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
  function l({ silent: p = !0 } = {}) {
    c += 1, a && (a.abort(), a = null);
    const w = o;
    o = !1, w && (i == null || i()), p || r == null || r({ type: "idle", text: "" });
  }
  function d() {
    return mn(e.getChat(), Ye(e), n()).length;
  }
  async function f({ count: p, mode: w, trigger: g = "manual" }) {
    var j, F;
    if (o)
      return { ok: !1, reason: "busy" };
    const m = n(), $ = w || ((j = m == null ? void 0 : m.summary) == null ? void 0 : j.sourceMode) || te.DIGEST, x = e.getChat(), _ = Ye(e), L = Lr(x, _, p, m);
    if (!L)
      return g === "manual" && (r == null || r({ type: "warn", text: "没有可总结的未总结摘要" })), { ok: !1, reason: "empty" };
    const H = Pr(
      L,
      $,
      N,
      e.getNames(),
      (h) => e.getPromptMessageText(h)
    );
    if (!H.trim())
      return r == null || r({ type: "warn", text: "所选区间内容为空" }), { ok: !1, reason: "empty-text" };
    const U = tr(m, {
      rangeLabel: L.floorRangeLabel,
      mode: $,
      itemsText: H
    }), C = c, E = new AbortController();
    a = E, o = !0, i == null || i();
    const S = g === "auto" ? "自动总结中" : "总结中", O = $ === te.BODY ? "正文" : "摘要";
    r == null || r({
      type: "busy",
      text: `${S} · 第 ${L.floorRangeLabel} 层（${L.targetCount} 条 · ${O}）`
    });
    let q = null, P = null;
    try {
      const h = await t.complete({
        messages: [{ role: "system", content: U }],
        maxTokens: m.summary.maxTokens,
        signal: E.signal,
        useSecondary: !!((F = m == null ? void 0 : m.secondaryApi) != null && F.useForRollup),
        settings: m
      });
      if (C !== c || E.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      const k = String(h || "").trim();
      if (!k)
        throw new Error("模型返回为空");
      q = Nr(e, {
        messageUids: L.messageUids,
        text: k,
        sourceMode: $
      }), r == null || r({
        type: "done",
        text: `已总结第 ${q.floorRangeLabel} 层（${L.targetCount} 条）`
      });
    } catch (h) {
      if (C !== c || E.signal.aborted)
        return { ok: !1, reason: "cancelled" };
      P = h;
      const k = h instanceof Error ? h.message : String(h);
      r == null || r({ type: "error", text: `总结失败：${k}` });
    } finally {
      a === E && (a = null), C === c && (o = !1);
    }
    return q ? (await (s == null ? void 0 : s()), { ok: !0, rollup: q }) : (i == null || i(), { ok: !1, reason: "error", error: P });
  }
  async function y() {
    var g;
    if (o) return null;
    const p = n();
    if (!(p != null && p.enabled) || !((g = p == null ? void 0 : p.summary) != null && g.autoEnabled)) return null;
    const w = d();
    return w < p.summary.autoTriggerCount ? null : f({
      count: w,
      mode: p.summary.sourceMode || te.DIGEST,
      trigger: "auto"
    });
  }
  return { run: f, maybeAutoRun: y, cancelAll: l, isRunning: u, getAvailableCount: d };
}
function Hr(e) {
  const t = /* @__PURE__ */ new Set();
  if (!Array.isArray(e)) return t;
  for (const n of e)
    if (!(!n || !Array.isArray(n.messageUids)))
      for (const r of n.messageUids)
        r && t.add(r);
  return t;
}
function Fr(e, t, n, r = [], i = {}) {
  var p, w;
  const s = new Set(Array.isArray(r) ? r : []), o = /* @__PURE__ */ new Set(), a = [];
  if (!Array.isArray(e) || e.length === 0)
    return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
  if (!(n != null && n.enabled))
    return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
  const c = !!((p = n == null ? void 0 : n.visibility) != null && p.enableKeepRecent), u = Math.max(0, Number((w = n == null ? void 0 : n.visibility) == null ? void 0 : w.keepRecentCount) || 0), l = Math.max(0, Number(i == null ? void 0 : i.excludeTail) || 0), d = Math.max(0, e.length - l), f = c ? Math.max(0, d - u) : 0, y = Hr(t);
  for (let g = 0; g < e.length; g++) {
    const m = e[g];
    if (!m) continue;
    const $ = re(m);
    if (!$) continue;
    const x = y.has($), _ = c && g < f;
    (x || _) && (o.add($), (s.has($) || !m.is_system) && a.push($));
  }
  return { targetHiddenSet: o, nextPluginHiddenUids: a, prevSet: s };
}
function _t(e) {
  if (!e.length) return [];
  const t = [];
  let n = e[0], r = e[0];
  for (let i = 1; i < e.length; i++) {
    const s = e[i];
    s === r + 1 || (t.push([n, r]), n = s), r = s;
  }
  return t.push([n, r]), t;
}
function Vr(e, t, n, r = [], i = {}) {
  const { targetHiddenSet: s, nextPluginHiddenUids: o, prevSet: a } = Fr(
    e,
    t,
    n,
    r,
    i
  ), c = [], u = [];
  if (Array.isArray(e))
    for (let l = 0; l < e.length; l++) {
      const d = e[l];
      if (!d) continue;
      const f = re(d);
      if (!f) continue;
      const y = s.has(f), p = !!d.is_system;
      y && !p ? c.push(l) : !y && p && a.has(f) && u.push(l);
    }
  return {
    hideRanges: _t(c),
    unhideRanges: _t(u),
    nextPluginHiddenUids: o,
    targetHiddenSet: s
  };
}
const Z = (e, t = "", n = "1.55") => `<svg class="fg-icon${t ? ` ${t}` : ""}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`, D = {
  // 粼粼水光：几何居中对称圆镜与双涟漪（r=9 填满标准图标可视区）
  glimmer: Z(
    '<circle cx="12" cy="12" r="9"/><path d="M3.8 10.1c2.5-1.5 5.2-1.5 8.2 0s5.7 1.5 8.2 0"/><path d="M4.2 13.9c2.4-1.4 4.9-1.4 7.8 0s5.4 1.4 7.8 0"/>',
    "fg-icon-glimmer",
    "1.6"
  ),
  // 时辰 / 钟面
  state: Z(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.8V12l2.8 1.6"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>'
  ),
  // 书卷 / 记忆（外框与中缝对齐 y=12，视觉高度与钟面/调校齐平）
  memory: Z(
    '<path d="M4.2 5.55c2.3-.9 5.4-.9 7.8.8 2.4-1.7 5.5-1.7 7.8-.8v12.8c-2.3-.9-5.4-.9-7.8.8-2.4-1.7-5.5-1.7-7.8-.8z"/><path d="M12 6.35v12.8"/>'
  ),
  // 调校 / 设置（圆钮显式 stroke="none" 避免小字号下描边粘连）
  settings: Z(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.95" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.95" fill="currentColor" stroke="none"/><circle cx="10" cy="17.5" r="1.95" fill="currentColor" stroke="none"/>'
  ),
  close: Z('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  // 多苹果之地 · 简笔苹果与果柄（整体光学重心对齐 y=12）
  apple: Z(
    '<path d="M12 8.2C10.2 6.5 5.4 7.1 5.4 11.9c0 4.4 2.8 6.7 4.9 6.5.9-.1 1.2-.6 1.7-.6s.8.5 1.7.6c2.1.2 4.9-2.1 4.9-6.5 0-4.8-4.8-5.4-6.6-3.7z"/><path d="M12 8.2c.1-2 1.2-3.1 2.5-3.5"/>'
  ),
  // 命运无新意 · 极简三角与星点（适度光学微提，底边与苹果齐平）
  fate: Z(
    '<polygon points="12,4.9 19.4,18.5 4.6,18.5"/><circle cx="12" cy="13.8" r="1.25" fill="currentColor" stroke="none"/>'
  ),
  plus: Z('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
  edit: Z('<path d="M4.5 19.5l3.6-.8L18.8 8a2.12 2.12 0 0 0-3-3L5.3 15.7z"/>'),
  trash: Z('<path d="M4.5 7h15M9.5 4.5h5M7.2 7l.9 11.4a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4L16.8 7"/>'),
  chevron: Z('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  arrowRight: Z('<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>'),
  check: Z('<path d="M5.5 12.1l4.2 4.2L18.5 7.6"/>', "fg-check-svg", "2.2"),
  selectAll: Z(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M7.6 10.6l2.2 2.2 3.8-4.2"/>'
  ),
  deselectAll: Z(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M8.2 8.2l4.6 4.6M12.8 8.2l-4.6 4.6"/>'
  ),
  // 沙漏 · 凝缩一刻（总结按钮）
  sparkle: Z(
    '<path d="M7 4.2h10M7 19.8h10"/><path d="M8.2 4.2c0 4 3.8 5.6 3.8 7.8s-3.8 3.8-3.8 7.8"/><path d="M15.8 4.2c0 4-3.8 5.6-3.8 7.8s3.8 3.8 3.8 7.8"/>'
  ),
  reset: Z('<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.8 9"/><path d="M4.8 4.8V9H9"/>'),
  // 羽笔 · 伏笔（居中填满可视区，与中文字高平衡）
  clue: Z(
    '<path d="M20.2 3.8c-4.7.5-9.1 3-12 7.4L4.2 20l8.8-4c4.4-2.9 6.9-7.3 7.2-12.2z"/><path d="M4.2 20l7.6-7.6"/><path d="M10.8 13.4l3.6.6"/>'
  ),
  spinner: Z('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>', "fg-spin"),
  empty: Z('<path d="M5.5 7.1c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 7.7v10"/>')
};
function R(e) {
  return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function se(e) {
  return Math.max(0, Math.min(255, Math.round(e)));
}
function Be(e) {
  if (!e) return null;
  const t = String(e).trim().toLowerCase();
  if (t === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (t === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const n = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (n) {
    const s = n[4], o = s === void 0 ? 1 : s.endsWith("%") ? parseFloat(s) / 100 : Number(s);
    return {
      r: se(Number(n[1])),
      g: se(Number(n[2])),
      b: se(Number(n[3])),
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
function Se(e) {
  const t = (n) => {
    const r = n / 255;
    return r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(e.r) + 0.7152 * t(e.g) + 0.0722 * t(e.b);
}
function je(e, t) {
  const n = Se(e), r = Se(t);
  return (Math.max(n, r) + 0.05) / (Math.min(n, r) + 0.05);
}
function le(e, t, n) {
  const r = 1 - n;
  return {
    r: se(e.r * n + t.r * r),
    g: se(e.g * n + t.g * r),
    b: se(e.b * n + t.b * r),
    a: 1
  };
}
function et(e, t) {
  return { r: se(e.r * t), g: se(e.g * t), b: se(e.b * t), a: 1 };
}
function tt(e, t) {
  return {
    r: se(e.r + (255 - e.r) * t),
    g: se(e.g + (255 - e.g) * t),
    b: se(e.b + (255 - e.b) * t),
    a: 1
  };
}
function Dt(e, t) {
  return e.a < 1 ? le(e, t, e.a) : { r: e.r, g: e.g, b: e.b, a: 1 };
}
const oe = (e) => `rgb(${e.r}, ${e.g}, ${e.b})`;
function Yr({ body: e, blur: t, quote: n, em: r } = {}) {
  const i = Be(e), s = Be(t);
  if (!i && !s)
    return { isDark: null, vars: {} };
  let o = s ? { ...s } : null, a = i ? { ...i } : null;
  if (a || (a = Se(o) < 0.45 ? tt(o, 0.78) : et(o, 0.24)), (!o || je(a, o) < 2.5) && (o = Se(a) > 0.35 ? et(a, 0.14) : tt(a, 0.88)), i && i.a >= 0.4 && i.a < 1) {
    const y = Dt(i, o);
    je(y, o) >= 4.5 && (a = y);
  }
  je(a, o) > 14.5 && (a = le(a, o, 0.84));
  const c = Se(o) < 0.45, u = [Be(n), Be(r)].filter((y) => y && y.a >= 0.4).map((y) => Dt(y, o)).find((y) => je(y, o) >= 3), l = u ? le(u, a, 0.36) : a, d = et(c ? o : a, c ? 0.18 : 0.3), f = tt(c ? a : o, c ? 0.52 : 0.35);
  return {
    isDark: c,
    vars: {
      "--fg-text": oe(a),
      "--fg-accent": oe(l),
      "--fg-surface": oe(o),
      "--fg-shadow": oe(d),
      "--fg-lit": oe(f),
      "--fg-clock-ink": oe(c ? d : le(a, d, 0.6)),
      "--fg-clock-rim": oe(c ? le(l, a, 0.5) : f),
      "--fg-title-hi": oe(c ? le(a, f, 0.58) : le(a, l, 0.65)),
      "--fg-title-mid": oe(c ? le(l, f, 0.72) : a),
      "--fg-title-lo": oe(c ? a : le(a, l, 0.5))
    }
  };
}
function gn(e) {
  if (!e || typeof getComputedStyle != "function") return null;
  const t = getComputedStyle(document.documentElement), n = t.getPropertyValue("--SmartThemeBodyColor").trim() || getComputedStyle(document.body).color, r = Yr({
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
function yn(e) {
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
function de(e) {
  let t = !1;
  return (n) => {
    t || (t = !0, e(n));
  };
}
function pe(e, t, n, r, i = "") {
  var d;
  const s = document.createElement("div");
  s.className = "fg-dialog-backdrop", gn(s), s.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${R(e)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${R(e)}</span>
          ${i}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${D.close}</button>
      </div>
      <div class="fg-dialog-body">${t}</div>
      <div class="fg-dialog-foot">${n}</div>
    </div>
  `, document.body.appendChild(s);
  const o = yn(s);
  requestAnimationFrame(() => s.classList.add("is-open"));
  let a = !1;
  function c(f) {
    a || (a = !0, document.removeEventListener("keydown", l), s.classList.remove("is-open"), setTimeout(() => {
      o(), s.remove(), f == null || f();
    }, 180));
  }
  function u() {
    c(() => r == null ? void 0 : r());
  }
  function l(f) {
    f.key === "Escape" && (f.preventDefault(), f.stopPropagation(), u());
  }
  return document.addEventListener("keydown", l), s.addEventListener("click", (f) => {
    f.target === s && u();
  }), (d = s.querySelector("[data-fg-close]")) == null || d.addEventListener("click", u), { backdrop: s, close: c };
}
function Nt({
  availableCount: e,
  defaultCount: t,
  title: n = "执行总结",
  unit: r = "条数",
  confirmText: i = "开始",
  confirmIcon: s = D.sparkle
}) {
  return new Promise((o) => {
    var y;
    const a = Math.min(
      Math.max(1, Number(t) || 1),
      Math.max(1, e)
    ), c = de(o), { backdrop: u, close: l } = pe(
      n,
      `
        <label class="fg-field">
          <span class="fg-field-label">${R(r)}（可选 1–${e}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, e)}" value="${a}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${s}<span>${R(i)}</span></button>
      `,
      () => c(null)
    ), d = u.querySelector("[data-fg-count]");
    ke(d, { select: !0 });
    const f = () => {
      const p = Number(d == null ? void 0 : d.value), w = Math.min(
        Math.max(1, Math.round(Number.isFinite(p) ? p : a)),
        Math.max(1, e)
      );
      l(() => c({ count: w }));
    };
    (y = u.querySelector("[data-fg-confirm]")) == null || y.addEventListener("click", f), d == null || d.addEventListener("keydown", (p) => {
      p.key === "Enter" && (p.preventDefault(), f());
    });
  });
}
function hn({ title: e, label: t, value: n, rows: r = 6, placeholder: i = "" }) {
  return new Promise((s) => {
    var l;
    const o = de(s), { backdrop: a, close: c } = pe(
      e,
      `
        <label class="fg-field">
          ${t ? `<span class="fg-field-label">${R(t)}</span>` : ""}
          <textarea class="fg-textarea" data-fg-text rows="${r}" placeholder="${R(i)}">${R(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => o(null)
    ), u = a.querySelector("[data-fg-text]");
    ke(u), (l = a.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      const d = u ? u.value : "";
      c(() => o(d));
    });
  });
}
function zr({ title: e = "编辑摘要", time: t = "", mem: n = "" }) {
  return new Promise((r) => {
    var u;
    const i = de(r), { backdrop: s, close: o } = pe(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">时间</span>
          <input type="text" class="fg-input" data-fg-time value="${R(t)}" placeholder="${R(Re)}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">摘要</span>
          <textarea class="fg-textarea" data-fg-mem rows="5">${R(n)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => i(null)
    ), a = s.querySelector("[data-fg-time]"), c = s.querySelector("[data-fg-mem]");
    ke(c), (u = s.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
      o(() => i({
        time: a ? a.value : "",
        mem: c ? c.value : ""
      }));
    });
  });
}
function Ut({ title: e = "伏笔", initial: t = null }) {
  return new Promise((n) => {
    var u;
    const r = de(n), { backdrop: i, close: s } = pe(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">名称</span>
          <input type="text" class="fg-input" data-fg-name value="${R((t == null ? void 0 : t.name) || "")}" placeholder="如：铁箱钥匙">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">核心线索</span>
          <textarea class="fg-textarea" data-fg-detail rows="2" placeholder="一句影响主线或关系的线索">${R((t == null ? void 0 : t.detail) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">可能走向</span>
          <textarea class="fg-textarea" data-fg-direction rows="2" placeholder="一句可能的后续方向">${R((t == null ? void 0 : t.direction) || "")}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => r(null)
    ), o = i.querySelector("[data-fg-name]"), a = i.querySelector("[data-fg-detail]"), c = i.querySelector("[data-fg-direction]");
    ke(o), (u = i.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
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
function Ot({ title: e, initial: t = null } = {}) {
  const n = !!t, r = e || (n ? `编辑 · ${t.name}` : "新增角色");
  return new Promise((i) => {
    var d;
    const s = de(i), { backdrop: o, close: a } = pe(
      r,
      `
        <label class="fg-field">
          <span class="fg-field-label">姓名</span>
          <input type="text" class="fg-input" data-fg-name value="${R((t == null ? void 0 : t.name) || "")}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">外貌</span>
          <textarea class="fg-textarea" data-fg-appearance rows="2">${R((t == null ? void 0 : t.appearance) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">生日</span>
          <input type="text" class="fg-input" data-fg-birthday value="${R((t == null ? void 0 : t.birthday) || "")}" placeholder="${R(Nn)} 或 MM-DD，可留空">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), c = o.querySelector("[data-fg-name]"), u = o.querySelector("[data-fg-appearance]"), l = o.querySelector("[data-fg-birthday]");
    ke(n ? u : c), (d = o.querySelector("[data-fg-confirm]")) == null || d.addEventListener("click", () => {
      const f = ((c == null ? void 0 : c.value) || "").trim();
      if (!f) {
        c == null || c.focus();
        return;
      }
      a(() => s({
        name: f,
        appearance: ((u == null ? void 0 : u.value) || "").trim(),
        birthday: ((l == null ? void 0 : l.value) || "").trim()
      }));
    });
  });
}
function ve({ title: e, message: t, confirmText: n = "删除" }) {
  return new Promise((r) => {
    var a;
    const i = de(r), { backdrop: s, close: o } = pe(
      e,
      `<p class="fg-dialog-text">${R(t)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${R(n)}</button>
      `,
      () => i(!1)
    );
    (a = s.querySelector("[data-fg-confirm]")) == null || a.addEventListener("click", () => o(() => i(!0)));
  });
}
function Gr({ baseUrl: e = "", apiKey: t = "", model: n = "", onFetchModels: r }) {
  return new Promise((i) => {
    var p;
    const s = de(i), o = String(n || "").trim(), { backdrop: a, close: c } = pe(
      "副 API 配置",
      `
        <label class="fg-field">
          <span class="fg-field-label">地址</span>
          <input type="url" class="fg-input" data-fg-url value="${R(e)}" placeholder="https://api.openai.com/v1" autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">密钥</span>
          <input type="password" class="fg-input" data-fg-key value="${R(t)}" placeholder="sk-..." autocomplete="off">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">模型</span>
          <div class="fg-model-row">
            <select class="fg-select" data-fg-model></select>
            <button type="button" class="fg-icon-btn" data-fg-fetch aria-label="拉取模型" title="拉取模型">${D.reset}</button>
          </div>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => s(null)
    ), u = a.querySelector("[data-fg-url]"), l = a.querySelector("[data-fg-key]"), d = a.querySelector("[data-fg-model]"), f = a.querySelector("[data-fg-fetch]");
    function y(w, g) {
      if (!d) return;
      const m = [], $ = /* @__PURE__ */ new Set();
      g && !$.has(g) && ($.add(g), m.push(g));
      for (const x of w)
        !x || $.has(x) || ($.add(x), m.push(x));
      if (m.length === 0) {
        d.innerHTML = '<option value="">请拉取模型</option>', d.value = "";
        return;
      }
      d.innerHTML = m.map((x) => `<option value="${R(x)}">${R(x)}</option>`).join(""), d.value = g || m[0];
    }
    y([], o), ke(u), f == null || f.addEventListener("click", async () => {
      if (typeof r == "function") {
        f.disabled = !0, f.innerHTML = D.spinner;
        try {
          const w = await r({
            baseUrl: String((u == null ? void 0 : u.value) || "").trim(),
            apiKey: String((l == null ? void 0 : l.value) || "").trim()
          });
          if (!f.isConnected) return;
          const g = String((d == null ? void 0 : d.value) || "").trim();
          y(w, g && w.includes(g) ? g : w[0] || g);
        } catch {
        } finally {
          f.isConnected && (f.disabled = !1, f.innerHTML = D.reset);
        }
      }
    }), (p = a.querySelector("[data-fg-confirm]")) == null || p.addEventListener("click", () => {
      c(() => s({
        baseUrl: String((u == null ? void 0 : u.value) || "").trim(),
        apiKey: String((l == null ? void 0 : l.value) || "").trim(),
        model: String((d == null ? void 0 : d.value) || "").trim()
      }));
    });
  });
}
function Kr({ localVersion: e, remoteVersion: t, changelogText: n, onUpdate: r }) {
  return new Promise((i) => {
    var f;
    const s = de(i), o = n && n.trim() ? n.trim() : "未找到 CHANGELOG.md，可直接从仓库拉取更新。", { backdrop: a, close: c } = pe(
      "发现新版本",
      `
        <div class="fg-update-log">${R(o)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => s(!1),
      `
        <div class="fg-update-meta"><span class="fg-version-num">v${R(e)}</span>${D.arrowRight}<span class="fg-version-num">v${R(t)}</span></div>
      `
    );
    (f = a.querySelector(".fg-dialog")) == null || f.classList.add("fg-dialog-wide");
    const u = a.querySelector("[data-fg-confirm]"), l = a.querySelector("[data-fg-error]");
    let d = !1;
    u == null || u.addEventListener("click", async () => {
      if (!d) {
        d = !0, u.disabled = !0, u.innerHTML = `${D.spinner}<span>更新中</span>`, l && (l.textContent = "");
        try {
          await r(), c(() => s(!0)), window.location.reload();
        } catch (y) {
          d = !1, u.disabled = !1, u.textContent = "更新", l && (l.textContent = (y == null ? void 0 : y.message) || String(y));
        }
      }
    });
  });
}
const Xr = "0.1.5", Zr = "https://github.com/Lorenzzz-Elio/fate-glimmer", bn = {
  version: Xr,
  homePage: Zr
}, at = "main";
function _e(e) {
  return typeof e != "string" ? "" : e.trim().replace(/^[vV]/, "").trim();
}
function Bt(e) {
  const n = _e(e).match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return n ? [
    parseInt(n[1] ?? "0", 10),
    parseInt(n[2] ?? "0", 10),
    parseInt(n[3] ?? "0", 10)
  ] : null;
}
function ct(e, t) {
  const n = Bt(e), r = Bt(t);
  if (!n || !r) return 0;
  for (let i = 0; i < 3; i++) {
    if (n[i] > r[i]) return 1;
    if (n[i] < r[i]) return -1;
  }
  return 0;
}
function Wr(e) {
  try {
    const t = new URL(e);
    if (t.hostname !== "github.com") return null;
    const n = t.pathname.split("/").filter(Boolean);
    return n.length < 2 ? null : { owner: n[0], repo: n[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}
function jt({ owner: e, repo: t, branch: n = at, filePath: r }) {
  return `https://raw.githubusercontent.com/${e}/${t}/${n}/${r}`;
}
function Jr(e, t = "fate-glimmer") {
  if (typeof e != "string" || !e) return t;
  const n = e.match(/\/third-party\/([^/?#]+)\//);
  return n != null && n[1] ? decodeURIComponent(n[1]) : t;
}
function Qr(e) {
  const n = String(e || "").trim().match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return n ? n[1] : "";
}
function ei(e) {
  const t = String(e || "").split(/\r?\n/), n = [];
  let r = null;
  for (const i of t) {
    const s = i.match(/^##\s+(.+)\s*$/);
    if (s) {
      r && n.push(r), r = { version: Qr(s[1]), lines: [] };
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
function ti(e, t, n) {
  const r = String(e || "").trim();
  if (!r) return { mode: "empty", text: "" };
  const i = ei(r);
  if (!i.length)
    return { mode: "raw", text: r };
  const s = _e(t), o = _e(n), c = i.filter((l) => l.version ? ct(l.version, s) > 0 && (o ? ct(l.version, o) <= 0 : !0) : !1).map((l) => `## ${l.version}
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
const ze = _e(bn.version), ni = bn.homePage, ri = Jr(import.meta.url, "fate-glimmer");
let lt = {
  status: "idle",
  localVersion: ze,
  remoteVersion: "",
  changelogText: "",
  error: ""
}, Ae = null;
function Me(e, t = {}) {
  return lt = {
    status: e,
    localVersion: ze,
    remoteVersion: "",
    changelogText: "",
    error: "",
    ...t
  }, lt;
}
async function qt(e, t = !1) {
  const n = await fetch(e, { cache: "no-store" });
  if (!n.ok) throw new Error(`HTTP ${n.status}`);
  return t ? n.json() : n.text();
}
function Ht() {
  return lt;
}
function ii() {
  return Ae || (Ae = (async () => {
    Me("checking");
    const e = Wr(ni);
    if (!e) return Me("error", { error: "未配置 GitHub 仓库地址" });
    try {
      const t = await qt(
        jt({ ...e, branch: at, filePath: "manifest.json" }),
        !0
      ), n = _e(t == null ? void 0 : t.version);
      if (!n) throw new Error("远端版本号无效");
      if (ct(n, ze) <= 0)
        return Me("up-to-date", { remoteVersion: n });
      const r = await qt(
        jt({ ...e, branch: at, filePath: "CHANGELOG.md" })
      ).catch(() => "");
      return Me("update-available", {
        remoteVersion: n,
        changelogText: ti(r, ze, n).text
      });
    } catch (t) {
      return Me("error", { error: (t == null ? void 0 : t.message) || String(t) });
    }
  })().finally(() => {
    Ae = null;
  }), Ae);
}
function si(e) {
  return e.updateExtension(ri);
}
function me(e, t, n) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${R(e)}</span>
      <label class="fg-switch">
        <input type="checkbox" class="fg-native-hidden" ${n}${t ? " checked" : ""}>
        <span class="fg-switch-track"><span class="fg-switch-thumb"></span></span>
      </label>
    </div>
  `;
}
function nt(e, t, n, r = 0, i = 1e4) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${R(e)}</span>
      <input type="number" class="fg-input fg-input-num" ${n} value="${t}" min="${r}" max="${i}">
    </div>
  `;
}
function oi(e, t) {
  var F, h, k, z, G, X;
  const n = t.getSettings(), r = Ht(), i = n.inject.protocolTarget === ae.PRESET, s = i ? n.inject.protocolPresetDepth : n.inject.protocolChatDepth, o = !!((F = n.secondaryApi) != null && F.useForDigest);
  function a(v) {
    var T;
    const b = (((T = n.prompts) == null ? void 0 : T[v.key]) || "").trim().length > 0;
    return `
      <div class="fg-prompt-item" data-prompt-key="${R(v.key)}">
        <div class="fg-prompt-head" data-prompt-head>
          <div class="fg-card-title-group">
            <button type="button" class="fg-fold-trigger" data-action="toggle-prompt" aria-expanded="false"><span class="fg-chevron">${D.chevron}</span><span>${R(v.label)}</span></button>
            ${b ? '<span class="fg-pill" data-fg-custom-pill>已自定义</span>' : ""}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${R(v.key)}" aria-label="还原默认" title="还原默认">${D.reset}</button>
        </div>
        <div class="fg-collapse-grid" aria-hidden="true" inert>
          <div class="fg-collapse-inner"></div>
        </div>
      </div>
    `;
  }
  const c = ye.find((v) => v.key === ee.EXTRACT_PROTOCOL), u = ye.find((v) => v.key === ee.EXTRACT_STANDALONE), l = ye.filter(
    (v) => v.key !== ee.EXTRACT_PROTOCOL && v.key !== ee.EXTRACT_STANDALONE
  ), f = (c && u ? `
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
                <span class="fg-version-num">v${R(r.localVersion || "0.0.0")}</span>
                <span class="fg-version-status" data-fg-update-status></span>
              </div>
              <button type="button" class="fg-btn fg-btn-sm" data-action="check-update"></button>
            </div>
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${me("保留最近 N 层", n.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${nt("保留层数", n.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">副 API</div>
            ${me("摘要", !!((h = n.secondaryApi) != null && h.useForDigest), 'data-bind="secondaryApi.useForDigest"')}
            ${me("总结", !!((k = n.secondaryApi) != null && k.useForRollup), 'data-bind="secondaryApi.useForRollup"')}
            <div class="fg-setting-row">
              <div class="fg-setting-label fg-version-info">
                <span>接口</span>
                <span class="fg-version-status" data-fg-api-summary title="${R(((z = n.secondaryApi) == null ? void 0 : z.model) || "")}">${R(((G = n.secondaryApi) == null ? void 0 : G.model) || "")}</span>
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
                  <option value="${ae.CHAT}"${i ? "" : " selected"}>聊天中</option>
                  <option value="${ae.PRESET}"${i ? " selected" : ""}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${D.chevron}</span>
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
            ${nt("触发条数", n.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === te.DIGEST ? " is-active" : ""}" data-mode="${te.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${n.summary.sourceMode === te.BODY ? " is-active" : ""}" data-mode="${te.BODY}">通过正文</button>
              </div>
            </div>
            ${nt("输出上限", n.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 64e3)}
          </section>
        </div>
      </div>

      <section class="fg-group-card">
        <div class="fg-group-head">提示词</div>
        <div class="fg-prompt-list">${f}</div>
      </section>
    </div>
  `;
  function y(v, A, b) {
    const T = A.split(".");
    let M = v;
    for (let I = 0; I < T.length - 1; I++)
      M = M[T[I]];
    M[T[T.length - 1]] = b;
  }
  const p = e.querySelector(".fg-prompt-list"), w = e.querySelector("[data-fg-prompt-swap]"), g = e.querySelector('[data-fg-slot="protocol"]'), m = e.querySelector('[data-fg-slot="secondary"]'), $ = e.querySelector("[data-protocol-target]"), x = e.querySelector("[data-protocol-depth]"), _ = e.querySelector("[data-fg-api-summary]");
  function L(v, A) {
    const b = v == null ? void 0 : v.querySelector(".fg-card-title-group");
    if (!b) return;
    const T = b.querySelector("[data-fg-custom-pill]");
    if (A && !T) {
      const M = document.createElement("span");
      M.className = "fg-pill", M.setAttribute("data-fg-custom-pill", ""), M.textContent = "已自定义", b.appendChild(M);
    } else !A && T && T.remove();
  }
  function H(v) {
    var V;
    const A = v.getAttribute("data-prompt-key"), b = ye.find((ne) => ne.key === A), T = v.querySelector(".fg-collapse-inner");
    if (!b || !T || T.childElementCount > 0) return;
    const I = ((V = t.getSettings().prompts) == null ? void 0 : V[b.key]) || "" || b.defaultText;
    T.innerHTML = `
      <div class="fg-prompt-body">
        <textarea id="${R(b.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${R(b.key)}" rows="${b.rows}" spellcheck="false">${R(I)}</textarea>
      </div>
    `;
    const B = T.querySelector("[data-prompt-input]");
    B == null || B.addEventListener("input", () => {
      const ne = B.value, Q = ne === b.defaultText ? "" : ne;
      t.updateSettings((Ue) => {
        Ue.prompts[b.key] = Q;
      }), L(v, Q.trim().length > 0), t.refreshTokensOnly();
    });
  }
  function U(v, A) {
    var T;
    if (!v) return;
    A && H(v), v.classList.toggle("is-open", A), (T = v.querySelector('[data-action="toggle-prompt"]')) == null || T.setAttribute("aria-expanded", String(A));
    const b = v.querySelector(".fg-collapse-grid");
    b && (b.toggleAttribute("aria-hidden", !A), b.inert = !A);
  }
  function C(v) {
    e.querySelectorAll("[data-protocol-row]").forEach((b) => {
      b.classList.toggle("is-disabled", v);
    }), $ && ($.disabled = v), x && (x.disabled = v);
    const A = v ? g : m;
    U(A == null ? void 0 : A.querySelector("[data-prompt-key]"), !1), w == null || w.classList.toggle("is-secondary", v), g && (g.toggleAttribute("aria-hidden", v), g.inert = v), m && (m.toggleAttribute("aria-hidden", !v), m.inert = !v);
  }
  e.querySelectorAll("[data-bind]").forEach((v) => {
    const A = v.getAttribute("data-bind"), b = v.type === "checkbox", T = v.type === "number";
    v.addEventListener("change", async () => {
      const M = b ? v.checked : T ? Number(v.value) : v.value.trim();
      if (t.updateSettings((V) => y(V, A, M)), A === "secondaryApi.useForDigest" && C(!!M), A === "enabled" && !M) {
        const V = t.extractRunner.isRunning() || t.summaryRunner.isRunning();
        t.extractRunner.cancelAll({ silent: !V }), t.summaryRunner.cancelAll({ silent: !V });
      }
      const I = A === "enabled" || A.startsWith("visibility."), B = A === "enabled";
      await t.reconcile({
        syncVisibility: I,
        rerenderBubbles: B,
        refreshUI: !1
      });
    });
  }), (X = e.querySelector('[data-action="config-secondary-api"]')) == null || X.addEventListener("click", async () => {
    const v = t.getSettings().secondaryApi || {}, A = await Gr({
      baseUrl: v.baseUrl,
      apiKey: v.apiKey,
      model: v.model,
      onFetchModels: (T) => t.llmService.fetchModels(T)
    });
    if (!A) return;
    const b = t.updateSettings((T) => {
      T.secondaryApi.baseUrl = A.baseUrl, T.secondaryApi.apiKey = A.apiKey, T.secondaryApi.model = A.model;
    });
    _ && (_.textContent = b.secondaryApi.model || "", _.title = b.secondaryApi.model || "");
  }), $ == null || $.addEventListener("change", async () => {
    const v = $.value, A = t.updateSettings((b) => {
      b.inject.protocolTarget = v;
    });
    x && (x.value = String(
      A.inject.protocolTarget === ae.PRESET ? A.inject.protocolPresetDepth : A.inject.protocolChatDepth
    )), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  }), x == null || x.addEventListener("change", async () => {
    const v = Number(x.value), A = t.updateSettings((b) => {
      b.inject.protocolTarget === ae.PRESET ? b.inject.protocolPresetDepth = v : b.inject.protocolChatDepth = v;
    });
    x.value = String(
      A.inject.protocolTarget === ae.PRESET ? A.inject.protocolPresetDepth : A.inject.protocolChatDepth
    ), await t.reconcile({ syncVisibility: !1, refreshUI: !1 });
  });
  const E = e.querySelectorAll("[data-source-mode] [data-mode]");
  E.forEach((v) => {
    v.addEventListener("click", () => {
      const A = v.getAttribute("data-mode");
      t.updateSettings((b) => {
        b.summary.sourceMode = A;
      }), E.forEach((b) => b.classList.toggle("is-active", b === v));
    });
  }), p == null || p.addEventListener("click", async (v) => {
    const A = v.target.closest('[data-action="reset-prompt"]');
    if (A) {
      const M = A.getAttribute("data-key"), I = ye.find((ne) => ne.key === M), B = A.closest("[data-prompt-key]");
      t.resetPrompt(M), await t.refreshTokensOnly();
      const V = B == null ? void 0 : B.querySelector("[data-prompt-input]");
      V && I && (V.value = I.defaultText), L(B, !1);
      return;
    }
    const b = v.target.closest("[data-prompt-head]");
    if (!b) return;
    const T = b.closest("[data-prompt-key]");
    T && U(T, !T.classList.contains("is-open"));
  });
  const S = e.querySelector('[data-action="check-update"]'), O = e.querySelector("[data-fg-update-status]"), q = {
    "up-to-date": () => "已是最新",
    "update-available": (v) => `发现 v${v.remoteVersion}`,
    error: (v) => v.error || "检查失败"
  };
  function P(v) {
    var T;
    if (!S) return;
    const A = v.status === "checking";
    if (S.disabled = A, S.innerHTML = A ? `${D.spinner}<span>检查中</span>` : `<span>${v.status === "update-available" ? "查看更新" : "检查更新"}</span>`, !O) return;
    const b = ((T = q[v.status]) == null ? void 0 : T.call(q, v)) || "";
    O.textContent = b, O.title = b;
  }
  function j(v) {
    Kr({
      localVersion: v.localVersion,
      remoteVersion: v.remoteVersion,
      changelogText: v.changelogText,
      onUpdate: () => si(t.host)
    });
  }
  P(r), S == null || S.addEventListener("click", async () => {
    const v = Ht();
    if (v.status === "update-available") {
      j(v);
      return;
    }
    P({ ...v, status: "checking" });
    const A = await ii();
    S.isConnected && (P(A), A.status === "update-available" && j(A));
  });
}
function ai(e, t) {
  const n = Zt(e.birthday, t), r = n !== null ? `<span class="fg-pill">${n}岁</span>` : "", i = e.birthday ? `<span class="fg-meta">${R(e.birthday)}</span>` : "";
  return `
    <article class="fg-card fg-char-card" data-char-name="${R(e.name)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-card-title">${R(e.name)}</span>
          ${r}
          ${i}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-char" aria-label="编辑">${D.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-char" aria-label="删除">${D.trash}</button>
        </div>
      </div>
      ${e.appearance ? `<div class="fg-item-text">${R(e.appearance)}</div>` : ""}
    </article>
  `;
}
function ci(e, t) {
  const n = String(t || "").trim().toLowerCase();
  return n ? e.filter(
    (r) => [r.name, r.appearance, r.birthday].some(
      (i) => String(i || "").toLowerCase().includes(n)
    )
  ) : e;
}
function li(e, { onToggleRealm: t } = {}) {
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
    var y, p, w;
    l.innerHTML = `
      <div class="fg-view-stack" data-fg-characters-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="命运无新意" title="命运无新意">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${R(n)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="add-char" aria-label="新增角色" title="新增角色">${D.plus}</button>
            </div>
          </div>
        </div>
        <div class="fg-view-stack" data-fg-characters-content></div>
      </div>
    `, (y = l.querySelector('[data-action="toggle-realm"]')) == null || y.addEventListener("click", () => {
      t == null || t();
    });
    const d = l.querySelector(".fg-search-input");
    let f = !1;
    d == null || d.addEventListener("compositionstart", () => {
      f = !0, i && (clearTimeout(i), i = null);
    }), d == null || d.addEventListener("compositionend", () => {
      f = !1, n = d.value, c(l);
    }), d == null || d.addEventListener("input", () => {
      f || (n = d.value, o(l));
    }), (p = l.querySelector('[data-action="add-char"]')) == null || p.addEventListener("click", async () => {
      const g = await Ot();
      g && Lt(e.host, g) && await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
    }), (w = l.querySelector("[data-fg-characters-content]")) == null || w.addEventListener("click", async (g) => {
      const m = g.target.closest("[data-action]");
      if (!m) return;
      const $ = m.closest("[data-char-name]"), x = $ == null ? void 0 : $.getAttribute("data-char-name");
      if (!x) return;
      const _ = r.find((H) => H.name === x);
      if (!_) return;
      const L = m.getAttribute("data-action");
      if (L === "edit-char") {
        const H = await Ot({ initial: _ });
        if (!H) return;
        Lt(e.host, H, x) && await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
      } else if (L === "del-char") {
        if (!await ve({
          title: "删除角色",
          message: `确认移除「${x}」？`
        })) return;
        Mr(e.host, x) && await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
      }
    });
  }
  function c(l) {
    const d = l.querySelector("[data-fg-characters-content]");
    if (!d) return;
    const f = e.getState();
    r = f.characters || [];
    const y = ci(r, n), p = n.trim().length > 0, w = y.length ? y.map((g) => ai(g, f.time)).join("") : p ? `
          <div class="fg-empty">
            ${D.empty}
            <span>无匹配角色</span>
          </div>
        ` : `
          <div class="fg-empty" aria-label="暂无角色">
            <span class="fg-sigil fg-sigil-avalon fg-empty-sigil" aria-hidden="true"></span>
          </div>
        `;
    d.innerHTML = `<div class="fg-char-grid">${w}</div>`;
  }
  function u(l, { animateRealmFrom: d = null } = {}) {
    l.querySelector("[data-fg-characters-view]") || a(l);
    const f = l.querySelector("[data-fg-realm-stage]");
    f && (d === "timeline" ? f.innerHTML = `<span class="fg-realm-glyph is-leaving">${D.apple}</span><span class="fg-realm-glyph is-entering">${D.fate}</span>` : f.children.length || (f.innerHTML = `<span class="fg-realm-glyph is-current">${D.fate}</span>`));
    const y = l.querySelector(".fg-search-input");
    y && document.activeElement !== y && y.value !== n && (y.value = n), c(l);
  }
  return { render: u, resetQuery: s };
}
function Ee(e, t) {
  return String(e).padStart(t, "0");
}
function Ft(e, t, n, r, i, s, o, a) {
  const c = n - e, u = r - t, l = Math.hypot(c, u), d = -u / l * a, f = c / l * a, y = [];
  for (let p = 0; p < i; p++) {
    const w = p / (i - 1), g = e + c * w, m = t + u * w, $ = p % 5 === 0, x = $ ? o : s;
    y.push(
      `<line x1="${g.toFixed(1)}" y1="${m.toFixed(1)}" x2="${(g + d * x).toFixed(1)}" y2="${(m + f * x).toFixed(1)}" stroke-width="${$ ? "0.9" : "0.65"}"/>`
    );
  }
  return y.join("");
}
const ui = `<svg class="fg-time-geo" viewBox="0 0 323 298" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
    ${Ft(113.5, 58.5, 75, 126, 26, 3.5, 6.2, 1)}
    ${Ft(226.5, 189, 183.5, 264.5, 27, 3.5, 6.2, -1)}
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
function fi(e) {
  const t = Le(e);
  if (!t)
    return `<span class="fg-time-text fg-time-plaster">${R(e || "未记录")}</span>`;
  const n = Ee(t.year, 4), r = Ee(t.month, 2), i = Ee(t.day, 2), s = `${Ee(t.hour, 2)}:${Ee(t.minute, 2)}`;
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
function di(e, t) {
  var i, s, o;
  const n = t.getState(), r = n.clues.length ? n.clues.map(
    (a) => `
        <article class="fg-card fg-clue-card" data-clue-name="${R(a.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${R(a.name)}</span>
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${D.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${D.trash}</button>
            </div>
          </div>
          ${a.detail ? `<div class="fg-clue-detail">${R(a.detail)}</div>` : ""}
          ${a.direction ? `<div class="fg-clue-dir">${R(a.direction)}</div>` : ""}
        </article>
      `
  ).join("") : `
      <div class="fg-empty">
        ${D.empty}
        <span>暂无伏笔</span>
      </div>
    `;
  e.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${ui}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${fi(n.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title"><span class="fg-accent-icon">${D.clue}</span><span class="fg-section-text">伏笔</span></div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${D.plus}</button>
      </div>

      <div class="fg-clue-grid">${r}</div>
    </div>
  `, (i = e.querySelector('[data-action="edit-time"]')) == null || i.addEventListener("click", async () => {
    const a = await hn({
      title: "编辑时间",
      value: n.time || "",
      rows: 2,
      placeholder: Re
    });
    a !== null && kr(t.host, a) && await t.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
  }), (s = e.querySelector('[data-action="add-clue"]')) == null || s.addEventListener("click", async () => {
    const a = await Ut({ title: "新增伏笔" });
    a && Rt(t.host, a) && await t.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
  }), (o = e.querySelector(".fg-clue-grid")) == null || o.addEventListener("click", async (a) => {
    var f;
    const c = a.target.closest("[data-action]");
    if (!c) return;
    const u = (f = c.closest("[data-clue-name]")) == null ? void 0 : f.getAttribute("data-clue-name");
    if (!u) return;
    const l = n.clues.find((y) => y.name === u);
    if (!l) return;
    const d = c.getAttribute("data-action");
    if (d === "edit-clue") {
      const y = await Ut({ title: "编辑伏笔", initial: l });
      if (!y) return;
      Rt(t.host, y, u) && await t.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
    } else if (d === "del-clue") {
      if (!await ve({
        title: "删除伏笔",
        message: `确认移除「${u}」？`
      })) return;
      Ar(t.host, u) && await t.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
    }
  });
}
function vn(e, t, n) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${R(e)}" data-select-kind="${t}"${n ? " checked" : ""}>
      <span class="fg-check-box">${D.check}</span>
    </label>
  `;
}
function pi(e, t) {
  return `
    <div class="fg-child-item" data-digest-uid="${R(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${R(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${t ? " disabled" : ""}>${D.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${D.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${D.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${R(e.mem)}</div>
    </div>
  `;
}
function mi(e, t, n) {
  const r = `r:${e.id}`, i = t.has(r), s = !e.collapsed || e.forceOpen, o = e.sourceMode === te.BODY ? "正文" : "摘要";
  return `
    <article class="fg-card fg-rollup-card${s ? " is-open" : ""}${i ? " is-selected" : ""}" data-rollup-id="${R(e.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${vn(r, "rollup", i)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${s}"><span class="fg-chevron">${D.chevron}</span><span class="fg-card-title">第 ${R(e.floorRangeLabel)} 层</span></button>
          <span class="fg-pill">${e.digestCount} 条</span>
          <span class="fg-pill">${o}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${D.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${D.trash}</button>
        </div>
      </div>

      <div class="fg-preview-grid">
        <div class="fg-collapse-inner">
          <div class="fg-item-text fg-rollup-preview">${R(e.text)}</div>
        </div>
      </div>

      <div class="fg-collapse-grid">
        <div class="fg-collapse-inner">
          <div class="fg-child-list">
            ${e.children.map((a) => pi(a, n)).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}
function gi(e, t, n) {
  const r = `d:${e.uid}`, i = t.has(r);
  return `
    <article class="fg-card fg-digest-card${i ? " is-selected" : ""}" data-digest-uid="${R(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${vn(r, "digest", i)}
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${R(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="regen-digest" aria-label="重新生成" title="重新生成"${n ? " disabled" : ""}>${D.reset}</button>
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${D.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${D.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${R(e.mem)}</div>
    </article>
  `;
}
function yi(e, { onToggleRealm: t } = {}) {
  let n = "";
  const r = /* @__PURE__ */ new Set();
  let i = [], s = /* @__PURE__ */ new Set(), o = null;
  function a() {
    n = "", r.clear(), o && (clearTimeout(o), o = null);
  }
  function c(g) {
    o && clearTimeout(o), o = setTimeout(() => {
      o = null, p(g);
    }, 80);
  }
  function u(g) {
    return e.host.getChat().find(($) => re($) === g) || null;
  }
  function l(g, { busy: m, disabled: $, label: x, idleIcon: _ }) {
    if (!g) return;
    g.disabled = $, g.setAttribute("aria-label", x), g.title = x;
    const L = m ? "busy" : "idle";
    g.dataset.iconState !== L && (g.dataset.iconState = L, g.innerHTML = m ? D.spinner : _);
  }
  function d(g) {
    var _, L, H;
    g.innerHTML = `
      <div class="fg-view-stack" data-fg-memory-view>
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            <button type="button" class="fg-icon-btn fg-search-realm-btn" data-action="toggle-realm" aria-label="多苹果之地" title="多苹果之地">
              <span class="fg-realm-stage" data-fg-realm-stage></span>
            </button>
            <span class="fg-search-divider" aria-hidden="true"></span>
            <input type="search" class="fg-search-input" value="${R(n)}" placeholder="搜索">
            <div class="fg-search-actions">
              <button type="button" class="fg-icon-btn" data-action="backfill"></button>
              <button type="button" class="fg-icon-btn" data-action="summarize"></button>
            </div>
          </div>
        </div>
        <div class="fg-memory-content" data-fg-memory-content>
          <div class="fg-batch-slot" data-fg-batch-slot aria-hidden="true" inert>
            <div class="fg-collapse-inner">
              <div class="fg-batch-bar">
                <span class="fg-meta fg-batch-count" data-fg-batch-count></span>
                <div class="fg-row-actions">
                  <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="全选" title="全选">${D.selectAll}</button>
                  <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${D.trash}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="fg-list" data-fg-memory-list></div>
        </div>
      </div>
    `, (_ = g.querySelector('[data-action="toggle-realm"]')) == null || _.addEventListener("click", () => {
      t == null || t();
    });
    const m = g.querySelector(".fg-search-input");
    let $ = !1;
    m == null || m.addEventListener("compositionstart", () => {
      $ = !0, o && (clearTimeout(o), o = null);
    }), m == null || m.addEventListener("compositionend", () => {
      $ = !1, n = m.value, p(g);
    }), m == null || m.addEventListener("input", () => {
      $ || (n = m.value, c(g));
    }), (L = g.querySelector('[data-action="backfill"]')) == null || L.addEventListener("click", async () => {
      const U = e.getSettings(), C = e.extractRunner.getMissingCount();
      if (C <= 0 || e.extractRunner.isRunning()) return;
      const E = await Nt({
        title: "补全缺失摘要",
        unit: "层数",
        availableCount: C,
        defaultCount: U.summary.defaultManualBatch,
        confirmIcon: D.memory
      });
      if (!E) return;
      const S = e.extractRunner.backfillMissing(E.count);
      w(g), await S;
    }), (H = g.querySelector('[data-action="summarize"]')) == null || H.addEventListener("click", async () => {
      const U = e.getSettings(), C = e.summaryRunner.getAvailableCount();
      if (C <= 0) return;
      const E = await Nt({
        availableCount: C,
        defaultCount: U.summary.defaultManualBatch
      });
      E && (e.updateSettings((S) => {
        S.summary.defaultManualBatch = E.count;
      }), await e.summaryRunner.run({
        count: E.count,
        mode: U.summary.sourceMode,
        trigger: "manual"
      }));
    });
    const x = g.querySelector("[data-fg-memory-content]");
    x == null || x.addEventListener("change", (U) => {
      var S;
      const C = U.target.closest("[data-select-key]");
      if (!C) return;
      const E = C.getAttribute("data-select-key");
      C.checked ? r.add(E) : r.delete(E), (S = C.closest(".fg-card")) == null || S.classList.toggle("is-selected", C.checked), f(g);
    }), x == null || x.addEventListener("click", async (U) => {
      const C = U.target.closest("[data-action]");
      if (!C) return;
      const E = C.getAttribute("data-action");
      if (E === "toggle-all") {
        r.size === s.size ? r.clear() : s.forEach((S) => r.add(S)), y(g);
        return;
      }
      if (E === "batch-delete") {
        if (!await ve({
          title: "批量删除",
          message: `确认删除选中的 ${r.size} 项？`
        })) return;
        const O = [];
        let q = !1;
        const P = (j) => e.host.getPromptMessageText(j);
        for (const j of r)
          if (j.startsWith("r:"))
            O.push(j.slice(2));
          else if (j.startsWith("d:")) {
            const F = u(j.slice(2));
            F && Ct(F, N, P) && (q = !0);
          }
        O.length > 0 && jr(e.host, O), r.clear(), q && await e.host.saveChat(), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        return;
      }
      if (E === "toggle-rollup" || E === "edit-rollup" || E === "del-rollup") {
        const S = C.closest("[data-rollup-id]"), O = S == null ? void 0 : S.getAttribute("data-rollup-id"), q = O ? i.find((P) => P.id === O) : null;
        if (!q) return;
        if (E === "toggle-rollup") {
          const P = Or(e.host, O);
          if (P === null) return;
          const j = !P;
          S.classList.toggle("is-open", j), C.setAttribute("aria-expanded", String(j)), await e.reconcile({ syncVisibility: !1, refreshUI: !1 });
        } else if (E === "edit-rollup") {
          const P = await hn({
            title: `编辑第 ${q.floorRangeLabel} 层总结`,
            value: q.text,
            rows: 8
          });
          if (P === null) return;
          Ur(e.host, O, P), await e.reconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await ve({
            title: "删除总结",
            message: `删除后将恢复第 ${q.floorRangeLabel} 层的摘要列表。`
          })) return;
          Br(e.host, O), r.delete(`r:${O}`), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
        }
        return;
      }
      if (E === "regen-digest" || E === "edit-digest" || E === "del-digest") {
        const S = C.closest("[data-digest-uid]"), O = S == null ? void 0 : S.getAttribute("data-digest-uid"), q = O ? u(O) : null;
        if (!q) return;
        if (E === "regen-digest") {
          if (!await ve({
            title: "重新生成",
            message: "确认重新生成该楼层摘要？将覆盖当前摘要。",
            confirmText: "生成"
          })) return;
          e.extractRunner.regenerate(O) && w(g);
        } else if (E === "edit-digest") {
          const P = ie(q, K), j = await zr({
            title: "编辑摘要",
            time: (P == null ? void 0 : P.time) || "",
            mem: (P == null ? void 0 : P.mem) || ""
          });
          if (!j) return;
          Tr(q, j.mem, j.time, N, (F) => e.host.getPromptMessageText(F)), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        } else {
          if (!await ve({
            title: "删除摘要",
            message: "确认删除该楼层摘要？"
          })) return;
          Ct(q, N, (j) => e.host.getPromptMessageText(j)), r.delete(`d:${O}`), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 });
        }
      }
    });
  }
  function f(g) {
    const m = g.querySelector("[data-fg-batch-slot]");
    if (!m) return;
    const $ = r.size > 0;
    if (m.classList.toggle("is-open", $), m.setAttribute("aria-hidden", String(!$)), m.inert = !$, !$) return;
    const x = m.querySelector("[data-fg-batch-count]");
    x && (x.textContent = `已选 ${r.size} 项`);
    const _ = s.size > 0 && r.size === s.size, L = m.querySelector('[data-action="toggle-all"]');
    if (L) {
      const H = _ ? "取消全选" : "全选";
      L.setAttribute("aria-label", H), L.title = H;
      const U = _ ? "deselect" : "select";
      L.dataset.iconState !== U && (L.dataset.iconState = U, L.innerHTML = _ ? D.deselectAll : D.selectAll);
    }
  }
  function y(g) {
    const m = g.querySelector("[data-fg-memory-list]");
    m && m.querySelectorAll("[data-select-key]").forEach(($) => {
      var _;
      const x = r.has($.getAttribute("data-select-key"));
      $.checked !== x && ($.checked = x), (_ = $.closest(".fg-card")) == null || _.classList.toggle("is-selected", x);
    }), f(g);
  }
  function p(g) {
    const m = g.querySelector("[data-fg-memory-list]");
    if (!m) return;
    const $ = e.host.getChat();
    i = Ye(e.host);
    const x = _r($, i, n), _ = e.extractRunner.isRunning(), L = /* @__PURE__ */ new Set();
    for (const U of x)
      L.add(U.kind === "rollup" ? `r:${U.id}` : `d:${U.uid}`);
    s = L;
    for (const U of Array.from(r))
      L.has(U) || r.delete(U);
    const H = x.length ? x.map((U) => U.kind === "rollup" ? mi(U, r, _) : gi(U, r, _)).join("") : n.trim() ? `
        <div class="fg-empty">
          ${D.empty}
          <span>无匹配记录</span>
        </div>
      ` : `
        <div class="fg-empty" aria-label="暂无摘要">
          <span class="fg-sigil fg-sigil-fate fg-empty-sigil" aria-hidden="true"></span>
        </div>
      `;
    m.innerHTML = H, f(g);
  }
  function w(g, { animateRealmFrom: m = null } = {}) {
    g.querySelector("[data-fg-memory-view]") || d(g);
    const $ = g.querySelector("[data-fg-realm-stage]");
    $ && (m === "characters" ? $.innerHTML = `<span class="fg-realm-glyph is-leaving">${D.fate}</span><span class="fg-realm-glyph is-entering">${D.apple}</span>` : $.children.length || ($.innerHTML = `<span class="fg-realm-glyph is-current">${D.apple}</span>`));
    const x = g.querySelector(".fg-search-input");
    x && document.activeElement !== x && x.value !== n && (x.value = n);
    const _ = e.summaryRunner.getAvailableCount(), L = e.summaryRunner.isRunning(), H = e.extractRunner.getMissingCount(), U = e.extractRunner.isRunning();
    l(g.querySelector('[data-action="backfill"]'), {
      busy: U,
      disabled: H === 0 || U,
      label: `补全缺失摘要（${H}）`,
      idleIcon: D.memory
    }), l(g.querySelector('[data-action="summarize"]'), {
      busy: L,
      disabled: _ === 0 || L,
      label: "总结",
      idleIcon: D.sparkle
    }), p(g);
  }
  return { render: w, resetSelection: a };
}
const hi = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], we = 560, Y = 280, J = 280;
function $n(e, t) {
  return [
    `<defs><g id="${e}">${t}</g></defs>`,
    `<use href="#${e}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${e}" class="fg-carve-groove"/>`,
    `<use href="#${e}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`
  ].join("");
}
function xn(e, t, n, r, i, s, o, a, c) {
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
function ht(e, t, n, r, i = 10, s = "0.32") {
  const o = [`<circle cx="${e}" cy="${t}" r="${n}" stroke-width="1.1"/>`], a = r - n, c = t - n + 0.6;
  for (let u = 0; u < i; u++) {
    const l = u % 2 === 0, d = l ? a : a * 0.68, f = l ? n * 0.42 : n * 0.3;
    o.push(xn(e, t, c, d, f, l ? 1 : -1, u * 360 / i, s, "0.9"));
  }
  return o.join("");
}
function bi() {
  const e = [];
  for (let n = 0; n < 24; n++) {
    const r = n % 2 === 0, i = n % 6 === 0, s = i ? 44 : r ? 33 : 19, o = i ? 11.5 : r ? 8.5 : 5.5;
    e.push(
      xn(Y, J, J - 185, s, o, r ? 1 : -1, n * 15, r ? "0.26" : "0.18", i ? "1.1" : "0.85")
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
function vi() {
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
  const t = [0, 45, 90, 135].map((s) => `<line x1="${Y}" y1="166" x2="${Y}" y2="394" stroke-width="0.55" opacity="${s % 90 === 0 ? "0.35" : "0.2"}" transform="rotate(${s} ${Y} ${J})"/>`).join(""), n = hi.map(
    (s, o) => `<text x="${Y}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${o * 30} ${Y} ${J})">${s}</text>`
  ).join(""), r = Array.from({ length: 12 }, (s, o) => {
    const a = o * 30 + 15;
    return `<circle cx="${Y}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${a} ${Y} ${J})"/>`;
  }).join(""), i = [
    bi(),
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
    $n("fg-clock-dial-def", i),
    "</svg>"
  ].join("");
}
function Vt(e, t) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${e}" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t}</svg>`,
    "</div>"
  ].join("");
}
const $i = [
  '<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>',
  '<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>',
  ht(Y, 168, 7.5, 22, 8, "0.32"),
  `<circle cx="${Y}" cy="338" r="5" stroke-width="1.1"/>`
].join(""), xi = [
  '<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>',
  ht(Y, 134, 6.2, 20, 10, "0.3"),
  '<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>',
  '<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>'
].join(""), wi = [
  ht(Y, J, 8.5, 19, 8, "0.26"),
  `<circle cx="${Y}" cy="${J}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${Y}" cy="${J}" r="2.2" fill="currentColor" stroke="none"/>`
].join(""), Ti = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  vi(),
  Vt("fg-clock-hour", $i),
  Vt("fg-clock-minute", xi),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${we} ${we}" fill="none" stroke="currentColor" aria-hidden="true">${$n("fg-clock-pivot-def", wi)}</svg>`,
  "</div>"
].join(""), Ce = [
  { id: "state", num: "I", label: "状态", title: qe, sub: "FATE · GLIMMER", icon: D.state },
  { id: "memory", num: "II", label: "记忆", title: "命运无新意", sub: "NIHIL NOVI SUB SOLE", icon: D.memory },
  { id: "settings", num: "III", label: "设置", title: "在故事之外", sub: "BEYOND THE TALE", icon: D.settings }
], ki = 1400;
function Yt(e) {
  return Ce.find((t) => t.id === e) || Ce[0];
}
function Ai(e, t) {
  const n = document.createElement(t ? "h2" : "div");
  n.className = `fg-title-layer${t ? " is-current" : " is-leaving"}`, t || n.setAttribute("aria-hidden", "true");
  const r = R(e);
  return n.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${r}</span></span><span class="fg-title-reflect" aria-hidden="true">${r}</span>`, n;
}
function zt(e, t, n) {
  const r = document.createElement("span");
  return r.className = `${e}${n ? " is-current" : " is-leaving"}`, r.setAttribute("aria-hidden", "true"), r.textContent = t, r;
}
function rt(e, t, n, r, i) {
  if (!e) return;
  if (!i || n === null) {
    e.replaceChildren(t(r, !0));
    return;
  }
  const s = t(r, !0);
  s.classList.add("is-entering"), e.replaceChildren(t(n, !1), s);
}
function Mi(e) {
  let t = "memory", n = "timeline", r = null, i = !1, s = null, o = null, a = null, c = null, u = null, l = null, d = null, f = null, y = null, p = null, w = null, g = null, m = null, $ = null;
  function x(b, T) {
    b && (b.classList.contains(T) && (b.classList.remove(T), b.offsetWidth), b.classList.add(T));
  }
  function _() {
    const b = n;
    n = b === "characters" ? "timeline" : "characters", r = b, S("memory", !0), q(!0);
  }
  const L = yi(e, { onToggleRealm: _ }), H = li(e, { onToggleRealm: _ });
  function U(b) {
    return b === "memory" && n === "characters" ? { title: "多苹果之地", sub: "PARADISUS IN EREMO" } : Yt(b);
  }
  function C() {
    m && clearTimeout(m), m = setTimeout(() => {
      o == null || o.querySelectorAll(".is-leaving").forEach((b) => b.remove()), o == null || o.querySelectorAll(".is-entering, .fg-stagger").forEach((b) => {
        b.classList.remove("is-entering", "fg-stagger");
      }), a == null || a.classList.remove("is-rippling"), m = null;
    }, ki);
  }
  function E(b = !1) {
    if (!p) return;
    const T = Math.max(0, Ce.findIndex((B) => B.id === t)), M = Ce[T];
    p.style.transform = `translateX(${T * 100}%)`, o == null || o.querySelectorAll(".fg-tab").forEach((B) => {
      const V = B.getAttribute("data-tab") === t;
      B.classList.toggle("is-active", V), B.setAttribute("aria-selected", String(V));
    });
    const I = w == null ? void 0 : w.querySelector(".fg-tab-indicator-num.is-current");
    rt(
      w,
      (B, V) => zt("fg-tab-indicator-num", B, V),
      I ? I.textContent || "" : null,
      M.num,
      b
    );
  }
  function S(b, T) {
    var V;
    if (!c || !u) return;
    const M = U(b), I = c.querySelector(".fg-title-layer.is-current"), B = u.querySelector(".fg-masthead-sub.is-current");
    if (c.style.setProperty("--fg-title-chars", String(Array.from(M.title).length)), rt(
      c,
      Ai,
      I ? ((V = I.querySelector(".fg-title-main")) == null ? void 0 : V.textContent) || "" : null,
      M.title,
      T
    ), rt(
      u,
      (ne, Q) => zt("fg-masthead-sub", ne, Q),
      B ? B.textContent || "" : null,
      M.sub,
      T
    ), !T || !I) {
      a == null || a.classList.remove("is-rippling");
      return;
    }
    x(a, "is-rippling"), C();
  }
  function O() {
    if (!l) return;
    const b = l.querySelectorAll(".fg-card, .fg-group-card, .fg-empty"), T = Math.min(b.length, 12);
    let M = !1;
    for (let I = 0; I < T; I++) {
      const B = b[I];
      B.classList.contains("fg-stagger") && (B.classList.remove("fg-stagger"), M = !0), B.style.setProperty("--fg-i", String(Math.min(I, 10)));
    }
    M && l.offsetWidth;
    for (let I = 0; I < T; I++)
      b[I].classList.add("fg-stagger");
  }
  function q(b = !1) {
    if (!l) return;
    const T = r;
    r = null, t === "state" ? di(l, e) : t === "memory" ? n === "characters" ? H.render(l, { animateRealmFrom: T }) : L.render(l, { animateRealmFrom: T }) : oi(l, e), b && (O(), x(l, "is-entering"), C());
  }
  function P(b) {
    if (!d || !b) return;
    const T = Number(b.total) || 0, M = Number(b.state) || 0, I = Number(b.memory) || 0;
    d.innerHTML = `总计 <strong>${T}</strong> tok`, f && (f.textContent = `记忆 ${I} · 状态 ${M}`);
  }
  function j(b) {
    if (!y) return;
    const T = (b == null ? void 0 : b.type) || "idle", M = (b == null ? void 0 : b.text) || "";
    y.className = `fg-status-bar${T !== "idle" && M ? ` is-visible is-${T}` : ""}`, y.innerHTML = M ? `${T === "busy" ? D.spinner : ""}<span>${R(M)}</span>` : "";
  }
  function F() {
    var T;
    if (s) return;
    const b = Yt(t);
    s = document.createElement("div"), s.className = "fg-overlay", s.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${R(qe)}">
        ${Ti}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${D.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${Ce.map(
      (M) => `
              <button type="button" class="fg-tab" role="tab" data-tab="${M.id}"><span class="fg-btn-icon">${M.icon}</span><span class="fg-btn-label">${M.label}</span></button>
            `
    ).join("")}
          </nav>
        </header>

        <div class="fg-status-bar" data-fg-status aria-live="polite"></div>
        <main class="fg-body" data-fg-body></main>

        <footer class="fg-footer">
          <span class="fg-footer-breakdown" data-fg-token-breakdown>记忆 0 · 状态 0</span>
          <span class="fg-footer-total" data-fg-tokens>总计 <strong>0</strong> tok</span>
        </footer>
      </section>
    `, document.body.appendChild(s), o = s.querySelector(".fg-panel"), a = s.querySelector("[data-fg-masthead]"), c = s.querySelector("[data-fg-title-stage]"), u = s.querySelector("[data-fg-sub-stage]"), l = s.querySelector("[data-fg-body]"), d = s.querySelector("[data-fg-tokens]"), f = s.querySelector("[data-fg-token-breakdown]"), y = s.querySelector("[data-fg-status]"), p = s.querySelector("[data-fg-indicator]"), w = s.querySelector("[data-fg-indicator-num]"), s.addEventListener("click", (M) => {
      M.target === s && k();
    }), (T = s.querySelector("[data-fg-close]")) == null || T.addEventListener("click", k), s.querySelectorAll(".fg-tab").forEach((M) => {
      M.addEventListener("click", () => {
        const I = M.getAttribute("data-tab");
        if (I) {
          if (I === t) {
            I === "memory" && n === "characters" && _();
            return;
          }
          t = I, E(!0), S(I, !0), q(!0);
        }
      });
    }), document.addEventListener("keydown", (M) => {
      M.key === "Escape" && i && !document.querySelector(".fg-dialog-backdrop") && k();
    }), E(), S(b.id, !1), P(e.getTokenStats()), j(e.getStatus());
  }
  function h() {
    F(), gn(s), i = !0, $ == null || $(), $ = yn(s), q(!0), P(e.getTokenStats()), j(e.getStatus()), requestAnimationFrame(() => s.classList.add("is-open"));
  }
  function k() {
    !s || !i || (i = !1, $ == null || $(), $ = null, s.classList.remove("is-open"));
  }
  function z() {
    i ? k() : h();
  }
  function G() {
    const b = document.getElementById("extensionsMenu");
    if (!b) return !1;
    if (document.getElementById("fg-extensions-menu-btn")) return !0;
    const T = document.createElement("div");
    T.id = "fg-extensions-menu-btn", T.className = "fg-menu-entry", T.setAttribute("role", "button"), T.setAttribute("tabindex", "0"), T.innerHTML = `<span class="fg-menu-icon">${D.glimmer}</span><span class="fg-menu-text">${R(qe)}</span>`;
    const M = () => {
      b.style.display = "none", z();
    };
    return T.addEventListener("click", M), T.addEventListener("keydown", (I) => {
      (I.key === "Enter" || I.key === " ") && (I.preventDefault(), M());
    }), b.appendChild(T), !0;
  }
  function X() {
    G() || (g = new MutationObserver(() => {
      G() && g && (g.disconnect(), g = null);
    }), g.observe(document.body, { childList: !0, subtree: !0 }));
  }
  function v() {
    i && q(!1);
  }
  function A() {
    !i || t !== "memory" || !l || n !== "timeline" || L.render(l);
  }
  return {
    mount: X,
    open: h,
    close: k,
    refresh: v,
    refreshMemory: A,
    updateTokens: P,
    updateStatus: j,
    resetSelection: () => {
      L.resetSelection(), H.resetQuery();
    }
  };
}
function Ei({ host: e }) {
  const t = Dn((h) => e.countTokens(h)), n = _n({ host: e });
  let r = be(e), i = { type: "idle", text: "" }, s = { state: 0, memory: 0, total: 0 }, o = null, a = null, c = null, u = null, l = null, d = 0, f = 0, y = !1, p = null;
  function w(h = {}) {
    return ot(e.getChat(), K, h);
  }
  function g(h) {
    var k;
    l && (clearTimeout(l), l = null), i = h || { type: "idle", text: "" }, p == null || p.updateStatus(i), i.type !== "idle" && i.text && ((k = e.notify) == null || k.call(e, i.type, i.text, qe)), i.type !== "idle" && i.type !== "busy" && (l = setTimeout(() => {
      i = { type: "idle", text: "" }, p == null || p.updateStatus(i);
    }, 4500));
  }
  async function m() {
    r = be(e);
    const h = e.getChat(), k = Ye(e), z = { excludeTail: d }, G = w(z), X = Ir(h, k, r, z), { characters: v, memory: A, state: b, text: T } = er(
      r,
      G,
      X
    ), M = Et(r), { protocolTarget: I, protocolChatDepth: B } = r.inject;
    T ? e.setPrompt(Oe.CONTEXT, T, wt, Sn, Tt) : e.clearPrompt(Oe.CONTEXT), M && I === ae.CHAT ? e.setPrompt(Oe.PROTOCOL, M, wt, B, Tt) : e.clearPrompt(Oe.PROTOCOL);
    const V = await t.measureSections({
      characters: v,
      memory: A,
      state: b,
      protocol: M
    });
    s = {
      memory: V.characters + V.memory + V.protocol,
      state: V.state,
      total: V.total
    }, p == null || p.updateTokens(s);
  }
  async function $() {
    const h = fe(e);
    if (!h) return;
    const k = e.getChat(), z = Vr(
      k,
      h.rollups,
      r,
      h.hiddenByPluginUids,
      { excludeTail: d }
    ), G = h.hiddenByPluginUids.join(","), X = z.nextPluginHiddenUids.join(",");
    h.hiddenByPluginUids = z.nextPluginHiddenUids;
    let v = G !== X;
    for (const [A, b] of z.hideRanges)
      await e.hideRange(A, b, !1), v = !0;
    for (const [A, b] of z.unhideRanges)
      await e.hideRange(A, b, !0), v = !0;
    v && e.saveMetadata();
  }
  function x(h) {
    const k = Array.isArray(h == null ? void 0 : h.messageIds) ? h.messageIds.filter(Number.isInteger) : [];
    return Number.isInteger(h == null ? void 0 : h.messageId) && k.push(h.messageId), k;
  }
  function _(h, k) {
    const z = !!(h != null && h.syncAll || k.syncAll);
    return {
      syncAll: z,
      ensureUids: !!(h != null && h.ensureUids || k.ensureUids),
      messageId: null,
      messageIds: z ? [] : Array.from(/* @__PURE__ */ new Set([...x(h), ...x(k)])),
      extractMessageId: k.extractMessageId ?? (h == null ? void 0 : h.extractMessageId) ?? null,
      syncVisibility: !!(h != null && h.syncVisibility || k.syncVisibility),
      rerenderBubbles: !!(h != null && h.rerenderBubbles || k.rerenderBubbles),
      checkAuto: !!(h != null && h.checkAuto || k.checkAuto),
      checkExtract: !!(h != null && h.checkExtract || k.checkExtract),
      persistChat: !!(h != null && h.persistChat || k.persistChat),
      refreshUI: !!(h != null && h.refreshUI || k.refreshUI)
    };
  }
  async function L(h) {
    var z, G;
    let k = h;
    for (; k; ) {
      const X = f;
      r = be(e);
      const v = e.getChat();
      let A = !1;
      const b = (M) => e.getPromptMessageText(M);
      if (k.syncAll)
        A = wr(v, N, b);
      else {
        k.ensureUids && (A = cn(v));
        for (const M of x(k))
          v[M] && fn(v[M], N, b) && (A = !0);
      }
      if (Dr(e), k.syncVisibility && (await $(), X !== f)) {
        k = a, a = null;
        continue;
      }
      if (k.rerenderBubbles) {
        y = !0;
        try {
          e.rerenderAiMessages();
        } finally {
          y = !1;
        }
      }
      if (await m(), X !== f) {
        k = a, a = null;
        continue;
      }
      if (A && k.persistChat && (await e.saveChat(), X !== f)) {
        k = a, a = null;
        continue;
      }
      if (k.refreshUI && (p == null || p.refresh()), a) {
        k = a, a = null;
        continue;
      }
      let T = !1;
      if (k.checkExtract && d === 0 && r.enabled && ((z = r.secondaryApi) != null && z.useForDigest) && Number.isInteger(k.extractMessageId)) {
        const M = v[k.extractMessageId], I = M && !M.is_user ? re(M) : "";
        I && (T = O.enqueue(I, { force: !1 }));
      }
      k.checkAuto && ((G = r.secondaryApi) != null && G.useForDigest && (T || O.isRunning()) || S.maybeAutoRun()), k = null;
    }
  }
  function H(h = {}) {
    const k = {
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
    return o ? (a = _(a, k), o) : (o = L(k).finally(() => {
      o = null;
    }), o);
  }
  function U() {
    u && (clearTimeout(u), u = null), c = null;
  }
  function C(h = {}, k = 30) {
    c = _(c, h), !u && (u = setTimeout(() => {
      u = null;
      const z = c;
      c = null, z && H(z);
    }, k));
  }
  const E = () => H({
    syncAll: !1,
    syncVisibility: !0,
    checkAuto: !1,
    refreshUI: !0
  }), S = qr({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: g,
    onStateChange: () => p == null ? void 0 : p.refreshMemory(),
    onAfterChange: E
  }), O = Cr({
    host: e,
    llmService: n,
    getSettings: () => r,
    onStatus: g,
    onAfterFloor: E,
    onQueueDrained: ({ wroteAny: h }) => {
      var k;
      p == null || p.refresh(), h && ((k = r.secondaryApi) != null && k.useForDigest) && S.maybeAutoRun();
    }
  }), q = {
    host: e,
    llmService: n,
    getSettings: () => r,
    updateSettings(h) {
      return r = ir(e, h), r;
    },
    resetPrompt(h) {
      return r = sr(e, h), r;
    },
    getState: w,
    getTokenStats: () => s,
    getStatus: () => i,
    summaryRunner: S,
    extractRunner: O,
    reconcile: H,
    refreshTokensOnly: m,
    saveChatAndReconcile: async (h = {}) => {
      await e.saveChat(), await H(h);
    }
  };
  p = Mi(q), p.mount();
  const P = e.eventTypes;
  e.on(P.CHAT_CHANGED, () => {
    f += 1, a = null, d = 0, U(), S.cancelAll(), O.cancelAll(), p == null || p.resetSelection(), C({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 50);
  }), e.on(P.CHAT_COMPLETION_PROMPT_READY, (h) => {
    if (n.isMainCallActive() || (r = be(e), r.inject.protocolTarget !== ae.PRESET)) return;
    const k = Et(r);
    k && Zn(h == null ? void 0 : h.chat, k, r.inject.protocolPresetDepth);
  }), e.on(P.GENERATION_AFTER_COMMANDS, (h, k, z) => {
    var X;
    if (z || h !== "swipe") return;
    const G = e.getChat();
    if (!(!G.length || (X = G[G.length - 1]) != null && X.is_user))
      return d = 1, U(), H({
        syncAll: !1,
        syncVisibility: !0,
        refreshUI: !1
      });
  });
  const j = () => {
    d !== 0 && (d = 0, C({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !0
    }, 30));
  };
  e.on(P.GENERATION_ENDED, j), e.on(P.GENERATION_STOPPED, j);
  function F(h, k = {}, z = 30) {
    const G = typeof h == "number" || typeof h == "string" && h.trim() !== "" ? Number(h) : NaN, X = Number.isInteger(G) && G >= 0;
    C({
      syncAll: !X,
      messageId: X ? G : null,
      syncVisibility: !0,
      refreshUI: !0,
      ...k,
      ...k.checkExtract ? { extractMessageId: X ? G : null } : {}
    }, z);
  }
  return e.on(P.MESSAGE_RECEIVED, (h) => {
    d = 0, F(h, { checkExtract: !0, checkAuto: !0, persistChat: !0 }, 40);
  }), e.on(P.MESSAGE_SENT, () => {
    C({ ensureUids: !0, syncVisibility: !0, refreshUI: !0 }, 40);
  }), e.on(P.MESSAGE_SWIPED, (h) => {
    F(h, { checkExtract: !0, persistChat: !0 });
  }), e.on(P.MESSAGE_SWIPE_DELETED, (h) => {
    F(h == null ? void 0 : h.messageId, { persistChat: !0 });
  }), e.on(P.MESSAGE_EDITED, (h) => {
    F(h, { persistChat: !0 });
  }), e.on(P.MESSAGE_DELETED, () => (d = 0, S.cancelAll(), O.cancelAll(), U(), H({ syncAll: !0, syncVisibility: !0, refreshUI: !0 }))), e.on(P.CHARACTER_MESSAGE_RENDERED, (h) => {
    y || F(h, {}, 80);
  }), e.on(P.USER_MESSAGE_RENDERED, () => {
    C({ syncAll: !1, syncVisibility: !0, refreshUI: !1 }, 80);
  }), e.installPromptTagFilter({
    tagName: N,
    shouldStrip: () => !!r.enabled
  }), e.installTagFilter({
    tagName: N,
    shouldHide: () => !!r.enabled
  }), H({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }), q;
}
const Gt = Symbol.for("fateGlimmer.preparePromptPatched");
function Si() {
  var e, t;
  return globalThis.DOMPurify || ((t = (e = globalThis.SillyTavern) == null ? void 0 : e.libs) == null ? void 0 : t.DOMPurify) || null;
}
function Ci(e, t) {
  if (e.tagName !== "P" || e.children.length !== 1 || e.children[0].tagName !== t) return !1;
  for (const n of e.childNodes)
    if (n.nodeType === 3 && n.data.trim()) return !1;
  return !0;
}
function Ri(e) {
  if (e.nextSibling) return;
  let t = e.previousSibling;
  for (; t && t.nodeType === 3 && !t.data.trim(); )
    t = t.previousSibling;
  t && t.nodeName === "BR" && t.remove();
}
function Li(e) {
  return !e || e.role !== "assistant" || !e.name ? !1 : typeof e.identifier == "string" ? e.identifier.startsWith("chatHistory-") : !e.system_prompt && !e.marker;
}
function Pi() {
  let e = !1, t = !1;
  function n() {
    return En();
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
      await kn(r, i, s);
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
      return vt();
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
      const s = r != null && r.is_user ? xt.USER_INPUT : xt.AI_OUTPUT;
      return An(i, s, { isPrompt: !0 });
    },
    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName: r, shouldStrip: i }) {
      var c;
      if (t) return !1;
      const s = (c = Mn) == null ? void 0 : c.prototype;
      if (!s || typeof s.preparePrompt != "function") return !1;
      if (s.preparePrompt[Gt])
        return t = !0, !0;
      const o = s.preparePrompt, a = function(l, d = null) {
        const f = o.call(this, l, d);
        return i() && Li(f) && typeof f.content == "string" && (f.content = Ke(f.content, r)), f;
      };
      return a[Gt] = !0, s.preparePrompt = a, t = !0, !0;
    },
    // Strip the record element during ST's own DOMPurify pass before message mount.
    installTagFilter({ tagName: r, shouldHide: i }) {
      if (e) return !1;
      const s = Si();
      if (!(s != null && s.addHook)) return !1;
      const o = String(r || "").toUpperCase();
      return o ? (s.addHook("beforeSanitizeElements", (a, c, u) => {
        var l;
        if (!(!(u != null && u.MESSAGE_SANITIZE) || !i()) && !(!a || a.nodeType !== 1) && !((l = a.closest) != null && l.call(a, "pre, code"))) {
          if (Ci(a, o)) {
            a.textContent = "", a.remove();
            return;
          }
          a.tagName === o && (Ri(a), a.textContent = "", a.remove());
        }
      }), e = !0, !0) : !1;
    },
    // Only invoked when the user explicitly toggles tag hiding so live message DOM/iframes stay untouched otherwise.
    rerenderAiMessages() {
      var s, o;
      const r = n(), i = document.querySelectorAll(".mes[mesid]");
      for (const a of i) {
        const c = Number(a.getAttribute("mesid")), u = (s = r.chat) == null ? void 0 : s[c];
        !Number.isInteger(c) || c < 0 || !u || u.is_user || (Tn(c, u, { rerenderMessage: !0 }), (o = r.eventSource) == null || o.emit(r.eventTypes.CHARACTER_MESSAGE_RENDERED, c));
      }
    },
    async updateExtension(r) {
      var a, c;
      const i = ((a = $t) == null ? void 0 : a[`third-party/${r}`]) ?? ((c = $t) == null ? void 0 : c[r]), s = i ? i === "global" : !0, o = await fetch("/api/extensions/update", {
        method: "POST",
        headers: vt(),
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
function Kt() {
  const e = Pi();
  Ei({ host: e });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", Kt, { once: !0 }) : Kt();
