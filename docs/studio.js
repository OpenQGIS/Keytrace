"use strict";
(() => {
const $ = id => document.getElementById(id);

/* ---------- Keytrace canonical key IDs & labels ---------- */
const KEY_GROUPS = [
  { group: "字母 A–Z", ids: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] },
  { group: "数字 0–9", ids: [..."1234567890"] },
  { group: "功能键 F1–F12", ids: ["Esc","F1","F2","F3","F4","F5","F6","F7","F8","F9","F10","F11","F12"] },
  { group: "修饰与控制", ids: ["Tab","Caps","Enter","Backspace","Space","LShift","RShift","LCtrl","RCtrl","LAlt","RAlt","LWin","RWin","Menu","Fn"] },
  { group: "符号键", ids: ["`","-","=","[","]","\\",";","'",",",".","/"] },
  { group: "导航与方向", ids: ["PrtSc","Scroll","Pause","Ins","Del","Home","End","PgUp","PgDn","Up","Down","Left","Right"] },
  { group: "小键盘", ids: ["NumLock","Num/","Num*","Num-","Num+","NumEnter","Num.","Num0","Num1","Num2","Num3","Num4","Num5","Num6","Num7","Num8","Num9"] },
  { group: "多媒体 / 特殊", ids: ["Mute","VolDn","VolUp","Calc","TouchID","Power"] }
];
const ALL_IDS = new Set(KEY_GROUPS.flatMap(g => g.ids));

const DISPLAY_LABEL = {
  LShift:"Shift", RShift:"Shift", LCtrl:"Ctrl", RCtrl:"Ctrl", LAlt:"Alt", RAlt:"Alt",
  LWin:"Win", RWin:"Win", Space:"Space", Left:"←", Right:"→", Up:"↑", Down:"↓",
  NumLock:"Num", NumEnter:"Enter", Scroll:"ScrLk", TouchID:"◎", Power:"电源"
};
const MAC_DISPLAY_LABEL = {
  ...DISPLAY_LABEL,
  LShift:"⇧", RShift:"⇧", LCtrl:"⌃", RCtrl:"⌃", LAlt:"⌥", RAlt:"⌥",
  LWin:"⌘", RWin:"⌘", Backspace:"⌫", Enter:"↩", Tab:"⇥", Caps:"⇪",
  Del:"⌦", NumLock:"Clear", NumEnter:"↩"
};
const MAC_ICON_PATHS = {
  LWin: `<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>`,
  RWin: `<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>`,
  LAlt: `<path d="M3 7h5.5l6 10H21"/><path d="M14.5 7H21"/>`,
  RAlt: `<path d="M3 7h5.5l6 10H21"/><path d="M14.5 7H21"/>`,
  LCtrl: `<path d="M6 15l6-6 6 6"/>`,
  RCtrl: `<path d="M6 15l6-6 6 6"/>`,
  LShift: `<path d="M12 4l8 8h-4.5v7h-7v-7H4z"/>`,
  RShift: `<path d="M12 4l8 8h-4.5v7h-7v-7H4z"/>`,
  Backspace: `<path d="M21 6H9l-6 6 6 6h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1z"/><path d="M18 9l-6 6"/><path d="M12 9l6 6"/>`,
  Enter: `<path d="M9 10l-5 5 5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>`,
  NumEnter: `<path d="M9 10l-5 5 5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>`,
  Tab: `<path d="M4 12h12"/><path d="M11 7l5 5-5 5"/><path d="M20 6v12"/>`,
  Caps: `<path d="M12 4l7 7h-4v5H9v-5H5z"/><path d="M9 19h6"/>`,
  Del: `<path d="M3 6h12l6 6-6 6H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/><path d="M12 9l-5 6"/><path d="M7 9l5 6"/>`
};
function isMacLayout() {
  if (state && state.isMacLayout) return true;
  const nameEl = $("layoutNameInp");
  if (nameEl && /mac/i.test(nameEl.value || "")) return true;
  return Boolean(state && Array.isArray(state.keys) && state.keys.some(k => k.id === "TouchID"));
}
const POWER_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" style="display:block"><path d="M12 3v8"/><path d="M17.66 6.34a8 8 0 1 1-11.32 0"/></svg>`;
const WIN_SVG = `<svg viewBox="0 0 1024 1024" width="13" height="13" fill="currentColor" aria-hidden="true" style="display:block"><path d="M419.84 540.16v400.384L0 883.2v-342.528h419.84z m0-457.216v405.504H0V140.8l419.84-57.856z m604.16 457.216V1024L465.92 947.2v-406.528h558.08zM1024 0v488.448H465.92V76.8L1024 0z"/></svg>`;
const SVG_ALLOWED_TAGS = new Set(["svg","g","path","circle","rect","ellipse","line","polyline","polygon"]);
const SVG_ALLOWED_ATTRS = new Set(["viewBox","d","x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","points","fill","stroke","stroke-width","stroke-linecap","stroke-linejoin","fill-rule","clip-rule","transform","opacity"]);
const DARK_COLOR_RE = /^(#000|#000000|#040000|black)$/i;

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

function sanitizeCustomSvg(raw, size = 14, forStorage = false) {
  let s = String(raw || "").trim();
  const idx = s.search(/<svg[\s>]/i);
  if (idx < 0) return null;
  s = s.slice(idx);
  try {
    const doc = new DOMParser().parseFromString(s, "image/svg+xml");
    if (doc.querySelector("parsererror")) return null;
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") return null;
    const cleanNode = node => {
      const tag = node.tagName.toLowerCase();
      if (!SVG_ALLOWED_TAGS.has(tag)) return "";
      let attrs = "";
      let hasViewBox = false;
      for (const a of Array.from(node.attributes)) {
        const name = a.name;
        const lname = name.toLowerCase();
        if (tag === "svg" && (lname === "width" || lname === "height")) continue;
        if (!SVG_ALLOWED_ATTRS.has(name) && !SVG_ALLOWED_ATTRS.has(lname)) continue;
        let val = a.value.trim();
        if (/javascript:|data:/i.test(val)) continue;
        if ((lname === "fill" || lname === "stroke") && DARK_COLOR_RE.test(val)) val = "currentColor";
        if (lname === "viewbox") hasViewBox = true;
        attrs += ` ${lname === "viewbox" ? "viewBox" : name}="${escHtml(val)}"`;
      }
      if (tag === "svg") {
        if (!hasViewBox) attrs += ` viewBox="0 0 24 24"`;
        if (!forStorage) attrs += ` width="${size}" height="${size}" aria-hidden="true" style="display:block;flex:none"`;
      }
      const children = Array.from(node.children).map(cleanNode).join("");
      return `<${tag}${attrs}>${children}</${tag}>`;
    };
    return cleanNode(root);
  } catch {
    return null;
  }
}

const dispLabel = id => {
  const map = isMacLayout() ? MAC_DISPLAY_LABEL : DISPLAY_LABEL;
  return id in map ? map[id] : (id.startsWith("Num") && id.length === 4 ? id.slice(3) : id);
};
function dispHtml(k) {
  const custom = typeof k === "object" && k && typeof k.label === "string" ? k.label.trim() : "";
  if (custom) {
    const svg = sanitizeCustomSvg(custom, 14);
    return svg || escHtml(custom);
  }
  const id = typeof k === "object" && k ? k.id : k;
  if (id === "Power") return POWER_SVG;
  if (isMacLayout() && MAC_ICON_PATHS[id]) {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block">${MAC_ICON_PATHS[id]}</svg>`;
  }
  if (!isMacLayout() && (id === "LWin" || id === "RWin")) return WIN_SVG;
  return escHtml(dispLabel(id));
}
function isWordKey(k) {
  const custom = typeof k === "object" && k && typeof k.label === "string" ? k.label.trim() : "";
  if (custom) return !/^<svg[\s>]/i.test(custom) && custom.length > 1;
  const id = typeof k === "object" && k ? k.id : k;
  if (id === "Power" || (isMacLayout() && MAC_ICON_PATHS[id]) || (!isMacLayout() && (id === "LWin" || id === "RWin"))) return false;
  return dispLabel(id).length > 1;
}

const CODE_TO_ID = {
  Escape:"Esc", Backquote:"`", Minus:"-", Equal:"=", Backspace:"Backspace", Tab:"Tab",
  BracketLeft:"[", BracketRight:"]", Backslash:"\\", CapsLock:"Caps", Semicolon:";", Quote:"'",
  Enter:"Enter", ShiftLeft:"LShift", ShiftRight:"RShift", Comma:",", Period:".", Slash:"/",
  ControlLeft:"LCtrl", ControlRight:"RCtrl", AltLeft:"LAlt", AltRight:"RAlt",
  MetaLeft:"LWin", MetaRight:"RWin", Space:"Space", ContextMenu:"Menu",
  PrintScreen:"PrtSc", ScrollLock:"Scroll", Pause:"Pause", Insert:"Ins", Delete:"Del",
  Home:"Home", End:"End", PageUp:"PgUp", PageDown:"PgDn",
  ArrowLeft:"Left", ArrowUp:"Up", ArrowRight:"Right", ArrowDown:"Down",
  NumLock:"NumLock", NumpadDivide:"Num/", NumpadMultiply:"Num*", NumpadSubtract:"Num-",
  NumpadAdd:"Num+", NumpadEnter:"NumEnter", NumpadDecimal:"Num.", Power:"Power"
};
for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") CODE_TO_ID["Key" + c] = c;
for (const d of "0123456789") { CODE_TO_ID["Digit" + d] = d; CODE_TO_ID["Numpad" + d] = "Num" + d; }
for (let i = 1; i <= 12; i++) CODE_TO_ID["F" + i] = "F" + i;

/* ---------- Built-in templates ---------- */
function parseRows(rows, gaps = {}) {
  const keys = [];
  let y = 0;
  rows.forEach((row, r) => {
    y += gaps[r] || 0;
    let x = 0;
    for (const group of row.split(" ")) {
      const parts = group.split("|");
      let colW = 0;
      for (const tok of parts) {
        const [, id, w = 1, h = 1, yOff = 0] = tok.match(/^(.+?)(?::([\d.]+))?(?::([\d.]+))?(?::([\d.]+))?$/).map((v, j) => j > 1 && v !== undefined ? Number(v) : v);
        colW = Math.max(colW, w);
        if (id !== "_") keys.push({ id, x, y: y + r + yOff, w, h, r: 0, rx: 0, ry: 0 });
      }
      x += colW;
    }
  });
  return keys;
}

const TEMPLATES = {
  "61": () => ({
    name: "Custom 61",
    keys: parseRows([
      "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
      "LShift:2.25 Z X C V B N M , . / RShift:2.75",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 Fn:1.25 Menu:1.25 RCtrl:1.25"
    ])
  }),
  "64": () => ({
    name: "Custom 64",
    keys: parseRows([
      "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
      "LShift:2 Z X C V B N M , . / RShift:1 Up Del",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn Left Down Right"
    ])
  }),
  "68": () => ({
    name: "Custom 68",
    keys: parseRows([
      "Esc 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 Ins",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 Del",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 PgUp",
      "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up PgDn",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right"
    ])
  }),
  "78-mac": () => ({
    name: "MacBook 78",
    keys: parseRows([
      "Esc:1.5 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 TouchID:1",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:1.5",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1",
      "Caps:1.75 A S D F G H J K L ; ' Enter:1.75",
      "LShift:2.25 Z X C V B N M , . / RShift:2.25",
      "Fn LCtrl LAlt LWin:1.25 Space:5 RWin:1.25 RAlt Left:1:.5:.5 Up:1:.5:0|Down:1:.5:.5 Right:1:.5:.5"
    ], { 1: 0.15 })
  }),
  "82": () => ({
    name: "Custom 82",
    keys: parseRows([
      "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 Del",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Home",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 PgUp",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:.25 PgDn",
      "LShift:2.25 Z X C V B N M , . / RShift:1.75 _:.25 Up End",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl _:.25 Left Down Right"
    ], { 1: 0.25 })
  }),
  "84": () => ({
    name: "Custom 84",
    keys: parseRows([
      "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PrtSc Ins Del",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 Home",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 PgUp",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 PgDn",
      "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up End",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right"
    ], { 1: 0.25 })
  }),
  "87": () => ({
    name: "Custom 87",
    keys: parseRows([
      "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
      "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right"
    ], { 1: 0.25 })
  }),
  "98": () => ({
    name: "Custom 98",
    keys: parseRows([
      "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.5 Del Home PgUp PgDn",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.5 NumLock Num/ Num* Num-",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.5 Num7 Num8 Num9 Num+:1:2",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:.5 Num4 Num5 Num6",
      "LShift:2.25 Z X C V B N M , . / RShift:1.75 _:.25 Up _:.25 Num1 Num2 Num3 NumEnter:1:2",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl _:.25 Left Down Right _:.25 Num0 Num."
    ], { 1: 0.25 })
  }),
  "100": () => ({
    name: "Custom 100",
    keys: parseRows([
      "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PrtSc Del Home End PgUp PgDn",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 NumLock Num/ Num* Num-",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 Num7 Num8 Num9 Num+:1:2",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 Num4 Num5 Num6",
      "LShift:2.25 Z X C V B N M , . / RShift:1.75 Up Num1 Num2 Num3 NumEnter:1:2",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl Left Down Right Num0 Num."
    ], { 1: 0.25 })
  }),
  "104": () => ({
    name: "Custom 104",
    keys: parseRows([
      "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause _:4.25",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp _:.25 NumLock Num/ Num* Num-",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn _:.25 Num7 Num8 Num9 Num+:1:2",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:3.5 Num4 Num5 Num6",
      "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up _:1.25 Num1 Num2 Num3 NumEnter:1:2",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right _:.25 Num0:2 Num."
    ], { 1: 0.25 })
  }),
  "108": () => ({
    name: "Custom 108",
    keys: parseRows([
      "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12 _:.25 PrtSc Scroll Pause _:.25 Mute VolDn VolUp Calc",
      "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2 _:.25 Ins Home PgUp _:.25 NumLock Num/ Num* Num-",
      "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 _:.25 Del End PgDn _:.25 Num7 Num8 Num9 Num+:1:2",
      "Caps:1.75 A S D F G H J K L ; ' Enter:2.25 _:3.5 Num4 Num5 Num6",
      "LShift:2.25 Z X C V B N M , . / RShift:2.75 _:1.25 Up _:1.25 Num1 Num2 Num3 NumEnter:1:2",
      "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt:1.25 RWin:1.25 Menu:1.25 RCtrl:1.25 _:.25 Left Down Right _:.25 Num0:2 Num."
    ], { 1: 0.25 })
  }),
  blank: () => ({ name: "我的自定义配列", keys: [] })
};

/* ---------- KLE JSON parser (matches Keytrace app.js) ---------- */
const KLE_MAP = {
  esc:"Esc", escape:"Esc", "`":"`", "~":"`", "-":"-", "_":"-", "=":"=", "+":"=",
  backspace:"Backspace", bksp:"Backspace", bs:"Backspace", "←":"Backspace", "⌫":"Backspace",
  tab:"Tab", "⇥":"Tab", "[":"[", "{":"[", "]":"]", "}":"]", "\\":"\\", "|":"\\",
  caps:"Caps", "caps lock":"Caps", capslock:"Caps", "⇪":"Caps", ";":";", ":":";", "'":"'", "\"":"'",
  enter:"Enter", return:"Enter", ret:"Enter", "↵":"Enter", "↩":"Enter",
  shift:"LShift", lshift:"LShift", rshift:"RShift", "⇧":"LShift",
  ctrl:"LCtrl", control:"LCtrl", lctrl:"LCtrl", rctrl:"RCtrl", "⌃":"LCtrl",
  alt:"LAlt", lalt:"LAlt", ralt:"RAlt", altgr:"RAlt", opt:"LAlt", option:"LAlt", "⌥":"LAlt",
  win:"LWin", lwin:"LWin", rwin:"RWin", meta:"LWin", super:"LWin", gui:"LWin", cmd:"LWin", command:"LWin", "⌘":"LWin",
  space:"Space", "":"Space", " ":"Space", menu:"Menu", app:"Menu", fn:"Fn",
  ins:"Ins", insert:"Ins", del:"Del", delete:"Del", "⌦":"Del",
  home:"Home", end:"End", pgup:"PgUp", "page up":"PgUp", pgdn:"PgDn", "page down":"PgDn",
  prtsc:"PrtSc", print:"PrtSc", "print screen":"PrtSc", scroll:"Scroll", "scroll lock":"Scroll", pause:"Pause",
  left:"Left", right:"Right", up:"Up", down:"Down", "↑":"Up", "↓":"Down", "→":"Right",
  numlock:"NumLock", "num lock":"NumLock", num:"NumLock", mute:"Mute", voldn:"VolDn", volup:"VolUp", calc:"Calc", power:"Power", pwr:"Power", "⏻":"Power"
};
function mapKleLabel(raw, rowX, rowMaxX) {
  const s = String(raw || "").trim();
  if (!s) return "Space";
  const lines = s.split("\n").map(x => x.trim()).filter(Boolean);
  for (const cand of [lines[lines.length - 1], lines[0]]) {
    if (!cand) continue;
    if (ALL_IDS.has(cand)) return cand;
    const up = cand.toUpperCase();
    if (ALL_IDS.has(up)) return up;
    const low = cand.toLowerCase();
    if (low in KLE_MAP) {
      let id = KLE_MAP[low];
      if (rowMaxX > 0 && rowX > rowMaxX * 0.5) {
        if (id === "LShift") id = "RShift";
        else if (id === "LCtrl") id = "RCtrl";
        else if (id === "LAlt") id = "RAlt";
        else if (id === "LWin") id = "RWin";
      }
      return id;
    }
  }
  return "Fn";
}
function parseAnyJson(parsed) {
  if (Array.isArray(parsed)) {
    const meta = (parsed[0] && !Array.isArray(parsed[0])) ? parsed[0] : {};
    const keys = [];
    let curY = 0, curX = 0, r = 0, rx = 0, ry = 0;
    for (const row of parsed) {
      if (!Array.isArray(row)) continue;
      let props = {};
      curX = rx;
      let estW = 0;
      for (const item of row) estW += (typeof item === "object" && item) ? (item.x || 0) + (item.w || 0) : 1;
      for (const item of row) {
        if (typeof item === "object" && item !== null) {
          if (typeof item.r === "number") r = item.r;
          if (typeof item.rx === "number") { rx = item.rx; curX = rx; }
          if (typeof item.ry === "number") { ry = item.ry; curY = ry; }
          if (typeof item.x === "number") curX += item.x;
          if (typeof item.y === "number") curY += item.y;
          props = { ...props, ...item };
        } else if (typeof item === "string") {
          const w = typeof props.w === "number" ? props.w : 1;
          const h = typeof props.h === "number" ? props.h : 1;
          keys.push({ id: mapKleLabel(item, curX - rx, Math.max(estW, 12)), x: round2(curX), y: round2(curY), w, h, r, rx, ry });
          curX += w;
          props = {};
        }
      }
      curY += 1;
    }
    return { name: meta.name || "", keys };
  }
  if (parsed && Array.isArray(parsed.kle)) {
    const res = parseAnyJson(parsed.kle);
    return { name: parsed.name || res.name, keys: res.keys };
  }
  if (parsed && Array.isArray(parsed.keys)) {
    return {
      name: parsed.name || "",
      keys: parsed.keys.map(k => ({
        id: String(k.id || "Fn"),
        x: Number(k.x || 0), y: Number(k.y || 0),
        w: Number(k.w || 1), h: Number(k.h || 1),
        r: Number(k.r || 0), rx: Number(k.rx || 0), ry: Number(k.ry || 0),
        ...(typeof k.label === "string" && k.label.trim() ? { label: k.label.trim() } : {})
      }))
    };
  }
  if (parsed && Array.isArray(parsed.rows)) {
    return { name: parsed.name || "", keys: parseRows(parsed.rows, parsed.gaps || {}) };
  }
  return { name: "", keys: [] };
}

/* ---------- Math & state ---------- */
const round2 = v => Math.round(v * 1000) / 1000;
const snapVal = (v, step) => step > 0 ? round2(Math.round(v / step) * step) : round2(v);

function keyCorners(k) {
  const rad = ((k.r || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const ox = k.rx || 0, oy = k.ry || 0;
  return [
    [k.x, k.y], [k.x + k.w, k.y],
    [k.x, k.y + k.h], [k.x + k.w, k.y + k.h]
  ].map(([cx, cy]) => {
    if (!rad) return [cx, cy];
    const dx = cx - ox, dy = cy - oy;
    return [ox + dx * cos - dy * sin, oy + dx * sin + dy * cos];
  });
}
function keyVisualBox(k) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of keyCorners(k)) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return { minX, minY, maxX, maxY };
}

const state = {
  keys: [],
  sel: new Set(),
  snap: 0.25,
  u: 42,
  padU: 0.75,
  listening: false,
  undo: [],
  redo: []
};

function pushHistory() {
  state.undo.push(JSON.stringify(state.keys));
  if (state.undo.length > 60) state.undo.shift();
  state.redo = [];
  syncHistoryBtns();
}
function syncHistoryBtns() {
  $("undoBtn").disabled = state.undo.length === 0;
  $("redoBtn").disabled = state.redo.length === 0;
}
function doUndo() {
  if (!state.undo.length) return;
  state.redo.push(JSON.stringify(state.keys));
  state.keys = JSON.parse(state.undo.pop());
  state.sel.clear();
  syncHistoryBtns(); render();
}
function doRedo() {
  if (!state.redo.length) return;
  state.undo.push(JSON.stringify(state.keys));
  state.keys = JSON.parse(state.redo.pop());
  state.sel.clear();
  syncHistoryBtns(); render();
}

let toastT = null;
function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("show"), 2000);
}

