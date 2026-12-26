import { getRequestHeaders as At, updateMessageBlock as Ct } from "/script.js";
import { hideChatMessageRange as Rt } from "/scripts/chats.js";
import { extensionTypes as Fe } from "/scripts/extensions.js";
import { regex_placement as Ge, getRegexedString as Lt } from "/scripts/extensions/regex/engine.js";
import { PromptManager as It } from "/scripts/PromptManager.js";
import { getContext as Pt } from "/scripts/st-context.js";
const D = "fateGlimmer", Se = "一刻命运粼粼", j = "fgrec", ut = 1, he = {
  CONTEXT: `${D}_context`,
  PROTOCOL: `${D}_protocol`
}, ze = 1, Ye = 0, Ot = 9999, X = {
  CHAT: "chat",
  PRESET: "preset"
}, V = {
  DIGEST: "digest",
  BODY: "body"
}, W = {
  EXTRACT_PROTOCOL: "promptExtractProtocol",
  ROLLUP: "promptRollup",
  STATE_TEMPLATE: "promptStateTemplate",
  MEMORY_TEMPLATE: "promptMemoryTemplate"
}, H = {
  enabled: !0,
  inject: {
    state: !0,
    memory: !0,
    protocolTarget: X.CHAT,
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
    sourceMode: V.DIGEST,
    defaultManualBatch: 40,
    maxTokens: 1200
  }
};
function Nt(e) {
  const n = /* @__PURE__ */ new Map(), t = 240;
  function r() {
    if (n.size <= t) return;
    const i = n.keys(), s = n.size - t;
    for (let c = 0; c < s; c++) {
      const l = i.next();
      if (l.done) break;
      n.delete(l.value);
    }
  }
  async function o(i) {
    const s = String(i ?? "");
    if (!s) return 0;
    if (n.has(s))
      return n.get(s);
    const c = await e(s);
    if (!Number.isFinite(c) || c < 0)
      return 0;
    const l = Math.round(c);
    return n.set(s, l), r(), l;
  }
  async function a(i) {
    const s = Object.entries(i || {}), c = {};
    let l = 0;
    for (const [u, f] of s) {
      const m = await o(f);
      c[u] = m, l += m;
    }
    return { ...c, total: l };
  }
  return { count: o, measureSections: a };
}
const je = "YYYY-MM-DD HH:mm", Dt = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/;
function ie(e, n) {
  return String(e).padStart(n, "0");
}
function we(e) {
  const n = String(e ?? "").trim();
  if (!n) return null;
  const t = n.match(Dt);
  if (!t) return null;
  const r = Number(t[1]), o = Number(t[2]), a = Number(t[3]), i = t[4] !== void 0 ? Number(t[4]) : 0, s = t[5] ?? t[6], c = s !== void 0 ? Number(s) : 0;
  if (!Number.isInteger(r) || r < 0 || o < 1 || o > 12 || a < 1 || a > 31 || i < 0 || i > 23 || c < 0 || c > 59)
    return null;
  const l = /* @__PURE__ */ new Date(0);
  return l.setUTCFullYear(r, o - 1, a), l.getUTCFullYear() !== r || l.getUTCMonth() !== o - 1 || l.getUTCDate() !== a ? null : { year: r, month: o, day: a, hour: i, minute: c };
}
function ge(e) {
  const n = String(e ?? "").trim();
  if (!n) return "";
  const t = we(n);
  return t ? `${ie(t.year, 4)}-${ie(t.month, 2)}-${ie(t.day, 2)} ${ie(t.hour, 2)}:${ie(t.minute, 2)}` : n;
}
const Te = [
  {
    key: W.EXTRACT_PROTOCOL,
    label: "摘要要求",
    domId: "fg-prompt-extract-protocol",
    placeholders: [],
    rows: 10,
    defaultText: [
      "正文结束后在回复末尾输出记忆格式，time与mem必填，其余无变化项省略：",
      `<${j}>`,
      "time:具体时间",
      "clue:伏笔名|一句关键线索|可能走向",
      "-clue:伏笔名 （用于删除回收伏笔）",
      "mem:约100字客观视角第三人称摘要，概括本层核心事件、因果与互动双方结果",
      `</${j}>`,
      "规则：",
      `1.time必须使用 ${je} 格式，禁止模糊表达。`,
      "2.clue保持高门槛，只记录明显影响主线或核心关系的伏笔；同一伏笔有新进展/删除回收时复用原伏笔名重新输出即可更新。",
      "3.mem只写已发生的事实，约100字，单段表达，不堆砌修辞，不推测心理与后续。"
    ].join(`
`)
  },
  {
    key: W.ROLLUP,
    label: "总结要求",
    domId: "fg-prompt-rollup",
    placeholders: ["{{range}}", "{{sourceLabel}}", "{{items}}"],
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
    key: W.STATE_TEMPLATE,
    label: "状态注入",
    domId: "fg-prompt-state-template",
    placeholders: ["{{time}}", "{{clues}}"],
    rows: 6,
    defaultText: `[当前状态]
时间：{{time}}
伏笔：
{{clues}}`
  },
  {
    key: W.MEMORY_TEMPLATE,
    label: "记忆注入",
    domId: "fg-prompt-memory-template",
    placeholders: ["{{memory}}"],
    rows: 4,
    defaultText: `[前情记忆]
{{memory}}`
  }
], Ut = new Map(Te.map((e) => [e.key, e]));
function Me(e, n) {
  var o;
  const t = Ut.get(n);
  if (!t) return "";
  const r = (o = e == null ? void 0 : e.prompts) == null ? void 0 : o[n];
  return typeof r == "string" && r.trim().length > 0 ? r : t.defaultText;
}
const _t = 864e5, dt = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
function Ke(e) {
  return String(e).padStart(2, "0");
}
function ke({ year: e, month: n, day: t }) {
  const r = /* @__PURE__ */ new Date(0);
  return r.setUTCFullYear(e, n - 1, t), r.setUTCHours(0, 0, 0, 0), Math.round(r.getTime() / _t);
}
function jt(e, n) {
  let t = (n.year - e.year) * 12 + (n.month - e.month), r;
  if (n.day < e.day) {
    t -= 1;
    const o = /* @__PURE__ */ new Date(0), a = new Date(Date.UTC(n.year, n.month - 1, 0)).getUTCDate();
    o.setUTCFullYear(n.year, n.month - 2, Math.min(e.day, a)), r = ke(n) - ke({
      year: o.getUTCFullYear(),
      month: o.getUTCMonth() + 1,
      day: o.getUTCDate()
    });
  } else
    r = n.day - e.day;
  return r >= 15 && (t += 1), t;
}
function Vt(e, n) {
  let t = n.year - e.year;
  return (n.month < e.month || n.month === e.month && n.day < e.day) && (t -= 1), Math.max(1, t);
}
function Bt(e) {
  return e <= 11 ? `${dt[e]}年前` : `${e}年前`;
}
function Ht(e, n) {
  const t = String(e ?? "").trim();
  if (!t) return "";
  const r = we(t), o = we(n);
  if (!r || !o) return t;
  const a = ke(o) - ke(r);
  if (a < 0) return t;
  if (a === 0)
    return `今天 ${Ke(r.hour)}:${Ke(r.minute)}`;
  if (a === 1) return "昨天";
  if (a === 2) return "前天";
  if (a <= 5) return "几天前";
  if (a <= 11) return "一周前";
  if (a <= 20) return "半月前";
  if (a < 30) return "一个月前";
  if (a < 365) {
    const i = jt(r, o);
    return i <= 1 ? "一个月前" : i === 6 ? "半年前" : i >= 12 ? "一年前" : `${dt[i]}个月前`;
  }
  return Bt(Vt(r, o));
}
function Ve(e, n = {}) {
  return String(e || "").replace(/\{\{(\w+)\}\}/g, (t, r) => n[r] !== void 0 && n[r] !== null ? String(n[r]) : "");
}
function qt(e) {
  return !Array.isArray(e) || e.length === 0 ? "无" : e.map((n) => {
    const t = [n.name];
    return n.detail && t.push(n.detail), n.direction && t.push(`走向：${n.direction}`), `- ${t.join("｜")}`;
  }).join(`
`);
}
function Ft(e, n = "") {
  return !Array.isArray(e) || e.length === 0 ? "" : e.map((t) => {
    if (t.kind === "rollup")
      return `${t.floorRangeLabel ? `[第${t.floorRangeLabel}层]` : "[阶段总结]"}
${t.text}`;
    const r = t.time ? Ht(t.time, n) : "";
    return `${r ? `[${r}] ` : ""}${t.text}`;
  }).join(`

`);
}
function Xe(e) {
  var n;
  return !(e != null && e.enabled) || !((n = e == null ? void 0 : e.inject) != null && n.memory) ? "" : Me(e, W.EXTRACT_PROTOCOL).trim();
}
function Gt(e, n, t = 0) {
  if (!Array.isArray(e) || !n) return !1;
  const r = Math.max(0, Math.round(Number(t) || 0)), o = Math.max(0, e.length - r);
  return e.splice(o, 0, { role: "system", content: n }), !0;
}
function zt(e, n) {
  var o;
  if (!(e != null && e.enabled) || !((o = e == null ? void 0 : e.inject) != null && o.state)) return "";
  const t = !!(n != null && n.time), r = Array.isArray(n == null ? void 0 : n.clues) && n.clues.length > 0;
  return !t && !r ? "" : Ve(Me(e, W.STATE_TEMPLATE), {
    time: t ? n.time : "未知",
    clues: qt((n == null ? void 0 : n.clues) || [])
  }).trim();
}
function Yt(e, n, t = "") {
  var o;
  if (!(e != null && e.enabled) || !((o = e == null ? void 0 : e.inject) != null && o.memory)) return "";
  const r = Ft(n, t);
  return r ? Ve(Me(e, W.MEMORY_TEMPLATE), {
    memory: r
  }).trim() : "";
}
function Kt(e, n, t) {
  const r = Yt(e, t, (n == null ? void 0 : n.time) || ""), o = zt(e, n), a = [r, o].filter(Boolean).join(`

`);
  return { memory: r, state: o, text: a };
}
function Xt(e, { rangeLabel: n, mode: t, itemsText: r }) {
  const o = t === V.BODY ? "正文" : "摘要";
  return Ve(Me(e, W.ROLLUP), {
    range: n ? `第 ${n} 层` : "所选区间",
    sourceLabel: o,
    items: r || ""
  }).trim();
}
function te(e, n, t, r) {
  const o = Number(e);
  return Number.isFinite(o) ? Math.min(t, Math.max(n, Math.round(o))) : r;
}
function Zt(e, n) {
  return e === V.BODY || e === V.DIGEST ? e : n;
}
function ft(e) {
  const n = e && typeof e == "object" ? e : {}, t = n.inject && typeof n.inject == "object" ? n.inject : {}, r = n.visibility && typeof n.visibility == "object" ? n.visibility : {}, o = n.summary && typeof n.summary == "object" ? n.summary : {}, a = n.prompts && typeof n.prompts == "object" ? n.prompts : {}, i = Object.values(X), s = {};
  for (const c of Te)
    s[c.key] = typeof a[c.key] == "string" ? a[c.key] : "";
  return {
    version: ut,
    enabled: typeof n.enabled == "boolean" ? n.enabled : H.enabled,
    inject: {
      state: typeof t.state == "boolean" ? t.state : H.inject.state,
      memory: typeof t.memory == "boolean" ? t.memory : H.inject.memory,
      protocolTarget: i.includes(t.protocolTarget) ? t.protocolTarget : H.inject.protocolTarget,
      protocolChatDepth: te(t.protocolChatDepth, 0, 1e4, H.inject.protocolChatDepth),
      protocolPresetDepth: te(t.protocolPresetDepth, 0, 1e4, H.inject.protocolPresetDepth)
    },
    visibility: {
      enableKeepRecent: typeof r.enableKeepRecent == "boolean" ? r.enableKeepRecent : H.visibility.enableKeepRecent,
      keepRecentCount: te(r.keepRecentCount, 0, 500, H.visibility.keepRecentCount)
    },
    summary: {
      autoEnabled: typeof o.autoEnabled == "boolean" ? o.autoEnabled : H.summary.autoEnabled,
      autoTriggerCount: te(o.autoTriggerCount, 2, 500, H.summary.autoTriggerCount),
      sourceMode: Zt(o.sourceMode, H.summary.sourceMode),
      defaultManualBatch: te(o.defaultManualBatch, 1, 500, H.summary.defaultManualBatch),
      maxTokens: te(o.maxTokens, 100, 16e3, H.summary.maxTokens)
    },
    prompts: s
  };
}
function Wt(e, n) {
  return !(e != null && e.prompts) || !(n in e.prompts) ? e : {
    ...e,
    prompts: {
      ...e.prompts,
      [n]: ""
    }
  };
}
function ne(e) {
  const n = e.getExtensionSettings(), t = ft(n == null ? void 0 : n[D]);
  return n && typeof n == "object" && (n[D] = t), t;
}
function mt(e, n) {
  const t = ft(n), r = e.getExtensionSettings();
  return r && typeof r == "object" && (r[D] = t), e.saveSettings(), t;
}
function Qt(e, n) {
  const t = ne(e), r = structuredClone(t);
  return n(r), mt(e, r);
}
function Jt(e, n) {
  const t = ne(e);
  return mt(e, Wt(t, n));
}
function en(e) {
  return String(e).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function pt(e = j) {
  const n = en(e);
  return new RegExp(`<${n}\\b[^>]*>((?:(?!<${n}\\b[^>]*>)[\\s\\S])*?)<\\/${n}>`, "gi");
}
function tn(e, n = j) {
  if (typeof e != "string" || !e) return null;
  const t = pt(n);
  let r = null, o;
  for (; (o = t.exec(e)) !== null; )
    r = {
      raw: o[0],
      inner: o[1] || "",
      index: o.index,
      end: o.index + o[0].length
    };
  return r;
}
function gt(e, n = j) {
  if (typeof e != "string" || !e) return e ?? "";
  const t = pt(n);
  return t.test(e) ? (t.lastIndex = 0, e.replace(t, "").replace(/\n{3,}/g, `

`).trim()) : e;
}
function nn(e) {
  const n = String(e || "").split(/[|｜]/).map((r) => r.trim()), t = n[0] || "";
  return t ? {
    op: "upsert",
    name: t,
    detail: n[1] || "",
    direction: n.slice(2).join("｜").trim()
  } : null;
}
function rn(e) {
  const n = e.match(/^(-?\s*[a-zA-Z]+)\s*[:：]\s*(.*)$/);
  if (!n) return null;
  const t = n[1].replace(/\s+/g, "").toLowerCase(), r = n[2] ?? "";
  return t === "time" || t === "clue" || t === "-clue" || t === "mem" ? { key: t, value: r } : null;
}
function on(e, n = j) {
  const t = tn(e, n);
  if (!t)
    return {
      hasRecord: !1,
      raw: "",
      time: "",
      clues: [],
      mem: ""
    };
  let r = "", o = "";
  const a = [];
  let i = null, s = -1;
  const c = t.inner.replace(/\r\n?/g, `
`).split(`
`);
  for (const u of c) {
    const f = u.trim();
    if (!f) continue;
    const m = rn(f);
    if (m) {
      if (m.key === "time")
        r = m.value.trim(), i = "time", s = -1;
      else if (m.key === "clue")
        a.push({ type: "upsert", raw: m.value.trim() }), i = "clue", s = a.length - 1;
      else if (m.key === "-clue") {
        const h = m.value.trim();
        h && a.push({ type: "remove", raw: h }), i = null, s = -1;
      } else m.key === "mem" && (o = m.value.trim(), i = "mem", s = -1);
      continue;
    }
    i === "mem" ? o = o ? `${o}
${f}` : f : i === "clue" && s >= 0 ? a[s].raw += ` ${f}` : i === "time" && (r = r ? `${r} ${f}` : f);
  }
  const l = [];
  for (const u of a) {
    if (u.type === "remove") {
      const m = u.raw.split(/[|｜]/)[0].trim();
      m && l.push({ op: "remove", name: m, detail: "", direction: "" });
      continue;
    }
    const f = nn(u.raw);
    f && l.push(f);
  }
  return {
    hasRecord: !0,
    raw: t.raw,
    time: ge(r),
    clues: l,
    mem: o.trim()
  };
}
function Ae(e) {
  return String(Number.isInteger(e == null ? void 0 : e.swipe_id) && e.swipe_id >= 0 ? e.swipe_id : 0);
}
function an(e) {
  const n = String((e == null ? void 0 : e.name) || "").trim();
  if (!n) return null;
  const t = (e == null ? void 0 : e.op) === "remove" ? "remove" : "upsert";
  return {
    op: t,
    name: n,
    detail: t === "remove" ? "" : String((e == null ? void 0 : e.detail) || "").trim(),
    direction: t === "remove" ? "" : String((e == null ? void 0 : e.direction) || "").trim()
  };
}
function Ce(e) {
  if (!e || typeof e != "object") return null;
  const n = Array.isArray(e.clues) ? e.clues.map(an).filter(Boolean) : [];
  return {
    time: ge(e.time),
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
function Be(e) {
  const n = String(e || "");
  let t = 2166136261;
  for (let r = 0; r < n.length; r++)
    t ^= n.charCodeAt(r), t = Math.imul(t, 16777619);
  return `${n.length}:${(t >>> 0).toString(36)}`;
}
function sn(e, n = null, t = j, r = void 0) {
  const o = typeof (e == null ? void 0 : e.mes) == "string" ? e.mes : "", a = Be(o), s = on(typeof r == "string" ? r : o, t), c = (n == null ? void 0 : n.sourceHash) === a, l = !!(n != null && n.memEdited && c), u = !!(n != null && n.timeEdited && c);
  return {
    time: u ? n.time : s.time,
    clues: s.clues,
    mem: l ? n.mem : s.mem,
    raw: s.raw,
    hasRecord: s.hasRecord,
    memEdited: l,
    timeEdited: u,
    sourceHash: a,
    updatedAt: Date.now()
  };
}
function ye(e, n) {
  var o;
  const t = (o = e == null ? void 0 : e.extra) == null ? void 0 : o[n];
  if (!t || !t.swipes || typeof t.swipes != "object") return null;
  const r = t.swipes[Ae(e)];
  return Ce(r);
}
function ln(e, n = null, t = "fateGlimmer", r = {}) {
  var l, u, f, m;
  let o = "";
  const a = /* @__PURE__ */ new Map(), i = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), s = Array.isArray(e) ? e : [], c = Math.max(0, s.length - i);
  for (let h = 0; h < c; h++) {
    const w = s[h];
    if (w && !w.is_user) {
      const $ = ye(w, t);
      if ($) {
        $.time && (o = $.time);
        const d = ((u = (l = w.extra) == null ? void 0 : l[t]) == null ? void 0 : u.uid) || "";
        for (const p of $.clues) {
          const v = p.name.trim();
          v && (p.op === "remove" ? a.delete(v) : a.set(v, {
            name: v,
            detail: p.detail,
            direction: p.direction,
            // SillyTavern floors are 0-based messageId indices (#0, #1, ...).
            updatedFloor: h,
            updatedUid: d
          }));
        }
      }
    }
  }
  if (n && typeof n == "object") {
    typeof n.timeOverride == "string" && n.timeOverride.trim().length > 0 && (o = ge(n.timeOverride));
    const h = n.clueOverrides;
    if (h && typeof h == "object")
      for (const [w, $] of Object.entries(h)) {
        const d = String(($ == null ? void 0 : $.name) || w || "").trim();
        d && ($ != null && $.deleted ? a.delete(d) : $ && typeof $ == "object" && a.set(d, {
          name: d,
          detail: String($.detail || "").trim(),
          direction: String($.direction || "").trim(),
          updatedFloor: ((f = a.get(d)) == null ? void 0 : f.updatedFloor) ?? null,
          updatedUid: ((m = a.get(d)) == null ? void 0 : m.updatedUid) || "",
          manual: !0
        }));
      }
  }
  return {
    time: o,
    clues: Array.from(a.values())
  };
}
let Ie = 0;
function xe(e = "m") {
  return Ie = (Ie + 1) % 1e5, `${e}_${Date.now().toString(36)}_${Ie.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function He(e) {
  if (!e || typeof e != "object") return null;
  (!e.extra || typeof e.extra != "object") && (e.extra = {});
  let n = e.extra[D];
  return !n || typeof n != "object" ? (n = {
    uid: xe("m"),
    swipes: {}
  }, e.extra[D] = n) : ((!n.uid || typeof n.uid != "string") && (n.uid = xe("m")), (!n.swipes || typeof n.swipes != "object") && (n.swipes = {})), n;
}
function cn(e) {
  var r, o;
  if (!Array.isArray(e)) return !1;
  let n = !1;
  const t = /* @__PURE__ */ new Set();
  for (const a of e) {
    if (!a || typeof a != "object") continue;
    const i = !!((o = (r = a.extra) == null ? void 0 : r[D]) != null && o.uid), s = He(a);
    s && (i || (n = !0), t.has(s.uid) && (s.uid = xe("m"), n = !0), t.add(s.uid));
  }
  return n;
}
function yt(e, n = j, t = null) {
  if (!e || e.is_user) return !1;
  const r = He(e);
  if (!r) return !1;
  const o = Ae(e), a = Ce(r.swipes[o]), i = typeof t == "function" ? t(e) : void 0, s = sn(e, a, n, i);
  return a && a.sourceHash === s.sourceHash && a.hasRecord === s.hasRecord && a.raw === s.raw && a.time === s.time && a.mem === s.mem && a.memEdited === s.memEdited && a.timeEdited === s.timeEdited && a.clues.length === s.clues.length ? !1 : s.hasRecord || s.mem || s.time || s.clues.length > 0 || a ? (r.swipes[o] = s, !0) : !1;
}
function un(e, n = j, t = null) {
  if (!Array.isArray(e)) return !1;
  let r = cn(e);
  for (const o of e)
    !o || o.is_user || yt(o, n, t) && (r = !0);
  return r;
}
function dn(e, n, t = void 0) {
  if (!e || e.is_user) return !1;
  const r = He(e);
  if (!r) return !1;
  const o = Ae(e), a = Ce(r.swipes[o]), i = Be(e.mes || ""), s = String(n ?? "").trim(), c = t !== void 0 ? ge(t) : (a == null ? void 0 : a.time) || "", l = t !== void 0 ? !0 : !!(a != null && a.timeEdited), u = {
    time: c,
    clues: (a == null ? void 0 : a.clues) || [],
    mem: s,
    raw: (a == null ? void 0 : a.raw) || "",
    hasRecord: !!(a != null && a.hasRecord || s || c),
    memEdited: !0,
    timeEdited: l,
    sourceHash: i,
    updatedAt: Date.now()
  };
  return r.swipes[o] = u, !0;
}
function Ze(e) {
  var o;
  if (!e || e.is_user) return !1;
  const n = (o = e == null ? void 0 : e.extra) == null ? void 0 : o[D];
  if (!(n != null && n.swipes)) return !1;
  const t = Ae(e), r = Ce(n.swipes[t]);
  return r ? (n.swipes[t] = {
    ...r,
    mem: "",
    memEdited: !0,
    sourceHash: Be(e.mes || ""),
    updatedAt: Date.now()
  }, !0) : !1;
}
function F(e) {
  const n = e.getChatMetadata();
  if (!n || typeof n != "object") return null;
  (!n[D] || typeof n[D] != "object") && (n[D] = {
    version: ut,
    manualState: { timeOverride: null, clueOverrides: {} },
    rollups: [],
    hiddenByPluginUids: []
  });
  const t = n[D];
  return (!t.manualState || typeof t.manualState != "object") && (t.manualState = { timeOverride: null, clueOverrides: {} }), (!t.manualState.clueOverrides || typeof t.manualState.clueOverrides != "object") && (t.manualState.clueOverrides = {}), Array.isArray(t.rollups) || (t.rollups = []), Array.isArray(t.hiddenByPluginUids) || (t.hiddenByPluginUids = []), t;
}
function fn(e, n) {
  const t = F(e);
  if (!t) return;
  const r = ge(n);
  t.manualState.timeOverride = r || null, e.saveMetadata();
}
function We(e, { name: n, detail: t, direction: r }, o = "") {
  const a = F(e);
  if (!a) return;
  const i = String(n || "").trim();
  i && (o && o !== i && (a.manualState.clueOverrides[o] = { name: o, deleted: !0 }), a.manualState.clueOverrides[i] = {
    name: i,
    detail: String(t || "").trim(),
    direction: String(r || "").trim(),
    deleted: !1
  }, e.saveMetadata());
}
function mn(e, n) {
  const t = F(e);
  if (!t) return;
  const r = String(n || "").trim();
  r && (t.manualState.clueOverrides[r] = { name: r, deleted: !0 }, e.saveMetadata());
}
function Q(e) {
  var n, t;
  return ((t = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[D]) == null ? void 0 : t.uid) || "";
}
function Re(e) {
  const n = /* @__PURE__ */ new Map();
  if (!Array.isArray(e)) return n;
  for (const t of e)
    if (!(!t || !Array.isArray(t.messageUids)))
      for (const r of t.messageUids)
        r && n.set(r, t);
  return n;
}
function Le(e, n) {
  if (!Array.isArray(e) || !Array.isArray(n) || n.length === 0)
    return "";
  const t = new Set(n);
  let r = 1 / 0, o = -1;
  for (let a = 0; a < e.length; a++) {
    const i = Q(e[a]);
    if (i && t.has(i)) {
      const s = a;
      s < r && (r = s), s > o && (o = s);
    }
  }
  return o < 0 ? "" : r === o ? `${r}` : `${r}-${o}`;
}
function pn(e, n) {
  if (!Array.isArray(n) || n.length === 0) return { rollups: [], changed: !1 };
  const t = /* @__PURE__ */ new Set();
  if (Array.isArray(e))
    for (const a of e) {
      const i = Q(a);
      i && t.add(i);
    }
  let r = !1;
  const o = [];
  for (const a of n) {
    if (!a || !Array.isArray(a.messageUids)) {
      r = !0;
      continue;
    }
    const i = a.messageUids.filter((c) => t.has(c));
    if (i.length === 0) {
      r = !0;
      continue;
    }
    const s = Le(e, i);
    i.length !== a.messageUids.length || s !== a.floorRangeLabel ? (r = !0, o.push({ ...a, messageUids: i, floorRangeLabel: s })) : o.push(a);
  }
  return { rollups: o, changed: r };
}
function ht(e, n, t = null) {
  var c, l;
  const r = Re(n), o = [];
  if (!Array.isArray(e) || e.length === 0) return o;
  const a = !!((c = t == null ? void 0 : t.visibility) != null && c.enableKeepRecent), i = Math.max(0, Number((l = t == null ? void 0 : t.visibility) == null ? void 0 : l.keepRecentCount) || 0), s = a ? Math.max(0, e.length - i) : e.length;
  for (let u = 0; u < s; u++) {
    const f = e[u];
    if (!f || f.is_user) continue;
    const m = Q(f);
    if (!m || r.has(m)) continue;
    const h = ye(f, D);
    !h || !h.mem || o.push({
      index: u,
      floor: u,
      uid: m,
      time: h.time,
      mem: h.mem,
      message: f
    });
  }
  return o;
}
function gn(e, n, t, r = null) {
  const o = Math.max(1, Math.round(Number(t) || 0)), a = ht(e, n, r);
  if (a.length === 0) return null;
  const i = a.slice(0, o), s = i[0].index, c = i[i.length - 1].index, l = Re(n);
  let u = s;
  for (; u > 0; ) {
    const d = e[u - 1];
    if (!d || !d.is_user) break;
    const p = Q(d);
    if (p && l.has(p)) break;
    u -= 1;
  }
  const f = [], m = [];
  for (let d = u; d <= c; d++) {
    const p = e[d];
    if (!p) continue;
    const v = Q(p);
    !v || l.has(v) || (f.push({ index: d, floor: d, uid: v, message: p }), m.push(v));
  }
  const h = u, w = c, $ = h === w ? `${h}` : `${h}-${w}`;
  return {
    targets: i,
    includedMessages: f,
    messageUids: m,
    floorStart: h,
    floorEnd: w,
    floorRangeLabel: $,
    targetCount: i.length,
    availableCount: a.length
  };
}
function yn(e, n = V.DIGEST, t = j, r = {}, o = null) {
  if (!e) return "";
  if (n === V.BODY) {
    const a = r.user || "用户", i = r.char || "角色";
    return e.includedMessages.map((s) => {
      const c = s.message.name || (s.message.is_user ? a : i), l = typeof o == "function" ? o(s.message) : s.message.mes || "", u = gt(l, t).trim();
      return u ? `[第${s.floor}层 ${c}]
${u}` : "";
    }).filter(Boolean).join(`

`);
  }
  return e.targets.map((a) => `${a.time ? `[第${a.floor}层 ${a.time}] ` : `[第${a.floor}层] `}${a.mem}`).join(`
`);
}
function hn(e, n, t, r = {}) {
  var m, h;
  if (!Array.isArray(e) || e.length === 0) return [];
  const o = Re(n), a = !!((m = t == null ? void 0 : t.visibility) != null && m.enableKeepRecent), i = Math.max(0, Number((h = t == null ? void 0 : t.visibility) == null ? void 0 : h.keepRecentCount) || 0), s = Math.max(0, Number(r == null ? void 0 : r.excludeTail) || 0), c = Math.max(0, e.length - s), l = a ? Math.max(0, c - i) : 0, u = /* @__PURE__ */ new Set(), f = [];
  for (let w = 0; w < c; w++) {
    const $ = e[w];
    if (!$) continue;
    const d = Q($), p = d ? o.get(d) : null;
    if (p) {
      if (p.collapsed) {
        if (!u.has(p.id)) {
          u.add(p.id);
          const k = String(p.text || "").trim();
          k && f.push({
            kind: "rollup",
            id: p.id,
            floorRangeLabel: Le(e, p.messageUids),
            text: k
          });
        }
        continue;
      }
    } else if (!a || w >= l)
      continue;
    if ($.is_user) continue;
    const v = ye($, D);
    v != null && v.mem && f.push({
      kind: "digest",
      uid: d,
      floor: w,
      time: v.time,
      text: v.mem
    });
  }
  return f;
}
function bn(e, n, t = "") {
  const r = String(t || "").trim().toLowerCase(), o = Re(n), a = /* @__PURE__ */ new Set(), i = [], s = (...l) => r ? l.some((u) => String(u || "").toLowerCase().includes(r)) : !0;
  if (!Array.isArray(e)) return i;
  const c = /* @__PURE__ */ new Map();
  for (let l = 0; l < e.length; l++) {
    const u = e[l];
    if (!u || u.is_user) continue;
    const f = Q(u), m = ye(u, D);
    !f || !(m != null && m.mem) || c.set(f, {
      uid: f,
      floor: l,
      time: m.time,
      mem: m.mem,
      memEdited: m.memEdited
    });
  }
  for (let l = 0; l < e.length; l++) {
    const u = e[l];
    if (!u) continue;
    const f = Q(u), m = f ? o.get(f) : null;
    if (m) {
      if (a.has(m.id)) continue;
      a.add(m.id);
      const w = m.messageUids.map((p) => c.get(p)).filter(Boolean).reverse(), $ = Le(e, m.messageUids), d = w.some((p) => s(p.mem, p.time, `第${p.floor}层`));
      (s(m.text, $) || d) && i.push({
        kind: "rollup",
        id: m.id,
        floorRangeLabel: $,
        text: m.text,
        collapsed: !!m.collapsed,
        sourceMode: m.sourceMode || V.DIGEST,
        digestCount: w.length,
        children: d && !s(m.text, $) && r ? w.filter((p) => s(p.mem, p.time, `第${p.floor}层`)) : w,
        forceOpen: !!(r && d && !s(m.text, $))
      });
      continue;
    }
    const h = f ? c.get(f) : null;
    h && s(h.mem, h.time, `第${h.floor}层`) && i.push({
      kind: "digest",
      ...h
    });
  }
  return i.reverse();
}
function me(e) {
  const n = F(e);
  return n ? n.rollups : [];
}
function vn(e) {
  const n = F(e);
  if (!n) return !1;
  const { rollups: t, changed: r } = pn(e.getChat(), n.rollups);
  return r && (n.rollups = t, e.saveMetadata()), r;
}
function $n(e, { messageUids: n, text: t, sourceMode: r }) {
  const o = F(e);
  if (!o) return null;
  const a = e.getChat(), i = {
    id: xe("r"),
    messageUids: [...n],
    floorRangeLabel: Le(a, n),
    text: String(t || "").trim(),
    collapsed: !0,
    sourceMode: r || "digest",
    createdAt: Date.now()
  };
  return o.rollups.push(i), e.saveMetadata(), i;
}
function Sn(e, n, t) {
  const r = F(e);
  if (!r) return !1;
  const o = r.rollups.find((a) => a.id === n);
  return o ? (o.text = String(t ?? "").trim(), e.saveMetadata(), !0) : !1;
}
function wn(e, n) {
  const t = F(e);
  if (!t) return null;
  const r = t.rollups.find((o) => o.id === n);
  return r ? (r.collapsed = !r.collapsed, e.saveMetadata(), r.collapsed) : null;
}
function Tn(e, n) {
  const t = F(e);
  if (!t) return !1;
  const r = t.rollups.filter((o) => o.id !== n);
  return r.length === t.rollups.length ? !1 : (t.rollups = r, e.saveMetadata(), !0);
}
function kn(e, n) {
  const t = F(e);
  if (!t || !(n != null && n.length)) return 0;
  const r = new Set(n), o = t.rollups.length;
  t.rollups = t.rollups.filter((i) => !r.has(i.id));
  const a = o - t.rollups.length;
  return a > 0 && e.saveMetadata(), a;
}
function xn({ host: e, getSettings: n, onStatus: t, onAfterChange: r }) {
  let o = !1;
  function a() {
    return o;
  }
  function i() {
    return ht(e.getChat(), me(e), n()).length;
  }
  async function s({ count: l, mode: u, trigger: f = "manual" }) {
    var N;
    if (o)
      return { ok: !1, reason: "busy" };
    const m = n(), h = u || ((N = m == null ? void 0 : m.summary) == null ? void 0 : N.sourceMode) || V.DIGEST, w = e.getChat(), $ = me(e), d = gn(w, $, l, m);
    if (!d)
      return f === "manual" && (t == null || t({ type: "warn", text: "没有可总结的未总结摘要" })), { ok: !1, reason: "empty" };
    const p = yn(
      d,
      h,
      j,
      e.getNames(),
      (b) => e.getPromptMessageText(b)
    );
    if (!p.trim())
      return t == null || t({ type: "warn", text: "所选区间内容为空" }), { ok: !1, reason: "empty-text" };
    const v = Xt(m, {
      rangeLabel: d.floorRangeLabel,
      mode: h,
      itemsText: p
    });
    o = !0;
    const k = f === "auto" ? "自动总结中" : "总结中", P = h === V.BODY ? "正文" : "摘要";
    t == null || t({
      type: "busy",
      text: `${k} · 第 ${d.floorRangeLabel} 层（${d.targetCount} 条 · ${P}）`
    });
    try {
      const b = await e.generateRaw({
        prompt: [{ role: "system", content: v }],
        responseLength: m.summary.maxTokens,
        trimNames: !1
      }), M = String(b || "").trim();
      if (!M)
        throw new Error("模型返回为空");
      const y = $n(e, {
        messageUids: d.messageUids,
        text: M,
        sourceMode: h
      });
      return t == null || t({
        type: "done",
        text: `已总结第 ${y.floorRangeLabel} 层（${d.targetCount} 条）`
      }), await (r == null ? void 0 : r()), { ok: !0, rollup: y };
    } catch (b) {
      const M = b instanceof Error ? b.message : String(b);
      return t == null || t({ type: "error", text: `总结失败：${M}` }), { ok: !1, reason: "error", error: b };
    } finally {
      o = !1;
    }
  }
  async function c() {
    var f;
    if (o) return null;
    const l = n();
    if (!(l != null && l.enabled) || !((f = l == null ? void 0 : l.summary) != null && f.autoEnabled)) return null;
    const u = i();
    return u < l.summary.autoTriggerCount ? null : s({
      count: u,
      mode: l.summary.sourceMode || V.DIGEST,
      trigger: "auto"
    });
  }
  return { run: s, maybeAutoRun: c, isRunning: a, getAvailableCount: i };
}
function bt(e) {
  var n, t;
  return ((t = (n = e == null ? void 0 : e.extra) == null ? void 0 : n[D]) == null ? void 0 : t.uid) || "";
}
function En(e) {
  const n = /* @__PURE__ */ new Set();
  if (!Array.isArray(e)) return n;
  for (const t of e)
    if (!(!t || !Array.isArray(t.messageUids)))
      for (const r of t.messageUids)
        r && n.add(r);
  return n;
}
function Mn(e, n, t, r = [], o = {}) {
  var w, $;
  const a = new Set(Array.isArray(r) ? r : []), i = /* @__PURE__ */ new Set(), s = [];
  if (!Array.isArray(e) || e.length === 0)
    return { targetHiddenSet: i, nextPluginHiddenUids: s, prevSet: a };
  if (!(t != null && t.enabled))
    return { targetHiddenSet: i, nextPluginHiddenUids: s, prevSet: a };
  const c = !!((w = t == null ? void 0 : t.visibility) != null && w.enableKeepRecent), l = Math.max(0, Number(($ = t == null ? void 0 : t.visibility) == null ? void 0 : $.keepRecentCount) || 0), u = Math.max(0, Number(o == null ? void 0 : o.excludeTail) || 0), f = Math.max(0, e.length - u), m = c ? Math.max(0, f - l) : 0, h = En(n);
  for (let d = 0; d < e.length; d++) {
    const p = e[d];
    if (!p) continue;
    const v = bt(p);
    if (!v) continue;
    const k = h.has(v), P = c && d < m;
    (k || P) && (i.add(v), (a.has(v) || !p.is_system) && s.push(v));
  }
  return { targetHiddenSet: i, nextPluginHiddenUids: s, prevSet: a };
}
function Qe(e) {
  if (!e.length) return [];
  const n = [];
  let t = e[0], r = e[0];
  for (let o = 1; o < e.length; o++) {
    const a = e[o];
    a === r + 1 || (n.push([t, r]), t = a), r = a;
  }
  return n.push([t, r]), n;
}
function An(e, n, t, r = [], o = {}) {
  const { targetHiddenSet: a, nextPluginHiddenUids: i, prevSet: s } = Mn(
    e,
    n,
    t,
    r,
    o
  ), c = [], l = [];
  if (Array.isArray(e))
    for (let u = 0; u < e.length; u++) {
      const f = e[u];
      if (!f) continue;
      const m = bt(f);
      if (!m) continue;
      const h = a.has(m), w = !!f.is_system;
      h && !w ? c.push(u) : !h && w && s.has(m) && l.push(u);
    }
  return {
    hideRanges: Qe(c),
    unhideRanges: Qe(l),
    nextPluginHiddenUids: i,
    targetHiddenSet: a
  };
}
const U = (e, n = "", t = "1.55") => `<svg class="fg-icon${n ? ` ${n}` : ""}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${t}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`, E = {
  // 粼粼水光：几何居中对称圆镜与双涟漪（r=9 填满标准图标可视区）
  glimmer: U(
    '<circle cx="12" cy="12" r="9"/><path d="M3.8 10.1c2.5-1.5 5.2-1.5 8.2 0s5.7 1.5 8.2 0"/><path d="M4.2 13.9c2.4-1.4 4.9-1.4 7.8 0s5.4 1.4 7.8 0"/>',
    "fg-icon-glimmer",
    "1.6"
  ),
  // 时辰 / 钟面
  state: U(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.8V12l2.8 1.6"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>'
  ),
  // 书卷 / 记忆
  memory: U(
    '<path d="M4.5 5.8c2.2-.9 5.2-.9 7.5.8 2.3-1.7 5.3-1.7 7.5-.8v11.8c-2.2-.9-5.2-.9-7.5.8-2.3-1.7-5.3-1.7-7.5-.8z"/><path d="M12 6.6v11.8"/>'
  ),
  // 调校 / 设置
  settings: U(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.75" fill="currentColor"/><circle cx="15" cy="12" r="1.75" fill="currentColor"/><circle cx="10" cy="17.5" r="1.75" fill="currentColor"/>'
  ),
  close: U('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  search: U('<circle cx="10.8" cy="10.8" r="6.2"/><path d="M15.6 15.6L20 20"/>'),
  plus: U('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
  edit: U('<path d="M4.5 19.5l3.6-.8L18.8 8a2.12 2.12 0 0 0-3-3L5.3 15.7z"/>'),
  trash: U('<path d="M4.5 7h15M9.5 4.5h5M7.2 7l.9 11.4a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4L16.8 7"/>'),
  chevron: U('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  arrowRight: U('<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>'),
  check: U('<path d="M5.5 12.5l4.2 4.2L18.5 8"/>', "fg-check-svg", "2.2"),
  selectAll: U(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M7.6 10.6l2.2 2.2 3.8-4.2"/>'
  ),
  deselectAll: U(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M8.2 8.2l4.6 4.6M12.8 8.2l-4.6 4.6"/>'
  ),
  // 沙漏 · 凝缩一刻（总结按钮）
  sparkle: U(
    '<path d="M7 4.2h10M7 19.8h10"/><path d="M8.2 4.2c0 4 3.8 5.6 3.8 7.8s-3.8 3.8-3.8 7.8"/><path d="M15.8 4.2c0 4-3.8 5.6-3.8 7.8s3.8 3.8 3.8 7.8"/>'
  ),
  reset: U('<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.8 9"/><path d="M4.8 4.8V9H9"/>'),
  // 羽笔 · 伏笔（居中填满可视区，与中文字高平衡）
  clue: U(
    '<path d="M20.2 3.8c-4.7.5-9.1 3-12 7.4L4.2 20l8.8-4c4.4-2.9 6.9-7.3 7.2-12.2z"/><path d="M4.2 20l7.6-7.6"/><path d="M10.8 13.4l3.6.6"/>'
  ),
  spinner: U('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>', "fg-spin"),
  empty: U('<path d="M5.5 7.5c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 8.1v10"/>')
};
function S(e) {
  return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function q(e) {
  return Math.max(0, Math.min(255, Math.round(e)));
}
function be(e) {
  if (!e) return null;
  const n = String(e).trim().toLowerCase();
  if (n === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (n === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const t = n.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (t) {
    const a = t[4], i = a === void 0 ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : Number(a);
    return {
      r: q(Number(t[1])),
      g: q(Number(t[2])),
      b: q(Number(t[3])),
      a: Number.isFinite(i) ? Math.max(0, Math.min(1, i)) : 1
    };
  }
  const r = n.match(/^#([0-9a-f]{3,8})$/);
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
function de(e) {
  const n = (t) => {
    const r = t / 255;
    return r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * n(e.r) + 0.7152 * n(e.g) + 0.0722 * n(e.b);
}
function Je(e, n) {
  const t = de(e), r = de(n);
  return (Math.max(t, r) + 0.05) / (Math.min(t, r) + 0.05);
}
function ee(e, n, t) {
  const r = 1 - t;
  return {
    r: q(e.r * t + n.r * r),
    g: q(e.g * t + n.g * r),
    b: q(e.b * t + n.b * r),
    a: 1
  };
}
function Pe(e, n) {
  return { r: q(e.r * n), g: q(e.g * n), b: q(e.b * n), a: 1 };
}
function Oe(e, n) {
  return {
    r: q(e.r + (255 - e.r) * n),
    g: q(e.g + (255 - e.g) * n),
    b: q(e.b + (255 - e.b) * n),
    a: 1
  };
}
const K = (e) => `rgb(${e.r}, ${e.g}, ${e.b})`;
function Cn({ body: e, blur: n, quote: t, em: r } = {}) {
  const o = be(e), a = be(n);
  if (!o && !a)
    return { isDark: null, vars: {} };
  let i = a ? { ...a } : null, s = o ? { ...o } : null;
  s || (s = de(i) < 0.45 ? Oe(i, 0.78) : Pe(i, 0.24)), (!i || Je(s, i) < 2.5) && (i = de(s) > 0.35 ? Pe(s, 0.14) : Oe(s, 0.88));
  const c = de(i) < 0.45, l = [be(t), be(r)].find(
    (h) => h && h.a >= 0.4 && Je(h, i) >= 3
  ), u = l ? ee(l, s, 0.36) : s, f = Pe(c ? i : s, c ? 0.18 : 0.3), m = Oe(c ? s : i, c ? 0.52 : 0.35);
  return {
    isDark: c,
    vars: {
      "--fg-text": K(s),
      "--fg-accent": K(u),
      "--fg-surface": K(i),
      "--fg-shadow": K(f),
      "--fg-lit": K(m),
      "--fg-clock-ink": K(c ? f : ee(s, f, 0.6)),
      "--fg-clock-rim": K(c ? ee(u, s, 0.5) : m),
      "--fg-title-hi": K(c ? ee(s, m, 0.58) : ee(s, u, 0.65)),
      "--fg-title-mid": K(c ? ee(u, m, 0.72) : s),
      "--fg-title-lo": K(c ? s : ee(s, u, 0.5))
    }
  };
}
function vt(e) {
  if (!e || typeof getComputedStyle != "function") return null;
  const n = getComputedStyle(document.documentElement), t = n.getPropertyValue("--SmartThemeBodyColor").trim() || getComputedStyle(document.body).color, r = Cn({
    body: t,
    blur: n.getPropertyValue("--SmartThemeBlurTintColor"),
    quote: n.getPropertyValue("--SmartThemeQuoteColor"),
    em: n.getPropertyValue("--SmartThemeEmColor")
  });
  r.isDark === null ? delete e.dataset.fgPolarity : e.dataset.fgPolarity = r.isDark ? "dark" : "light";
  for (const [o, a] of Object.entries(r.vars))
    e.style.setProperty(o, a);
  return r;
}
function oe(e) {
  let n = !1;
  return (t) => {
    n || (n = !0, e(t));
  };
}
function ae(e, n, t, r, o = "") {
  var u;
  const a = document.createElement("div");
  a.className = "fg-dialog-backdrop", vt(a), a.innerHTML = `
    <div class="fg-dialog" role="dialog" aria-modal="true" aria-label="${S(e)}">
      <div class="fg-dialog-head">
        <div class="fg-dialog-head-main">
          <span class="fg-dialog-title">${S(e)}</span>
          ${o}
        </div>
        <button type="button" class="fg-icon-btn" data-fg-close aria-label="关闭">${E.close}</button>
      </div>
      <div class="fg-dialog-body">${n}</div>
      <div class="fg-dialog-foot">${t}</div>
    </div>
  `, document.body.appendChild(a), requestAnimationFrame(() => a.classList.add("is-open"));
  let i = !1;
  function s(f) {
    i || (i = !0, document.removeEventListener("keydown", l), a.classList.remove("is-open"), setTimeout(() => {
      a.remove(), f == null || f();
    }, 180));
  }
  function c() {
    s(() => r == null ? void 0 : r());
  }
  function l(f) {
    f.key === "Escape" && (f.preventDefault(), f.stopPropagation(), c());
  }
  return document.addEventListener("keydown", l), a.addEventListener("click", (f) => {
    f.target === a && c();
  }), (u = a.querySelector("[data-fg-close]")) == null || u.addEventListener("click", c), { backdrop: a, close: s };
}
function Rn({ availableCount: e, defaultCount: n }) {
  return new Promise((t) => {
    var l;
    const r = Math.min(
      Math.max(1, Number(n) || 1),
      Math.max(1, e)
    ), o = oe(t), { backdrop: a, close: i } = ae(
      "执行总结",
      `
        <label class="fg-field">
          <span class="fg-field-label">条数（可选 1–${e}）</span>
          <input type="number" class="fg-input" data-fg-count min="1" max="${Math.max(1, e)}" value="${r}">
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${E.sparkle}<span>开始</span></button>
      `,
      () => o(null)
    ), s = a.querySelector("[data-fg-count]");
    s == null || s.focus(), s == null || s.select();
    const c = () => {
      const u = Number(s == null ? void 0 : s.value), f = Math.min(
        Math.max(1, Math.round(Number.isFinite(u) ? u : r)),
        Math.max(1, e)
      );
      i(() => o({ count: f }));
    };
    (l = a.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", c), s == null || s.addEventListener("keydown", (u) => {
      u.key === "Enter" && (u.preventDefault(), c());
    });
  });
}
function $t({ title: e, label: n, value: t, rows: r = 6, placeholder: o = "" }) {
  return new Promise((a) => {
    var u;
    const i = oe(a), { backdrop: s, close: c } = ae(
      e,
      `
        <label class="fg-field">
          ${n ? `<span class="fg-field-label">${S(n)}</span>` : ""}
          <textarea class="fg-textarea" data-fg-text rows="${r}" placeholder="${S(o)}">${S(t)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => i(null)
    ), l = s.querySelector("[data-fg-text]");
    l == null || l.focus(), (u = s.querySelector("[data-fg-confirm]")) == null || u.addEventListener("click", () => {
      const f = l ? l.value : "";
      c(() => i(f));
    });
  });
}
function Ln({ title: e = "编辑摘要", time: n = "", mem: t = "" }) {
  return new Promise((r) => {
    var l;
    const o = oe(r), { backdrop: a, close: i } = ae(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">时间</span>
          <input type="text" class="fg-input" data-fg-time value="${S(n)}" placeholder="${S(je)}">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">摘要</span>
          <textarea class="fg-textarea" data-fg-mem rows="5">${S(t)}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => o(null)
    ), s = a.querySelector("[data-fg-time]"), c = a.querySelector("[data-fg-mem]");
    c == null || c.focus(), (l = a.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      i(() => o({
        time: s ? s.value : "",
        mem: c ? c.value : ""
      }));
    });
  });
}
function et({ title: e = "伏笔", initial: n = null }) {
  return new Promise((t) => {
    var l;
    const r = oe(t), { backdrop: o, close: a } = ae(
      e,
      `
        <label class="fg-field">
          <span class="fg-field-label">名称</span>
          <input type="text" class="fg-input" data-fg-name value="${S((n == null ? void 0 : n.name) || "")}" placeholder="如：铁箱钥匙">
        </label>
        <label class="fg-field">
          <span class="fg-field-label">核心线索</span>
          <textarea class="fg-textarea" data-fg-detail rows="2" placeholder="一句影响主线或关系的线索">${S((n == null ? void 0 : n.detail) || "")}</textarea>
        </label>
        <label class="fg-field">
          <span class="fg-field-label">可能走向</span>
          <textarea class="fg-textarea" data-fg-direction rows="2" placeholder="一句可能的后续方向">${S((n == null ? void 0 : n.direction) || "")}</textarea>
        </label>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>保存</button>
      `,
      () => r(null)
    ), i = o.querySelector("[data-fg-name]"), s = o.querySelector("[data-fg-detail]"), c = o.querySelector("[data-fg-direction]");
    i == null || i.focus(), (l = o.querySelector("[data-fg-confirm]")) == null || l.addEventListener("click", () => {
      const u = ((i == null ? void 0 : i.value) || "").trim();
      if (!u) {
        i == null || i.focus();
        return;
      }
      a(() => r({
        name: u,
        detail: ((s == null ? void 0 : s.value) || "").trim(),
        direction: ((c == null ? void 0 : c.value) || "").trim()
      }));
    });
  });
}
function $e({ title: e, message: n, confirmText: t = "删除" }) {
  return new Promise((r) => {
    var s;
    const o = oe(r), { backdrop: a, close: i } = ae(
      e,
      `<p class="fg-dialog-text">${S(n)}</p>`,
      `
        <button type="button" class="fg-btn" data-fg-confirm>${S(t)}</button>
      `,
      () => o(!1)
    );
    (s = a.querySelector("[data-fg-confirm]")) == null || s.addEventListener("click", () => i(() => o(!0)));
  });
}
function In({ localVersion: e, remoteVersion: n, changelogText: t, onUpdate: r }) {
  return new Promise((o) => {
    var m;
    const a = oe(o), i = t && t.trim() ? t.trim() : "未找到 CHANGELOG.md，可直接从仓库拉取更新。", { backdrop: s, close: c } = ae(
      "发现新版本",
      `
        <div class="fg-update-log">${S(i)}</div>
        <div class="fg-update-error" data-fg-error aria-live="polite"></div>
      `,
      `
        <button type="button" class="fg-btn" data-fg-confirm>更新</button>
      `,
      () => a(!1),
      `
        <div class="fg-update-meta">
          <span class="fg-version-num">v${S(e)}</span>
          ${E.arrowRight}
          <span class="fg-version-num">v${S(n)}</span>
        </div>
      `
    );
    (m = s.querySelector(".fg-dialog")) == null || m.classList.add("fg-dialog-wide");
    const l = s.querySelector("[data-fg-confirm]"), u = s.querySelector("[data-fg-error]");
    let f = !1;
    l == null || l.addEventListener("click", async () => {
      if (!f) {
        f = !0, l.disabled = !0, l.innerHTML = `${E.spinner}<span>更新中</span>`, u && (u.textContent = "");
        try {
          await r(), c(() => a(!0)), window.location.reload();
        } catch (h) {
          f = !1, l.disabled = !1, l.textContent = "更新", u && (u.textContent = (h == null ? void 0 : h.message) || String(h));
        }
      }
    });
  });
}
const Pn = "0.1.1", On = "https://github.com/Lorenzzz-Elio/fate-glimmer", St = {
  version: Pn,
  homePage: On
}, De = "main";
function pe(e) {
  return typeof e != "string" ? "" : e.trim().replace(/^[vV]/, "").trim();
}
function tt(e) {
  const t = pe(e).match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return t ? [
    parseInt(t[1] ?? "0", 10),
    parseInt(t[2] ?? "0", 10),
    parseInt(t[3] ?? "0", 10)
  ] : null;
}
function Ue(e, n) {
  const t = tt(e), r = tt(n);
  if (!t || !r) return 0;
  for (let o = 0; o < 3; o++) {
    if (t[o] > r[o]) return 1;
    if (t[o] < r[o]) return -1;
  }
  return 0;
}
function Nn(e) {
  try {
    const n = new URL(e);
    if (n.hostname !== "github.com") return null;
    const t = n.pathname.split("/").filter(Boolean);
    return t.length < 2 ? null : { owner: t[0], repo: t[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}
function nt({ owner: e, repo: n, branch: t = De, filePath: r }) {
  return `https://raw.githubusercontent.com/${e}/${n}/${t}/${r}`;
}
function Dn(e, n = "fate-glimmer") {
  if (typeof e != "string" || !e) return n;
  const t = e.match(/\/third-party\/([^/?#]+)\//);
  return t != null && t[1] ? decodeURIComponent(t[1]) : n;
}
function Un(e) {
  const t = String(e || "").trim().match(/^\[?\s*[vV]?(\d+(?:\.\d+){0,2})/);
  return t ? t[1] : "";
}
function _n(e) {
  const n = String(e || "").split(/\r?\n/), t = [];
  let r = null;
  for (const o of n) {
    const a = o.match(/^##\s+(.+)\s*$/);
    if (a) {
      r && t.push(r), r = { version: Un(a[1]), lines: [] };
      continue;
    }
    r && r.lines.push(o);
  }
  return r && t.push(r), t.map((o) => ({
    version: o.version,
    body: o.lines.join(`
`).trim()
  }));
}
function jn(e, n, t) {
  const r = String(e || "").trim();
  if (!r) return { mode: "empty", text: "" };
  const o = _n(r);
  if (!o.length)
    return { mode: "raw", text: r };
  const a = pe(n), i = pe(t), c = o.filter((u) => u.version ? Ue(u.version, a) > 0 && (i ? Ue(u.version, i) <= 0 : !0) : !1).map((u) => `## ${u.version}
${u.body}`.trim()).filter(Boolean).join(`

`).trim();
  if (c)
    return { mode: "delta", text: c };
  const l = o[0];
  return {
    mode: "latest",
    text: `## ${l.version}
${l.body}`.trim()
  };
}
const Ee = pe(St.version), Vn = St.homePage, Bn = Dn(import.meta.url, "fate-glimmer");
let _e = {
  status: "idle",
  localVersion: Ee,
  remoteVersion: "",
  changelogText: "",
  error: ""
}, se = null;
function le(e, n = {}) {
  return _e = {
    status: e,
    localVersion: Ee,
    remoteVersion: "",
    changelogText: "",
    error: "",
    ...n
  }, _e;
}
async function rt(e, n = !1) {
  const t = await fetch(e, { cache: "no-store" });
  if (!t.ok) throw new Error(`HTTP ${t.status}`);
  return n ? t.json() : t.text();
}
function ot() {
  return _e;
}
function Hn() {
  return se || (se = (async () => {
    le("checking");
    const e = Nn(Vn);
    if (!e) return le("error", { error: "未配置 GitHub 仓库地址" });
    try {
      const n = await rt(
        nt({ ...e, branch: De, filePath: "manifest.json" }),
        !0
      ), t = pe(n == null ? void 0 : n.version);
      if (!t) throw new Error("远端版本号无效");
      if (Ue(t, Ee) <= 0)
        return le("up-to-date", { remoteVersion: t });
      const r = await rt(
        nt({ ...e, branch: De, filePath: "CHANGELOG.md" })
      ).catch(() => "");
      return le("update-available", {
        remoteVersion: t,
        changelogText: jn(r, Ee, t).text
      });
    } catch (n) {
      return le("error", { error: (n == null ? void 0 : n.message) || String(n) });
    }
  })().finally(() => {
    se = null;
  }), se);
}
function qn(e) {
  return e.updateExtension(Bn);
}
function ce(e, n, t) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${S(e)}</span>
      <label class="fg-switch">
        <input type="checkbox" class="fg-native-hidden" ${t}${n ? " checked" : ""}>
        <span class="fg-switch-track"><span class="fg-switch-thumb"></span></span>
      </label>
    </div>
  `;
}
function ve(e, n, t, r = 0, o = 1e4) {
  return `
    <div class="fg-setting-row">
      <span class="fg-setting-label">${S(e)}</span>
      <input type="number" class="fg-input fg-input-num" ${t} value="${n}" min="${r}" max="${o}">
    </div>
  `;
}
function wt(e, n) {
  const t = n.getSettings(), r = ot(), o = t.inject.protocolTarget === X.PRESET, a = o ? t.inject.protocolPresetDepth : t.inject.protocolChatDepth, i = Te.map((d) => {
    var N;
    const p = ((N = t.prompts) == null ? void 0 : N[d.key]) || "", v = p || d.defaultText, k = p.trim().length > 0, P = d.placeholders.length ? `<div class="fg-tag-row">${d.placeholders.map((b) => `<span class="fg-pill">${S(b)}</span>`).join("")}</div>` : "";
    return `
      <div class="fg-prompt-item" data-prompt-key="${S(d.key)}">
        <div class="fg-card-row">
          <div class="fg-card-title-group">
            <span class="fg-setting-label">${S(d.label)}</span>
            ${k ? '<span class="fg-pill">已自定义</span>' : ""}
          </div>
          <button type="button" class="fg-icon-btn" data-action="reset-prompt" data-key="${S(d.key)}" aria-label="还原默认" title="还原默认">${E.reset}</button>
        </div>
        ${P}
        <textarea id="${S(d.domId)}" class="fg-textarea fg-prompt-area" data-prompt-input="${S(d.key)}" rows="${d.rows}">${S(v)}</textarea>
      </div>
    `;
  }).join("");
  e.innerHTML = `
    <div class="fg-view-stack">
      <div class="fg-settings-grid">
        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">扩展</div>
            ${ce("启用扩展", t.enabled, 'data-bind="enabled"')}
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
            ${ce("当前状态", t.inject.state, 'data-bind="inject.state"')}
            ${ce("故事记忆", t.inject.memory, 'data-bind="inject.memory"')}
            <div class="fg-setting-row">
              <span class="fg-setting-label">格式位置</span>
              <div class="fg-select-wrap">
                <select class="fg-select" data-protocol-target>
                  <option value="${X.CHAT}"${o ? "" : " selected"}>聊天中</option>
                  <option value="${X.PRESET}"${o ? " selected" : ""}>预设中</option>
                </select>
                <span class="fg-select-arrow" aria-hidden="true">${E.chevron}</span>
              </div>
            </div>
            ${ve("格式深度", a, "data-protocol-depth", 0, 1e4)}
          </section>
        </div>

        <div class="fg-settings-col">
          <section class="fg-group-card">
            <div class="fg-group-head">隐藏</div>
            ${ce("保留最近 N 层", t.visibility.enableKeepRecent, 'data-bind="visibility.enableKeepRecent"')}
            ${ve("保留层数", t.visibility.keepRecentCount, 'data-bind="visibility.keepRecentCount"', 0, 500)}
          </section>

          <section class="fg-group-card">
            <div class="fg-group-head">总结</div>
            ${ce("自动总结", t.summary.autoEnabled, 'data-bind="summary.autoEnabled"')}
            ${ve("触发条数", t.summary.autoTriggerCount, 'data-bind="summary.autoTriggerCount"', 2, 500)}
            <div class="fg-setting-row">
              <span class="fg-setting-label">总结来源</span>
              <div class="fg-segmented fg-segmented-sm" data-source-mode>
                <button type="button" class="fg-seg-btn${t.summary.sourceMode === V.DIGEST ? " is-active" : ""}" data-mode="${V.DIGEST}">通过摘要</button>
                <button type="button" class="fg-seg-btn${t.summary.sourceMode === V.BODY ? " is-active" : ""}" data-mode="${V.BODY}">通过正文</button>
              </div>
            </div>
            ${ve("输出上限", t.summary.maxTokens, 'data-bind="summary.maxTokens"', 100, 16e3)}
          </section>
        </div>
      </div>

      <section class="fg-group-card">
        <div class="fg-group-head">提示词</div>
        <div class="fg-prompt-list">${i}</div>
      </section>
    </div>
  `;
  function s(d, p, v) {
    const k = p.split(".");
    let P = d;
    for (let N = 0; N < k.length - 1; N++)
      P = P[k[N]];
    P[k[k.length - 1]] = v;
  }
  e.querySelectorAll("[data-bind]").forEach((d) => {
    const p = d.getAttribute("data-bind"), v = d.type === "checkbox", k = d.type === "number";
    d.addEventListener("change", async () => {
      const P = v ? d.checked : k ? Number(d.value) : d.value;
      n.updateSettings((M) => s(M, p, P));
      const N = p === "enabled" || p.startsWith("visibility."), b = p === "enabled";
      await n.reconcile({
        syncVisibility: N,
        rerenderBubbles: b,
        refreshUI: !1
      });
    });
  });
  const c = e.querySelector("[data-protocol-target]"), l = e.querySelector("[data-protocol-depth]");
  c == null || c.addEventListener("change", async () => {
    const d = c.value, p = n.updateSettings((v) => {
      v.inject.protocolTarget = d;
    });
    l && (l.value = String(
      p.inject.protocolTarget === X.PRESET ? p.inject.protocolPresetDepth : p.inject.protocolChatDepth
    )), await n.reconcile({ syncVisibility: !1, refreshUI: !1 });
  }), l == null || l.addEventListener("change", async () => {
    const d = Number(l.value), p = n.updateSettings((v) => {
      v.inject.protocolTarget === X.PRESET ? v.inject.protocolPresetDepth = d : v.inject.protocolChatDepth = d;
    });
    l.value = String(
      p.inject.protocolTarget === X.PRESET ? p.inject.protocolPresetDepth : p.inject.protocolChatDepth
    ), await n.reconcile({ syncVisibility: !1, refreshUI: !1 });
  });
  const u = e.querySelectorAll("[data-source-mode] [data-mode]");
  u.forEach((d) => {
    d.addEventListener("click", () => {
      const p = d.getAttribute("data-mode");
      n.updateSettings((v) => {
        v.summary.sourceMode = p;
      }), u.forEach((v) => v.classList.toggle("is-active", v === d));
    });
  }), e.querySelectorAll("[data-prompt-input]").forEach((d) => {
    const p = d.getAttribute("data-prompt-input"), v = Te.find((k) => k.key === p);
    d.addEventListener("input", () => {
      const k = d.value;
      n.updateSettings((P) => {
        P.prompts[p] = v && k === v.defaultText ? "" : k;
      }), n.refreshTokensOnly();
    });
  }), e.querySelectorAll('[data-action="reset-prompt"]').forEach((d) => {
    d.addEventListener("click", async () => {
      const p = d.getAttribute("data-key");
      n.resetPrompt(p), await n.refreshTokensOnly(), wt(e, n);
    });
  });
  const f = e.querySelector('[data-action="check-update"]'), m = e.querySelector("[data-fg-update-status]"), h = {
    "up-to-date": () => "已是最新",
    "update-available": (d) => `发现 v${d.remoteVersion}`,
    error: (d) => d.error || "检查失败"
  };
  function w(d) {
    var k;
    if (!f) return;
    const p = d.status === "checking";
    if (f.disabled = p, f.innerHTML = p ? `${E.spinner}<span>检查中</span>` : `<span>${d.status === "update-available" ? "查看更新" : "检查更新"}</span>`, !m) return;
    const v = ((k = h[d.status]) == null ? void 0 : k.call(h, d)) || "";
    m.textContent = v, m.title = v;
  }
  function $(d) {
    In({
      localVersion: d.localVersion,
      remoteVersion: d.remoteVersion,
      changelogText: d.changelogText,
      onUpdate: () => qn(n.host)
    });
  }
  w(r), f == null || f.addEventListener("click", async () => {
    const d = ot();
    if (d.status === "update-available") {
      $(d);
      return;
    }
    w({ ...d, status: "checking" });
    const p = await Hn();
    f.isConnected && (w(p), p.status === "update-available" && $(p));
  });
}
const Fn = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], re = 560, A = 280, _ = 280;
function Tt(e, n) {
  return [
    `<defs><g id="${e}">${n}</g></defs>`,
    `<use href="#${e}" x="0.95" y="1.15" class="fg-carve-rim"/>`,
    `<use href="#${e}" class="fg-carve-groove"/>`,
    `<use href="#${e}" x="-0.65" y="-0.85" class="fg-carve-wall"/>`
  ].join("");
}
function kt(e, n, t, r, o, a, i, s, c) {
  const l = t - r;
  return `<path d="${[
    `M${e - o} ${t}`,
    `C${e - o * 1.25} ${t - r * 0.4}, ${e + a * o * 1.55} ${t - r * 0.62}, ${e + a * o * 0.32} ${l}`,
    `C${e + a * o * 0.75} ${t - r * 0.54}, ${e + o * 0.52} ${t - r * 0.27}, ${e + o} ${t}`,
    "Z"
  ].join(" ")}" fill="currentColor" fill-opacity="${s}" stroke-width="${c}" transform="rotate(${i} ${e} ${n})"/>`;
}
const Z = {
  solarEye: '<path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" stroke-width="1.05"/><circle r="3.2" fill="currentColor" stroke="none"/><line x1="0" y1="-11" x2="0" y2="-6.5" stroke-width="0.85"/><line x1="0" y1="6.5" x2="0" y2="11" stroke-width="0.85"/>',
  crescent: '<path d="M3 -9 A9 9 0 1 0 3 9 A6.8 6.8 0 1 1 3 -9 Z" fill="currentColor" fill-opacity="0.32" stroke-width="0.95"/><path d="M8 -3 L9.5 0 L8 3 L6.5 0 Z" fill="currentColor" stroke="none"/>',
  triangle: '<polygon points="0,-10 9,7 -9,7" stroke-width="1"/><line x1="-11" y1="-1" x2="11" y2="-1" stroke-width="0.9"/><circle cx="0" cy="2" r="1.6" fill="currentColor" stroke="none"/>',
  planetary: '<circle cx="0" cy="-4" r="5" stroke-width="1"/><line x1="0" y1="1" x2="0" y2="11" stroke-width="1"/><line x1="-5.5" y1="6.5" x2="5.5" y2="6.5" stroke-width="0.95"/><path d="M-6 -10 Q0 -6 6 -10" stroke-width="0.85"/>',
  eclipse: '<circle r="7.5" stroke-width="0.95"/><circle cx="3" cy="0" r="4.5" stroke-width="0.8"/><line x1="0" y1="-12" x2="0" y2="12" stroke-width="0.85"/>',
  diamondStar: '<path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.8"/>',
  dottedNode: '<circle r="2.2" fill="currentColor" stroke="none"/><circle r="6" stroke-width="0.7" stroke-dasharray="2 3"/>'
};
function qe(e, n, t, r, o = 10, a = "0.32") {
  const i = [`<circle cx="${e}" cy="${n}" r="${t}" stroke-width="1.1"/>`], s = r - t, c = n - t + 0.6;
  for (let l = 0; l < o; l++) {
    const u = l % 2 === 0, f = u ? s : s * 0.68, m = u ? t * 0.42 : t * 0.3;
    i.push(kt(e, n, c, f, m, u ? 1 : -1, l * 360 / o, a, "0.9"));
  }
  return i.join("");
}
function Gn() {
  const e = [];
  for (let t = 0; t < 24; t++) {
    const r = t % 2 === 0, o = t % 6 === 0, a = o ? 44 : r ? 33 : 19, i = o ? 11.5 : r ? 8.5 : 5.5;
    e.push(
      kt(A, _, _ - 185, a, i, r ? 1 : -1, t * 15, r ? "0.26" : "0.18", o ? "1.1" : "0.85")
    );
  }
  e.push(
    '<path d="M 74 344 A 216 216 0 0 1 258 65" stroke-width="0.85" stroke-dasharray="14 6 3 6" opacity="0.72"/>',
    '<path d="M 52 296 A 229 229 0 0 1 214 60" stroke-width="0.6" opacity="0.48"/>'
  );
  const n = [
    { deg: 318, r: 228, svg: Z.solarEye },
    { deg: 288, r: 224, svg: Z.crescent },
    { deg: 342, r: 226, svg: Z.triangle },
    { deg: 262, r: 220, svg: Z.planetary },
    { deg: 14, r: 226, svg: Z.eclipse },
    { deg: 302, r: 238, svg: Z.diamondStar },
    { deg: 330, r: 210, svg: Z.dottedNode }
  ];
  for (const t of n) {
    const r = (t.deg - 90) * Math.PI / 180, o = (A + Math.cos(r) * t.r).toFixed(1), a = (_ + Math.sin(r) * t.r).toFixed(1);
    e.push(`<g transform="translate(${o} ${a}) rotate(${t.deg})">${t.svg}</g>`);
  }
  return e.join("");
}
function zn() {
  const e = [];
  for (let a = 0; a < 60; a++) {
    const i = a * 6, s = a % 15 === 0, c = a % 5 === 0;
    s ? e.push(
      `<path d="M${A} 99 L${A + 3.2} 108 L${A} 115 L${A - 3.2} 108 Z" fill="currentColor" stroke="none" transform="rotate(${i} ${A} ${_})"/>`
    ) : c ? e.push(
      `<line x1="${A}" y1="101" x2="${A}" y2="112" stroke-width="1.35" transform="rotate(${i} ${A} ${_})"/>`
    ) : e.push(
      `<line x1="${A}" y1="102.5" x2="${A}" y2="107.5" stroke-width="0.7" opacity="0.55" transform="rotate(${i} ${A} ${_})"/>`
    );
  }
  const n = [0, 45, 90, 135].map((a) => `<line x1="${A}" y1="166" x2="${A}" y2="394" stroke-width="0.55" opacity="${a % 90 === 0 ? "0.35" : "0.2"}" transform="rotate(${a} ${A} ${_})"/>`).join(""), t = Fn.map(
    (a, i) => `<text x="${A}" y="135" text-anchor="middle" dominant-baseline="central" font-size="18.5" font-weight="500" letter-spacing="0.08em" stroke="none" fill="currentColor" transform="rotate(${i * 30} ${A} ${_})">${a}</text>`
  ).join(""), r = Array.from({ length: 12 }, (a, i) => {
    const s = i * 30 + 15;
    return `<circle cx="${A}" cy="158" r="1.25" fill="currentColor" stroke="none" opacity="0.65" transform="rotate(${s} ${A} ${_})"/>`;
  }).join(""), o = [
    Gn(),
    `<circle cx="${A}" cy="${_}" r="186" stroke-width="1.5"/>`,
    `<circle cx="${A}" cy="${_}" r="179" stroke-width="0.7" opacity="0.6"/>`,
    `<circle cx="${A}" cy="${_}" r="174" stroke-width="0.95" opacity="0.82"/>`,
    `<circle cx="${A}" cy="${_}" r="122" stroke-width="1.15" opacity="0.85"/>`,
    `<circle cx="${A}" cy="${_}" r="115" stroke-width="0.65" stroke-dasharray="2 5.5" opacity="0.62"/>`,
    `<circle cx="${A}" cy="${_}" r="82" stroke-width="0.65" opacity="0.4"/>`,
    n,
    e.join(""),
    t,
    r
  ].join("");
  return [
    `<svg class="fg-clock-layer fg-clock-dial" viewBox="0 0 ${re} ${re}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    Tt("fg-clock-dial-def", o),
    "</svg>"
  ].join("");
}
function at(e, n) {
  return [
    '<div class="fg-clock-layer fg-clock-hand-light">',
    `<svg class="fg-clock-layer fg-clock-hand ${e}" viewBox="0 0 ${re} ${re}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${n}</svg>`,
    "</div>"
  ].join("");
}
const Yn = [
  '<path d="M280 52 L283.4 134 L285.8 176 L282.8 258 L280 332 L277.2 258 L274.2 176 L276.6 134 Z" fill="currentColor" fill-opacity="0.26" stroke-width="1.25"/>',
  '<path d="M280 124 L283 174 L280 202 L277 174 Z" stroke-width="0.85"/>',
  qe(A, 168, 7.5, 22, 8, "0.32"),
  `<circle cx="${A}" cy="338" r="5" stroke-width="1.1"/>`
].join(""), Kn = [
  '<path d="M280 12 L282.2 134 L282 232 L280 356 L278 232 L277.8 134 Z" fill="currentColor" fill-opacity="0.22" stroke-width="1.15"/>',
  qe(A, 134, 6.2, 20, 10, "0.3"),
  '<path d="M280 356 L283.5 366 L280 374 L276.5 366 Z" fill="currentColor" fill-opacity="0.28" stroke-width="0.95"/>',
  '<line x1="274" y1="366" x2="286" y2="366" stroke-width="0.85"/>'
].join(""), Xn = [
  qe(A, _, 8.5, 19, 8, "0.26"),
  `<circle cx="${A}" cy="${_}" r="5.6" stroke-width="1.35" fill="currentColor" fill-opacity="0.32"/>`,
  `<circle cx="${A}" cy="${_}" r="2.2" fill="currentColor" stroke="none"/>`
].join(""), Zn = [
  '<div class="fg-clock-bg" aria-hidden="true">',
  zn(),
  at("fg-clock-hour", Yn),
  at("fg-clock-minute", Kn),
  `<svg class="fg-clock-layer fg-clock-pivot" viewBox="0 0 ${re} ${re}" fill="none" stroke="currentColor" aria-hidden="true">${Tt("fg-clock-pivot-def", Xn)}</svg>`,
  "</div>"
].join("");
function ue(e, n) {
  return String(e).padStart(n, "0");
}
const Wn = `<svg class="fg-time-geo" viewBox="0 0 460 156" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polygon points="206,6 272,72 206,138 140,72" stroke-width="0.95" opacity="0.72"/>
  <polygon points="206,22 256,72 206,122 156,72" stroke-width="0.55" stroke-dasharray="3 4" opacity="0.4"/>
  <polygon points="276,42 320,86 276,130 232,86" fill="currentColor" fill-opacity="0.03" stroke-width="0.85" opacity="0.64"/>
  <polygon points="276,58 304,86 276,114 248,86" stroke-width="0.5" stroke-dasharray="2.5 3.5" opacity="0.34"/>
  <line x1="138" y1="56" x2="182" y2="12" stroke-width="0.72" opacity="0.46"/>
  <line x1="288" y1="134" x2="326" y2="96" stroke-width="0.72" opacity="0.46"/>
  <line x1="72" y1="114" x2="388" y2="38" stroke-width="0.65" opacity="0.46"/>
  <g transform="translate(112 54) rotate(-14)" opacity="0.64">${Z.crescent}</g>
  <g transform="translate(348 104)" opacity="0.64">${Z.diamondStar}</g>
</svg>`;
function Qn(e) {
  const n = we(e);
  if (!n)
    return `<span class="fg-time-text fg-time-plaster">${S(e || "未记录")}</span>`;
  const t = ue(n.year, 4), r = ue(n.month, 2), o = ue(n.day, 2), a = `${ue(n.hour, 2)}:${ue(n.minute, 2)}`;
  return `
    <span class="fg-time-compose">
      <span class="fg-time-year">${t}</span>
      <span class="fg-time-date-hero">
        <span class="fg-time-plaster">${r}</span><span class="fg-time-slash">/</span><span class="fg-time-plaster">${o}</span>
      </span>
      <span class="fg-time-clock-sub">${a}</span>
    </span>
  `;
}
function Jn(e, n) {
  var o, a;
  const t = n.getState(), r = t.clues.length ? t.clues.map(
    (i) => `
        <article class="fg-card fg-clue-card" data-clue-name="${S(i.name)}">
          <div class="fg-card-row">
            <div class="fg-card-title-group">
              <span class="fg-card-title">${S(i.name)}</span>
              ${Number.isInteger(i.updatedFloor) && i.updatedFloor >= 0 ? `<span class="fg-pill">${i.updatedFloor}F</span>` : ""}
            </div>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="edit-clue" aria-label="编辑">${E.edit}</button>
              <button type="button" class="fg-icon-btn" data-action="del-clue" aria-label="删除">${E.trash}</button>
            </div>
          </div>
          ${i.detail ? `<div class="fg-clue-detail">${S(i.detail)}</div>` : ""}
          ${i.direction ? `<div class="fg-clue-dir">${S(i.direction)}</div>` : ""}
        </article>
      `
  ).join("") : `
      <div class="fg-empty">
        ${E.empty}
        <span>暂无伏笔</span>
      </div>
    `;
  e.innerHTML = `
    <div class="fg-view-stack">
      <section class="fg-time-hero">
        <button type="button" class="fg-time-trigger" data-action="edit-time" aria-label="编辑时间">
          ${Wn}
          <span class="fg-time-plate" aria-hidden="true">
            <span class="fg-time-line fg-time-line-top">On the cusp</span>
            <span class="fg-time-line fg-time-line-bot">of arrival</span>
          </span>
          <span class="fg-time-numerals">${Qn(t.time)}</span>
        </button>
      </section>

      <div class="fg-section-head">
        <div class="fg-section-title">
          <span class="fg-accent-icon">${E.clue}</span>
          <span class="fg-section-text">伏笔</span>
        </div>
        <button type="button" class="fg-icon-btn" data-action="add-clue" aria-label="新增伏笔" title="新增伏笔">${E.plus}</button>
      </div>

      <div class="fg-clue-grid">${r}</div>
    </div>
  `, (o = e.querySelector('[data-action="edit-time"]')) == null || o.addEventListener("click", async () => {
    const i = await $t({
      title: "编辑时间",
      value: t.time || "",
      rows: 2,
      placeholder: `${je}（留空恢复自动记录）`
    });
    i !== null && (fn(n.host, i), await n.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), (a = e.querySelector('[data-action="add-clue"]')) == null || a.addEventListener("click", async () => {
    const i = await et({ title: "新增伏笔" });
    i && (We(n.host, i), await n.reconcile({ syncVisibility: !1, refreshUI: !0 }));
  }), e.querySelectorAll("[data-clue-name]").forEach((i) => {
    var l, u;
    const s = i.getAttribute("data-clue-name"), c = t.clues.find((f) => f.name === s);
    (l = i.querySelector('[data-action="edit-clue"]')) == null || l.addEventListener("click", async () => {
      const f = await et({ title: "编辑伏笔", initial: c });
      f && (We(n.host, f, s), await n.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    }), (u = i.querySelector('[data-action="del-clue"]')) == null || u.addEventListener("click", async () => {
      await $e({
        title: "删除伏笔",
        message: `确认移除「${s}」？`
      }) && (mn(n.host, s), await n.reconcile({ syncVisibility: !1, refreshUI: !0 }));
    });
  });
}
function xt(e, n, t) {
  return `
    <label class="fg-check" aria-label="选择">
      <input type="checkbox" class="fg-native-hidden" data-select-key="${S(e)}" data-select-kind="${n}"${t ? " checked" : ""}>
      <span class="fg-check-box">${E.check}</span>
    </label>
  `;
}
function er(e) {
  return `
    <div class="fg-child-item" data-digest-uid="${S(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${S(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${E.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${E.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${S(e.mem)}</div>
    </div>
  `;
}
function tr(e, n) {
  const t = `r:${e.id}`, r = n.has(t), o = !e.collapsed || e.forceOpen, a = e.sourceMode === V.BODY ? "正文" : "摘要";
  return `
    <article class="fg-card fg-rollup-card${o ? " is-open" : ""}${r ? " is-selected" : ""}" data-rollup-id="${S(e.id)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${xt(t, "rollup", r)}
          <button type="button" class="fg-fold-trigger" data-action="toggle-rollup" aria-expanded="${o}">
            <span class="fg-chevron">${E.chevron}</span>
            <span class="fg-card-title">第 ${S(e.floorRangeLabel)} 层</span>
          </button>
          <span class="fg-pill">${e.digestCount} 条</span>
          <span class="fg-pill">${a}</span>
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-rollup" aria-label="编辑">${E.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-rollup" aria-label="删除">${E.trash}</button>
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
            ${e.children.map(er).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}
function nr(e, n) {
  const t = `d:${e.uid}`, r = n.has(t);
  return `
    <article class="fg-card fg-digest-card${r ? " is-selected" : ""}" data-digest-uid="${S(e.uid)}">
      <div class="fg-card-row">
        <div class="fg-card-title-group">
          ${xt(t, "digest", r)}
          <span class="fg-pill">${e.floor}F</span>
          ${e.time ? `<span class="fg-meta">${S(e.time)}</span>` : ""}
        </div>
        <div class="fg-row-actions">
          <button type="button" class="fg-icon-btn" data-action="edit-digest" aria-label="编辑">${E.edit}</button>
          <button type="button" class="fg-icon-btn" data-action="del-digest" aria-label="删除">${E.trash}</button>
        </div>
      </div>
      <div class="fg-item-text">${S(e.mem)}</div>
    </article>
  `;
}
function rr(e) {
  let n = "";
  const t = /* @__PURE__ */ new Set();
  function r() {
    t.clear();
  }
  function o(i) {
    return e.host.getChat().find((c) => {
      var l, u;
      return ((u = (l = c == null ? void 0 : c.extra) == null ? void 0 : l[D]) == null ? void 0 : u.uid) === i;
    }) || null;
  }
  function a(i) {
    var k, P, N;
    const s = e.host.getChat(), c = me(e.host), l = bn(s, c, n), u = e.summaryRunner.getAvailableCount(), f = e.summaryRunner.isRunning(), m = /* @__PURE__ */ new Set();
    for (const b of l)
      m.add(b.kind === "rollup" ? `r:${b.id}` : `d:${b.uid}`);
    for (const b of Array.from(t))
      m.has(b) || t.delete(b);
    const h = l.length ? l.map((b) => b.kind === "rollup" ? tr(b, t) : nr(b, t)).join("") : `
        <div class="fg-empty">
          ${E.empty}
          <span>${n ? "无匹配记录" : "暂无摘要"}</span>
        </div>
      `, w = m.size > 0 && t.size === m.size, $ = i.querySelector(".fg-search-input"), d = document.activeElement === $, p = d ? $.selectionStart : null;
    i.innerHTML = `
      <div class="fg-view-stack">
        <div class="fg-toolbar">
          <div class="fg-search-wrap">
            ${E.search}
            <input type="search" class="fg-search-input" value="${S(n)}" placeholder="搜索">
          </div>
          <button type="button" class="fg-btn fg-btn-sm" data-action="summarize"${u === 0 || f ? " disabled" : ""}>
            ${f ? E.spinner : E.sparkle}
            <span>总结</span>
          </button>
        </div>

        ${t.size > 0 ? `
          <div class="fg-batch-bar">
            <span class="fg-meta">已选 ${t.size} 项</span>
            <div class="fg-row-actions">
              <button type="button" class="fg-icon-btn" data-action="toggle-all" aria-label="${w ? "取消全选" : "全选"}" title="${w ? "取消全选" : "全选"}">${w ? E.deselectAll : E.selectAll}</button>
              <button type="button" class="fg-icon-btn" data-action="batch-delete" aria-label="删除" title="删除">${E.trash}</button>
            </div>
          </div>
        ` : ""}

        <div class="fg-list">${h}</div>
      </div>
    `;
    const v = i.querySelector(".fg-search-input");
    d && v && (v.focus(), p !== null && v.setSelectionRange(p, p)), v == null || v.addEventListener("input", () => {
      n = v.value, a(i);
    }), (k = i.querySelector('[data-action="summarize"]')) == null || k.addEventListener("click", async () => {
      const b = e.getSettings(), M = e.summaryRunner.getAvailableCount();
      if (M <= 0) return;
      const y = await Rn({
        availableCount: M,
        defaultCount: b.summary.defaultManualBatch
      });
      y && (e.updateSettings((g) => {
        g.summary.defaultManualBatch = y.count;
      }), await e.summaryRunner.run({
        count: y.count,
        mode: b.summary.sourceMode,
        trigger: "manual"
      }));
    }), (P = i.querySelector('[data-action="toggle-all"]')) == null || P.addEventListener("click", () => {
      t.size === m.size ? t.clear() : m.forEach((b) => t.add(b)), a(i);
    }), (N = i.querySelector('[data-action="batch-delete"]')) == null || N.addEventListener("click", async () => {
      if (!await $e({
        title: "批量删除",
        message: `确认删除选中的 ${t.size} 项？`
      })) return;
      const M = [];
      let y = !1;
      for (const g of t)
        if (g.startsWith("r:"))
          M.push(g.slice(2));
        else if (g.startsWith("d:")) {
          const R = o(g.slice(2));
          R && Ze(R) && (y = !0);
        }
      M.length > 0 && kn(e.host, M), t.clear(), y && await e.host.saveChat(), await e.reconcile({ syncVisibility: !0, refreshUI: !0 });
    }), i.querySelectorAll("[data-select-key]").forEach((b) => {
      b.addEventListener("change", () => {
        const M = b.getAttribute("data-select-key");
        b.checked ? t.add(M) : t.delete(M), a(i);
      });
    }), i.querySelectorAll("[data-rollup-id]").forEach((b) => {
      var g, R, L;
      const M = b.getAttribute("data-rollup-id"), y = c.find((I) => I.id === M);
      y && ((g = b.querySelector('[data-action="toggle-rollup"]')) == null || g.addEventListener("click", async (I) => {
        var G;
        const B = wn(e.host, M);
        if (B === null) return;
        const z = !B;
        b.classList.toggle("is-open", z), (G = I.currentTarget) == null || G.setAttribute("aria-expanded", String(z)), await e.reconcile({ syncVisibility: !1, refreshUI: !1 });
      }), (R = b.querySelector('[data-action="edit-rollup"]')) == null || R.addEventListener("click", async () => {
        const I = await $t({
          title: `编辑第 ${y.floorRangeLabel} 层总结`,
          value: y.text,
          rows: 8
        });
        I !== null && (Sn(e.host, M, I), await e.reconcile({ syncVisibility: !1, refreshUI: !0 }));
      }), (L = b.querySelector('[data-action="del-rollup"]')) == null || L.addEventListener("click", async () => {
        await $e({
          title: "删除总结",
          message: `删除后将恢复第 ${y.floorRangeLabel} 层的摘要列表。`
        }) && (Tn(e.host, M), t.delete(`r:${M}`), await e.reconcile({ syncVisibility: !0, refreshUI: !0 }));
      }));
    }), i.querySelectorAll("[data-digest-uid]").forEach((b) => {
      var g, R;
      const M = b.getAttribute("data-digest-uid"), y = o(M);
      y && ((g = b.querySelector('[data-action="edit-digest"]')) == null || g.addEventListener("click", async () => {
        const L = ye(y, D), I = await Ln({
          title: "编辑摘要",
          time: (L == null ? void 0 : L.time) || "",
          mem: (L == null ? void 0 : L.mem) || ""
        });
        I && (dn(y, I.mem, I.time), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 }));
      }), (R = b.querySelector('[data-action="del-digest"]')) == null || R.addEventListener("click", async () => {
        await $e({
          title: "删除摘要",
          message: "确认删除该楼层摘要？"
        }) && (Ze(y), t.delete(`d:${M}`), await e.saveChatAndReconcile({ syncVisibility: !1, refreshUI: !0 }));
      }));
    });
  }
  return { render: a, resetSelection: r };
}
const fe = [
  { id: "state", num: "I", label: "状态", title: Se, sub: "FATE · GLIMMER", icon: E.state },
  { id: "memory", num: "II", label: "记忆", title: "命运无新意", sub: "NIHIL NOVI SUB SOLE", icon: E.memory },
  { id: "settings", num: "III", label: "设置", title: "在故事之外", sub: "BEYOND THE TALE", icon: E.settings }
], or = 1400;
function it(e) {
  return fe.find((n) => n.id === e) || fe[0];
}
function ar(e, n) {
  const t = document.createElement(n ? "h2" : "div");
  t.className = `fg-title-layer${n ? " is-current" : " is-leaving"}`, n || t.setAttribute("aria-hidden", "true");
  const r = S(e);
  return t.innerHTML = `<span class="fg-title-main-wrap"><span class="fg-title-main">${r}</span></span><span class="fg-title-reflect" aria-hidden="true">${r}</span>`, t;
}
function st(e, n, t) {
  const r = document.createElement("span");
  return r.className = `${e}${t ? " is-current" : " is-leaving"}`, r.setAttribute("aria-hidden", "true"), r.textContent = n, r;
}
function Ne(e, n, t, r, o) {
  if (!e) return;
  if (!o || t === null) {
    e.replaceChildren(n(r, !0));
    return;
  }
  const a = n(r, !0);
  a.classList.add("is-entering"), e.replaceChildren(n(t, !1), a);
}
function ir(e) {
  let n = "memory", t = !1, r = null, o = null, a = null, i = null, s = null, c = null, l = null, u = null, f = null, m = null, h = null, w = null, $ = null;
  const d = rr(e);
  function p() {
    $ && clearTimeout($), $ = setTimeout(() => {
      o == null || o.querySelectorAll(".is-leaving").forEach((T) => T.remove()), o == null || o.querySelectorAll(".is-entering").forEach((T) => T.classList.remove("is-entering")), a == null || a.classList.remove("is-rippling"), $ = null;
    }, or);
  }
  function v(T = !1) {
    if (!m) return;
    const x = Math.max(0, fe.findIndex((Y) => Y.id === n)), C = fe[x];
    m.style.transform = `translateX(${x * 100}%)`, o == null || o.querySelectorAll(".fg-tab").forEach((Y) => {
      const J = Y.getAttribute("data-tab") === n;
      Y.classList.toggle("is-active", J), Y.setAttribute("aria-selected", String(J));
    });
    const O = h == null ? void 0 : h.querySelector(".fg-tab-indicator-num.is-current");
    Ne(
      h,
      (Y, J) => st("fg-tab-indicator-num", Y, J),
      O ? O.textContent || "" : null,
      C.num,
      T
    );
  }
  function k(T, x) {
    var J;
    if (!i || !s) return;
    const C = it(T), O = i.querySelector(".fg-title-layer.is-current"), Y = s.querySelector(".fg-masthead-sub.is-current");
    if (i.style.setProperty("--fg-title-chars", String(Array.from(C.title).length)), Ne(
      i,
      ar,
      O ? ((J = O.querySelector(".fg-title-main")) == null ? void 0 : J.textContent) || "" : null,
      C.title,
      x
    ), Ne(
      s,
      (Et, Mt) => st("fg-masthead-sub", Et, Mt),
      Y ? Y.textContent || "" : null,
      C.sub,
      x
    ), !x || !O) {
      a == null || a.classList.remove("is-rippling");
      return;
    }
    a && (a.classList.remove("is-rippling"), a.offsetWidth, a.classList.add("is-rippling")), p();
  }
  function P() {
    if (!c) return;
    c.querySelectorAll(".fg-card, .fg-group-card, .fg-empty").forEach((x, C) => {
      x.classList.remove("fg-stagger"), x.style.setProperty("--fg-i", String(Math.min(C, 10))), x.offsetWidth, x.classList.add("fg-stagger");
    });
  }
  function N(T = !1) {
    c && (T && (c.classList.remove("is-entered"), c.offsetWidth), n === "state" ? Jn(c, e) : n === "memory" ? d.render(c) : wt(c, e), T ? (P(), requestAnimationFrame(() => c.classList.add("is-entered"))) : c.classList.add("is-entered"));
  }
  function b(T) {
    if (!l || !T) return;
    const x = Number(T.total) || 0, C = Number(T.state) || 0, O = Number(T.memory) || 0;
    l.innerHTML = `总计 <strong>${x}</strong> tok`, u && (u.textContent = `记忆 ${O} · 状态 ${C}`);
  }
  function M(T) {
    if (!f) return;
    const x = (T == null ? void 0 : T.type) || "idle", C = (T == null ? void 0 : T.text) || "";
    f.className = `fg-status-bar${x !== "idle" && C ? ` is-visible is-${x}` : ""}`, f.innerHTML = C ? `${x === "busy" ? E.spinner : ""}<span>${S(C)}</span>` : "";
  }
  function y() {
    var x;
    if (r) return;
    const T = it(n);
    r = document.createElement("div"), r.className = "fg-overlay", r.innerHTML = `
      <section class="fg-panel" role="dialog" aria-modal="true" aria-label="${S(Se)}">
        ${Zn}
        <header class="fg-masthead" data-fg-masthead>
          <div class="fg-masthead-core">
            <div class="fg-masthead-head">
              <div class="fg-masthead-title-row">
                <span class="fg-masthead-rule" aria-hidden="true"></span>
                <div class="fg-masthead-title-stage" data-fg-title-stage></div>
                <span class="fg-masthead-rule fg-masthead-rule-r" aria-hidden="true"></span>
              </div>
              <div class="fg-masthead-meta">
                <button type="button" class="fg-icon-btn fg-close-btn" data-fg-close aria-label="关闭">${E.close}</button>
              </div>
            </div>
            <div class="fg-masthead-sub-stage" data-fg-sub-stage></div>
          </div>

          <nav class="fg-tabs" role="tablist">
            <span class="fg-tab-indicator" data-fg-indicator aria-hidden="true">
              <span class="fg-tab-indicator-num-stage" data-fg-indicator-num></span>
            </span>
            ${fe.map(
      (C) => `
              <button type="button" class="fg-tab" role="tab" data-tab="${C.id}">
                <span class="fg-btn-icon">${C.icon}</span>
                <span class="fg-btn-label">${C.label}</span>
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
    `, document.body.appendChild(r), o = r.querySelector(".fg-panel"), a = r.querySelector("[data-fg-masthead]"), i = r.querySelector("[data-fg-title-stage]"), s = r.querySelector("[data-fg-sub-stage]"), c = r.querySelector("[data-fg-body]"), l = r.querySelector("[data-fg-tokens]"), u = r.querySelector("[data-fg-token-breakdown]"), f = r.querySelector("[data-fg-status]"), m = r.querySelector("[data-fg-indicator]"), h = r.querySelector("[data-fg-indicator-num]"), r.addEventListener("click", (C) => {
      C.target === r && L();
    }), (x = r.querySelector("[data-fg-close]")) == null || x.addEventListener("click", L), r.querySelectorAll(".fg-tab").forEach((C) => {
      C.addEventListener("click", () => {
        const O = C.getAttribute("data-tab");
        !O || O === n || (n = O, v(!0), k(O, !0), N(!0));
      });
    }), document.addEventListener("keydown", (C) => {
      C.key === "Escape" && t && !document.querySelector(".fg-dialog-backdrop") && L();
    }), v(), k(T.id, !1), b(e.getTokenStats()), M(e.getStatus());
  }
  function g() {
    if (!r || !t) return;
    const T = window.visualViewport;
    T && (r.style.top = `${Math.max(0, Math.round(T.offsetTop))}px`, r.style.left = `${Math.max(0, Math.round(T.offsetLeft))}px`, r.style.width = `${Math.round(T.width)}px`, r.style.height = `${Math.round(T.height)}px`, r.style.right = "auto", r.style.bottom = "auto");
  }
  function R() {
    var T, x;
    y(), vt(r), t = !0, g(), (T = window.visualViewport) == null || T.addEventListener("resize", g), (x = window.visualViewport) == null || x.addEventListener("scroll", g), N(!0), b(e.getTokenStats()), M(e.getStatus()), requestAnimationFrame(() => r.classList.add("is-open"));
  }
  function L() {
    var T, x;
    !r || !t || (t = !1, (T = window.visualViewport) == null || T.removeEventListener("resize", g), (x = window.visualViewport) == null || x.removeEventListener("scroll", g), r.classList.remove("is-open"));
  }
  function I() {
    t ? L() : R();
  }
  function B() {
    const T = document.getElementById("extensionsMenu");
    if (!T) return !1;
    if (document.getElementById("fg-extensions-menu-btn")) return !0;
    const x = document.createElement("div");
    x.id = "fg-extensions-menu-btn", x.className = "list-group-item flex-container flexGap5 fg-menu-entry", x.setAttribute("role", "button"), x.setAttribute("tabindex", "0"), x.innerHTML = `<span class="fg-menu-icon">${E.glimmer}</span><span class="fg-menu-text">${S(Se)}</span>`;
    const C = () => {
      T.style.display = "none", I();
    };
    return x.addEventListener("click", C), x.addEventListener("keydown", (O) => {
      (O.key === "Enter" || O.key === " ") && (O.preventDefault(), C());
    }), T.appendChild(x), !0;
  }
  function z() {
    B() || (w = new MutationObserver(() => {
      B() && w && (w.disconnect(), w = null);
    }), w.observe(document.body, { childList: !0, subtree: !0 }));
  }
  function G() {
    t && N(!1);
  }
  return {
    mount: z,
    open: R,
    close: L,
    refresh: G,
    updateTokens: b,
    updateStatus: M,
    resetSelection: () => d.resetSelection()
  };
}
function sr({ host: e }) {
  const n = Nt((y) => e.countTokens(y));
  let t = ne(e), r = { type: "idle", text: "" }, o = { state: 0, memory: 0, total: 0 }, a = null, i = null, s = null, c = null, l = 0, u = null;
  function f(y = {}) {
    const g = F(e);
    return ln(e.getChat(), (g == null ? void 0 : g.manualState) || null, D, y);
  }
  function m(y) {
    var g;
    c && (clearTimeout(c), c = null), r = y || { type: "idle", text: "" }, u == null || u.updateStatus(r), r.type !== "idle" && r.text && ((g = e.notify) == null || g.call(e, r.type, r.text, Se)), r.type !== "idle" && r.type !== "busy" && (c = setTimeout(() => {
      r = { type: "idle", text: "" }, u == null || u.updateStatus(r);
    }, 4500));
  }
  async function h() {
    t = ne(e);
    const y = e.getChat(), g = me(e), R = { excludeTail: l }, L = f(R), I = hn(y, g, t, R), { memory: B, state: z, text: G } = Kt(
      t,
      L,
      I
    ), T = Xe(t), { protocolTarget: x, protocolChatDepth: C } = t.inject;
    G ? e.setPrompt(he.CONTEXT, G, ze, Ot, Ye) : e.clearPrompt(he.CONTEXT), T && x === X.CHAT ? e.setPrompt(he.PROTOCOL, T, ze, C, Ye) : e.clearPrompt(he.PROTOCOL);
    const O = await n.measureSections({
      memory: B,
      state: z,
      protocol: T
    });
    o = {
      memory: O.memory + O.protocol,
      state: O.state,
      total: O.total
    }, u == null || u.updateTokens(o);
  }
  async function w() {
    const y = F(e);
    if (!y) return;
    const g = e.getChat(), R = An(
      g,
      y.rollups,
      t,
      y.hiddenByPluginUids,
      { excludeTail: l }
    ), L = y.hiddenByPluginUids.join(","), I = R.nextPluginHiddenUids.join(",");
    y.hiddenByPluginUids = R.nextPluginHiddenUids;
    let B = L !== I;
    for (const [z, G] of R.hideRanges)
      await e.hideRange(z, G, !1), B = !0;
    for (const [z, G] of R.unhideRanges)
      await e.hideRange(z, G, !0), B = !0;
    B && e.saveMetadata();
  }
  function $(y, g) {
    return y ? {
      syncAll: !!(y.syncAll || g.syncAll),
      messageId: g.syncAll || y.syncAll ? null : g.messageId ?? y.messageId ?? null,
      syncVisibility: !!(y.syncVisibility || g.syncVisibility),
      rerenderBubbles: !!(y.rerenderBubbles || g.rerenderBubbles),
      checkAuto: !!(y.checkAuto || g.checkAuto),
      persistChat: !!(y.persistChat || g.persistChat),
      refreshUI: !!(y.refreshUI || g.refreshUI)
    } : { ...g };
  }
  async function d(y) {
    let g = y;
    for (; g; ) {
      t = ne(e);
      const R = e.getChat();
      let L = !1;
      const I = (B) => e.getPromptMessageText(B);
      if (g.syncAll ? L = un(R, j, I) : Number.isInteger(g.messageId) && R[g.messageId] && (L = yt(R[g.messageId], j, I)), vn(e), g.syncVisibility && await w(), g.rerenderBubbles && e.rerenderAiMessages(), await h(), L && g.persistChat && await e.saveChat(), g.refreshUI && (u == null || u.refresh()), i) {
        g = i, i = null;
        continue;
      }
      g.checkAuto && P.maybeAutoRun(), g = null;
    }
  }
  function p(y = {}) {
    const g = {
      syncAll: !1,
      messageId: null,
      syncVisibility: !0,
      rerenderBubbles: !1,
      checkAuto: !1,
      persistChat: !1,
      refreshUI: !0,
      ...y
    };
    return a ? (i = $(i, g), a) : (a = d(g).finally(() => {
      a = null;
    }), a);
  }
  function v() {
    s && (clearTimeout(s), s = null);
  }
  function k(y = {}, g = 30) {
    i = $(i, y), !s && (s = setTimeout(() => {
      s = null;
      const R = i;
      i = null, R && p(R);
    }, g));
  }
  const P = xn({
    host: e,
    getSettings: () => t,
    onStatus: m,
    onAfterChange: () => p({
      syncAll: !1,
      syncVisibility: !0,
      checkAuto: !1,
      refreshUI: !0
    })
  }), N = {
    host: e,
    getSettings: () => t,
    updateSettings(y) {
      return t = Qt(e, y), t;
    },
    resetPrompt(y) {
      return t = Jt(e, y), t;
    },
    getState: f,
    getRollups: () => me(e),
    getTokenStats: () => o,
    getStatus: () => r,
    setStatus: m,
    summaryRunner: P,
    reconcile: p,
    refreshTokensOnly: h,
    saveChatAndReconcile: async (y = {}) => {
      await e.saveChat(), await p(y);
    }
  };
  u = ir(N), u.mount();
  const b = e.eventTypes;
  e.on(b.CHAT_CHANGED, () => {
    l = 0, u == null || u.resetSelection(), k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 50);
  }), e.on(b.CHAT_COMPLETION_PROMPT_READY, (y) => {
    if (P.isRunning() || (t = ne(e), t.inject.protocolTarget !== X.PRESET)) return;
    const g = Xe(t);
    g && Gt(y == null ? void 0 : y.chat, g, t.inject.protocolPresetDepth);
  }), e.on(b.GENERATION_AFTER_COMMANDS, (y, g, R) => {
    var I;
    if (R || y !== "swipe") return;
    const L = e.getChat();
    if (!(!L.length || (I = L[L.length - 1]) != null && I.is_user))
      return l = 1, v(), p({
        syncAll: !1,
        syncVisibility: !0,
        refreshUI: !1
      });
  });
  const M = () => {
    l !== 0 && (l = 0, k({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !0
    }, 30));
  };
  return e.on(b.GENERATION_ENDED, M), e.on(b.GENERATION_STOPPED, M), e.on(b.MESSAGE_RECEIVED, (y) => {
    l = 0;
    const g = Number(y);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      checkAuto: !0,
      persistChat: !0,
      refreshUI: !0
    }, 40);
  }), e.on(b.MESSAGE_SENT, () => {
    k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 40);
  }), e.on(b.MESSAGE_SWIPED, (y) => {
    const g = Number(y);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(b.MESSAGE_SWIPE_DELETED, (y) => {
    const g = Number(y == null ? void 0 : y.messageId);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(b.MESSAGE_EDITED, (y) => {
    const g = Number(y);
    k({
      syncAll: !Number.isInteger(g),
      messageId: Number.isInteger(g) ? g : null,
      syncVisibility: !0,
      persistChat: !0,
      refreshUI: !0
    }, 30);
  }), e.on(b.MESSAGE_DELETED, () => (l = 0, v(), p({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }))), e.on(b.CHARACTER_MESSAGE_RENDERED, () => {
    k({
      syncAll: !0,
      syncVisibility: !0,
      refreshUI: !0
    }, 80);
  }), e.on(b.USER_MESSAGE_RENDERED, () => {
    k({
      syncAll: !1,
      syncVisibility: !0,
      refreshUI: !1
    }, 80);
  }), e.installPromptTagFilter({
    tagName: j,
    shouldStrip: () => !!t.enabled
  }), e.installTagFilter({
    tagName: j,
    shouldHide: () => !!t.enabled
  }), p({
    syncAll: !0,
    syncVisibility: !0,
    refreshUI: !0
  }), N;
}
const lt = Symbol.for("fateGlimmer.preparePromptPatched");
function lr() {
  var e, n;
  return globalThis.DOMPurify || ((n = (e = globalThis.SillyTavern) == null ? void 0 : e.libs) == null ? void 0 : n.DOMPurify) || null;
}
function cr(e, n) {
  if (e.tagName !== "P" || e.children.length !== 1 || e.children[0].tagName !== n) return !1;
  for (const t of e.childNodes)
    if (t.nodeType === 3 && t.data.trim()) return !1;
  return !0;
}
function ur(e) {
  if (e.nextSibling) return;
  let n = e.previousSibling;
  for (; n && n.nodeType === 3 && !n.data.trim(); )
    n = n.previousSibling;
  n && n.nodeName === "BR" && n.remove();
}
function dr(e) {
  return !e || e.role !== "assistant" || !e.name ? !1 : typeof e.identifier == "string" ? e.identifier.startsWith("chatHistory-") : !e.system_prompt && !e.marker;
}
function fr() {
  let e = !1, n = !1;
  function t() {
    return Pt();
  }
  return {
    get eventTypes() {
      return t().eventTypes;
    },
    getChat() {
      return Array.isArray(t().chat) ? t().chat : [];
    },
    getChatMetadata() {
      return t().chatMetadata || {};
    },
    getExtensionSettings() {
      return t().extensionSettings || {};
    },
    getNames() {
      const r = t();
      return {
        user: r.name1 || "用户",
        char: r.name2 || "角色"
      };
    },
    saveSettings() {
      var r, o;
      (o = (r = t()).saveSettingsDebounced) == null || o.call(r);
    },
    saveMetadata() {
      var r, o;
      (o = (r = t()).saveMetadataDebounced) == null || o.call(r);
    },
    async saveChat() {
      const r = t().saveChat;
      typeof r == "function" && await r();
    },
    async hideRange(r, o, a) {
      await Rt(r, o, a);
    },
    setPrompt(r, o, a, i, s) {
      var c, l;
      (l = (c = t()).setExtensionPrompt) == null || l.call(c, r, o, a, i, !1, s);
    },
    clearPrompt(r) {
      var o, a;
      (a = (o = t()).setExtensionPrompt) == null || a.call(o, r, "", -1, 0, !1, 0);
    },
    async generateRaw(r) {
      return t().generateRaw(r);
    },
    async countTokens(r) {
      const o = t().getTokenCountAsync;
      if (typeof o == "function")
        return o(r);
    },
    // Apply ST's prompt-side regex pipeline so parsing & body rollups share the same cleaned view as prompts.
    getPromptMessageText(r) {
      const o = typeof (r == null ? void 0 : r.mes) == "string" ? r.mes : "";
      if (!o) return "";
      const a = r != null && r.is_user ? Ge.USER_INPUT : Ge.AI_OUTPUT;
      return Lt(o, a, { isPrompt: !0 });
    },
    // Strip record blocks inside PromptManager.preparePrompt before token counting & Chat History snapshotting.
    installPromptTagFilter({ tagName: r, shouldStrip: o }) {
      var c;
      if (n) return !1;
      const a = (c = It) == null ? void 0 : c.prototype;
      if (!a || typeof a.preparePrompt != "function") return !1;
      if (a.preparePrompt[lt])
        return n = !0, !0;
      const i = a.preparePrompt, s = function(u, f = null) {
        const m = i.call(this, u, f);
        return o() && dr(m) && typeof m.content == "string" && (m.content = gt(m.content, r)), m;
      };
      return s[lt] = !0, a.preparePrompt = s, n = !0, !0;
    },
    // Strip the record element during ST's own DOMPurify pass (before mount & before JS-Slash-Runner runs).
    installTagFilter({ tagName: r, shouldHide: o }) {
      if (e) return !1;
      const a = lr();
      if (!(a != null && a.addHook)) return !1;
      const i = String(r || "").toUpperCase();
      return i ? (a.addHook("beforeSanitizeElements", (s, c, l) => {
        var u;
        if (!(!(l != null && l.MESSAGE_SANITIZE) || !o()) && !(!s || s.nodeType !== 1) && !((u = s.closest) != null && u.call(s, "pre, code"))) {
          if (cr(s, i)) {
            s.textContent = "", s.remove();
            return;
          }
          s.tagName === i && (ur(s), s.textContent = "", s.remove());
        }
      }), e = !0, !0) : !1;
    },
    // Only invoked when the user explicitly toggles tag hiding so live JS-Slash-Runner iframes stay untouched otherwise.
    rerenderAiMessages() {
      var a, i;
      const r = t(), o = document.querySelectorAll(".mes[mesid]");
      for (const s of o) {
        const c = Number(s.getAttribute("mesid")), l = (a = r.chat) == null ? void 0 : a[c];
        !Number.isInteger(c) || c < 0 || !l || l.is_user || (Ct(c, l, { rerenderMessage: !0 }), (i = r.eventSource) == null || i.emit(r.eventTypes.CHARACTER_MESSAGE_RENDERED, c));
      }
    },
    async updateExtension(r) {
      var s, c;
      const o = ((s = Fe) == null ? void 0 : s[`third-party/${r}`]) ?? ((c = Fe) == null ? void 0 : c[r]), a = o ? o === "global" : !0, i = await fetch("/api/extensions/update", {
        method: "POST",
        headers: At(),
        credentials: "same-origin",
        body: JSON.stringify({ extensionName: r, global: a })
      });
      if (!i.ok) {
        const l = await i.text().catch(() => "");
        throw i.status === 403 ? new Error(
          l.trim() || "更新被拒绝（403），请确认当前账号有权限更新全局扩展"
        ) : new Error(l.trim() || `更新失败：HTTP ${i.status}`);
      }
      return i.json().catch(() => ({}));
    },
    notify(r, o, a = "") {
      var c;
      const i = globalThis.toastr;
      if (!i || !o) return;
      (c = i[r === "done" ? "success" : r === "error" ? "error" : r === "warn" ? "warning" : "info"]) == null || c.call(i, o, a);
    },
    on(r, o) {
      var a;
      r && ((a = t().eventSource) == null || a.on(r, o));
    }
  };
}
function ct() {
  const e = fr();
  sr({ host: e });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ct, { once: !0 }) : ct();
