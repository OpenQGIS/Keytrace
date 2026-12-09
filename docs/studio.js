"use strict";
(() => {
const $ = id => document.getElementById(id);
const wt = (k, vars) => (window.KT_WEB_I18N ? window.KT_WEB_I18N.t(k, vars) : k);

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
const VALID_MOD_KINDS = new Set(["key", "knob", "roller", "trackball", "screen", "badge"]);
const MOD_KIND_NAMES = { key: "按键", knob: "旋钮", roller: "滚轮", trackball: "轨迹球", screen: "小屏", badge: "铭牌" };
function normalizeKind(raw) {
  const k = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_MOD_KINDS.has(k) ? k : "key";
}
function rollerDirOf(k) {
  if (k && (k.dir === "v" || k.dir === "h")) return k.dir;
  return Number(k.h || 1) > Number(k.w || 1) ? "v" : "h";
}
function rollerTexAngleOf(k) {
  if (k && typeof k.texAngle === "number" && Number.isFinite(k.texAngle)) {
    return ((Math.round(k.texAngle) % 180) + 180) % 180;
  }
  return rollerDirOf(k) === "v" ? 90 : 0;
}
function createModuleItem(kind, x, y) {
  switch (kind) {
    case "knob":
      return { id: "Knob", kind: "knob", x, y, w: 1.25, h: 1.25, r: 0, rx: 0, ry: 0, vks: [173, 174, 175] };
    case "roller":
      return { id: "Roller", kind: "roller", dir: "h", x, y, w: 2, h: 0.6, r: 0, rx: 0, ry: 0, vks: [174, 175] };
    case "trackball":
      return { id: "Trackball", kind: "trackball", x, y, w: 1.75, h: 1.75, r: 0, rx: 0, ry: 0 };
    case "screen":
      return { id: "OLED", kind: "screen", x, y, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 };
    case "badge":
      return { id: "Badge", kind: "badge", label: "KEYTRACE", x, y, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 };
    default:
      return { id: "A", kind: "key", x, y, w: 1, h: 1, r: 0, rx: 0, ry: 0 };
  }
}

function dispHtml(k) {
  const kind = typeof k === "object" && k ? normalizeKind(k.kind || k.type) : "key";
  const custom = typeof k === "object" && k && typeof k.label === "string" ? k.label.trim() : "";
  if (kind === "screen") {
    if (custom) {
      const svg = sanitizeCustomSvg(custom, 14);
      return svg || `<span class="scr-val">${escHtml(custom)}</span>`;
    }
    return `<span class="scr-sub">TODAY</span><span class="scr-val">2,048</span>`;
  }
  if (kind === "badge") {
    if (custom) {
      const svg = sanitizeCustomSvg(custom, 14);
      return svg || escHtml(custom);
    }
    return escHtml(k.id || "BADGE");
  }
  if (kind === "knob" || kind === "roller" || kind === "trackball") {
    if (custom) {
      const svg = sanitizeCustomSvg(custom, 14);
      return svg || escHtml(custom);
    }
    return "";
  }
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
  "split-65": () => ({
    name: "Split 65% (69)",
    keys: [
      { id: "Esc", group: "左", x: 0, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "1", group: "左", x: 1, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "2", group: "左", x: 2, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "3", group: "左", x: 3, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "4", group: "左", x: 4, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "5", group: "左", x: 5, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "6", group: "左", x: 6, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "7", group: "右", x: 8.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "8", group: "右", x: 9.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "9", group: "右", x: 10.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "0", group: "右", x: 11.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "-", group: "右", x: 12.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "=", group: "右", x: 13.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Backspace", group: "右", x: 14.75, y: 0, w: 2, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Del", kind: "knob", group: "右", x: 16.75, y: 0, w: 1, h: 1, r: 0, rx: 0, ry: 0, vks: [173, 174, 175] },
      { id: "Tab", group: "左", x: 0, y: 1, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Q", group: "左", x: 1.5, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "W", group: "左", x: 2.5, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "E", group: "左", x: 3.5, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "R", group: "左", x: 4.5, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "T", group: "左", x: 5.5, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Y", group: "右", x: 8.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "U", group: "右", x: 9.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "I", group: "右", x: 10.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "O", group: "右", x: 11.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "P", group: "右", x: 12.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "[", group: "右", x: 13.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "]", group: "右", x: 14.25, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "\\", group: "右", x: 15.25, y: 1, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Del", group: "右", x: 16.75, y: 1, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Caps", group: "左", x: 0, y: 2, w: 1.75, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "A", group: "左", x: 1.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "S", group: "左", x: 2.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "D", group: "左", x: 3.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "F", group: "左", x: 4.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "G", group: "左", x: 5.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "H", group: "右", x: 8.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "J", group: "右", x: 9.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "K", group: "右", x: 10.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "L", group: "右", x: 11.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: ";", group: "右", x: 12.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "'", group: "右", x: 13.5, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Enter", group: "右", x: 14.5, y: 2, w: 2.25, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "PgUp", group: "右", x: 16.75, y: 2, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "LShift", group: "左", x: 0, y: 3, w: 2.25, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Z", group: "左", x: 2.25, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "X", group: "左", x: 3.25, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "C", group: "左", x: 4.25, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "V", group: "左", x: 5.25, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "B", group: "左", x: 6.25, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "N", group: "右", x: 9, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "M", group: "右", x: 10, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: ",", group: "右", x: 11, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: ".", group: "右", x: 12, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "/", group: "右", x: 13, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "RShift", group: "右", x: 14, y: 3, w: 1.75, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Up", group: "右", x: 15.75, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "PgDn", group: "右", x: 16.75, y: 3, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "LCtrl", group: "左", x: 0, y: 4, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "LWin", group: "左", x: 1.5, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "LAlt", group: "左", x: 2.5, y: 4, w: 1.25, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Space", group: "左", x: 3.75, y: 4, w: 3.25, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Space", group: "右", x: 8.75, y: 4, w: 3, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "RAlt", group: "右", x: 11.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Fn", group: "右", x: 12.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "RCtrl", group: "右", x: 13.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Left", group: "右", x: 14.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Down", group: "右", x: 15.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Right", group: "右", x: 16.75, y: 4, w: 1, h: 1, r: 0, rx: 0, ry: 0 }
    ]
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
  "75-modular": () => ({
    name: "75% 模组示例",
    keys: [
      ...parseRows([
        "Esc _:.25 F1 F2 F3 F4 _:.25 F5 F6 F7 F8 _:.25 F9 F10 F11 F12",
        "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2",
        "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5",
        "Caps:1.75 A S D F G H J K L ; ' Enter:2.25",
        "LShift:2.25 Z X C V B N M , . / RShift:1.75 _:.25 Up",
        "LCtrl:1.25 LWin:1.25 LAlt:1.25 Space:6.25 RAlt Fn RCtrl _:.25 Left Down Right"
      ], { 1: 0.25 }),
      { id: "Knob", kind: "knob", x: 14.5, y: 0, w: 1.25, h: 1.25, r: 0, rx: 0, ry: 0, vks: [173, 174, 175] },
      { id: "OLED", kind: "screen", x: 15.25, y: 1.25, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 },
      { id: "Roller", kind: "roller", dir: "h", x: 15.25, y: 2.35, w: 1.5, h: 0.55, r: 0, rx: 0, ry: 0, vks: [174, 175] },
      { id: "Badge", kind: "badge", label: "KEYTRACE", x: 15.25, y: 3.25, w: 1.5, h: 1, r: 0, rx: 0, ry: 0 }
    ]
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
      keys: parsed.keys.map(k => {
        const kind = normalizeKind(k.kind || k.type);
        const vks = Array.isArray(k.vks) ? k.vks.map(Number).filter(v => Number.isFinite(v) && v > 0) : [];
        const dir = kind === "roller" && (k.dir === "h" || k.dir === "v") ? k.dir : undefined;
        const texAngle = kind === "roller" && typeof k.texAngle === "number" && Number.isFinite(k.texAngle) ? Math.round(k.texAngle) : undefined;
        const group = typeof k.group === "string" && k.group.trim() ? k.group.trim() : undefined;
        return {
          id: String(k.id || (kind === "key" ? "Fn" : kind)),
          ...(kind !== "key" ? { kind } : {}),
          ...(dir ? { dir } : {}),
          ...(texAngle !== undefined ? { texAngle } : {}),
          ...(group ? { group } : {}),
          x: Number(k.x || 0), y: Number(k.y || 0),
          w: Number(k.w || 1), h: Number(k.h || 1),
          r: Number(k.r || 0), rx: Number(k.rx || 0), ry: Number(k.ry || 0),
          ...(typeof k.label === "string" && k.label.trim() ? { label: k.label.trim() } : {}),
          ...(vks.length ? { vks } : {})
        };
      })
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

  stage.querySelectorAll(".kcap,.group-box").forEach(el => el.remove());

  // Render persistent group bounding boxes underneath keys
  const groupMap = new Map();
  state.keys.forEach((k, idx) => {
    if (!k.group) return;
    if (!groupMap.has(k.group)) groupMap.set(k.group, []);
    groupMap.get(k.group).push(idx);
  });
  for (const [gid, idxs] of groupMap.entries()) {
    if (idxs.length < 2) continue;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const i of idxs) {
      const b = keyVisualBox(state.keys[i]);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    const padG = 0.12;
    const box = document.createElement("div");
    const isEditing = state.editingGroup === gid;
    const isAct = isEditing || idxs.some(i => state.sel.has(i));
    box.className = "group-box" + (isEditing ? " editing" : isAct ? " active" : "");
    box.style.left = ((minX + pad - padG) * u) + "px";
    box.style.top = ((minY + pad - padG) * u) + "px";
    box.style.width = ((maxX - minX + padG * 2) * u) + "px";
    box.style.height = ((maxY - minY + padG * 2) * u) + "px";
    box.innerHTML = `<span class="gb-lbl">${escHtml(gid)}</span>`;
    stage.appendChild(box);
  }

  const P = 0.05;
  state.keys.forEach((k, idx) => {
    const el = document.createElement("div");
    const kind = normalizeKind(k.kind || k.type);
    const modCls = kind !== "key" ? ` mod-${kind}` + (kind === "roller" && rollerDirOf(k) === "v" ? " vertical" : "") : "";
    const isDim = state.editingGroup && k.group !== state.editingGroup;
    el.className = "kcap" + modCls + (kind === "key" && isWordKey(k) ? " word" : "") + (state.sel.has(idx) ? " sel" : "") + (isDim ? " dimmed" : "");
    el.dataset.idx = String(idx);
    let left = (k.x + pad + P) * u;
    let top = (k.y + pad + P) * u;
    let width = (k.w - 2 * P) * u;
    let height = (k.h - 2 * P) * u;
    if (kind === "knob" || kind === "trackball") {
      // Keep circular modules strictly 1:1 even if W and H differ in imported JSON
      const side = Math.min(width, height);
      left += (width - side) / 2;
      top += (height - side) / 2;
      width = side;
      height = side;
    }
    let css = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    if (kind === "roller") {
      css += `;--r-ang:${rollerTexAngleOf(k)}deg`;
    }
    if (k.r) {
      const ox = ((k.rx || 0) - (k.x + P)) * u;
      const oy = ((k.ry || 0) - (k.y + P)) * u;
      css += `;transform-origin:${ox}px ${oy}px;transform:rotate(${k.r}deg)`;
    }
    el.style.cssText = css;
    const content = kind === "screen" ? dispHtml(k) : `<span>${dispHtml(k)}</span>`;
    el.innerHTML = `${content}${k.r ? `<span class="ksub">${k.r}°</span>` : ""}`;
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

  $("statusInfo").textContent = wt("status_keys", { n: state.keys.length }) + (state.sel.size ? wt("status_sel", { n: state.sel.size }) : "");
  if ($("groupEditBanner")) {
    if (state.editingGroup && groupMembers(state.editingGroup).length === 0) state.editingGroup = null;
    $("groupEditBanner").classList.toggle("show", !!state.editingGroup);
    if (state.editingGroup) $("groupBannerName").textContent = state.editingGroup;
  }
}

function groupMembers(gid) {
  if (!gid) return [];
  const res = [];
  state.keys.forEach((k, i) => { if (k.group === gid) res.push(i); });
  return res;
}
function selectedGroups() {
  const gs = new Set();
  for (const i of state.sel) {
    const k = state.keys[i];
    if (k && k.group) gs.add(k.group);
  }
  return [...gs];
}
function nextGroupId() {
  const used = new Set(state.keys.map(k => k.group).filter(Boolean));
  let n = 1;
  while (used.has(`群组 ${n}`)) n++;
  return `群组 ${n}`;
}
function groupSelection() {
  if (state.sel.size < 2) return;
  pushHistory();
  const existing = selectedGroups();
  const gid = existing.length === 1 ? existing[0] : nextGroupId();
  for (const i of state.sel) {
    if (state.keys[i]) state.keys[i].group = gid;
  }
  render();
  showToast(existing.length === 1 ? wt("toast_merged", { g: gid, n: groupMembers(gid).length }) : wt("toast_grouped", { g: gid, n: state.sel.size }));
}
function enterGroupEdit(gid, focusIdx = null) {
  if (!gid) return;
  state.editingGroup = gid;
  if (focusIdx !== null && state.keys[focusIdx]) {
    state.sel = new Set([focusIdx]);
  } else {
    const m = groupMembers(gid);
    state.sel = m.length ? new Set([m[0]]) : new Set();
  }
  render();
}
function exitGroupEdit(reselectGroup = true) {
  if (!state.editingGroup) return;
  const gid = state.editingGroup;
  state.editingGroup = null;
  if (reselectGroup) {
    const m = groupMembers(gid);
    if (m.length) state.sel = new Set(m);
  }
  render();
}
function removeSelectedFromGroup() {
  if (!state.sel.size) return;
  pushHistory();
  for (const i of state.sel) {
    if (state.keys[i]) delete state.keys[i].group;
  }
  render();
  showToast(wt("toast_removed_group"));
}
function ungroupSelection() {
  const gs = selectedGroups();
  if (!gs.length) return;
  pushHistory();
  const gSet = new Set(gs);
  for (const k of state.keys) {
    if (k.group && gSet.has(k.group)) delete k.group;
  }
  render();
  showToast(wt("toast_ungrouped"));
}
function alignSelection(axis) {
  if (state.sel.size < 2) return;
  pushHistory();
  const idxs = [...state.sel];
  if (axis === "top") {
    const minY = Math.min(...idxs.map(i => state.keys[i].y));
    for (const i of idxs) {
      const k = state.keys[i];
      const dy = round2(minY - k.y);
      k.y = round2(minY);
      if (k.r) k.ry = round2(k.ry + dy);
    }
  } else if (axis === "left") {
    const minX = Math.min(...idxs.map(i => state.keys[i].x));
    for (const i of idxs) {
      const k = state.keys[i];
      const dx = round2(minX - k.x);
      k.x = round2(minX);
      if (k.r) k.rx = round2(k.rx + dx);
    }
  }
  render();
}

function setDockDisabled(disabled) {
  const dock = $("propDock");
  if (!dock) return;
  dock.classList.toggle("idle", disabled);
  dock.querySelectorAll("input,select,button").forEach(el => { el.disabled = disabled; });
}

function renderInspector() {
  const dock = $("propDock");
  if (!dock) return;
  const n = state.sel.size;
  if (n === 0) {
    setDockDisabled(true);
    if ($("coordAnchor")) $("coordAnchor").classList.remove("open");
    $("dockSingle").style.display = "inline-flex";
    $("dockMulti").style.display = "none";
    $("keyIdCombo").style.display = "inline-flex";
    $("listenKeyBtn").style.display = "inline-flex";
    $("modVksSel").style.display = "none";
    $("rollerDirBtn").style.display = "none";
    $("rollerTexWrap").style.display = "none";
    if ($("removeFromGroupBtn")) $("removeFromGroupBtn").style.display = "none";
    $("knobDiamWrap").style.display = "none";
    $("wWrap").style.display = "inline-flex";
    $("hWrap").style.display = "inline-flex";
    if ($("kindSel")) $("kindSel").value = "key";
    $("keyIdInp").value = "";
    $("inpLabel").value = "";
    $("inpW").value = "";
    $("inpH").value = "";
    $("inpR").value = "";
    return;
  }
  setDockDisabled(false);

  const selKeys = [...state.sel].map(i => state.keys[i]).filter(Boolean);
  const selGs = selectedGroups();

  if (n === 1) {
    const k = selKeys[0];
    const kind = normalizeKind(k.kind || k.type);
    const isDecor = kind === "screen" || kind === "badge" || kind === "trackball";
    const isRound = kind === "knob" || kind === "trackball";
    const isKnob = kind === "knob";
    const isRoller = kind === "roller";

    $("dockSingle").style.display = "inline-flex";
    $("dockMulti").style.display = "none";

    if ($("kindSel")) $("kindSel").value = kind;
    $("keyIdCombo").style.display = isDecor ? "none" : "inline-flex";
    $("listenKeyBtn").style.display = isDecor ? "none" : "inline-flex";
    $("modVksSel").style.display = (isKnob || isRoller) ? "" : "none";
    if (isKnob || isRoller) {
      $("modVksSel").value = Array.isArray(k.vks) && k.vks.length ? k.vks.join(",") : "";
    }

    $("inpLabel").placeholder = kind === "screen" ? wt("label_ph_screen") : kind === "badge" ? wt("label_ph_badge") : wt("label_ph");
    if (document.activeElement !== $("keyIdInp")) $("keyIdInp").value = k.id;
    if (document.activeElement !== $("inpLabel")) $("inpLabel").value = k.label || "";

    $("rollerDirBtn").style.display = isRoller ? "inline-flex" : "none";
    $("rollerTexWrap").style.display = isRoller ? "inline-flex" : "none";
    if ($("removeFromGroupBtn")) $("removeFromGroupBtn").style.display = k.group ? "inline-flex" : "none";
    if (isRoller) {
      const rdir = rollerDirOf(k);
      $("rollerDirBtn").textContent = rdir === "v" ? wt("dir_v") : wt("dir_h");
      if (document.activeElement !== $("inpTexAng")) $("inpTexAng").value = rollerTexAngleOf(k);
    }

    $("knobDiamWrap").style.display = isRound ? "inline-flex" : "none";
    $("wWrap").style.display = isRound ? "none" : "inline-flex";
    $("hWrap").style.display = isRound ? "none" : "inline-flex";
    if (isRound && document.activeElement !== $("inpDiam")) {
      $("inpDiam").value = round2(Math.min(k.w, k.h));
    }
    if ($("xyGrid")) $("xyGrid").style.display = "grid";
    if (document.activeElement !== $("inpX")) $("inpX").value = k.x;
    if (document.activeElement !== $("inpY")) $("inpY").value = k.y;
  } else {
    $("dockSingle").style.display = "none";
    $("dockMulti").style.display = "inline-flex";

    const isSingleGroup = selGs.length === 1 && groupMembers(selGs[0]).length === n && !state.editingGroup;
    $("multiTag").style.display = isSingleGroup ? "none" : "";
    $("multiTag").textContent = wt("multi_sel", { n });
    $("groupNameWrap").style.display = isSingleGroup ? "inline-flex" : "none";
    if (isSingleGroup && document.activeElement !== $("inpGroupName")) {
      $("inpGroupName").value = selGs[0];
    }
    if ($("enterGroupBtn")) $("enterGroupBtn").style.display = isSingleGroup ? "inline-flex" : "none";
    $("groupBtn").style.display = (isSingleGroup || state.editingGroup) ? "none" : "inline-flex";
    if ($("groupBtnLbl")) {
      $("groupBtnLbl").textContent = (!isSingleGroup && selGs.length === 1) ? wt("merge_into", { g: selGs[0] }) : wt("group_btn");
    }
    $("ungroupBtn").style.display = (selGs.length > 0 && !state.editingGroup) ? "inline-flex" : "none";

    $("knobDiamWrap").style.display = "none";
    $("wWrap").style.display = "inline-flex";
    $("hWrap").style.display = "inline-flex";
    if ($("xyGrid")) $("xyGrid").style.display = "none";
  }

  const sameW = selKeys.every(k => k.w === selKeys[0].w);
  const sameH = selKeys.every(k => k.h === selKeys[0].h);
  if (document.activeElement !== $("inpW")) $("inpW").value = sameW ? selKeys[0].w : "";
  if (document.activeElement !== $("inpH")) $("inpH").value = sameH ? selKeys[0].h : "";

  const ref = selKeys[0];
  const rVal = Math.round(ref.r || 0);
  if (document.activeElement !== $("inpR")) $("inpR").value = rVal;
  if (document.activeElement !== $("inpRx")) $("inpRx").value = round2(ref.rx || 0);
  if (document.activeElement !== $("inpRy")) $("inpRy").value = round2(ref.ry || 0);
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
    const k = state.keys[idx];
    if (state.editingGroup && (!k || k.group !== state.editingGroup)) {
      state.editingGroup = null;
    }
    const inEditing = !!(state.editingGroup && k && k.group === state.editingGroup);
    const targetIdxs = (k && k.group && !e.altKey && !inEditing) ? groupMembers(k.group) : [idx];
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      const allIn = targetIdxs.every(i => state.sel.has(i));
      for (const i of targetIdxs) {
        if (allIn) state.sel.delete(i);
        else state.sel.add(i);
      }
      render();
      return;
    }
    if (!state.sel.has(idx) || ((e.altKey || inEditing) && state.sel.size > 1 && !state.sel.has(idx))) {
      state.sel.clear();
      for (const i of targetIdxs) state.sel.add(i);
      render();
    } else if (inEditing && state.sel.size > 1 && !e.shiftKey) {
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
    if (state.editingGroup) state.editingGroup = null;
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
$("stage").addEventListener("dblclick", e => {
  const cap = e.target.closest(".kcap");
  if (!cap) return;
  const idx = Number(cap.dataset.idx);
  const k = state.keys[idx];
  if (k && k.group) {
    enterGroupEdit(k.group, idx);
  }
});

// Bottom Dock & group bindings
if ($("enterGroupBtn")) {
  $("enterGroupBtn").onclick = () => {
    const gs = selectedGroups();
    if (gs.length === 1) enterGroupEdit(gs[0]);
  };
}
if ($("exitGroupBtn")) $("exitGroupBtn").onclick = () => exitGroupEdit(true);
if ($("removeFromGroupBtn")) $("removeFromGroupBtn").onclick = removeSelectedFromGroup;
if ($("groupBtn")) $("groupBtn").onclick = groupSelection;
if ($("ungroupBtn")) $("ungroupBtn").onclick = ungroupSelection;
if ($("alignTopBtn")) $("alignTopBtn").onclick = () => alignSelection("top");
if ($("alignLeftBtn")) $("alignLeftBtn").onclick = () => alignSelection("left");
if ($("inpGroupName")) {
  $("inpGroupName").onkeydown = e => { if (e.key === "Enter") e.target.blur(); };
  $("inpGroupName").onchange = e => {
    const gs = selectedGroups();
    if (gs.length !== 1) return;
    const oldG = gs[0];
    const newG = e.target.value.trim();
    if (!newG || newG === oldG) { e.target.value = oldG; return; }
    pushHistory();
    for (const k of state.keys) {
      if (k.group === oldG) k.group = newG;
    }
    render();
  };
}
if ($("coordBtn")) {
  $("coordBtn").onclick = e => {
    e.stopPropagation();
    $("coordAnchor").classList.toggle("open");
  };
  document.addEventListener("mousedown", e => {
    if ($("coordAnchor").classList.contains("open") && !$("coordAnchor").contains(e.target)) {
      $("coordAnchor").classList.remove("open");
    }
  });
}
if ($("zoomOutBtn")) {
  $("zoomOutBtn").onclick = () => {
    state.u = Math.max(24, state.u - 4);
    $("zoomRange").value = state.u;
    renderStage();
  };
}
if ($("zoomInBtn")) {
  $("zoomInBtn").onclick = () => {
    state.u = Math.min(72, state.u + 4);
    $("zoomRange").value = state.u;
    renderStage();
  };
}
if ($("helpBtn") && $("helpModal")) {
  $("helpBtn").onclick = () => $("helpModal").classList.add("show");
  $("closeHelpBtn").onclick = () => $("helpModal").classList.remove("show");
  $("helpModal").onclick = e => { if (e.target === $("helpModal")) $("helpModal").classList.remove("show"); };
}

/* ---------- Toolbar & inspector controls ---------- */
function addCanvasItem(kind) {
  pushHistory();
  let x = 0, y = 0;
  if (state.sel.size) {
    const last = state.keys[[...state.sel][state.sel.size - 1]];
    x = round2(last.x + last.w + (kind === "key" ? 0 : 0.25)); y = last.y;
  } else if (state.keys.length) {
    const last = state.keys[state.keys.length - 1];
    x = round2(last.x + last.w + (kind === "key" ? 0 : 0.25)); y = last.y;
  }
  const item = createModuleItem(kind, x, y);
  if (state.editingGroup) item.group = state.editingGroup;
  state.keys.push(item);
  state.sel = new Set([state.keys.length - 1]);
  render();
}
$("addKeyBtn").onclick = () => addCanvasItem("key");
if ($("addModBtn")) {
  const closeModMenu = () => $("addModWrap").classList.remove("open");
  $("addModBtn").onclick = e => {
    e.stopPropagation();
    const wrap = $("addModWrap");
    const opening = !wrap.classList.contains("open");
    if (opening) {
      const r = $("addModBtn").getBoundingClientRect();
      const menu = $("addModMenu");
      menu.style.left = `${Math.max(8, Math.round(r.left))}px`;
      menu.style.top = `${Math.round(r.bottom + 5)}px`;
    }
    wrap.classList.toggle("open", opening);
  };
  $("addModMenu").onclick = e => {
    const b = e.target.closest("button[data-kind]");
    if (!b) return;
    closeModMenu();
    addCanvasItem(b.dataset.kind);
    showToast(wt("toast_added", { name: wt("kind_" + b.dataset.kind) }));
  };
  document.addEventListener("mousedown", e => {
    if ($("addModWrap").classList.contains("open") && !$("addModWrap").contains(e.target)) {
      closeModMenu();
    }
  });
  window.addEventListener("resize", closeModMenu);
}
if ($("kindSel")) {
  $("kindSel").onchange = e => {
    const k = singleKey();
    if (!k) return;
    const nextKind = normalizeKind(e.target.value);
    if (normalizeKind(k.kind || k.type) === nextKind) return;
    pushHistory();
    if (nextKind === "key") {
      delete k.kind;
      delete k.vks;
      delete k.dir;
      delete k.texAngle;
    } else {
      k.kind = nextKind;
      if (nextKind === "knob") {
        const d = round2(Math.max(0.75, Math.min(2.5, k.w || 1.25)));
        k.w = d; k.h = d;
        delete k.dir;
        delete k.texAngle;
        if (!k.vks) k.vks = [173, 174, 175];
      }
      if (nextKind === "roller") {
        k.dir = rollerDirOf(k);
        if (Math.abs(k.w - k.h) < 0.1) {
          if (k.dir === "v") { k.w = 0.6; k.h = 2; }
          else { k.w = 2; k.h = 0.6; }
        }
        if (!k.vks) k.vks = [174, 175];
      }
      if (nextKind === "trackball") {
        const d = round2(Math.max(1, Math.min(3, k.w || 1.75)));
        k.w = d; k.h = d;
        delete k.vks;
        delete k.dir;
        delete k.texAngle;
      }
      if (nextKind === "screen" || nextKind === "badge") {
        delete k.vks;
        delete k.dir;
        delete k.texAngle;
      }
    }
    render();
  };
}
if ($("modVksSel")) {
  $("modVksSel").onchange = e => {
    const k = singleKey();
    if (!k) return;
    pushHistory();
    const raw = e.target.value;
    if (!raw) delete k.vks;
    else k.vks = raw.split(",").map(Number).filter(Boolean);
    render();
  };
}
if ($("rollerDirBtn")) {
  $("rollerDirBtn").onclick = () => {
    const k = singleKey();
    if (!k) return;
    const curDir = rollerDirOf(k);
    const nextDir = curDir === "v" ? "h" : "v";
    pushHistory();
    k.dir = nextDir;
    const oldW = k.w, oldH = k.h;
    k.w = oldH; k.h = oldW;
    delete k.texAngle;
    render();
  };
}
if ($("inpTexAng")) {
  $("inpTexAng").onchange = e => {
    const k = singleKey();
    if (!k) return;
    pushHistory();
    k.texAngle = Number(e.target.value) || 0;
    render();
  };
}
if ($("inpDiam")) {
  $("inpDiam").onchange = e => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v) || v <= 0) return;
    applySizeToSelection("w", v);
  };
}

// Mouse-wheel numeric scrubbing on Dock number inputs (keeps keyboard ↑/↓ intact)
function bindWheelStep(id, step, shiftStep, min, max, onApply) {
  const el = $(id);
  if (!el) return;
  el.addEventListener("wheel", e => {
    if (el.disabled || !state.sel.size) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1 : -1;
    const inc = e.shiftKey ? shiftStep : step;
    const cur = Number(el.value);
    const base = Number.isFinite(cur) ? cur : 0;
    let next = round2(base + delta * inc);
    if (typeof min === "number") next = Math.max(min, next);
    if (typeof max === "number") next = Math.min(max, next);
    el.value = next;
    onApply(next);
  }, { passive: false });
  el.addEventListener("focus", () => el.select());
}
bindWheelStep("inpW", 0.25, 0.125, 0.25, 10, v => applySizeToSelection("w", v));
bindWheelStep("inpH", 0.25, 0.125, 0.25, 4, v => applySizeToSelection("h", v));
bindWheelStep("inpDiam", 0.25, 0.125, 0.5, 4, v => applySizeToSelection("w", v));
bindWheelStep("inpR", 1, 5, -180, 180, v => applyRotationToSelection(v, null, true));
bindWheelStep("inpTexAng", 5, 15, 0, 180, v => {
  const k = singleKey(); if (!k) return;
  pushHistory(); k.texAngle = v; render();
});
bindWheelStep("inpX", 0.25, 0.125, -50, 50, v => {
  const k = singleKey(); if (!k) return;
  pushHistory(); k.x = v; render();
});
bindWheelStep("inpY", 0.25, 0.125, -50, 50, v => {
  const k = singleKey(); if (!k) return;
  pushHistory(); k.y = v; render();
});
bindWheelStep("inpRx", 0.25, 0.125, -50, 50, v => {
  const k = state.keys[[...state.sel][0]]; if (!k) return;
  applyRotationToSelection(k.r || 0, { rx: v, ry: Number($("inpRy").value) || 0 }, true);
});
bindWheelStep("inpRy", 0.25, 0.125, -50, 50, v => {
  const k = state.keys[[...state.sel][0]]; if (!k) return;
  applyRotationToSelection(k.r || 0, { rx: Number($("inpRx").value) || 0, ry: v }, true);
});

function duplicateSelection() {
  if (!state.sel.size) return;
  pushHistory();
  const nextSel = new Set();
  const clonedGroupMap = new Map();
  for (const i of [...state.sel]) {
    const k = state.keys[i];
    const copy = { ...k, ...(Array.isArray(k.vks) ? { vks: [...k.vks] } : {}), x: round2(k.x + 0.5), y: round2(k.y + 0.5) };
    if (copy.group && !state.editingGroup) {
      if (!clonedGroupMap.has(copy.group)) {
        let cand = `${copy.group} 副本`;
        let n = 2;
        const used = new Set([...state.keys.map(x => x.group).filter(Boolean), ...clonedGroupMap.values()]);
        while (used.has(cand)) cand = `${copy.group} 副本 ${n++}`;
        clonedGroupMap.set(copy.group, cand);
      }
      copy.group = clonedGroupMap.get(copy.group);
    }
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
    if (!k) continue;
    const knd = normalizeKind(k.kind || k.type);
    if (knd === "knob" || knd === "trackball") {
      k.w = clamped;
      k.h = clamped;
    } else {
      k[prop] = clamped;
    }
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

// Rotation controls (numeric direct input, single + multi-select)
$("inpR").onchange = e => applyRotationToSelection(Number(e.target.value) || 0, null, true);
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
  const btn = $("listenKeyBtn");
  btn.classList.toggle("listening", on);
  btn.dataset.tip = on ? wt("listening_btn") : wt("listen_btn");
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
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
    e.preventDefault();
    if (e.shiftKey) ungroupSelection();
    else groupSelection();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); state.sel = new Set(state.keys.map((_, i) => i)); render(); return; }
  if (e.key === "Delete" || e.key === "Backspace") { if (state.sel.size) { e.preventDefault(); deleteSelection(); } return; }
  if (e.key === "Escape") {
    if (state.editingGroup) { exitGroupEdit(true); return; }
    state.sel.clear(); render(); return;
  }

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
    const kind = normalizeKind(k.kind || k.type);
    const defTex = kind === "roller" ? (rollerDirOf(k) === "v" ? 90 : 0) : 0;
    const hasCustomTex = kind === "roller" && typeof k.texAngle === "number" && rollerTexAngleOf(k) !== defTex;
    const out = { id: k.id, ...(kind !== "key" ? { kind } : {}), ...(kind === "roller" ? { dir: rollerDirOf(k) } : {}), ...(hasCustomTex ? { texAngle: rollerTexAngleOf(k) } : {}), ...(k.group ? { group: k.group } : {}), x: round2(k.x), y: round2(k.y), w: round2(k.w), h: round2(k.h) };
    if (k.r) { out.r = round2(k.r); out.rx = round2(k.rx); out.ry = round2(k.ry); }
    if (Array.isArray(k.vks) && k.vks.length) out.vks = [...k.vks];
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
  showToast(toastMsg || wt("toast_copied"));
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
if (window.KT_WEB_I18N) {
  window.KT_WEB_I18N.initLangSelector("langSel");
  window.addEventListener("kt-lang-change", () => render());
}
bootStudio();
window.addEventListener("resize", fitToView);
})();