/* ---------- Searchable key ID combobox ---------- */
const keyCombo = { open: false, items: [], hi: -1 };

function commitKeyId(rawId) {
  const k = singleKey();
  const val = String(rawId || "").trim();
  if (!k || !val) return;
  // Normalize case if it matches a canonical key ID
  let finalId = val;
  for (const id of ALL_IDS) {
    if (id.toLowerCase() === val.toLowerCase()) { finalId = id; break; }
  }
  if (k.id !== finalId) {
    pushHistory();
    k.id = finalId;
    render();
  }
  $("keyIdInp").value = finalId;
  closeKeyCombo();
}

function renderKeyComboMenu(query) {
  const q = (query || "").trim().toLowerCase();
  const k = singleKey();
  const curId = k ? k.id : "";
  const menu = $("keyIdMenu");
  keyCombo.items = [];
  let html = "";

  for (const g of KEY_GROUPS) {
    const grpMatch = q && g.group.toLowerCase().includes(q);
    const matched = g.ids.filter(id => {
      if (!q || grpMatch) return true;
      const lbl = dispLabel(id).toLowerCase();
      return id.toLowerCase().includes(q) || lbl.includes(q);
    });
    if (!matched.length) continue;
    html += `<div class="combo-grp">${g.group}</div>`;
    for (const id of matched) {
      const idx = keyCombo.items.length;
      keyCombo.items.push(id);
      const lbl = dispLabel(id);
      const sub = id === "Power"
        ? `<span class="sub" style="display:inline-flex;align-items:center;gap:4px">${POWER_SVG.replace('width="15" height="15"', 'width="12" height="12"')}电源</span>`
        : (id === "LWin" || id === "RWin")
          ? `<span class="sub" style="display:inline-flex;align-items:center;gap:4px">${WIN_SVG.replace('width="13" height="13"', 'width="11" height="11"')}Win</span>`
          : (lbl !== id ? `<span class="sub">${lbl}</span>` : "");
      const isCur = id === curId ? " cur" : "";
      html += `<button type="button" class="combo-opt${isCur}" data-idx="${idx}" data-id="${id.replace(/"/g, "&quot;")}"><span>${id}</span>${sub}</button>`;
    }
  }

  if (!keyCombo.items.length && q) {
    const raw = query.trim();
    keyCombo.items.push(raw);
    html = `<button type="button" class="combo-opt hi" data-idx="0" data-id="${raw.replace(/"/g, "&quot;")}"><span>使用自定义 ID：${raw.replace(/</g, "&lt;")}</span><span class="sub">Enter</span></button>`;
  } else if (!keyCombo.items.length) {
    html = `<div class="combo-empty">无匹配键位</div>`;
  }

  menu.innerHTML = html;

  // Highlight exact match, current key, or first match
  let defaultHi = -1;
  if (q) {
    defaultHi = keyCombo.items.findIndex(id => id.toLowerCase() === q);
    if (defaultHi < 0) defaultHi = 0;
  } else {
    defaultHi = keyCombo.items.indexOf(curId);
  }
  setKeyComboHi(defaultHi, !q);
}

