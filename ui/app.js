"use strict";
(() => {
/* ---------- native window chrome integration ---------- */
const hasTauri = () => !!(window.__TAURI__ && window.__TAURI__.core);
const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);

function initNativeChrome() {
  try {
    if (hasTauri()) {
      document.body.classList.add("native");
      $("btnMin").onclick = () => invoke("minimize_window").catch(() => {});
      $("btnClose").onclick = () => invoke("close_window").catch(() => {});
      return;
    }
    if (!window.pywebview) return;
    document.body.classList.add("native");
    $("btnMin").onclick = () => window.pywebview.api.minimize();
    $("btnClose").onclick = () => window.pywebview.api.close();
  } catch (e) {
    console.error("initNativeChrome:", e);
  }
}
window.addEventListener("pywebviewready", initNativeChrome);

/* ---------- key codes ---------- */
const VK = {Esc:27,"`":192,"-":189,"=":187,"[":219,"]":221,"\\":220,";":186,"'":222,",":188,".":190,"/":191,
  Tab:9,Caps:20,Enter:13,Backspace:8,LShift:160,RShift:161,LCtrl:162,RCtrl:163,LAlt:164,RAlt:165,LWin:91,RWin:92,
  Space:32,Menu:93,Del:46,Ins:45,Home:36,End:35,PgUp:33,PgDn:34,PrtSc:44,Scroll:145,Pause:19,
  Left:37,Up:38,Right:39,Down:40,NumLock:144,"Num/":111,"Num*":106,"Num-":109,"Num+":107,NumEnter:108,"Num.":110,
  Mute:173,VolDn:174,VolUp:175,Calc:183};
for (const c of "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ") VK[c] = c.charCodeAt(0);
for (let i = 1; i <= 12; i++) VK["F" + i] = 111 + i;
for (let i = 0; i <= 9; i++) VK["Num" + i] = 96 + i;

const LABEL_WIN = {LShift:"Shift",RShift:"Shift",LCtrl:"Ctrl",RCtrl:"Ctrl",LAlt:"Alt",RAlt:"Alt",LWin:"Win",RWin:"Win",
  Space:"",Left:"←",Right:"→",Up:"↑",Down:"↓",NumLock:"Num",NumEnter:"Enter",Scroll:"ScrLk",
  Mute:"Mute",VolDn:"Vol-",VolUp:"Vol+",Calc:"Calc"};
const LABEL_MAC = {LShift:"⇧",RShift:"⇧",LCtrl:"⌃",RCtrl:"⌃",LAlt:"⌥",RAlt:"⌥",LWin:"⌘",RWin:"⌘",
  Backspace:"⌫",Enter:"↩",Tab:"⇥",Caps:"⇪",Del:"⌦",Space:"",Left:"←",Right:"→",Up:"↑",Down:"↓",
  NumLock:"Clear",NumEnter:"↩",Scroll:"ScrLk",Mute:"Mute",VolDn:"Vol-",VolUp:"Vol+",Calc:"Calc",TouchID:"◎"};
const NAME_WIN = {LShift:"左 Shift",RShift:"右 Shift",LCtrl:"左 Ctrl",RCtrl:"右 Ctrl",LAlt:"左 Alt",RAlt:"右 Alt",
  LWin:"左 Win",RWin:"右 Win",Space:"空格",Left:"←",Right:"→",Up:"↑",Down:"↓",NumEnter:"小键盘 Enter",Fn:"Fn",
  Mute:"静音",VolDn:"音量 -",VolUp:"音量 +",Calc:"计算器",TouchID:"Touch ID"};
const NAME_MAC = {...NAME_WIN, LAlt:"左 Option", RAlt:"右 Option", LWin:"左 Command", RWin:"右 Command", LCtrl:"左 Control", RCtrl:"右 Control"};
const useMacLabels = () => state.layout === "78-mac" || state.isMac;
const label = k => { const map = useMacLabels() ? LABEL_MAC : LABEL_WIN; return k in map ? map[k] : k.startsWith("Num") && k.length === 4 ? k.slice(3) : k; };
const nameOf = k => { const map = useMacLabels() ? NAME_MAC : NAME_WIN; return map[k] || (k.startsWith("Num") && k !== "NumLock" ? "小键盘 " + label(k) : label(k)); };

/* ---------- layouts: every row has the same width, so every board is a clean rectangle ---------- */
const LAYOUTS = {
  "61": {rows:[
    "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
    "LShift:2.25 Z X C V B N M , . / RShift:2.75",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 Fn:1.25 Menu:1.25 RCtrl:1.25"]},
  "64": {rows:[
    "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
    "LShift:2 Z X C V B N M , . / RShift:1 Up Del",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn Left Down Right"]},
  "68": {rows:[
    "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 Ins",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 Del",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 PgUp",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up PgDn",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right"]},
  "78-mac": {name:"MacBook 78", gaps:{1:.15}, rows:[
    "Esc:1.5 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 TouchID:1",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:1.5",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1",
    "Caps:1.75 A S D F G H J K L ; ' Enter:1.75",
    "LShift:2.25 Z X C V B N M , . / RShift:2.25",
    "Fn LCtrl LAlt LWin:1.25 Space:5 RWin:1.25 RAlt Left:1:.5:.5 Up:1:.5:0|Down:1:.5:.5 Right:1:.5:.5"]},
  "82": {gaps:{1:.25}, rows:[
    "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 Del",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Home",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 PgUp",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:.25 PgDn",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 _:.25 Up End",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl _:.25 Left Down Right"]},
  "84": {gaps:{1:.25}, rows:[
    "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PrtSc Ins Del",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 Home",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 PgUp",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 PgDn",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up End",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right"]},
  "87": {gaps:{1:.25}, rows:[
    "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
    "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right"]},
  "98": {gaps:{1:.25}, rows:[
    "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.5 Del Home PgUp PgDn",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.5 NumLock Num/ Num* Num-",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.5 Num7 Num8 Num9 Num+:1:2",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:.5 Num4 Num5 Num6",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 _:.25 Up _:.25 Num1 Num2 Num3 NumEnter:1:2",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl _:.25 Left Down Right _:.25 Num0 Num."]},
  "100": {gaps:{1:.25}, rows:[
    "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PrtSc Del Home End PgUp PgDn",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 NumLock Num/ Num* Num-",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 Num7 Num8 Num9 Num+:1:2",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 Num4 Num5 Num6",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up Num1 Num2 Num3 NumEnter:1:2",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right Num0 Num."]},
  "104": {gaps:{1:.25}, rows:[
    "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause _:4.25",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp _:.25 NumLock Num/ Num* Num-",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn _:.25 Num7 Num8 Num9 Num+:1:2",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:3.5 Num4 Num5 Num6",
    "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up _:1.25 Num1 Num2 Num3 NumEnter:1:2",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right _:.25 Num0:2 Num."]},
  "108": {gaps:{1:.25}, rows:[
    "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause _:.25 Mute VolDn VolUp Calc",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp _:.25 NumLock Num/ Num* Num-",
    "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn _:.25 Num7 Num8 Num9 Num+:1:2",
    "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:3.5 Num4 Num5 Num6",
    "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up _:1.25 Num1 Num2 Num3 NumEnter:1:2",
    "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right _:.25 Num0:2 Num."]},
};
const ORDER = ["61", "64", "68", "78-mac", "82", "84", "87", "98", "100", "104", "108"];
const layoutTitle = id => (LAYOUTS[id] && LAYOUTS[id].name) ? LAYOUTS[id].name : (id + " 键");

function parseLayout(def) {
  const keys = []; let y = 0, W = 0, H = 0;
  def.rows.forEach((row, r) => {
    y += (def.gaps && def.gaps[r]) || 0;
    let x = 0;
    for (const group of row.split(" ")) {
      const parts = group.split("|");
      let colW = 0;
      for (const tok of parts) {
        const [, id, w = 1, h = 1, yOff = 0] = tok.match(/^(.+?)(?::([\d.]+))?(?::([\d.]+))?(?::([\d.]+))?$/).map((v, j) => j > 1 && v !== undefined ? Number(v) : v);
        colW = Math.max(colW, w);
        if (id !== "_") keys.push({id, x, y: y + r + yOff, w, h, vk: VK[id]});
        H = Math.max(H, y + r + yOff + h);
      }
      x += colW; W = Math.max(W, x);
    }
  });
  return {keys, W, H};
}

/* ---------- colour ---------- */
const STOPS = [[0, [246,239,234]], [.3, [243,204,182]], [.68, [224,132,92]], [1, [168,69,30]]];
function heat(t) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i], [t0, c0] = STOPS[i - 1];
    if (t <= t1) { const f = (t - t0) / (t1 - t0); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(",")})`; }
  }
}
const LEVELS = ["var(--empty)", heat(.08), heat(.4), heat(.7), heat(1)];

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("en-US");
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const WD = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayText = d => `${d.getMonth() + 1}月${d.getDate()}日 ${WD[d.getDay()]}`;

/* ---------- state ---------- */
const safeGet = (k, fb) => { try { return localStorage.getItem(k) || fb; } catch { return fb; } };
const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const state = {days: {}, today: iso(new Date()), layout: safeGet("kt.layout", "68"), theme: safeGet("kt.theme", "auto"), key: null, live: false, isMac: false, osdEnabled: false};
let layout = null, keyEls = new Map(), cells = [];
const THEME_NAMES = {auto:"自动", light:"浅色", dark:"深色"};
function applyTheme(t) {
  state.theme = t;
  document.documentElement.dataset.theme = t;
  safeSet("kt.theme", t);
  $("themeBtn").textContent = THEME_NAMES[t] || "自动";
}
$("themeBtn").onclick = () => {
  const seq = ["auto", "light", "dark"];
  const next = seq[(seq.indexOf(state.theme) + 1) % seq.length];
  applyTheme(next);
  if (hasTauri()) invoke("set_theme", {theme: next}).catch(() => {});
};
function syncOsdBtn(on) {
  state.osdEnabled = !!on;
  $("osdBtn").classList.toggle("on", state.osdEnabled);
}
$("osdBtn").onclick = () => {
  if (!hasTauri()) return;
  invoke("toggle_osd", {enabled: !state.osdEnabled}).then(syncOsdBtn).catch(() => {});
};
$("permBtn").onclick = () => { if (hasTauri()) invoke("open_mac_permission_settings").catch(() => {}); };

/* ---------- tooltip ---------- */
const tip = $("tip");
function showTip(el, html) {
  const r = el.getBoundingClientRect();
  tip.innerHTML = html; tip.style.left = r.left + r.width / 2 + "px"; tip.style.top = r.top + "px"; tip.classList.add("show");
}
const hideTip = () => tip.classList.remove("show");

/* ---------- layout picker ---------- */
const picker = $("picker");
$("pickerBtn").onclick = e => { e.stopPropagation(); picker.classList.toggle("open"); };
document.addEventListener("click", () => picker.classList.remove("open"));
function renderMenu() {
  $("menu").innerHTML = ORDER.map(id => `<button data-id="${id}" class="${id === state.layout ? "on" : ""}">${layoutTitle(id)}</button>`).join("");
  $("layoutName").textContent = layoutTitle(state.layout);
}
$("menu").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.layout = b.dataset.id; localStorage.setItem("kt.layout", state.layout);
  if (hasTauri()) invoke("set_layout", {layout: state.layout}).catch(() => {});
  else if (state.live) fetch("/api/layout", {method: "POST", body: JSON.stringify({layout: state.layout})}).catch(() => {});
  if (state.key && !parseLayout(LAYOUTS[state.layout]).keys.some(k => k.id === state.key)) state.key = null;
  renderMenu(); buildBoard(); paint();
};

/* ---------- keyboard ---------- */
function buildBoard() {
  layout = parseLayout(LAYOUTS[state.layout]);
  const board = $("board"); board.innerHTML = ""; keyEls.clear();
  board.style.setProperty("--w", layout.W); board.style.setProperty("--h", layout.H);
  const P = .05;
  for (const k of layout.keys) {
    const el = document.createElement("button");
    const txt = label(k.id);
    el.className = "key" + (k.vk ? "" : " fn") + (txt.length > 1 ? " word" : "");
    el.style.cssText = `left:calc(var(--u)*${k.x + P});top:calc(var(--u)*${k.y + P});width:calc(var(--u)*${k.w - 2 * P});height:calc(var(--u)*${k.h - 2 * P})`;
    el.innerHTML = `<span>${txt}</span><span class="n"></span>`;
    el.dataset.id = k.id;
    keyEls.set(k.id, {el, k});
    board.appendChild(el);
  }
  sizeBoard();
}
function sizeBoard() {
  if (!layout) return;
  const wrap = $("boardWrap");
  const availW = wrap.clientWidth;
  const availH = wrap.clientHeight;
  const uW = availW / (layout.W + .42);
  const uH = availH > 0 ? availH / (layout.H + .42) : 60;
  const u = Math.max(24, Math.min(58, uW, uH));
  wrap.style.setProperty("--u", u.toFixed(2) + "px");
}
$("board").addEventListener("click", e => {
  const el = e.target.closest(".key"); if (!el || el.classList.contains("fn")) return;
  e.stopPropagation();
  state.key = state.key === el.dataset.id ? null : el.dataset.id;
  paint();
});
$("board").addEventListener("mouseover", e => {
  const el = e.target.closest(".key"); if (!el) return;
  const {k} = keyEls.get(el.dataset.id);
  if (!k.vk) return showTip(el, `<span class="cap">${nameOf(k.id)}</span><span class="dim">由键盘固件处理，系统无法统计</span>`);
  const c = dayCounts()[k.vk] || 0;
  showTip(el, `<span class="cap">${nameOf(k.id)}</span><span class="num">${fmt(c)} 次</span><span class="dim">今天</span>`);
});
$("board").addEventListener("mouseleave", hideTip);
$("kbCard").addEventListener("click", e => { if (state.key && !e.target.closest(".key")) { state.key = null; paint(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && state.key) { state.key = null; paint(); } });

const selDay = () => state.today;
const dayCounts = () => (state.days[selDay()] || {}).keys || {};

function paintBoard() {
  const counts = dayCounts();
  let max = 0, top = null, total = 0;
  for (const {k} of keyEls.values()) { const c = k.vk ? counts[k.vk] || 0 : 0; if (c > max) { max = c; top = k; } }
  for (const v of Object.values(counts)) total += Number(v) || 0;
  const scale = Math.max(max, 100);
  for (const {el, k} of keyEls.values()) {
    const c = k.vk ? counts[k.vk] || 0 : 0;
    const t = c ? Math.pow(c / scale, 0.75) : 0;
    el.style.setProperty("--c", c ? heat(t) : "var(--empty)");
    el.style.setProperty("--tc", !c ? "var(--muted)" : t > .58 ? "#FFF8F2" : t > .18 ? "#7A4127" : "var(--ink-2)");
    el.querySelector(".n").textContent = fmt(c);
    el.classList.toggle("sel", k.id === state.key);
  }
  $("board").classList.toggle("has-sel", !!state.key);
  const d = parseIso(selDay());
  const visibleVks = new Set([...keyEls.values()].map(v => v.k.vk).filter(Boolean));
  let hiddenKinds = 0, hiddenSum = 0;
  for (const [vkStr, cnt] of Object.entries(counts)) {
    const n = Number(cnt) || 0;
    if (n > 0 && !visibleVks.has(Number(vkStr))) { hiddenKinds++; hiddenSum += n; }
  }
  const extraHtml = hiddenKinds ? `<span class="extra-keys" title="当前配列未绘制的扩展键/小键盘等按键统计">· 另有 ${hiddenKinds} 个其他键 (${fmt(hiddenSum)} 次)</span>` : "";
  $("kbSub").innerHTML = `${dayText(d)} · 今天${extraHtml}`;
  $("kTotal").textContent = fmt(total);
  $("kTop").textContent = top ? (label(top.id) || "空格") : "—";
}

/* ---------- calendar ---------- */
function buildCalendar() {
  const today = parseIso(state.today);
  const dow = (today.getDay() + 6) % 7;            // Monday = 0
  const start = new Date(today); start.setDate(today.getDate() - dow - 52 * 7);
  const grid = $("grid"); grid.innerHTML = ""; cells = [];
  let months = "", lastMonth = -1;
  for (let i = 0; i < 53 * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const el = document.createElement("div");
    el.className = "day" + (d > today ? " future" : "");
    el.dataset.d = iso(d);
    grid.appendChild(el); cells.push(el);
    if (i % 7 === 0 && d.getMonth() !== lastMonth) {
      const col = i / 7;
      if (col < 51) months += `<span style="grid-column:${col + 1}">${MONTHS[d.getMonth()]}</span>`;
      lastMonth = d.getMonth();
    }
  }
  $("months").innerHTML = months;
}
function valueOf(dayKey) {
  const b = state.days[dayKey]; if (!b) return 0;
  return state.key ? Number((b.keys || {})[VK[state.key]] || 0) : Number(b.total || 0);
}
function paintCalendar() {
  let max = 0, sum = 0, active = 0;
  const vals = cells.map(el => { const v = el.classList.contains("future") ? 0 : valueOf(el.dataset.d); if (v) { max = Math.max(max, v); sum += v; active++; } return v; });
  const sorted = vals.filter(Boolean).sort((a, b) => a - b);
  const q = [.25, .5, .75].map(p => sorted[Math.floor(p * (sorted.length - 1))] || 0);
  cells.forEach((el, i) => {
    const v = vals[i];
    const lvl = !v ? 0 : v <= q[0] ? 1 : v <= q[1] ? 2 : v <= q[2] ? 3 : 4;
    el.style.background = LEVELS[lvl];
  });
  $("sTotal").textContent = fmt(sum);
  $("sAvg").textContent = fmt(active ? Math.round(sum / active) : 0);
  $("sMax").textContent = fmt(max);
  if (state.key) {
    $("keyChip").innerHTML = `<button class="chip" id="clearKey">${nameOf(state.key)}<svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 2l6 6M8 2 2 8"/></svg></button>`;
    $("clearKey").onclick = e => { e.stopPropagation(); state.key = null; paint(); };
    $("ovSub").textContent = "过去一年 · 单键每日次数";
  } else {
    $("keyChip").innerHTML = "";
    $("ovSub").textContent = "过去一年 · 每日按键总次数";
  }
}
$("grid").addEventListener("mouseover", e => {
  const el = e.target.closest(".day"); if (!el || el.classList.contains("future")) return hideTip();
  const who = state.key ? `<span class="cap">${nameOf(state.key)}</span>` : "";
  showTip(el, `${who}<span class="num">${fmt(valueOf(el.dataset.d))} 次</span><span class="dim">${dayText(parseIso(el.dataset.d))}</span>`);
});
$("grid").addEventListener("mouseleave", hideTip);

function paint() { paintCalendar(); paintBoard(); }

/* ---------- data ---------- */
function demoData() {
  let s = 20261205;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const w = {E:12.7,T:9.1,A:8.2,O:7.5,I:7,N:6.7,S:6.3,H:6.1,R:6,D:4.3,L:4,C:2.8,U:2.8,M:2.4,W:2.4,F:2.2,G:2,Y:2,P:1.9,B:1.5,V:1,K:.8,J:.2,X:.2,Q:.1,Z:.1,
    Space:18,Backspace:6,Enter:3,LShift:3.5,RShift:.6,LCtrl:2.4,RCtrl:.2,LAlt:.5,Tab:.9,",":1.2,".":1.3,"/":.3,";":.4,"'":.3,"-":.3,"=":.2,
    1:.5,2:.4,3:.3,4:.2,5:.2,6:.1,7:.1,8:.2,9:.3,0:.4,Esc:.6,Left:.6,Right:.6,Up:.5,Down:.5,Del:.4,LWin:.2,Caps:.05,"[":.15,"]":.15,PgUp:.08,PgDn:.08,Ins:.02};
  const tw = Object.values(w).reduce((a, b) => a + b, 0);
  const days = {}, today = new Date();
  for (let i = 0; i < 370; i++) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    if (i > 0 && rnd() < (weekend ? .45 : .1)) continue;
    const total = Math.round((weekend ? 1800 : 5200) * (.35 + rnd() * 1.3));
    const keys = {};
    for (const [k, v] of Object.entries(w)) { const n = Math.round(total * v / tw * (.75 + rnd() * .5)); if (n) keys[VK[k]] = n; }
    days[iso(d)] = {total: Object.values(keys).reduce((a, b) => a + b, 0), keys};
  }
  return days;
}
async function load(first) {
  if (hasTauri()) {
    try {
      const [data, info] = await Promise.all([invoke("get_snapshot"), invoke("get_platform_info")]);
      state.live = true; state.days = data.days || {}; state.isMac = !!info.is_mac;
      syncOsdBtn(info.osd_enabled);
      $("permBar").classList.toggle("show", info.is_mac && !info.has_permission);
      if (first && data.layout && LAYOUTS[data.layout]) state.layout = data.layout;
      if (first && data.theme) applyTheme(data.theme);
      if (data.today && data.today !== state.today) { state.today = data.today; buildCalendar(); }
      return;
    } catch {}
  }
  try {
    const r = await fetch("/api/stats", {cache: "no-store"});
    if (!r.ok) throw 0;
    const data = await r.json();
    state.live = true; state.days = data.days || {};
    if (first && data.layout && LAYOUTS[data.layout]) state.layout = data.layout;
    if (data.today && data.today !== state.today) { state.today = data.today; buildCalendar(); }
  } catch {
    if (!first) return;
    state.live = false; state.days = demoData();
    $("live").classList.add("demo"); $("live").lastChild.textContent = "预览数据";
  }
}

(async () => {
  applyTheme(state.theme);
  renderMenu(); buildCalendar(); buildBoard(); paint();
  new ResizeObserver(sizeBoard).observe($("boardWrap"));
  await load(true);
  const h = new URLSearchParams(location.hash.slice(1));   // preview helpers: #layout=78-mac&key=E
  if (LAYOUTS[h.get("layout")]) state.layout = h.get("layout");
  if (h.get("key")) state.key = h.get("key");
  renderMenu(); buildCalendar(); buildBoard(); paint();
  if (hasTauri() && window.__TAURI__.event) {
    window.__TAURI__.event.listen("keytrace://tick", ({payload}) => {
      if (payload.day !== state.today) { state.today = payload.day; buildCalendar(); }
      const b = state.days[payload.day] || (state.days[payload.day] = {total: 0, keys: {}});
      b.total = payload.total;
      b.keys[String(payload.vk)] = payload.key_count;
      paint();
    }).catch(() => {});
    window.__TAURI__.event.listen("keytrace://osd-state", ({payload}) => syncOsdBtn(payload)).catch(() => {});
  } else if (state.live) {
    setInterval(async () => { if (!document.hidden) { await load(false); paint(); } }, 2000);
  }
})();
})();