function setKeyComboHi(idx, scrollToCenter) {
  const opts = $("keyIdMenu").querySelectorAll(".combo-opt");
  opts.forEach(el => el.classList.remove("hi"));
  if (!opts.length || idx < 0) { keyCombo.hi = -1; return; }
  keyCombo.hi = ((idx % opts.length) + opts.length) % opts.length;
  const target = opts[keyCombo.hi];
  if (target) {
    target.classList.add("hi");
    target.scrollIntoView({ block: scrollToCenter ? "center" : "nearest" });
  }
}

function openKeyCombo(showAll) {
  keyCombo.open = true;
  $("keyIdCombo").classList.add("open");
  renderKeyComboMenu(showAll ? "" : $("keyIdInp").value);
}

function closeKeyCombo(restore) {
  keyCombo.open = false;
  $("keyIdCombo").classList.remove("open");
  if (restore) {
    const k = singleKey();
    if (k) $("keyIdInp").value = k.id;
  }
}

$("keyIdInp").addEventListener("focus", () => {
  $("keyIdInp").select();
  openKeyCombo(true);
});
$("keyIdInp").addEventListener("input", e => {
  if (!keyCombo.open) {
    keyCombo.open = true;
    $("keyIdCombo").classList.add("open");
  }
  renderKeyComboMenu(e.target.value);
});
$("keyIdInp").addEventListener("keydown", e => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (!keyCombo.open) openKeyCombo(true);
    else setKeyComboHi(keyCombo.hi + 1, false);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (!keyCombo.open) openKeyCombo(true);
    else setKeyComboHi(keyCombo.hi - 1, false);
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (keyCombo.open && keyCombo.hi >= 0 && keyCombo.items[keyCombo.hi]) {
      commitKeyId(keyCombo.items[keyCombo.hi]);
    } else if ($("keyIdInp").value.trim()) {
      commitKeyId($("keyIdInp").value);
    }
    $("keyIdInp").blur();
  } else if (e.key === "Escape") {
    e.preventDefault();
    closeKeyCombo(true);
    $("keyIdInp").blur();
  }
});
$("keyIdToggle").addEventListener("mousedown", e => {
  e.preventDefault();
  if (keyCombo.open) {
    closeKeyCombo(true);
  } else {
    $("keyIdInp").focus();
    openKeyCombo(true);
  }
});
$("keyIdMenu").addEventListener("mousedown", e => {
  const opt = e.target.closest(".combo-opt");
  if (!opt) return;
  e.preventDefault();
  commitKeyId(opt.dataset.id);
  $("keyIdInp").blur();
});
document.addEventListener("mousedown", e => {
  if (keyCombo.open && !$("keyIdCombo").contains(e.target)) {
    closeKeyCombo(true);
  }
});

/* ---------- Render stage & inspector ---------- */
function stageSizeU() {
  let maxX = 16, maxY = 6.5;
  for (const k of state.keys) {
    const b = keyVisualBox(k);
    if (b.maxX + 0.5 > maxX) maxX = b.maxX + 0.5;
    if (b.maxY + 0.5 > maxY) maxY = b.maxY + 0.5;
  }
  return { W: Math.ceil(maxX * 2) / 2, H: Math.ceil(maxY * 2) / 2 };
}

function fitToView() {
  const wrap = $("stageWrap");
  if (!wrap || !wrap.clientWidth || !wrap.clientHeight) return;
  const { W, H } = stageSizeU();
  const availW = wrap.clientWidth - 44;
  const availH = wrap.clientHeight - 44;
  const uW = availW / (W + state.padU * 2);
  const uH = availH / (H + state.padU * 2);
  const nextU = Math.max(24, Math.min(58, Math.floor(Math.min(uW, uH))));
  state.u = nextU;
  $("zoomRange").value = String(nextU);
  renderStage();
}

function renderStage() {
  const stage = $("stage");
  const { W, H } = stageSizeU();
  const u = state.u, pad = state.padU;
  stage.style.setProperty("--u", u + "px");
  stage.style.width = ((W + pad * 2) * u) + "px";
  stage.style.height = ((H + pad * 2) * u) + "px";

  stage.querySelectorAll(".kcap").forEach(el => el.remove());
  const P = 0.05;
  state.keys.forEach((k, idx) => {
    const el = document.createElement("div");
    el.className = "kcap" + (isWordKey(k) ? " word" : "") + (state.sel.has(idx) ? " sel" : "");
    el.dataset.idx = String(idx);
    const left = (k.x + pad + P) * u;
    const top = (k.y + pad + P) * u;
    const width = (k.w - 2 * P) * u;
    const height = (k.h - 2 * P) * u;
    let css = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    if (k.r) {
      const ox = ((k.rx || 0) - (k.x + P)) * u;
      const oy = ((k.ry || 0) - (k.y + P)) * u;
      css += `;transform-origin:${ox}px ${oy}px;transform:rotate(${k.r}deg)`;
    }
    el.style.cssText = css;
    el.innerHTML = `<span>${dispHtml(k)}</span>${k.r ? `<span class="ksub">${k.r}°</span>` : ""}`;
    stage.appendChild(el);
  });

  // Show rotation pivot dot when selection has rotation
  const pivot = $("pivotDot");
  const selList = [...state.sel].map(i => state.keys[i]).filter(Boolean);
  if (selList.length && selList.some(k => k.r)) {
    const first = selList[0];
    pivot.style.left = ((first.rx + pad) * u) + "px";
    pivot.style.top = ((first.ry + pad) * u) + "px";
    pivot.classList.add("show");
  } else {
    pivot.classList.remove("show");
  }

  $("statusInfo").textContent = `${state.keys.length} 个按键` + (state.sel.size ? ` · 已选 ${state.sel.size} 个` : "");
}

function renderInspector() {
  const n = state.sel.size;
  $("dupBtn").disabled = n === 0;
  $("delBtn").disabled = n === 0;

  if (n === 0) {
    $("selTitle").textContent = "未选中按键";
    $("selSub").textContent = "点击画布中的按键，或拖拽框选一组按键进行批量移动、改尺寸与旋转。";
    $("keyBindSec").style.display = "none";
    $("sizeSec").style.display = "none";
    $("rotSec").style.display = "none";
    return;
  }

  const selKeys = [...state.sel].map(i => state.keys[i]).filter(Boolean);
  $("sizeSec").style.display = "flex";
  $("rotSec").style.display = "flex";

  if (n === 1) {
    const k = selKeys[0];
    $("selTitle").textContent = `已选：${k.id}`;
    $("selSub").textContent = "可拖拽调整位置，或修改键位 ID、宽高与角度。";
    $("keyBindSec").style.display = "flex";
    if (document.activeElement !== $("keyIdInp")) $("keyIdInp").value = k.id;
    if (document.activeElement !== $("inpLabel")) $("inpLabel").value = k.label || "";
    $("inpX").value = k.x;
    $("inpY").value = k.y;
    $("sizeTitle").textContent = "尺寸 W / H";
    $("rotTitle").textContent = "单键旋转";
  } else {
    $("selTitle").textContent = `已多选 ${n} 个按键`;
    $("selSub").textContent = "拖动任意选中按键可整体平移；在下方可批量调整宽高或围绕选区中心旋转。";
    $("keyBindSec").style.display = "none";
    $("sizeTitle").textContent = `批量尺寸（${n} 个按键）`;
    $("rotTitle").textContent = `批量旋转（${n} 键编组）`;
  }

  const sameW = selKeys.every(k => k.w === selKeys[0].w);
  const sameH = selKeys.every(k => k.h === selKeys[0].h);
  $("inpW").value = sameW ? selKeys[0].w : "";
  $("inpH").value = sameH ? selKeys[0].h : "";
  document.querySelectorAll("#widthChips button").forEach(b => b.classList.toggle("on", sameW && Number(b.dataset.w) === selKeys[0].w));
  document.querySelectorAll("#heightChips button").forEach(b => b.classList.toggle("on", sameH && Number(b.dataset.h) === selKeys[0].h));

  const ref = selKeys[0];
  const rVal = Math.round(ref.r || 0);
  $("rotDegLbl").textContent = rVal + "°";
  $("rotRange").value = Math.max(-45, Math.min(45, rVal));
  $("inpR").value = rVal;
  $("inpRx").value = round2(ref.rx || 0);
  $("inpRy").value = round2(ref.ry || 0);
  document.querySelectorAll("#rotChips button").forEach(b => b.classList.toggle("on", Number(b.dataset.r) === rVal));
}

function render() { renderStage(); renderInspector(); }

/* ---------- Group rotation helper ---------- */
function applyRotationToSelection(newAngle, customPivot = null, recordHist = true) {
  const idxs = [...state.sel];
  if (!idxs.length) return;
  if (recordHist) pushHistory();

  const selKeys = idxs.map(i => state.keys[i]);
  let px, py;
  if (customPivot) {
    px = customPivot.rx; py = customPivot.ry;
  } else {
    // If all selected keys already share a non-zero rotation pivot, keep that pivot!
    const allRotated = selKeys.every(k => k.r !== 0);
    const samePivot = allRotated && selKeys.every(k => Math.abs(k.rx - selKeys[0].rx) < 0.01 && Math.abs(k.ry - selKeys[0].ry) < 0.01);
    if (samePivot) {
      px = selKeys[0].rx; py = selKeys[0].ry;
    } else {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const k of selKeys) {
        minX = Math.min(minX, k.x); maxX = Math.max(maxX, k.x + k.w);
        minY = Math.min(minY, k.y); maxY = Math.max(maxY, k.y + k.h);
      }
      px = round2((minX + maxX) / 2);
      py = round2((minY + maxY) / 2);
    }
  }

  for (const k of selKeys) {
    k.r = round2(newAngle);
    k.rx = newAngle === 0 ? 0 : px;
    k.ry = newAngle === 0 ? 0 : py;
  }
  render();
}

/* ---------- Drag & marquee pointer events ---------- */
let dragMode = null; // "move" | "marquee"
let dragStart = null;
let dragOrig = null;
let dragMoved = false;

$("stage").addEventListener("pointerdown", e => {
  if (e.button !== 0) return;
  const cap = e.target.closest(".kcap");
  const rect = $("stage").getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  if (cap) {
    const idx = Number(cap.dataset.idx);
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (state.sel.has(idx)) state.sel.delete(idx);
      else state.sel.add(idx);
      render();
      return;
    }
    if (!state.sel.has(idx)) {
      state.sel.clear();
      state.sel.add(idx);
      render();
    }
    dragMode = "move";
    dragMoved = false;
    dragStart = { x: e.clientX, y: e.clientY };
    dragOrig = [...state.sel].map(i => ({ i, x: state.keys[i].x, y: state.keys[i].y, rx: state.keys[i].rx, ry: state.keys[i].ry }));
    $("stage").setPointerCapture(e.pointerId);
  } else {
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      state.sel.clear();
      render();
    }
    dragMode = "marquee";
    dragStart = { x: mx, y: my, baseSel: new Set(state.sel) };
    const mq = $("marquee");
    mq.style.left = mx + "px"; mq.style.top = my + "px"; mq.style.width = "0px"; mq.style.height = "0px";
    mq.classList.add("show");
    $("stage").setPointerCapture(e.pointerId);
  }
});

$("stage").addEventListener("pointermove", e => {
  if (!dragMode) return;
  const u = state.u, pad = state.padU;
  if (dragMode === "move") {
    const dxU = snapVal((e.clientX - dragStart.x) / u, state.snap);
    const dyU = snapVal((e.clientY - dragStart.y) / u, state.snap);
    if (!dragMoved && (dxU !== 0 || dyU !== 0)) {
      pushHistory();
      dragMoved = true;
    }
    if (dragMoved) {
      for (const o of dragOrig) {
        const k = state.keys[o.i];
        k.x = round2(o.x + dxU);
        k.y = round2(o.y + dyU);
        if (k.r) {
          k.rx = round2(o.rx + dxU);
          k.ry = round2(o.ry + dyU);
        }
      }
      render();
    }
  } else if (dragMode === "marquee") {
    const rect = $("stage").getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const x1 = Math.min(dragStart.x, mx), y1 = Math.min(dragStart.y, my);
    const x2 = Math.max(dragStart.x, mx), y2 = Math.max(dragStart.y, my);
    const mq = $("marquee");
    mq.style.left = x1 + "px"; mq.style.top = y1 + "px";
    mq.style.width = (x2 - x1) + "px"; mq.style.height = (y2 - y1) + "px";

    const uX1 = x1 / u - pad, uY1 = y1 / u - pad, uX2 = x2 / u - pad, uY2 = y2 / u - pad;
    state.sel = new Set(dragStart.baseSel);
    state.keys.forEach((k, idx) => {
      const b = keyVisualBox(k);
      if (b.maxX >= uX1 && b.minX <= uX2 && b.maxY >= uY1 && b.minY <= uY2) state.sel.add(idx);
    });
    render();
  }
});

$("stage").addEventListener("pointerup", () => {
  if (dragMode === "marquee") $("marquee").classList.remove("show");
  dragMode = null; dragStart = null; dragOrig = null;
});

/* ---------- Toolbar & inspector controls ---------- */
$("addKeyBtn").onclick = () => {
  pushHistory();
  let x = 0, y = 0;
  if (state.sel.size) {
    const last = state.keys[[...state.sel][state.sel.size - 1]];
    x = round2(last.x + last.w); y = last.y;
  } else if (state.keys.length) {
    const last = state.keys[state.keys.length - 1];
    x = round2(last.x + last.w); y = last.y;
  }
  state.keys.push({ id: "A", x, y, w: 1, h: 1, r: 0, rx: 0, ry: 0 });
  state.sel = new Set([state.keys.length - 1]);
  render();
};

function duplicateSelection() {
  if (!state.sel.size) return;
  pushHistory();
  const nextSel = new Set();
  for (const i of [...state.sel]) {
    const k = state.keys[i];
    const copy = { ...k, x: round2(k.x + 0.5), y: round2(k.y + 0.5) };
    if (copy.r) { copy.rx = round2(copy.rx + 0.5); copy.ry = round2(copy.ry + 0.5); }
    state.keys.push(copy);
    nextSel.add(state.keys.length - 1);
  }
  state.sel = nextSel;
  render();
}
function deleteSelection() {
  if (!state.sel.size) return;
  pushHistory();
  state.keys = state.keys.filter((_, i) => !state.sel.has(i));
  state.sel.clear();
  render();
}
$("dupBtn").onclick = duplicateSelection;
$("delBtn").onclick = deleteSelection;
$("undoBtn").onclick = doUndo;
$("redoBtn").onclick = doRedo;
$("selectAllBtn").onclick = () => { state.sel = new Set(state.keys.map((_, i) => i)); render(); };

$("normalizeBtn").onclick = () => {
  if (!state.keys.length) return;
  pushHistory();
  let minX = Infinity, minY = Infinity;
  for (const k of state.keys) {
    const b = keyVisualBox(k);
    minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
  }
  const dx = round2(-minX), dy = round2(-minY);
  for (const k of state.keys) {
    k.x = round2(k.x + dx); k.y = round2(k.y + dy);
    if (k.r) { k.rx = round2(k.rx + dx); k.ry = round2(k.ry + dy); }
  }
  render();
  showToast("已将配列左上角归零对齐");
};

$("snapSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.snap = Number(b.dataset.snap);
  document.querySelectorAll("#snapSeg button").forEach(x => x.classList.toggle("on", x === b));
};
$("zoomRange").oninput = e => { state.u = Number(e.target.value); renderStage(); };
$("fitBtn").onclick = fitToView;

$("themeSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  document.documentElement.dataset.theme = b.dataset.val;
  document.querySelectorAll("#themeSeg button").forEach(x => x.classList.toggle("on", x === b));
};

$("templateSel").onchange = e => {
  const fn = TEMPLATES[e.target.value];
  if (!fn) return;
  pushHistory();
  const tpl = fn();
  state.keys = tpl.keys;
  state.isMacLayout = /mac/i.test(e.target.value) || /mac/i.test(tpl.name || "");
  state.sel.clear();
  $("layoutNameInp").value = tpl.name;
  e.target.value = "";
  render();
  fitToView();
};

// Single key fields
function singleKey() { return state.sel.size === 1 ? state.keys[[...state.sel][0]] : null; }
$("inpLabel").oninput = e => {
  const k = singleKey(); if (!k) return;
  const v = e.target.value.trim();
  if (!v) { delete k.label; render(); return; }
  const compact = /<svg[\s>]/i.test(v) ? sanitizeCustomSvg(v, 14, true) : null;
  k.label = compact || v;
  render();
};
$("inpLabel").onchange = e => {
  const k = singleKey(); if (!k) return;
  if (k.label && /<svg[\s>]/i.test(k.label)) e.target.value = k.label;
  pushHistory();
};
$("uploadSvgBtn").onclick = () => {
  if (!singleKey()) return;
  $("svgFileInp").value = "";
  $("svgFileInp").click();
};
$("svgFileInp").onchange = async e => {
  const file = e.target.files && e.target.files[0];
  const k = singleKey();
  if (!file || !k) return;
  try {
    const raw = await file.text();
    const compact = sanitizeCustomSvg(raw, 14, true);
    if (!compact) { showToast("无法解析该 SVG 文件，请检查格式"); return; }
    pushHistory();
    k.label = compact;
    $("inpLabel").value = compact;
    render();
    showToast(`已导入 SVG 图标：${file.name}`);
  } catch {
    showToast("读取 SVG 文件失败");
  }
};
$("inpX").onchange = e => { const k = singleKey(); if (!k) return; pushHistory(); k.x = round2(Number(e.target.value) || 0); render(); };
$("inpY").onchange = e => { const k = singleKey(); if (!k) return; pushHistory(); k.y = round2(Number(e.target.value) || 0); render(); };

// Size controls (single + multi-select!)
function applySizeToSelection(prop, val) {
  if (!state.sel.size) return;
  const clamped = Math.max(0.25, round2(val));
  pushHistory();
  for (const i of state.sel) {
    const k = state.keys[i];
    if (k) k[prop] = clamped;
  }
  render();
}
$("inpW").onchange = e => {
  const v = Number(e.target.value);
  if (!Number.isFinite(v) || v <= 0) return;
  applySizeToSelection("w", v);
};
$("inpH").onchange = e => {
  const v = Number(e.target.value);
  if (!Number.isFinite(v) || v <= 0) return;
  applySizeToSelection("h", v);
};
$("widthChips").onclick = e => {
  const b = e.target.closest("button");
  if (!b || !state.sel.size) return;
  applySizeToSelection("w", Number(b.dataset.w));
};
$("heightChips").onclick = e => {
  const b = e.target.closest("button");
  if (!b || !state.sel.size) return;
  applySizeToSelection("h", Number(b.dataset.h));
};

// Rotation controls (single + multi-select!)
let rotDragging = false;
$("rotRange").onpointerdown = () => { if (state.sel.size) { pushHistory(); rotDragging = true; } };
$("rotRange").oninput = e => applyRotationToSelection(Number(e.target.value), null, !rotDragging);
$("rotRange").onpointerup = () => { rotDragging = false; };
$("inpR").onchange = e => applyRotationToSelection(Number(e.target.value) || 0, null, true);
$("rotChips").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  applyRotationToSelection(Number(b.dataset.r), null, true);
};
$("resetRotBtn").onclick = () => applyRotationToSelection(0, null, true);
$("inpRx").onchange = () => {
  const k = state.keys[[...state.sel][0]]; if (!k) return;
  applyRotationToSelection(k.r || 0, { rx: Number($("inpRx").value) || 0, ry: Number($("inpRy").value) || 0 }, true);
};
$("inpRy").onchange = () => {
  const k = state.keys[[...state.sel][0]]; if (!k) return;
  applyRotationToSelection(k.r || 0, { rx: Number($("inpRx").value) || 0, ry: Number($("inpRy").value) || 0 }, true);
};

// Physical key listener
function setListening(on) {
  state.listening = on;
  $("listenKeyBtn").classList.toggle("listening", on);
  $("listenKeyBtn").textContent = on ? "请按下任意按键..." : "按下键盘录入";
}
$("listenKeyBtn").onclick = () => setListening(!state.listening);

/* ---------- Global keyboard shortcuts ---------- */
document.addEventListener("keydown", e => {
  if (state.listening) {
    e.preventDefault();
    const k = singleKey();
    const mapped = CODE_TO_ID[e.code];
    if (k && mapped) {
      pushHistory();
      k.id = mapped;
      render();
      showToast(`已绑定键位：${mapped}`);
    } else {
      showToast(`未识别的键码：${e.code}`);
    }
    setListening(false);
    return;
  }

  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    if (e.shiftKey) doRedo(); else doUndo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateSelection(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); state.sel = new Set(state.keys.map((_, i) => i)); render(); return; }
  if (e.key === "Delete" || e.key === "Backspace") { if (state.sel.size) { e.preventDefault(); deleteSelection(); } return; }
  if (e.key === "Escape") { state.sel.clear(); render(); return; }

  const step = state.snap > 0 ? state.snap : 0.1;
  const nudge = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (nudge && state.sel.size) {
    e.preventDefault();
    pushHistory();
    for (const i of state.sel) {
      const k = state.keys[i];
      k.x = round2(k.x + nudge[0]); k.y = round2(k.y + nudge[1]);
      if (k.r) { k.rx = round2(k.rx + nudge[0]); k.ry = round2(k.ry + nudge[1]); }
    }
    render();
  }
});

/* ---------- Export (Copy JSON first + Download .json) & Import ---------- */
function buildExportPayload() {
  const name = $("layoutNameInp").value.trim() || `Custom ${state.keys.length}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || ("custom-" + state.keys.length);
  const keys = state.keys.map(k => {
    const out = { id: k.id, x: round2(k.x), y: round2(k.y), w: round2(k.w), h: round2(k.h) };
    if (k.r) { out.r = round2(k.r); out.rx = round2(k.rx); out.ry = round2(k.ry); }
    if (k.label) {
      const compact = /<svg[\s>]/i.test(k.label) ? sanitizeCustomSvg(k.label, 14, true) : null;
      out.label = compact || k.label;
    }
    return out;
  });
  return { name, id: slug, keys };
}

function closeExportMenu() {
  $("exportWrap").classList.remove("open");
  $("exportMenuBtn").setAttribute("aria-expanded", "false");
}

async function copyExportJson(toastMsg) {
  const text = JSON.stringify(buildExportPayload(), null, 2);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); document.body.removeChild(ta);
  }
  showToast(toastMsg || "已复制 JSON！打开 Keytrace「导入配列」直接粘贴即可");
}

$("exportMenuBtn").onclick = e => {
  e.stopPropagation();
  const open = $("exportWrap").classList.toggle("open");
  $("exportMenuBtn").setAttribute("aria-expanded", String(open));
};

document.addEventListener("mousedown", e => {
  if ($("exportWrap").classList.contains("open") && !$("exportWrap").contains(e.target)) {
    closeExportMenu();
  }
});

$("copyBtn").onclick = async () => {
  closeExportMenu();
  await copyExportJson();
};

$("menuCopyBtn").onclick = async () => {
  closeExportMenu();
  await copyExportJson();
};

$("downloadBtn").onclick = () => {
  closeExportMenu();
  const payload = buildExportPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${payload.id}.json`;
  a.click();
  showToast(`已下载 ${payload.id}.json`);
};

$("submitPresetBtn").onclick = async () => {
  closeExportMenu();
  const payload = buildExportPayload();
  await copyExportJson("已复制 JSON，正在打开 GitHub 投稿页（直接粘贴即可）");
  const title = encodeURIComponent(`[预设投稿] ${payload.name}`);
  const body = encodeURIComponent(
    `### 键盘型号 / 配列名称\n${payload.name}\n\n### 配列 JSON（已自动复制到剪贴板，请直接 Ctrl+V 粘贴到下方代码块中）\n\`\`\`json\n\n\`\`\`\n`
  );
  window.open(`https://github.com/OpenQGIS/Keytrace/issues/new?labels=preset&title=${title}&body=${body}`, "_blank", "noopener");
};

// Import modal
function openImp() { $("impErr").textContent = ""; $("impTa").value = ""; $("importModal").classList.add("show"); setTimeout(() => $("impTa").focus(), 30); }
function closeImp() { $("importModal").classList.remove("show"); }
$("importBtn").onclick = openImp;
$("impCloseBtn").onclick = closeImp;
$("impCancelBtn").onclick = closeImp;
$("importModal").onclick = e => { if (e.target === $("importModal")) closeImp(); };
$("impFileBtn").onclick = () => $("impFile").click();
$("impFile").onchange = e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { $("impTa").value = String(rd.result || ""); $("impErr").textContent = ""; };
  rd.readAsText(f);
  e.target.value = "";
};
$("impApplyBtn").onclick = () => {
  const raw = $("impTa").value.trim();
  if (!raw) { $("impErr").textContent = "请先粘贴 JSON 或选择文件"; return; }
  let parsed;
  try { parsed = JSON.parse(raw); } catch (err) { $("impErr").textContent = "JSON 解析失败：" + err.message; return; }
  const res = parseAnyJson(parsed);
  if (!res.keys.length) { $("impErr").textContent = "未识别到有效按键（支持 Keytrace 或 KLE JSON）"; return; }
  pushHistory();
  state.keys = res.keys;
  state.sel.clear();
  if (res.name) $("layoutNameInp").value = res.name;
  render();
  fitToView();
  closeImp();
  showToast(`成功导入 ${res.keys.length} 个按键`);
};

/* ---------- Boot (supports ?preset=<id> from presets.html) ---------- */
async function bootStudio() {
  const params = new URLSearchParams(location.search);
  const presetId = params.get("preset");
  if (presetId && TEMPLATES[presetId]) {
    const tpl = TEMPLATES[presetId]();
    state.keys = tpl.keys;
    state.isMacLayout = /mac/i.test(presetId) || /mac/i.test(tpl.name || "");
    $("layoutNameInp").value = tpl.name;
  } else if (presetId) {
    try {
      const idxRes = await fetch("presets/index.json", { cache: "no-store" });
      const idx = idxRes.ok ? await idxRes.json() : [];
      const meta = (Array.isArray(idx) ? idx : []).find(x => x.id === presetId);
      const file = meta ? meta.file : `${presetId}.json`;
      const pRes = await fetch(`presets/${file}`, { cache: "no-store" });
      if (pRes.ok) {
        const res = parseAnyJson(await pRes.json());
        if (res.keys.length) {
          state.keys = res.keys;
          state.isMacLayout = Boolean(
            /mac/i.test(presetId) ||
            (meta && ((Array.isArray(meta.tags) && meta.tags.some(t => /^mac$/i.test(String(t).trim()))) || /mac/i.test(meta.name || "")))
          );
          $("layoutNameInp").value = res.name || (meta && meta.name) || presetId;
        }
      }
    } catch {}
  }
  if (!state.keys.length) {
    const init = TEMPLATES["108"]();
    state.keys = init.keys;
    $("layoutNameInp").value = init.name;
  }
  syncHistoryBtns();
  render();
  fitToView();
}
bootStudio();
window.addEventListener("resize", fitToView);
})();
