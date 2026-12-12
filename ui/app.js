"use strict";
(() => {
const hasTauri = () => !!(window.__TAURI__ && window.__TAURI__.core);
const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
const $ = id => document.getElementById(id);
const safeGet = (k, fb) => { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } };
const safeSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };

/* ---------- key & mouse codes ---------- */
const VK = {Esc:27,"`":192,"-":189,"=":187,"[":219,"]":221,"\\":220,";":186,"'":222,",":188,".":190,"/":191,
  Tab:9,Caps:20,Enter:13,Backspace:8,LShift:160,RShift:161,LCtrl:162,RCtrl:163,LAlt:164,RAlt:165,LWin:91,RWin:92,
  Space:32,Menu:93,Del:46,Ins:45,Home:36,End:35,PgUp:33,PgDn:34,PrtSc:44,Scroll:145,Pause:19,
  Left:37,Up:38,Right:39,Down:40,NumLock:144,"Num/":111,"Num*":106,"Num-":109,"Num+":107,NumEnter:108,"Num.":110,
  Mute:173,VolDn:174,VolUp:175,Calc:183};
for (const c of "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ") VK[c] = c.charCodeAt(0);
for (let i = 1; i <= 12; i++) VK["F" + i] = 111 + i;
for (let i = 0; i <= 9; i++) VK["Num" + i] = 96 + i;
const VK_TO_ID = {};
for (const [k, v] of Object.entries(VK)) VK_TO_ID[v] = k;

const MOUSE_NAMES = {1001:"鼠标左键",1002:"鼠标右键",1003:"鼠标中键",1004:"后退侧键",1005:"前进侧键",1006:"滚轮向上",1007:"滚轮向下",1008:"横滚向左",1009:"横滚向右",1011:"功能键 1",1012:"功能键 2"};

const POWER_KEY_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" style="display:block"><path d="M12 3v8"/><path d="M17.66 6.34a8 8 0 1 1-11.32 0"/></svg>`;
const WIN_KEY_PATH = "M419.84 540.16v400.384L0 883.2v-342.528h419.84z m0-457.216v405.504H0V140.8l419.84-57.856z m604.16 457.216V1024L465.92 947.2v-406.528h558.08zM1024 0v488.448H465.92V76.8L1024 0z";
const WIN_KEY_SVG = `<svg viewBox="0 0 1024 1024" width="13" height="13" fill="currentColor" aria-hidden="true" style="display:block"><path d="${WIN_KEY_PATH}"/></svg>`;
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
function macKeySvg(id) {
  const p = MAC_ICON_PATHS[id];
  return p ? `<svg viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block">${p}</svg>` : null;
}
const SVG_ALLOWED_TAGS = new Set(["svg","g","path","circle","rect","ellipse","line","polyline","polygon"]);
const SVG_ALLOWED_ATTRS = new Set(["viewBox","d","x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","points","fill","stroke","stroke-width","stroke-linecap","stroke-linejoin","fill-rule","clip-rule","transform","opacity"]);
const DARK_COLOR_RE = /^(#000|#000000|#040000|black)$/i;

function escHtmlKey(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

function sanitizeCustomSvg(raw, size = 14, embedPos = null) {
  const s = String(raw || "").trim();
  if (!/^<svg[\s>]/i.test(s)) return null;
  try {
    const doc = new DOMParser().parseFromString(s, "image/svg+xml");
    if (doc.querySelector("parsererror")) return null;
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") return null;
    const colorVal = embedPos ? embedPos.color : "currentColor";
    const cleanNode = node => {
      const tag = node.tagName.toLowerCase();
      if (!SVG_ALLOWED_TAGS.has(tag)) return "";
      let attrs = "";
      let hasViewBox = false;
      for (const a of Array.from(node.attributes)) {
        const name = a.name, lname = name.toLowerCase();
        if (tag === "svg" && (lname === "width" || lname === "height" || lname === "x" || lname === "y")) continue;
        if (!SVG_ALLOWED_ATTRS.has(name) && !SVG_ALLOWED_ATTRS.has(lname)) continue;
        let val = a.value.trim();
        if (/javascript:|data:/i.test(val)) continue;
        if ((lname === "fill" || lname === "stroke") && DARK_COLOR_RE.test(val)) val = colorVal;
        if (lname === "viewbox") hasViewBox = true;
        attrs += ` ${lname === "viewbox" ? "viewBox" : name}="${escHtmlKey(val)}"`;
      }
      if (tag === "svg") {
        if (!hasViewBox) attrs += ` viewBox="0 0 24 24"`;
        if (embedPos) {
          attrs += ` x="${(embedPos.cx - size / 2).toFixed(1)}" y="${(embedPos.cy - size / 2).toFixed(1)}" width="${size}" height="${size}" style="color:${colorVal}"`;
        } else {
          attrs += ` width="${size}" height="${size}" aria-hidden="true" style="display:block;flex:none"`;
        }
      }
      return `<${tag}${attrs}>${Array.from(node.children).map(cleanNode).join("")}</${tag}>`;
    };
    return cleanNode(root);
  } catch { return null; }
}
const LABEL_WIN = {LShift:"Shift",RShift:"Shift",LCtrl:"Ctrl",RCtrl:"Ctrl",LAlt:"Alt",RAlt:"Alt",LWin:"Win",RWin:"Win",
  Space:"",Left:"←",Right:"→",Up:"↑",Down:"↓",NumLock:"Num",NumEnter:"Enter",Scroll:"ScrLk",Mute:"Mute",VolDn:"Vol-",VolUp:"Vol+",Calc:"Calc",TouchID:"◎",Power:"Power"};
const LABEL_MAC_SYM = {LShift:"⇧",RShift:"⇧",LCtrl:"⌃",RCtrl:"⌃",LAlt:"⌥",RAlt:"⌥",LWin:"⌘",RWin:"⌘",
  Backspace:"⌫",Enter:"↩",Tab:"⇥",Caps:"⇪",Del:"⌦",Space:"",Left:"←",Right:"→",Up:"↑",Down:"↓",
  NumLock:"Clear",NumEnter:"↩",Scroll:"ScrLk",Mute:"Mute",VolDn:"Vol-",VolUp:"Vol+",Calc:"Calc",TouchID:"◎",Power:"Power"};
const LABEL_MAC_TEXT = {...LABEL_WIN, LAlt:"Opt", RAlt:"Opt", LWin:"Cmd", RWin:"Cmd", Backspace:"Del", Enter:"Return"};

const NAME_WIN = {LShift:"左 Shift",RShift:"右 Shift",LCtrl:"左 Ctrl",RCtrl:"右 Ctrl",LAlt:"左 Alt",RAlt:"右 Alt",
  LWin:"左 Win",RWin:"右 Win",Space:"空格",Left:"←",Right:"→",Up:"↑",Down:"↓",NumEnter:"小键盘 Enter",Fn:"Fn",
  Mute:"静音",VolDn:"音量 -",VolUp:"音量 +",Calc:"计算器",TouchID:"Touch ID",Power:"电源"};
const NAME_MAC = {...NAME_WIN, LAlt:"左 Option", RAlt:"右 Option", LWin:"左 Command", RWin:"右 Command", LCtrl:"左 Control", RCtrl:"右 Control"};

function effectiveKeyStyle() {
  if (state.keyStyle !== "auto") return state.keyStyle;
  return (state.layout === "78-mac" || state.isMac) ? "mac-sym" : "win";
}
const label = k => {
  const st = effectiveKeyStyle();
  const map = st === "mac-sym" ? LABEL_MAC_SYM : st === "mac-text" ? LABEL_MAC_TEXT : LABEL_WIN;
  return k in map ? map[k] : k.startsWith("Num") && k.length === 4 ? k.slice(3) : k;
};
const nameOf = k => {
  const map = effectiveKeyStyle().startsWith("mac") ? NAME_MAC : NAME_WIN;
  return map[k] || (k.startsWith("Num") && k !== "NumLock" ? "小键盘 " + label(k) : label(k));
};

/* ---------- keyboard layouts ---------- */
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

const KLE_MAP = {
  esc:"Esc", escape:"Esc", "`":"`", "~":"`", "-":"-", "_":"-", "=":"=", "+":"=",
  backspace:"Backspace", bksp:"Backspace", bs:"Backspace", "←":"Backspace", "⌫":"Backspace",
  tab:"Tab", "⇥":"Tab", "[":"[", "{":"[", "]":"]", "}":"]", "\\":"\\", "|":"\\",
  caps:"Caps", "caps lock":"Caps", capslock:"Caps", "⇪":"Caps", ";":";", ":":";", "'":"'", "\"":"'",
  enter:"Enter", return:"Enter", ret:"Enter", "↵":"Enter", "↩":"Enter",
  shift:"LShift", lshift:"LShift", rshift:"RShift", "⇧":"LShift",
  ctrl:"LCtrl", control:"LCtrl", lctrl:"LCtrl", rctrl:"RCtrl", "⌃":"LCtrl",
  alt:"LAlt", lalt:"LAlt", ralt:"RAlt", altgr:"RAlt", opt:"LAlt", option:"LAlt", "⌥":"LAlt",
  win:"LWin", lwin:"LWin", rwin:"RWin", meta:"LWin", super:"LWin", gui:"LWin", cmd:"LWin", command:"LWin", "⌘":"LWin", "❖":"LWin",
  space:"Space", "":"Space", " ":"Space",
  menu:"Menu", app:"Menu", fn:"Fn",
  ins:"Ins", insert:"Ins", del:"Del", delete:"Del", "⌦":"Del",
  home:"Home", end:"End", pgup:"PgUp", "page up":"PgUp", pgdn:"PgDn", "page down":"PgDn",
  prtsc:"PrtSc", print:"PrtSc", "print screen":"PrtSc", prtscr:"PrtSc",
  scroll:"Scroll", "scroll lock":"Scroll", scrlk:"Scroll", pause:"Pause", break:"Pause",
  left:"Left", right:"Right", up:"Up", down:"Down", "↑":"Up", "↓":"Down", "→":"Right",
  numlock:"NumLock", "num lock":"NumLock", num:"NumLock",
  mute:"Mute", voldn:"VolDn", volup:"VolUp", calc:"Calc", power:"Power", pwr:"Power", "⏻":"Power"
};

function mapKleLabelToId(raw, rowX, rowMaxX) {
  const s = String(raw || "").trim();
  if (!s) return "Space";
  // KLE legends are newline-separated; bottom or primary legend is often last or first
  const lines = s.split("\n").map(x => x.trim()).filter(Boolean);
  for (const cand of [lines[lines.length - 1], lines[0]]) {
    if (!cand) continue;
    if (VK[cand] !== undefined) return cand;
    const up = cand.toUpperCase();
    if (up.length === 1 && VK[up] !== undefined) return up;
    if (/^F([1-9]|1[0-2])$/i.test(cand)) return up;
    const low = cand.toLowerCase();
    if (low in KLE_MAP) {
      let id = KLE_MAP[low];
      // Distinguish left vs right modifiers by horizontal position
      if (rowMaxX > 0 && rowX > rowMaxX * 0.5) {
        if (id === "LShift") id = "RShift";
        else if (id === "LCtrl") id = "RCtrl";
        else if (id === "LAlt") id = "RAlt";
        else if (id === "LWin") id = "RWin";
      }
      return id;
    }
  }
  return lines[0] || "Fn";
}

function parseKleRows(kleArr) {
  const keys = [];
  let curY = 0, curX = 0;
  let r = 0, rx = 0, ry = 0;
  for (const row of kleArr) {
    if (!Array.isArray(row)) continue; // metadata object
    let props = {};
    curX = rx;
    // Rough row width estimate for L/R modifier disambiguation
    let estW = 0;
    for (const item of row) {
      if (typeof item === "object" && item) estW += (item.x || 0) + (item.w || 0);
      else estW += 1;
    }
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
        const id = mapKleLabelToId(item, curX - rx, Math.max(estW, 12));
        keys.push({ id, x: curX, y: curY, w, h, r, rx, ry, vk: VK[id] });
        curX += w;
        props = {};
      }
    }
    curY += 1;
  }
  return normalizeBounds(keys);
}

function normalizeBounds(keys) {
  if (!keys.length) return { keys: [], W: 1, H: 1 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const k of keys) {
    const rad = ((k.r || 0) * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const ox = k.rx || 0, oy = k.ry || 0;
    const corners = [
      [k.x, k.y], [k.x + k.w, k.y],
      [k.x, k.y + k.h], [k.x + k.w, k.y + k.h]
    ];
    for (const [cx, cy] of corners) {
      const dx = cx - ox, dy = cy - oy;
      const px = rad ? ox + dx * cos - dy * sin : cx;
      const py = rad ? oy + dx * sin + dy * cos : cy;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
  }
  const shiftX = minX < 0 ? -minX : 0;
  const shiftY = minY < 0 ? -minY : 0;
  if (shiftX || shiftY) {
    for (const k of keys) {
      k.x += shiftX; k.y += shiftY;
      if (k.r) { k.rx = (k.rx || 0) + shiftX; k.ry = (k.ry || 0) + shiftY; }
    }
  }
  return { keys, W: Math.max(1, maxX + shiftX), H: Math.max(1, maxY + shiftY) };
}

const VALID_MOD_KINDS = new Set(["key", "knob", "roller", "trackball", "screen", "badge"]);
function normalizeModKind(raw) {
  const k = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return VALID_MOD_KINDS.has(k) ? k : "key";
}
function isDecorativeMod(k) {
  return (k.kind === "screen" || k.kind === "badge" || k.kind === "trackball") && !k.vk && !(k.vks && k.vks.length);
}
function hasBoundVk(k) {
  return !!k.vk || (Array.isArray(k.vks) && k.vks.length > 0);
}
function keyHeatCount(k, keys) {
  if (Array.isArray(k.vks) && k.vks.length) {
    let sum = 0;
    for (const v of k.vks) sum += Number(keys[v] || 0);
    return sum;
  }
  return k.vk ? Number(keys[k.vk] || 0) : 0;
}

function parseLayout(def) {
  if (!def) return { keys: [], W: 1, H: 1 };
  if (Array.isArray(def)) return parseKleRows(def);
  if (Array.isArray(def.kle)) return parseKleRows(def.kle);
  if (Array.isArray(def.keys)) {
    const keys = def.keys.map(k => {
      const kind = normalizeModKind(k.kind || k.type);
      const id = String(k.id || (kind === "key" ? "Fn" : kind));
      const vks = Array.isArray(k.vks)
        ? k.vks.map(v => (typeof v === "number" ? v : VK[v])).filter(v => typeof v === "number" && v > 0)
        : [];
      const vk = typeof k.vk === "number" ? k.vk : (kind === "screen" || kind === "badge" ? undefined : VK[id]);
      const dir = kind === "roller" && (k.dir === "h" || k.dir === "v") ? k.dir : undefined;
      const texAngle = kind === "roller" && typeof k.texAngle === "number" && Number.isFinite(k.texAngle) ? Math.round(k.texAngle) : undefined;
      return {
        id, kind,
        ...(dir ? { dir } : {}),
        ...(texAngle !== undefined ? { texAngle } : {}),
        x: Number(k.x || 0), y: Number(k.y || 0),
        w: Number(k.w || 1), h: Number(k.h || 1),
        r: Number(k.r || 0), rx: Number(k.rx || 0), ry: Number(k.ry || 0),
        ...(typeof k.label === "string" && k.label.trim() ? { label: k.label.trim() } : {}),
        ...(vks.length ? { vks } : {}),
        vk
      };
    });
    return normalizeBounds(keys);
  }
  const keys = []; let y = 0, W = 0, H = 0;
  (def.rows || []).forEach((row, r) => {
    y += (def.gaps && def.gaps[r]) || 0;
    let x = 0;
    for (const group of row.split(" ")) {
      const parts = group.split("|");
      let colW = 0;
      for (const tok of parts) {
        const [, id, w = 1, h = 1, yOff = 0] = tok.match(/^(.+?)(?::([\d.]+))?(?::([\d.]+))?(?::([\d.]+))?$/).map((v, j) => j > 1 && v !== undefined ? Number(v) : v);
        colW = Math.max(colW, w);
        if (id !== "_") keys.push({id, kind: "key", x, y: y + r + yOff, w, h, r: 0, rx: 0, ry: 0, vk: VK[id]});
        H = Math.max(H, y + r + yOff + h);
      }
      x += colW; W = Math.max(W, x);
    }
  });
  return {keys, W, H};
}

/* ---------- palettes ---------- */
const PALETTE_STOPS = {
  lime:       [[0,[240,248,228]], [.30,[188,230,128]], [.62,[128,204,40]], [1,[88,156,18]]],
  terracotta: [[0,[246,239,234]], [.3,[243,204,182]], [.68,[224,132,92]], [1,[168,69,30]]],
  forest:     [[0,[234,244,239]], [.3,[181,222,201]], [.68,[82,168,128]], [1,[27,96,65]]],
  slate:      [[0,[236,241,248]], [.3,[186,208,234]], [.68,[98,144,198]], [1,[38,76,125]]],
  mono:       [[0,[238,238,240]], [.3,[196,196,202]], [.68,[118,118,126]], [1,[36,36,42]]],
};
function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [200, 90, 50];
}
function mixRgb(a, b, f) { return a.map((v, i) => Math.round(v + (b[i] - v) * f)); }
function customStops() {
  const base = hexToRgb(state.customColor);
  const light = [245, 243, 240], dark = mixRgb(base, [18, 16, 16], 0.35);
  return [[0, mixRgb(light, base, 0.10)], [.3, mixRgb(light, base, 0.36)], [.68, mixRgb(light, base, 0.78)], [1, dark]];
}
function heat(t) {
  const stops = state.palette === "custom" ? customStops() : (PALETTE_STOPS[state.palette] || PALETTE_STOPS.lime);
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(",")})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1].join(",")})`;
}
const calLevelColor = lvl => lvl === 0 ? "var(--empty)" : heat([0, .14, .42, .72, 1][lvl]);

/* ---------- helpers ---------- */
const fmt = n => Number(n || 0).toLocaleString("en-US");
const shortFmt = n => n >= 10000 ? (n / 1000).toFixed(0) + "k" : n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n);
const isPrivacyFull = () => state.privacy === "full";
const isPrivacyActive = () => state.privacy === "half" || state.privacy === "full";
const pfmt = n => isPrivacyFull() ? "•••" : fmt(n);
const pshort = n => isPrivacyFull() ? "•••" : shortFmt(n);

const TOP_DIGIT_VKS = [48, 49, 50, 51, 52, 53, 54, 55, 56, 57];
const NUM_DIGIT_VKS = [96, 97, 98, 99, 100, 101, 102, 103, 104, 105];
const isTopDigitVk = vk => vk >= 48 && vk <= 57;
const isNumDigitVk = vk => vk >= 96 && vk <= 105;
const isDigitVk = vk => isTopDigitVk(vk) || isNumDigitVk(vk);
function isDigitKeyDef(k) {
  if (!k) return false;
  if (Array.isArray(k.vks) && k.vks.length) return k.vks.some(v => isDigitVk(Number(v)));
  return k.vk != null && isDigitVk(Number(k.vk));
}
function digitZoneAvg(keys, vks) {
  let sum = 0;
  for (const vk of vks) sum += Number(keys[vk] || 0);
  return sum > 0 ? sum / vks.length : 0;
}
function displayKeyCount(k, keys, topAvg, numAvg) {
  if (!isDigitKeyDef(k)) return keyHeatCount(k, keys);
  if (state.privacy === "full") return 0;
  if (state.privacy === "half") {
    const vk = Array.isArray(k.vks) && k.vks.length ? Number(k.vks[0]) : Number(k.vk);
    return isNumDigitVk(vk) ? numAvg : topAvg;
  }
  return keyHeatCount(k, keys);
}
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const WD = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const localeMonths = () => (I18N[resolvedLang()] && I18N[resolvedLang()].months) || MONTHS;
const localeWdays = () => (I18N[resolvedLang()] && I18N[resolvedLang()].wdays) || ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayText = d => {
  const lang = resolvedLang();
  const wdays = localeWdays();
  const wd = wdays[(d.getDay() + 6) % 7];
  if (lang === "zh-CN" || lang === "zh-TW" || lang === "ja") return `${d.getMonth() + 1}月${d.getDate()}日 ${wd}`;
  if (lang === "ko") return `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`;
  return `${wd}, ${localeMonths()[d.getMonth()]} ${d.getDate()}`;
};

/* ---------- state ---------- */
const state = {
  tab: "heat",
  days: {},
  today: iso(new Date()),
  selectedDay: null,
  heatRange: safeGet("kt.heatRange", "day"), // "day" | "7d" | "30d" | "1y" | "all"
  heatView: safeGet("kt.heatView", "kb"), // "kb" | "mouse" | "both"
  trendView: safeGet("kt.trendView", "both"), // "kb" | "mouse" | "both"
  ovStyle: safeGet("kt.ovStyle", "bar"), // "bar" | "line" | "grid"
  ovManualFold: safeGet("kt.ovFold", "0") === "1",
  trendUnit: "week", // "day" | "week" | "month" | "year" | "custom"
  trendOffset: 0,
  trendCustom: null, // { start: "YYYY-MM-DD", end: "YYYY-MM-DD" }
  hourScope: "today", // "today" | "all"
  rankScope: "key", // "key" | "mouse"
  layout: safeGet("kt.layout", "68"),
  mouseLayout: safeGet("kt.mouseLayout", "default"),
  lang: safeGet("kt.lang", "auto"),
  font: safeGet("kt.font", "misans"),
  customFonts: [],
  customLayoutIds: [],
  customMouseIds: [],
  theme: safeGet("kt.theme", "auto"),
  palette: safeGet("kt.palette", "lime"),
  customColor: safeGet("kt.customColor", "#80CC28"),
  radius: safeGet("kt.radius", "normal"),
  sensitivity: safeGet("kt.sensitivity", "normal"),
  keyStyle: safeGet("kt.keyStyle", "auto"),
  showCounts: safeGet("kt.showCounts", "false") === "true",
  privacy: (() => {
    const v = safeGet("kt.privacy", "off");
    if (v === "off" || v === "half" || v === "full") return v;
    return v === "1" ? "full" : "off";
  })(),
  trackMouse: safeGet("kt.trackMouse", "true") === "true",
  autoCheckUpdate: safeGet("kt.autoCheckUpdate", "false") === "true",
  appVersion: "0.1.5",
  update: {
    phase: "idle", // "idle" | "checking" | "uptodate" | "available" | "error"
    latestVersion: null,
    releaseUrl: "https://github.com/OpenQGIS/Keytrace/releases/latest",
    downloadUrl: null,
    percent: null,
    downloaded: 0,
    error: "",
  },
  key: null,
  live: false,
  isMac: false,
  autostart: false,
  dataPath: "",
  stylePath: "",
  osdEnabled: false,
  mockBg: safeGet("kt.mockBg", "light"),
  trendStyle: safeGet("kt.trendStyle", "combo"),
  osd: { mode: "shortcuts", show_mouse: false, position: "bottom-center", monitor: "cursor", style: "dark", size: "md", duration_ms: 1500, max_lines: 4, opacity: 92, edge_offset: 28, show_tap_mod: true, merge_repeat: true, hide_in_password: true, always_on_fullscreen: true, toggle_shortcut: "" }
};
let layout = null, keyItems = [], cells = [];

/* ---------- tooltip ---------- */
const tip = $("tip");
function showTip(el, html) {
  const r = el.getBoundingClientRect();
  tip.innerHTML = html; tip.style.left = r.left + r.width / 2 + "px"; tip.style.top = r.top + "px"; tip.classList.add("show");
}
const hideTip = () => tip.classList.remove("show");

/* ---------- navigation tabs ---------- */
function syncTabPill(immediate = false) {
  const nav = $("navTabs"), pill = $("tabPill");
  const active = nav && nav.querySelector("button.on");
  if (!nav || !pill || !active) return;
  if (immediate) pill.style.transition = "none";
  pill.style.width = `${active.offsetWidth}px`;
  pill.style.transform = `translateX(${active.offsetLeft}px)`;
  if (immediate) {
    pill.getBoundingClientRect();
    pill.style.transition = "";
  }
}
function switchTab(tab) {
  state.tab = tab;
  document.querySelector("header")?.classList.toggle("is-trend", tab === "trend");
  document.querySelectorAll("#navTabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  syncTabPill(false);
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === "view-" + tab));
  $("heatRangeSeg").classList.toggle("hide", tab !== "heat");
  $("countsBtn").classList.toggle("hide", tab !== "heat");
  $("trendUnitSeg").classList.toggle("hide", tab !== "trend");
  if ($("trendNav")) {
    $("trendNav").classList.toggle("hide", tab !== "trend");
    if (tab !== "trend") $("trendNav").classList.remove("open");
  }
  $("trendViewSeg").classList.toggle("hide", tab !== "trend" || !state.trackMouse);
  $("quickPal").classList.toggle("hide", tab === "settings");
  hideTip();
  if (tab === "heat") { sizeBoard(); paintHeat(); animateBoardIn($("board")); animateBoardIn($("mouseWrap")); }
  if (tab === "trend") paintTrends();
  if (tab === "osd") { loadOsdMonitors(); renderOsdPreview(); }
  if (tab === "settings") renderSettingsPreview();
  if (tab === "labs") { refreshLabsView(); startLabsAutoRefresh(); }
  else { stopLabsAutoRefresh(); }
}
(() => {
  const nav = $("navTabs"), pill = $("tabPill");
  let drag = null, suppressClick = false;
  nav.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const btns = [...nav.querySelectorAll("button")];
    const active = nav.querySelector("button.on") || btns[0];
    if (!active) return;
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      baseLeft: active.offsetLeft,
      pillW: active.offsetWidth,
      minLeft: btns[0].offsetLeft,
      maxRight: btns[btns.length - 1].offsetLeft + btns[btns.length - 1].offsetWidth,
      moved: false,
      target: active,
      btns
    };
  });
  window.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 4) {
      drag.moved = true;
      nav.classList.add("dragging");
    }
    if (!drag.moved) return;
    const navRect = nav.getBoundingClientRect();
    const relX = e.clientX - navRect.left;
    const hover = drag.btns.reduce((best, b) => {
      const cx = b.offsetLeft + b.offsetWidth / 2;
      return Math.abs(relX - cx) < Math.abs(relX - (best.offsetLeft + best.offsetWidth / 2)) ? b : best;
    }, drag.btns[0]);
    drag.target = hover;
    const w = hover.offsetWidth;
    const x = Math.max(drag.minLeft, Math.min(drag.maxRight - w, drag.baseLeft + dx));
    pill.style.width = `${w}px`;
    pill.style.transform = `translateX(${x}px)`;
    drag.btns.forEach(b => b.classList.toggle("on", b === hover));
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasMoved = drag.moved;
    const targetTab = drag.target && drag.target.dataset.tab;
    drag = null;
    nav.classList.remove("dragging");
    if (wasMoved && targetTab) {
      suppressClick = true;
      switchTab(targetTab);
      setTimeout(() => { suppressClick = false; }, 50);
    }
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  nav.onclick = e => {
    if (suppressClick) return;
    const b = e.target.closest("button");
    if (b) switchTab(b.dataset.tab);
  };
})();

/* ---------- i18n, custom fonts & custom layouts ---------- */
const I18N = window.KT_I18N || {};
function resolvedLang() {
  if (state.lang && state.lang !== "auto" && I18N[state.lang]) return state.lang;
  const nav = (navigator.language || "zh-CN").toLowerCase();
  if (nav.startsWith("zh-tw") || nav.startsWith("zh-hk") || nav.startsWith("zh-hant")) return "zh-TW";
  if (nav.startsWith("zh")) return "zh-CN";
  const short = nav.slice(0, 2);
  return I18N[short] ? short : "en";
}
function t(key) {
  const lang = resolvedLang();
  return (I18N[lang] && I18N[lang][key]) || (I18N["zh-CN"] && I18N["zh-CN"][key]) || key;
}
function applyI18n() {
  const lang = resolvedLang();
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const k = el.dataset.i18n;
    if (k) el.textContent = t(k);
  });
  for (const id of [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1011, 1012]) {
    MOUSE_NAMES[id] = t("m_" + id);
  }
  $("langSelect").value = state.lang;
  if ($("liveText")) {
    $("liveText").textContent = state.live ? t("live_on") : t("live_demo");
    if ($("live")) $("live").title = $("liveText").textContent;
  }
}

function renderFontOptions() {
  const sel = $("fontSelect");
  const builtins = [
    { val: "misans", label: "MiSans Demibold" },
    { val: "serif", label: "Source Serif 4" },
    { val: "system", label: "System UI" },
  ];
  const customs = state.customFonts.map(f => ({ val: "custom:" + f, label: f.replace(/\.[^.]+$/, "") + " (Custom)" }));
  sel.innerHTML = [...builtins, ...customs].map(o => `<option value="${o.val}">${o.label}</option>`).join("");
  sel.value = [...builtins, ...customs].some(o => o.val === state.font) ? state.font : "misans";
}

let loadedCustomFontKey = "";
async function applyFont() {
  const root = document.documentElement;
  if (state.font.startsWith("custom:") && hasTauri()) {
    const fname = state.font.slice(7);
    if (loadedCustomFontKey !== fname) {
      try {
        const bytes = await invoke("load_custom_font", { name: fname });
        const face = new FontFace("KTCustomFont", new Uint8Array(bytes));
        await face.load();
        document.fonts.add(face);
        loadedCustomFontKey = fname;
      } catch (e) {
        console.error("Failed to load custom font:", e);
      }
    }
    root.dataset.font = "custom";
    root.style.setProperty("--sans", '"KTCustomFont","MiSans Sub",-apple-system,"Segoe UI","Microsoft YaHei UI",sans-serif');
  } else {
    root.style.removeProperty("--sans");
    root.dataset.font = state.font || "misans";
  }
}

async function refreshCustomFonts() {
  if (hasTauri()) {
    try { state.customFonts = await invoke("list_custom_fonts"); } catch { state.customFonts = []; }
  }
  renderFontOptions();
  await applyFont();
}

async function refreshCustomLayouts() {
  for (const cid of state.customLayoutIds) {
    delete LAYOUTS[cid];
    const idx = ORDER.indexOf(cid);
    if (idx !== -1) ORDER.splice(idx, 1);
  }
  state.customLayoutIds = [];
  if (hasTauri()) {
    try {
      const rawList = await invoke("list_custom_layouts");
      for (const raw of rawList) {
        try {
          const obj = JSON.parse(raw);
          if (Array.isArray(obj)) {
            const meta = (obj[0] && !Array.isArray(obj[0])) ? obj[0] : {};
            const cid = "kle-" + (state.customLayoutIds.length + 1);
            LAYOUTS[cid] = { name: meta.name || cid, kle: obj };
            if (!ORDER.includes(cid)) ORDER.push(cid);
            state.customLayoutIds.push(cid);
          } else if (obj && typeof obj.id === "string" && (Array.isArray(obj.rows) || Array.isArray(obj.keys) || Array.isArray(obj.kle))) {
            LAYOUTS[obj.id] = { name: obj.name || obj.id, gaps: obj.gaps || {}, rows: obj.rows, keys: obj.keys, kle: obj.kle };
            if (!ORDER.includes(obj.id)) ORDER.push(obj.id);
            state.customLayoutIds.push(obj.id);
          }
        } catch {}
      }
    } catch {}
  }
  if (!LAYOUTS[state.layout]) state.layout = "68";
  renderMenu();
  buildBoard();
  paintHeat();
}

/* ---------- preferences sync ---------- */
function applyAppearance() {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.dataset.palette = state.palette;
  root.dataset.radius = state.radius;
  applyI18n();
  applyFont();
  if (state.palette === "custom") {
    const rgb = hexToRgb(state.customColor);
    const deep = mixRgb(rgb, [0, 0, 0], 0.22);
    root.style.setProperty("--accent", state.customColor);
    root.style.setProperty("--accent-deep", `rgb(${deep.join(",")})`);
    root.style.setProperty("--accent-soft", `rgba(${rgb.join(",")},.12)`);
  } else {
    root.style.removeProperty("--accent");
    root.style.removeProperty("--accent-deep");
    root.style.removeProperty("--accent-soft");
  }
  $("customColorInput").value = state.customColor;
  $("customPalLbl").classList.toggle("on", state.palette === "custom");
  if ($("quickCustomColor")) $("quickCustomColor").value = state.customColor;
  if ($("quickCustomLbl")) $("quickCustomLbl").classList.toggle("on", state.palette === "custom");
  document.querySelectorAll("#quickPalGroup button").forEach(b => b.classList.toggle("on", b.dataset.pal === state.palette));
  document.querySelectorAll("#quickThemeSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.theme));
  $("countsBtn").classList.toggle("on", state.showCounts);
  $("setCountsSwitch").classList.toggle("on", state.showCounts);
  $("trackMouseSwitch").classList.toggle("on", state.trackMouse);
  $("autoUpdateSwitch").classList.toggle("on", state.autoCheckUpdate);
  if ($("betaUpdateSwitch")) $("betaUpdateSwitch").classList.toggle("on", !!state.includeBetaUpdate);
  $("board").classList.toggle("show-counts", state.showCounts);
  $("mouseWrap").classList.toggle("show-counts", state.showCounts);
  syncPrivacyUI();
  const effView = state.trackMouse ? state.heatView : "kb";
  $("heatViewSeg").classList.toggle("hide", !state.trackMouse);
  $("trendViewSeg").classList.toggle("hide", state.tab !== "trend" || !state.trackMouse);
  document.querySelectorAll("#heatViewSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === effView));
  const effTrendView = state.trackMouse ? state.trendView : "kb";
  document.querySelectorAll("#trendViewSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === effTrendView));
  $("kbTitle").textContent = effView === "mouse" ? t("title_mouse") : effView === "both" ? t("title_both") : t("title_kb");
  $("boardWrap").classList.toggle("hide", effView === "mouse");
  $("picker").classList.toggle("hide", effView === "mouse");
  if ($("mousePicker")) $("mousePicker").classList.toggle("hide", effView === "kb");
  $("mouseWrap").classList.toggle("hide", effView === "kb");
  $("mouseWrap").classList.toggle("solo", effView === "mouse");
  $("mTotalStat").classList.toggle("hide", !state.trackMouse);
  $("kpiMouse").classList.toggle("hide", !state.trackMouse);
  $("kpiRow").classList.toggle("no-mouse", !state.trackMouse);
  $("rankScopeSeg").classList.toggle("hide", !state.trackMouse);
  $("osdMouseRow").classList.toggle("hide", !state.trackMouse);
  $("mockMouseBtn").classList.toggle("hide", !state.trackMouse);
  if (!state.trackMouse && state.rankScope === "mouse") state.rankScope = "key";
  document.querySelectorAll("#themeSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.theme));
  document.querySelectorAll("#paletteGroup button").forEach(b => b.classList.toggle("on", b.dataset.pal === state.palette));
  document.querySelectorAll("#radiusSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.radius));
  document.querySelectorAll("#sensSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.sensitivity));
  document.querySelectorAll("#keyStyleSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.keyStyle));
  renderSettingsPreview();
}
function renderSettingsPreview() {
  const kbEl = $("settingsMiniKb");
  const stage = $("settingsPreviewStage");
  if (!kbEl || !stage) return;
  const layDef = LAYOUTS[state.layout];
  if (!layDef) return;
  const lay = parseLayout(layDef);
  const mDef = (typeof MOUSE_LAYOUTS !== "undefined" && (MOUSE_LAYOUTS[state.mouseLayout] || MOUSE_LAYOUTS.default)) || null;

  const todayBucket = state.days[state.today];
  const todayKeys = (todayBucket && todayBucket.keys) || {};
  const useReal = Number(todayBucket?.total || 0) > 0;
  const gamma = state.sensitivity === "high" ? 0.42 : state.sensitivity === "low" ? 0.92 : 0.65;
  const keyRx = state.radius === "sharp" ? 3 : state.radius === "soft" ? 9 : 6;
  const U = 40, P = 2.4;

  let kMax = 0;
  if (useReal) {
    for (const v of Object.values(todayKeys)) kMax = Math.max(kMax, Number(v || 0));
  } else {
    kMax = 100;
  }
  const scale = Math.max(kMax, 10);

  const topDigitAvg = useReal ? digitZoneAvg(todayKeys, TOP_DIGIT_VKS) : 42;
  const numDigitAvg = useReal ? digitZoneAvg(todayKeys, NUM_DIGIT_VKS) : 34;

  const escXml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const parts = lay.keys.map((k, idx) => {
    const kind = k.kind || "key";
    const x = k.x * U + P, y = k.y * U + P;
    const w = Math.max(6, k.w * U - 2 * P), h = Math.max(6, k.h * U - 2 * P);
    const tf = k.r ? ` transform="rotate(${k.r} ${((k.rx || 0) * U).toFixed(1)} ${((k.ry || 0) * U).toFixed(1)})"` : "";
    const custom = typeof k.label === "string" ? k.label.trim() : "";
    const cx = x + w / 2, cy = y + h / 2;
    if (kind === "screen") {
      const txt = custom || "OLED";
      return `<g${tf}><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="#141519" stroke="var(--border-strong)" stroke-width="1.2"/><text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="var(--accent)" font-size="9" font-weight="700" font-family="var(--sans)">${escXml(txt)}</text></g>`;
    }
    if (kind === "badge") {
      const txt = custom || k.id;
      return `<g${tf}><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="var(--plate)" stroke="var(--border-strong)" stroke-width="1"/><text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="var(--ink-2)" font-size="8.5" font-weight="700" letter-spacing="1" font-family="var(--sans)">${escXml(txt)}</text></g>`;
    }
    const isDig = isDigitKeyDef(k);
    const c = useReal
      ? displayKeyCount(k, todayKeys, topDigitAvg, numDigitAvg)
      : (isDig
          ? (state.privacy === "full" ? 0 : state.privacy === "half" ? (isNumDigitVk(k.vk) ? numDigitAvg : topDigitAvg) : ([18, 65, 92, 34, 80, 12, 48, 0, 72, 26][(idx * 7 + 3) % 10]))
          : (hasBoundVk(k) ? ([18, 65, 92, 34, 80, 12, 48, 0, 72, 26][(idx * 7 + 3) % 10]) : 0));
    const t = c ? Math.pow(c / scale, gamma) : 0;
    const fill = c ? heat(t) : "var(--empty)";
    const tc = !c ? "var(--muted)" : t > .56 ? "#FFF8F2" : "var(--ink)";
    if (kind === "knob") {
      const rad = Math.min(w, h) / 2;
      return `<g${tf}><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${fill}" stroke="var(--border-strong)" stroke-width="1.6"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad * 0.72).toFixed(1)}" fill="none" stroke="${tc}" stroke-opacity="0.35" stroke-width="1"/><line x1="${cx.toFixed(1)}" y1="${(cy - rad * 0.68).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy - rad * 0.34).toFixed(1)}" stroke="${tc}" stroke-width="2" stroke-linecap="round"/></g>`;
    }
    if (kind === "trackball") {
      const rad = Math.min(w, h) / 2;
      return `<g${tf}><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="var(--plate)" stroke="var(--border-strong)" stroke-width="1.6"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad * 0.82).toFixed(1)}" fill="var(--muted)" fill-opacity="0.55"/><circle cx="${(cx - rad * 0.25).toFixed(1)}" cy="${(cy - rad * 0.26).toFixed(1)}" r="${(rad * 0.22).toFixed(1)}" fill="#fff" fill-opacity="0.45"/></g>`;
    }
    if (kind === "roller") {
      const isVert = k.dir === "v" || (k.dir !== "h" && h > w);
      const lines = isVert
        ? [0.22, 0.36, 0.5, 0.64, 0.78].map(p => `<line x1="${(x + w * p).toFixed(1)}" y1="${(y + 3).toFixed(1)}" x2="${(x + w * p).toFixed(1)}" y2="${(y + h - 3).toFixed(1)}" stroke="${tc}" stroke-opacity="0.28" stroke-width="1.1"/>`).join("")
        : [0.22, 0.36, 0.5, 0.64, 0.78].map(p => `<line x1="${(x + 3).toFixed(1)}" y1="${(y + h * p).toFixed(1)}" x2="${(x + w - 3).toFixed(1)}" y2="${(y + h * p).toFixed(1)}" stroke="${tc}" stroke-opacity="0.28" stroke-width="1.1"/>`).join("");
      return `<g${tf}><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3.5" fill="${fill}" stroke="var(--border-strong)" stroke-width="1"/>${lines}</g>`;
    }
    const txt = custom || (k.id === "Space" ? "" : (label(k.id) || ""));
    const fs = txt.length > 5 ? 8 : txt.length > 3 ? 9 : txt.length > 1 ? 10.5 : 13;
    const hideMiniCnt = isPrivacyFull() || (state.privacy === "half" && isDig);
    const showMiniCnt = state.showCounts && !hideMiniCnt && c > 0;
    const cntHtml = showMiniCnt
      ? `<text x="${(x + 4).toFixed(1)}" y="${(y + 11).toFixed(1)}" fill="${tc}" opacity="0.82" font-size="8.5" font-weight="700" font-family="var(--sans)">${shortFmt(c)}</text>`
      : "";
    const lblY = showMiniCnt ? y + h * 0.64 : y + h * 0.56;
    let lblHtml = "";
    if (custom) {
      lblHtml = sanitizeCustomSvg(custom, 13, { cx, cy: lblY, color: tc })
        || `<text x="${cx.toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${tc}" font-size="${fs}" font-weight="600" font-family="var(--sans)">${escXml(custom)}</text>`;
    } else if (k.id === "Power") {
      lblHtml = `<g transform="translate(${cx.toFixed(1)} ${lblY.toFixed(1)}) scale(0.68)" fill="none" stroke="${tc}" stroke-width="2.6" stroke-linecap="round"><path d="M0 -9v8"/><path d="M5.66 -5.66a8 8 0 1 1-11.32 0"/></g>`;
    } else if ((k.id === "LWin" || k.id === "RWin") && effectiveKeyStyle() === "win") {
      lblHtml = `<g transform="translate(${cx.toFixed(1)} ${lblY.toFixed(1)}) scale(0.0125) translate(-512 -512)" fill="${tc}"><path d="${WIN_KEY_PATH}"/></g>`;
    } else if (effectiveKeyStyle() === "mac-sym" && MAC_ICON_PATHS[k.id]) {
      lblHtml = `<g transform="translate(${cx.toFixed(1)} ${lblY.toFixed(1)}) scale(0.56) translate(-12 -12)" fill="none" stroke="${tc}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MAC_ICON_PATHS[k.id]}</g>`;
    } else if (txt) {
      lblHtml = `<text x="${cx.toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${tc}" font-size="${fs}" font-weight="600" font-family="var(--sans)">${escXml(txt)}</text>`;
    }
    return `<g${tf}><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${keyRx}" fill="${fill}" stroke="${c ? "rgba(0,0,0,.08)" : "var(--border-strong)"}" stroke-width="1"/>${cntHtml}${lblHtml}</g>`;
  }).join("");

  const vw = (lay.W * U).toFixed(1), vh = (lay.H * U).toFixed(1);
  kbEl.innerHTML = `<svg viewBox="0 0 ${vw} ${vh}" aria-label="当前键盘配列今日热力预览">${parts}</svg>`;

  const mEl = $("settingsMiniMouse");
  const mStage = $("settingsMouseStage");
  if (mEl) {
    if (mStage) mStage.classList.toggle("off", !state.trackMouse);
    mEl.classList.toggle("show-counts", !!state.showCounts && !isPrivacyFull());
    if (mDef) {
      const safeInner = String(mDef.svg || "")
        .replace(/\sid\s*=\s*["']mousePalmPct["']/g, ' data-mpalm="1"')
        .replace(/\sid\s*=\s*["']mousePalmHit["']/g, "");
      mEl.innerHTML = `<svg class="mouse-svg" viewBox="${mDef.viewBox || "0 0 112 168"}" aria-label="当前鼠标配列今日热力预览">${safeInner}</svg>`;
      autoBindMouseSvg(mEl.querySelector("svg"));
      const todayMouse = (todayBucket && todayBucket.mouse) || {};
      const hasRealMouse = Number(todayBucket?.mouse_total || 0) > 0;
      const demoMouse = { 1001: 420, 1002: 110, 1003: 32, 1004: 45, 1005: 28, 1006: 165, 1007: 190 };
      const mSrc = hasRealMouse ? todayMouse : demoMouse;
      let mMax = 0, mSum = 0;
      for (const v of Object.values(mSrc)) { const n = Number(v || 0); mMax = Math.max(mMax, n); mSum += n; }
      const mScale = Math.max(mMax, 20);
      mEl.querySelectorAll("[data-mvk]").forEach(part => {
        const mvk = part.dataset.mvk;
        const c = Number(mSrc[mvk] || 0);
        const t = c ? Math.pow(c / mScale, gamma) : 0;
        part.style.setProperty("--c", c ? heat(t) : "var(--empty)");
        const tc = !c ? "var(--muted)" : t > .56 ? "#FFF8F2" : "var(--ink)";
        const lbl = mEl.querySelector(`[data-mlbl="${mvk}"]`);
        const val = mEl.querySelector(`[data-mval="${mvk}"]`);
        if (lbl) lbl.style.setProperty("--tc", tc);
        if (val) {
          val.style.setProperty("--tc", tc);
          val.textContent = (!isPrivacyFull() && c) ? shortFmt(c) : "";
          val.classList.toggle("has-c", !isPrivacyFull() && c > 0 && state.showCounts);
        }
      });
      const palm = mEl.querySelector("[data-mpalm]");
      if (palm) palm.textContent = (!isPrivacyFull() && mSum) ? shortFmt(mSum) : "";
    } else {
      mEl.innerHTML = "";
    }
  }
}
function savePrefs(patch) {
  Object.assign(state, patch);
  if ("lang" in patch) safeSet("kt.lang", state.lang);
  if ("font" in patch) safeSet("kt.font", state.font);
  if ("theme" in patch) safeSet("kt.theme", state.theme);
  if ("palette" in patch) safeSet("kt.palette", state.palette);
  if ("customColor" in patch) safeSet("kt.customColor", state.customColor);
  if ("radius" in patch) safeSet("kt.radius", state.radius);
  if ("sensitivity" in patch) safeSet("kt.sensitivity", state.sensitivity);
  if ("keyStyle" in patch) safeSet("kt.keyStyle", state.keyStyle);
  if ("showCounts" in patch) safeSet("kt.showCounts", state.showCounts);
  if ("trackMouse" in patch) safeSet("kt.trackMouse", state.trackMouse);
  if ("autoCheckUpdate" in patch) safeSet("kt.autoCheckUpdate", state.autoCheckUpdate);
  applyAppearance();
  if ("keyStyle" in patch) buildBoard();
  if ("trackMouse" in patch) sizeBoard();
  if ("lang" in patch) { renderMenu(); buildCalendar(); syncOsdUI(); }
  paintAll();
  if (hasTauri()) {
    invoke("set_preferences", {
      lang: "lang" in patch ? state.lang : null,
      font: "font" in patch ? state.font : null,
      theme: "theme" in patch ? state.theme : null,
      palette: "palette" in patch ? state.palette : null,
      customColor: "customColor" in patch ? state.customColor : null,
      radius: "radius" in patch ? state.radius : null,
      sensitivity: "sensitivity" in patch ? state.sensitivity : null,
      keyStyle: "keyStyle" in patch ? state.keyStyle : null,
      showCounts: "showCounts" in patch ? state.showCounts : null,
      trackMouse: "trackMouse" in patch ? state.trackMouse : null,
      autoCheckUpdate: "autoCheckUpdate" in patch ? state.autoCheckUpdate : null,
    }).catch(() => {});
  }
}

$("langSelect").onchange = e => savePrefs({ lang: e.target.value });
$("fontSelect").onchange = e => savePrefs({ font: e.target.value });
$("openFontsBtn").onclick = () => { if (hasTauri()) invoke("open_fonts_folder").catch(() => {}); };
$("reloadFontsBtn").onclick = () => refreshCustomFonts();
const STUDIO_URL = "https://openqgis.github.io/Keytrace/presets.html";
const MOUSE_STUDIO_URL = "https://openqgis.github.io/Keytrace/presets.html?type=mouse";
const openUrlExternal = url => {
  if (hasTauri()) invoke("open_release_page", { url }).catch(() => {});
  else window.open(url, "_blank", "noopener");
};
const openStudio = () => openUrlExternal(STUDIO_URL);
const openMouseStudio = () => openUrlExternal(MOUSE_STUDIO_URL);
$("openStudioBtn").onclick = openStudio;
if ($("openMouseStudioBtn")) $("openMouseStudioBtn").onclick = openMouseStudio;
$("impStudioBtn").onclick = () => (impMode === "mouse" ? openMouseStudio() : openStudio());
$("openLayoutsBtn").onclick = () => { if (hasTauri()) invoke("open_layouts_folder").catch(() => {}); };
$("reloadLayoutsBtn").onclick = () => refreshCustomLayouts();
if ($("openMiceBtn")) $("openMiceBtn").onclick = () => { if (hasTauri()) invoke("open_mice_folder").catch(() => {}); };
if ($("reloadMiceBtn")) $("reloadMiceBtn").onclick = () => refreshCustomMice();

function syncPrivacyUI() {
  const mode = state.privacy || "off";
  document.body.classList.toggle("privacy-half", mode === "half");
  document.body.classList.toggle("privacy-full", mode === "full");
  const btn = $("privacyBtn");
  if (btn) {
    btn.dataset.privacy = mode;
    btn.classList.toggle("priv-half", mode === "half");
    btn.classList.toggle("priv-full", mode === "full");
    btn.title = mode === "half"
      ? "半隐私模式：数字区频次均摊并隐藏角标（点击切换为全隐私）"
      : mode === "full"
        ? "全隐私模式：隐藏数字区热力与全部统计数字（点击关闭）"
        : "隐私模式已关闭（点击切换为半隐私：数字区均摊热力）";
  }
  if ($("countsBtn")) {
    $("countsBtn").title = mode === "full"
      ? "全隐私模式下已隐藏所有数字（退出全隐私后自动恢复）"
      : "在键帽和鼠标上直接显示具体次数";
  }
}
if ($("privacyBtn")) {
  $("privacyBtn").onclick = () => {
    const order = ["off", "half", "full"];
    state.privacy = order[(order.indexOf(state.privacy) + 1) % order.length];
    safeSet("kt.privacy", state.privacy);
    if (isPrivacyActive() && state.key && isDigitVk(VK[state.key])) {
      state.key = null;
    }
    syncPrivacyUI();
    hideTip();
    state._skipOverviewAnim = true;
    paintAll();
    renderSettingsPreview();
    state._skipOverviewAnim = false;
  };
}

$("countsBtn").onclick = () => savePrefs({ showCounts: !state.showCounts });
$("setCountsSwitch").onclick = () => savePrefs({ showCounts: !state.showCounts });
$("trackMouseSwitch").onclick = () => savePrefs({ trackMouse: !state.trackMouse });
$("autoUpdateSwitch").onclick = () => savePrefs({ autoCheckUpdate: !state.autoCheckUpdate });
if ($("betaUpdateSwitch")) {
  $("betaUpdateSwitch").onclick = () => {
    state.includeBetaUpdate = !state.includeBetaUpdate;
    safeSet("kt.betaUpdate", state.includeBetaUpdate ? "1" : "0");
    $("betaUpdateSwitch").classList.toggle("on", state.includeBetaUpdate);
  };
}
$("themeSeg").onclick = e => { const b = e.target.closest("button"); if (b) savePrefs({ theme: b.dataset.val }); };
$("paletteGroup").onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.pal) savePrefs({ palette: b.dataset.pal }); };
$("customColorInput").oninput = e => savePrefs({ palette: "custom", customColor: e.target.value });
const quickPal = $("quickPal");
$("quickPalBtn").onclick = e => { e.stopPropagation(); picker.classList.remove("open"); if (mousePicker) mousePicker.classList.remove("open"); quickPal.classList.toggle("open"); };
$("quickPalMenu").onclick = e => e.stopPropagation();
$("quickPalGroup").onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.pal) savePrefs({ palette: b.dataset.pal }); };
$("quickCustomColor").oninput = e => savePrefs({ palette: "custom", customColor: e.target.value });
$("quickThemeSeg").onclick = e => { const b = e.target.closest("button"); if (b) savePrefs({ theme: b.dataset.val }); };
$("radiusSeg").onclick = e => { const b = e.target.closest("button"); if (b) savePrefs({ radius: b.dataset.val }); };
$("sensSeg").onclick = e => { const b = e.target.closest("button"); if (b) savePrefs({ sensitivity: b.dataset.val }); };
$("keyStyleSeg").onclick = e => { const b = e.target.closest("button"); if (b) savePrefs({ keyStyle: b.dataset.val }); };
$("permBtn").onclick = () => { if (hasTauri()) invoke("open_mac_permission_settings").catch(() => {}); };
$("mouseBody").addEventListener("click", e => {
  if (!e.target.closest("#mousePalmHit")) return;
  const isSolo = state.trackMouse && state.heatView === "mouse";
  const curPct = state.mouseValMode ? state.mouseValMode === "pct" : isSolo;
  state.mouseValMode = curPct ? "count" : "pct";
  paintBoard();
});
$("autostartSwitch").onclick = () => {
  if (!hasTauri()) return;
  invoke("set_autostart", { enabled: !state.autostart }).then(on => {
    state.autostart = !!on;
    $("autostartSwitch").classList.toggle("on", state.autostart);
  }).catch(() => {});
};
$("openDirBtn").onclick = () => { if (hasTauri()) invoke("open_data_folder").catch(() => {}); };
$("openStyleBtn").onclick = () => { if (hasTauri()) invoke("open_style_folder").catch(() => {}); };

/* ---------- updater ---------- */
const formatMB = bytes => (bytes / (1024 * 1024)).toFixed(1) + " MB";
function renderUpdateUI() {
  const u = state.update;
  $("appVersionText").textContent = state.appVersion;
  const statusEl = $("updateStatus");
  const actionBtn = $("updateActionBtn");
  const manualBtn = $("updateManualBtn");
  const backupBtn = $("updateBackupBtn");
  const bar = $("updateBar");
  const fill = $("updateBarFill");

  statusEl.className = "update-status";
  actionBtn.className = "btn";
  manualBtn.className = "btn";
  if (backupBtn) backupBtn.classList.toggle("hide", u.phase !== "available");
  actionBtn.disabled = false;
  bar.classList.add("hide");
  $("settingsTabBtn").classList.toggle("has-dot", u.phase === "available");

  if (u.phase === "checking") {
    statusEl.textContent = "正在检查 GitHub 新版本...";
    actionBtn.textContent = "检查中...";
    actionBtn.disabled = true;
  } else if (u.phase === "uptodate") {
    statusEl.textContent = "当前已是最新版本";
    actionBtn.textContent = "检查更新";
  } else if (u.phase === "available") {
    statusEl.textContent = `发现新版本 v${String(u.latestVersion || "").replace(/^v/, "")}`;
    statusEl.classList.add("ok");
    manualBtn.textContent = "下载新版";
    manualBtn.classList.add("primary");
    actionBtn.textContent = "重新检查";
  } else if (u.phase === "error") {
    statusEl.textContent = u.error || "检查失败，可点击左侧按钮前往 GitHub 下载";
    statusEl.classList.add("err");
    statusEl.title = u.error || "";
    manualBtn.textContent = "前往下载";
    manualBtn.classList.add("primary");
    actionBtn.textContent = "重试检查";
  } else {
    statusEl.textContent = "点击检查 GitHub 新版本，或直接跳转下载";
    manualBtn.textContent = "前往下载";
    actionBtn.textContent = "检查更新";
  }
}

async function checkForUpdate(silent = false) {
  if (!hasTauri()) {
    if (!silent) {
      state.update.phase = "error";
      state.update.error = "预览模式无法联网检查，请点击「前往下载」";
      renderUpdateUI();
    }
    return;
  }
  if (state.update.phase === "checking" || state.update.phase === "downloading" || state.update.phase === "installing") return;
  if (!silent) {
    state.update.phase = "checking";
    state.update.error = "";
    renderUpdateUI();
  }
  try {
    const res = await invoke("check_update", { includeBeta: !!state.includeBetaUpdate });
    if (res.current_version) state.appVersion = res.current_version;
    if (res.release_url) state.update.releaseUrl = res.release_url;
    state.update.downloadUrl = res.download_url || null;
    if (res.available) {
      state.update.phase = "available";
      state.update.latestVersion = res.version;
    } else if (!silent) {
      state.update.phase = "uptodate";
    }
  } catch (e) {
    if (!silent) {
      state.update.phase = "error";
      const msg = String(e || "");
      state.update.error = msg.length > 48 ? "连接 GitHub 失败，可点击「前往下载」" : `更新检查失败：${msg}`;
    }
  }
  renderUpdateUI();
}

async function startInAppUpdate() {
  if (!hasTauri()) return;
  state.update.phase = "downloading";
  state.update.percent = 0;
  state.update.downloaded = 0;
  state.update.error = "";
  renderUpdateUI();
  try {
    await invoke("download_and_install_update");
  } catch (e) {
    state.update.phase = "error";
    const msg = String(e || "");
    state.update.error = msg.length > 48 ? "下载或安装失败，请点击「前往下载」手动安装" : `更新失败：${msg}`;
    renderUpdateUI();
  }
}

function openManualDownload() {
  const url =
    (state.update.phase === "available" && state.update.downloadUrl) ||
    state.update.releaseUrl ||
    "https://github.com/OpenQGIS/Keytrace/releases/latest";
  if (hasTauri()) {
    invoke("open_release_page", { url }).catch(() => {});
  } else {
    window.open(url, "_blank", "noopener");
  }
}

async function exportBackupJson(triggerBtn) {
  let blob, filename;
  if (hasTauri()) {
    try {
      const bytes = await invoke("export_backup_zip");
      blob = new Blob([new Uint8Array(bytes)], { type: "application/zip" });
      filename = `keytrace-backup-${state.today}.zip`;
    } catch (_) {}
  }
  if (!blob) {
    const payload = { version: 2, days: state.days };
    if (state.deviceId) payload.device_id = state.deviceId;
    if (state.deviceName) payload.device_name = state.deviceName;
    blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    filename = `keytrace-backup-${state.today}.json`;
  }
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (triggerBtn) {
    const old = triggerBtn.textContent;
    triggerBtn.textContent = "已备份";
    setTimeout(() => { triggerBtn.textContent = old; }, 1600);
  }
}

$("updateActionBtn").onclick = () => checkForUpdate(false);
$("updateManualBtn").onclick = openManualDownload;
if ($("updateBackupBtn")) $("updateBackupBtn").onclick = () => exportBackupJson($("updateBackupBtn"));
$("exportBtn").onclick = () => exportBackupJson($("exportBtn"));
if ($("mergeDataBtn") && $("mergeDataInput")) {
  const showMergeMsg = (text, isErr) => {
    const el = $("mergeDataMsg");
    if (!el) return;
    el.textContent = text;
    el.style.color = isErr ? "#dc2626" : "var(--accent-deep)";
    el.style.display = "block";
  };
  const finishTauriMerge = async res => {
    const data = await invoke("get_snapshot");
    state.days = data.days || {};
    buildCalendar();
    state._skipOverviewAnim = true;
    paintAll();
    state._skipOverviewAnim = false;
    const trackTxt = res.merged_track_days ? `，轨迹 ${res.merged_track_days} 天` : "";
    showMergeMsg(`合并成功：新增 ${res.added_days} 天，累加 ${res.merged_days} 天（+${fmt(res.added_keys)} 键 / +${fmt(res.added_mouse)} 鼠标${trackTxt}）`, false);
  };
  $("mergeDataBtn").onclick = () => $("mergeDataInput").click();
  $("mergeDataInput").onchange = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.name.toLowerCase().endsWith(".zip")) {
      try {
        if (!hasTauri()) throw new Error("预览模式不支持解析 .zip，请在桌面端导入");
        const buf = await f.arrayBuffer();
        const res = await invoke("merge_backup_zip", { bytes: Array.from(new Uint8Array(buf)) });
        await finishTauriMerge(res);
      } catch (err) {
        showMergeMsg(`合并失败：${err?.message || err}`, true);
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const content = String(reader.result || "");
      try {
        if (hasTauri()) {
          const res = await invoke("merge_stats_json", { content });
          await finishTauriMerge(res);
        } else {
          const parsed = JSON.parse(content);
          const days = parsed && parsed.days;
          if (!days || typeof days !== "object" || !Object.keys(days).length) {
            throw new Error("文件中未找到有效的统计数据（days 为空）");
          }
          let addedDays = 0, mergedDays = 0, addedKeys = 0, addedMouse = 0;
          for (const [day, b] of Object.entries(days)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !b || typeof b !== "object") continue;
            const kt = Number(b.total || 0), mt = Number(b.mouse_total || 0);
            addedKeys += kt; addedMouse += mt;
            if (!state.days[day]) {
              state.days[day] = {
                total: kt,
                mouse_total: mt,
                hours: Array.isArray(b.hours) && b.hours.length === 24 ? b.hours.map(Number) : new Array(24).fill(0),
                keys: { ...(b.keys || {}) },
                mouse: { ...(b.mouse || {}) },
              };
              addedDays++;
            } else {
              const ex = state.days[day];
              ex.total = (ex.total || 0) + kt;
              ex.mouse_total = (ex.mouse_total || 0) + mt;
              if (!Array.isArray(ex.hours) || ex.hours.length !== 24) ex.hours = new Array(24).fill(0);
              if (Array.isArray(b.hours)) {
                for (let h = 0; h < 24; h++) ex.hours[h] = (ex.hours[h] || 0) + Number(b.hours[h] || 0);
              }
              ex.keys = ex.keys || {};
              for (const [k, v] of Object.entries(b.keys || {})) ex.keys[k] = (ex.keys[k] || 0) + Number(v || 0);
              ex.mouse = ex.mouse || {};
              for (const [m, v] of Object.entries(b.mouse || {})) ex.mouse[m] = (ex.mouse[m] || 0) + Number(v || 0);
              mergedDays++;
            }
          }
          buildCalendar();
          state._skipOverviewAnim = true;
          paintAll();
          state._skipOverviewAnim = false;
          showMergeMsg(`合并成功（预览模式）：新增 ${addedDays} 天，累加 ${mergedDays} 天（+${fmt(addedKeys)} 键 / +${fmt(addedMouse)} 鼠标）`, false);
        }
      } catch (err) {
        showMergeMsg(`合并失败：${err?.message || err}`, true);
      }
    };
    reader.readAsText(f);
  };
  if ($("mergeDirBtn") && $("mergeDirInput")) {
    $("mergeDirBtn").onclick = () => $("mergeDirInput").click();
    $("mergeDirInput").onchange = async e => {
      const files = Array.from(e.target.files || []);
      e.target.value = "";
      if (!files.length) return;
      try {
        if (!hasTauri()) throw new Error("预览模式不支持目录合并，请在桌面端使用");
        let statsJson = null;
        const trackJsons = [];
        for (const f of files) {
          const rel = (f.webkitRelativePath || f.name).replace(/\\/g, "/");
          if (!rel.toLowerCase().endsWith(".json")) continue;
          if (rel.endsWith("/stats.json") || rel === "stats.json") {
            statsJson = await f.text();
          } else if (rel.includes("/tracks/") || rel.startsWith("tracks/")) {
            trackJsons.push(await f.text());
          }
        }
        const res = await invoke("merge_backup_bundle", { statsJson, trackJsons });
        await finishTauriMerge(res);
      } catch (err) {
        showMergeMsg(`目录合并失败：${err?.message || err}`, true);
      }
    };
  }
}

/* ---------- layout picker & mouse picker & import modal ---------- */
const BUILTIN_MOUSE = {
  id: "default",
  name: "5键人体工学鼠",
  viewBox: $("mouseBody") ? ($("mouseBody").getAttribute("viewBox") || "0 0 112 168") : "0 0 112 168",
  svg: $("mouseBody") ? $("mouseBody").innerHTML : ""
};
const BUILTIN_BASIC_MOUSE = {
  id: "basic-3",
  name: "3键通用鼠",
  viewBox: "0 0 112 168",
  svg: BUILTIN_MOUSE.svg
    .replace(/<path class="mshell"[^>]*\/?>/i, `<path class="mshell" d="M22,48 C22,20 38,10 58,10 C78,10 94,20 94,48 L96,112 C96,144 79,158 58,158 C37,158 20,144 20,112 Z"/>`)
    .replace(/<rect[^>]*data-mvk="1005"[^>]*\/?>/gi, "")
    .replace(/<rect[^>]*data-mvk="1004"[^>]*\/?>/gi, "")
};
const MOUSE_LAYOUTS = { default: BUILTIN_MOUSE, "basic-3": BUILTIN_BASIC_MOUSE };
const MOUSE_ORDER = ["default", "basic-3"];

function sanitizeMouseSvgFragment(raw) {
  return String(raw || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
    .replace(/<sodipodi:namedview[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, "")
    .replace(/<defs[\s\S]*?(?:\/>|<\/defs>)/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}
const MOUSE_ID_MAP = {
  left: [1001, "mpart"], lmb: [1001, "mpart"], "btn-left": [1001, "mpart"], button0: [1001, "mpart"],
  right: [1002, "mpart"], rmb: [1002, "mpart"], "btn-right": [1002, "mpart"], button1: [1002, "mpart"],
  middle: [1003, "mwheel-ind"], mmb: [1003, "mwheel-ind"], "wheel-click": [1003, "mwheel-ind"], button2: [1003, "mwheel-ind"],
  back: [1004, "mpart"], "side-back": [1004, "mpart"], x1: [1004, "mpart"], button3: [1004, "mpart"],
  forward: [1005, "mpart"], "side-forward": [1005, "mpart"], x2: [1005, "mpart"], button4: [1005, "mpart"],
  "wheel-up": [1006, "mwheel-ind"], "scroll-up": [1006, "mwheel-ind"], up: [1006, "mwheel-ind"],
  "wheel-down": [1007, "mwheel-ind"], "scroll-down": [1007, "mwheel-ind"], down: [1007, "mwheel-ind"],
  "wheel-left": [1008, "mwheel-ind"], "tilt-left": [1008, "mwheel-ind"],
  "wheel-right": [1009, "mwheel-ind"], "tilt-right": [1009, "mwheel-ind"],
  trackball: [1010, "mpart"], ball: [1010, "mpart"]
};
function autoBindMouseSvg(svgRoot) {
  if (!svgRoot) return;
  svgRoot.querySelectorAll("path,rect,circle,ellipse,polygon").forEach(el => {
    if (el.id === "mousePalmHit" || el.hasAttribute("data-mvk")) return;
    const rawName = (el.getAttribute("inkscape:label") || el.id || "").trim().toLowerCase().replace(/^#/, "");
    if (!rawName) return;
    const base = rawName.replace(/[-_]\d+$/, "");
    const hit = MOUSE_ID_MAP[rawName] || MOUSE_ID_MAP[base];
    const stripPaint = () => {
      el.removeAttribute("fill"); el.removeAttribute("stroke");
      el.style.removeProperty("fill"); el.style.removeProperty("stroke"); el.style.removeProperty("stroke-width");
    };
    if (hit) {
      el.setAttribute("data-mvk", String(hit[0]));
      el.classList.remove("mshell", "mpart", "mwheel-ind");
      el.classList.add(hit[1]);
      stripPaint();
      return;
    }
    const vkM = rawName.match(/^vk[-_](\d+)$/);
    if (vkM) {
      el.setAttribute("data-mvk", vkM[1]);
      el.classList.remove("mshell", "mwheel-ind");
      el.classList.add("mpart");
      stripPaint();
      return;
    }
    if (/^(grip|rubber|side-grip)/.test(base)) {
      el.classList.add("mgrip");
      stripPaint();
    } else if (/^(middleside|wheel-side)/.test(base)) {
      stripPaint();
      el.setAttribute("fill", "var(--card)");
      el.setAttribute("stroke", "none");
      el.style.pointerEvents = "none";
    } else if (/^(line|crease|divider)/.test(base) || (el.getAttribute("fill") === "none" || /fill\s*:\s*none/i.test(el.getAttribute("style") || ""))) {
      el.setAttribute("fill", "none");
      el.style.pointerEvents = "none";
    } else if (/^(shell|body|palm|trim|base|mousebg|mousefirst)/.test(base)) {
      el.classList.add("mshell");
      stripPaint();
    } else if (/^(dpi|mode|dummy|deco-btn|function|hwheel)/.test(base)) {
      el.classList.add("mpart");
      stripPaint();
    } else if (/^(arrow|icon)/.test(base)) {
      stripPaint();
      el.setAttribute("fill", "var(--muted)");
      el.style.pointerEvents = "none";
    } else if (/^(highlight|shine|gloss|led)/.test(base)) {
      el.style.pointerEvents = "none";
    }
  });
}
function applyMouseLayout(id) {
  const def = MOUSE_LAYOUTS[id] || MOUSE_LAYOUTS.default;
  state.mouseLayout = def.id;
  const svg = $("mouseBody");
  if (svg) {
    svg.setAttribute("viewBox", def.viewBox || "0 0 112 168");
    svg.innerHTML = def.svg;
    autoBindMouseSvg(svg);
  }
  renderMouseMenu();
  paintBoard();
  animateBoardIn($("mouseBody"));
  renderSettingsPreview();
}
function renderMouseMenu() {
  if ($("mouseMenu")) {
    $("mouseMenu").innerHTML = MOUSE_ORDER.map(id => {
      const m = MOUSE_LAYOUTS[id];
      const nm = m ? m.name : id;
      return `<button data-id="${id}" class="${id === state.mouseLayout ? "on" : ""}">${nm}</button>`;
    }).join("")
      + `<button data-action="import-mouse" style="justify-content:center;border-top:1px solid var(--border);margin-top:3px;padding-top:7px;color:var(--accent-deep)">+ ${t("btn_import_layout")}</button>`;
  }
  if ($("mouseLayoutName")) {
    const cur = MOUSE_LAYOUTS[state.mouseLayout] || MOUSE_LAYOUTS.default;
    $("mouseLayoutName").textContent = cur ? cur.name : "人体工学鼠";
  }
  if ($("setMouseSel")) {
    $("setMouseSel").innerHTML = MOUSE_ORDER.map(id => {
      const m = MOUSE_LAYOUTS[id];
      const nm = m ? m.name : id;
      return `<option value="${id}">${nm}</option>`;
    }).join("");
    $("setMouseSel").value = state.mouseLayout;
  }
}
async function refreshCustomMice() {
  for (const id of state.customMouseIds) {
    delete MOUSE_LAYOUTS[id];
    const idx = MOUSE_ORDER.indexOf(id);
    if (idx >= 0) MOUSE_ORDER.splice(idx, 1);
  }
  state.customMouseIds = [];
  if (hasTauri()) {
    try {
      const items = await invoke("list_custom_mice");
      for (const [stem, content] of (items || [])) {
        const trimmed = String(content || "").trim();
        if (!trimmed) continue;
        let id = stem, name = stem, viewBox = "0 0 112 168", svg = "";
        if (trimmed.startsWith("{")) {
          try {
            const obj = JSON.parse(trimmed);
            if (!obj || typeof obj.svg !== "string") continue;
            id = String(obj.id || stem).trim() || stem;
            name = String(obj.name || id).trim();
            viewBox = String(obj.viewBox || "0 0 112 168");
            svg = sanitizeMouseSvgFragment(obj.svg);
          } catch { continue; }
        } else if (/<svg[\s>]/i.test(trimmed)) {
          const vbM = trimmed.match(/viewBox\s*=\s*["']([^"']+)["']/i);
          if (vbM) viewBox = vbM[1];
          const innerM = trimmed.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
          svg = sanitizeMouseSvgFragment(innerM ? innerM[1] : trimmed);
        } else {
          continue;
        }
        if (id === "ergo-default" || id === "basic-3") continue;
        MOUSE_LAYOUTS[id] = { id, name, viewBox, svg };
        if (!MOUSE_ORDER.includes(id)) MOUSE_ORDER.push(id);
        state.customMouseIds.push(id);
      }
    } catch {}
  }
  if (!MOUSE_LAYOUTS[state.mouseLayout]) state.mouseLayout = "default";
  applyMouseLayout(state.mouseLayout);
}

const picker = $("picker");
const mousePicker = $("mousePicker");
$("pickerBtn").onclick = e => { e.stopPropagation(); quickPal.classList.remove("open"); if (mousePicker) mousePicker.classList.remove("open"); picker.classList.toggle("open"); };
if ($("mousePickerBtn")) {
  $("mousePickerBtn").onclick = e => { e.stopPropagation(); picker.classList.remove("open"); quickPal.classList.remove("open"); mousePicker.classList.toggle("open"); };
}
if ($("mouseMenu")) {
  $("mouseMenu").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.action === "import-mouse") { mousePicker.classList.remove("open"); openImportModal("mouse"); return; }
    const id = b.dataset.id;
    mousePicker.classList.remove("open");
    safeSet("kt.mouseLayout", id);
    if (hasTauri()) invoke("set_mouse_layout", { layout: id }).catch(() => {});
    applyMouseLayout(id);
  };
}
if ($("setMouseSel")) {
  $("setMouseSel").onchange = e => {
    const id = e.target.value;
    safeSet("kt.mouseLayout", id);
    if (hasTauri()) invoke("set_mouse_layout", { layout: id }).catch(() => {});
    applyMouseLayout(id);
  };
}
document.addEventListener("click", () => { picker.classList.remove("open"); if (mousePicker) mousePicker.classList.remove("open"); quickPal.classList.remove("open"); });
function renderMenu() {
  $("menu").innerHTML = ORDER.map(id => `<button data-id="${id}" class="${id === state.layout ? "on" : ""}">${layoutTitle(id)}</button>`).join("")
    + `<button data-action="import" style="grid-column:1/-1;justify-content:center;border-top:1px solid var(--border);margin-top:3px;padding-top:7px;color:var(--accent-deep)">+ ${t("btn_import_layout")}</button>`;
  $("layoutName").textContent = layoutTitle(state.layout);
  if ($("setLayoutSel")) {
    $("setLayoutSel").innerHTML = ORDER.map(id => `<option value="${id}">${layoutTitle(id)}</option>`).join("");
    $("setLayoutSel").value = state.layout;
  }
}
function selectKbLayout(id) {
  if (!id || !LAYOUTS[id]) return;
  state.layout = id; safeSet("kt.layout", state.layout);
  if (hasTauri()) invoke("set_layout", { layout: state.layout }).catch(() => {});
  if (state.key && !parseLayout(LAYOUTS[state.layout]).keys.some(k => k.id === state.key)) state.key = null;
  renderMenu(); buildBoard(); paintHeat(); renderSettingsPreview();
}
if ($("setLayoutSel")) $("setLayoutSel").onchange = e => selectKbLayout(e.target.value);
$("menu").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.action === "import") { picker.classList.remove("open"); openImportModal(); return; }
  picker.classList.remove("open");
  selectKbLayout(b.dataset.id);
};

let impMode = "kb";
let impNameManual = false;
function autoFillImportName() {
  if (impNameManual && $("impName").value.trim()) return;
  const raw = $("impJson").value.trim();
  if (!raw) return;
  if (impMode === "mouse") {
    if (raw.startsWith("{")) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.name === "string" && parsed.name.trim()) $("impName").value = parsed.name.trim();
        $("impErr").textContent = "";
      } catch {}
    } else if (raw.startsWith("<svg")) {
      if (!$("impName").value.trim()) $("impName").value = "自定义鼠标";
      $("impErr").textContent = "";
    }
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    const metaName = Array.isArray(parsed) && parsed[0] && !Array.isArray(parsed[0]) && parsed[0].name ? String(parsed[0].name).trim() : "";
    const jsonName = (!Array.isArray(parsed) && parsed && typeof parsed.name === "string" ? parsed.name.trim() : "") || metaName;
    if (jsonName) {
      $("impName").value = jsonName;
    } else {
      const test = parseLayout(parsed);
      if (test.keys.length && !$("impName").value.trim()) $("impName").value = `自定义 ${test.keys.length} 键`;
    }
    $("impErr").textContent = "";
  } catch {}
}
function openImportModal(mode = "kb") {
  impMode = mode === "mouse" ? "mouse" : "kb";
  impNameManual = false;
  $("impErr").textContent = "";
  $("impName").value = "";
  $("impJson").value = "";
  const titleEl = $("importModal") && $("importModal").querySelector(".modal-title");
  const hintEl = $("importModal") && $("importModal").querySelector(".fdesc");
  if (titleEl) titleEl.textContent = impMode === "mouse" ? "导入自定义鼠标配列（支持 Keytrace 鼠标 JSON / SVG）" : t("imp_title");
  if (hintEl) hintEl.textContent = impMode === "mouse" ? "直接粘贴鼠标配列 JSON 或 SVG 代码，或选择本地 .json / .svg 文件" : t("imp_hint");
  $("importModal").classList.add("show");
  setTimeout(() => $("impJson").focus(), 30);
}
function closeImportModal() { $("importModal").classList.remove("show"); }
$("importLayoutBtn").onclick = () => openImportModal("kb");
if ($("importMouseBtn")) $("importMouseBtn").onclick = () => openImportModal("mouse");
$("impCloseBtn").onclick = closeImportModal;
$("impCancelBtn").onclick = closeImportModal;
$("importModal").onclick = e => { if (e.target === $("importModal")) closeImportModal(); };
$("impName").oninput = () => { impNameManual = !!$("impName").value.trim(); };
$("impJson").oninput = autoFillImportName;
$("impPickFileBtn").onclick = () => $("impFileInput").click();
$("impFileInput").onchange = e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  if (!$("impName").value.trim()) $("impName").value = f.name.replace(/\.(json|svg)$/i, "");
  const reader = new FileReader();
  reader.onload = () => { $("impJson").value = String(reader.result || ""); $("impErr").textContent = ""; autoFillImportName(); };
  reader.readAsText(f);
  e.target.value = "";
};
$("impSaveBtn").onclick = async () => {
  const rawText = $("impJson").value.trim();
  if (!rawText) { $("impErr").textContent = impMode === "mouse" ? "请先粘贴鼠标 JSON / SVG 内容或选择文件" : "请先粘贴 JSON 内容或选择 .json 文件"; return; }
  if (impMode === "mouse") {
    let viewBox = "0 0 112 168", svg = "", baseId = "", baseName = "";
    if (rawText.startsWith("{")) {
      let parsed;
      try { parsed = JSON.parse(rawText); } catch (err) { $("impErr").textContent = "JSON 格式无效：" + err.message; return; }
      if (!parsed || typeof parsed.svg !== "string" || !parsed.svg.trim()) {
        $("impErr").textContent = "未识别到有效的鼠标 SVG 字段（需要包含 svg 字符串）"; return;
      }
      baseId = String(parsed.id || "").trim();
      baseName = String(parsed.name || "").trim();
      viewBox = String(parsed.viewBox || "0 0 112 168");
      svg = sanitizeMouseSvgFragment(parsed.svg);
    } else if (/<svg[\s>]/i.test(rawText)) {
      const vbM = rawText.match(/viewBox\s*=\s*["']([^"']+)["']/i);
      if (vbM) viewBox = vbM[1];
      const innerM = rawText.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
      svg = sanitizeMouseSvgFragment(innerM ? innerM[1] : rawText);
    } else {
      $("impErr").textContent = "请粘贴有效的 Keytrace 鼠标 JSON 或 <svg>...</svg> 代码"; return;
    }
    const displayName = $("impName").value.trim() || baseName || "自定义鼠标";
    const slug = (baseId || displayName).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "") || ("mouse-" + Date.now().toString(36));
    const payload = { id: slug, name: displayName, viewBox, svg };
    if (hasTauri()) {
      try {
        const savedId = await invoke("save_custom_mouse", { id: payload.id, content: JSON.stringify(payload, null, 2) });
        payload.id = savedId;
        await refreshCustomMice();
        safeSet("kt.mouseLayout", savedId);
        invoke("set_mouse_layout", { layout: savedId }).catch(() => {});
        applyMouseLayout(savedId);
        closeImportModal();
      } catch (err) {
        $("impErr").textContent = "保存失败：" + String(err);
      }
    } else {
      MOUSE_LAYOUTS[payload.id] = payload;
      if (!MOUSE_ORDER.includes(payload.id)) MOUSE_ORDER.push(payload.id);
      if (!state.customMouseIds.includes(payload.id)) state.customMouseIds.push(payload.id);
      safeSet("kt.mouseLayout", payload.id);
      applyMouseLayout(payload.id);
      closeImportModal();
    }
    return;
  }
  let parsed;
  try { parsed = JSON.parse(rawText); } catch (err) { $("impErr").textContent = "JSON 格式无效：" + err.message; return; }
  const test = parseLayout(parsed);
  if (!test.keys.length) { $("impErr").textContent = "未识别到有效按键（支持 Keytrace rows/keys 或 KLE JSON）"; return; }

  const metaName = Array.isArray(parsed) && parsed[0] && !Array.isArray(parsed[0]) && parsed[0].name ? parsed[0].name : "";
  const displayName = $("impName").value.trim() || (!Array.isArray(parsed) && parsed.name) || metaName || ("Custom " + test.keys.length);
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || ("custom-" + Date.now().toString(36));
  const payload = Array.isArray(parsed)
    ? { id: slug, name: displayName, kle: parsed }
    : { ...parsed, id: parsed.id || slug, name: displayName };

  if (hasTauri()) {
    try {
      const savedId = await invoke("save_custom_layout", { id: payload.id, content: JSON.stringify(payload, null, 2) });
      payload.id = savedId;
      await refreshCustomLayouts();
      state.layout = savedId;
      safeSet("kt.layout", state.layout);
      invoke("set_layout", { layout: state.layout }).catch(() => {});
      renderMenu(); buildBoard(); paintHeat();
      closeImportModal();
    } catch (err) {
      $("impErr").textContent = "保存失败：" + String(err);
    }
  } else {
    LAYOUTS[payload.id] = payload;
    if (!ORDER.includes(payload.id)) ORDER.push(payload.id);
    if (!state.customLayoutIds.includes(payload.id)) state.customLayoutIds.push(payload.id);
    state.layout = payload.id;
    renderMenu(); buildBoard(); paintHeat();
    closeImportModal();
  }
};
$("heatRangeSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.heatRange = b.dataset.range; safeSet("kt.heatRange", state.heatRange);
  state.selectedDay = null;
  document.querySelectorAll("#heatRangeSeg button").forEach(x => x.classList.toggle("on", x.dataset.range === state.heatRange));
  paintHeat();
};
$("heatViewSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.heatView = b.dataset.val; safeSet("kt.heatView", state.heatView);
  applyAppearance();
  sizeBoard();
  paintHeat();
  if (state.heatView !== "mouse") animateBoardIn($("board"));
  if (state.heatView !== "kb") animateBoardIn($("mouseWrap"));
};

/* ---------- aggregate counts for heat tab ---------- */
function activeHeatBuckets() {
  if (state.heatRange === "day") {
    const d = state.selectedDay || state.today;
    return state.days[d] ? [[d, state.days[d]]] : [];
  }
  const entries = Object.entries(state.days);
  if (state.heatRange === "all") return entries;
  const daysBack = state.heatRange === "7d" ? 7 : state.heatRange === "30d" ? 30 : 365;
  const cut = parseIso(state.today);
  cut.setDate(cut.getDate() - (daysBack - 1));
  const cutIso = iso(cut);
  return entries.filter(([d]) => d >= cutIso && d <= state.today);
}
function aggregatedHeat() {
  const keys = {}, mouse = {};
  let kTotal = 0, mTotal = 0;
  for (const [, b] of activeHeatBuckets()) {
    kTotal += Number(b.total || 0);
    mTotal += Number(b.mouse_total || 0);
    for (const [k, v] of Object.entries(b.keys || {})) keys[k] = (keys[k] || 0) + Number(v || 0);
    for (const [k, v] of Object.entries(b.mouse || {})) mouse[k] = (mouse[k] || 0) + Number(v || 0);
  }
  return { keys, mouse, kTotal, mTotal };
}

/* ---------- keyboard & mouse board ---------- */
const boardAnimTimers = new WeakMap();
function animateBoardIn(el) {
  if (!el) return;
  const old = boardAnimTimers.get(el);
  if (old) clearTimeout(old);
  el.classList.remove("board-anim");
  void el.offsetWidth;
  el.classList.add("board-anim");
  boardAnimTimers.set(el, setTimeout(() => {
    el.classList.remove("board-anim");
    boardAnimTimers.delete(el);
  }, 600));
}
function buildBoard() {
  layout = parseLayout(LAYOUTS[state.layout]);
  const board = $("board"); board.innerHTML = ""; keyItems = [];
  board.style.setProperty("--w", layout.W); board.style.setProperty("--h", layout.H);
  animateBoardIn(board);
  const P = .05;
  layout.keys.forEach((k, idx) => {
    const el = document.createElement("button");
    const kind = k.kind || "key";
    const custom = typeof k.label === "string" ? k.label.trim() : "";
    const txt = label(k.id);
    const isWinSvg = kind === "key" && !custom && (k.id === "LWin" || k.id === "RWin") && effectiveKeyStyle() === "win";
    const isPowerSvg = kind === "key" && !custom && k.id === "Power";
    const macSvg = kind === "key" && !custom && effectiveKeyStyle() === "mac-sym" ? macKeySvg(k.id) : null;
    const customSvg = custom ? sanitizeCustomSvg(custom, 14) : null;
    const isWord = custom ? (!customSvg && custom.length > 1) : (!isWinSvg && !isPowerSvg && !macSvg && txt.length > 1);
    const isVertRoller = kind === "roller" && (k.dir === "v" || (k.dir !== "h" && k.h > k.w));
    const modCls = kind !== "key" ? ` mod-${kind}` + (isVertRoller ? " vertical" : "") : "";
    el.className = "key" + modCls + (hasBoundVk(k) ? "" : " fn") + (isWord && kind === "key" ? " word" : "");
    let bx = k.x + P, by = k.y + P, bw = k.w - 2 * P, bh = k.h - 2 * P;
    if (kind === "knob" || kind === "trackball") {
      const side = Math.min(bw, bh);
      bx += (bw - side) / 2;
      by += (bh - side) / 2;
      bw = side;
      bh = side;
    }
    const kd = Math.round(((Math.max(0, k.x) / Math.max(1, layout.W)) * 180) + ((Math.max(0, k.y) / Math.max(1, layout.H)) * 65));
    let css = `left:calc(var(--u)*${bx});top:calc(var(--u)*${by});width:calc(var(--u)*${bw});height:calc(var(--u)*${bh});--kd:${kd}ms`;
    if (kind === "roller") {
      const tang = typeof k.texAngle === "number" ? k.texAngle : (isVertRoller ? 90 : 0);
      css += `;--r-ang:${tang}deg`;
    }
    if (k.r) {
      const ox = (k.rx || 0) - (k.x + P);
      const oy = (k.ry || 0) - (k.y + P);
      css += `;transform-origin:calc(var(--u)*${ox}) calc(var(--u)*${oy});transform:rotate(${k.r}deg)`;
    }
    el.style.cssText = css;
    if (kind === "screen") {
      if (customSvg) {
        el.innerHTML = `<span>${customSvg}</span><span class="n"></span>`;
      } else if (custom) {
        el.innerHTML = `<span class="scr-val">${escHtmlKey(custom)}</span><span class="n"></span>`;
      } else {
        el.innerHTML = `<span class="scr-sub">TODAY</span><span class="scr-val" data-screen-live="1">0</span><span class="n"></span>`;
      }
    } else if (kind === "badge") {
      el.innerHTML = `<span>${custom ? (customSvg || escHtmlKey(custom)) : escHtmlKey(k.id)}</span><span class="n"></span>`;
    } else if (kind === "knob" || kind === "roller" || kind === "trackball") {
      const inner = custom ? (customSvg || escHtmlKey(custom)) : "";
      el.innerHTML = `<span>${inner}</span><span class="n"></span>`;
    } else {
      const inner = custom ? (customSvg || escHtmlKey(custom)) : isPowerSvg ? POWER_KEY_SVG : isWinSvg ? WIN_KEY_SVG : macSvg || escHtmlKey(txt);
      el.innerHTML = `<span>${inner}</span><span class="n"></span>`;
    }
    el.dataset.id = k.id;
    el.dataset.kind = kind;
    el.dataset.kidx = String(idx);
    keyItems.push({ el, k });
    board.appendChild(el);
  });
  board.classList.toggle("show-counts", state.showCounts);
  sizeBoard();
}
function sizeBoard() {
  if (!layout) return;
  const wrap = $("boardWrap");
  const availW = wrap.clientWidth, availH = wrap.clientHeight;
  if (!availW || !availH) return;
  const uW = availW / (layout.W + .42);
  const uH = availH / (layout.H + .42);
  const u = Math.max(20, Math.min(54, uW, uH));
  wrap.style.setProperty("--u", u.toFixed(2) + "px");
  const mb = $("mouseBody");
  if (mb) {
    if (state.heatView === "both") {
      const kbH = $("board")?.offsetHeight || (layout.H + 0.42) * u;
      const targetH = Math.max(96, Math.min(220, Math.round(kbH * 0.8)));
      mb.style.height = `${targetH}px`;
      mb.style.width = "auto";
      mb.style.maxHeight = "none";
    } else {
      mb.style.height = "";
      mb.style.width = "";
      mb.style.maxHeight = "";
    }
  }
}
$("board").addEventListener("click", e => {
  const el = e.target.closest(".key"); if (!el || el.classList.contains("fn")) return;
  const item = keyItems[Number(el.dataset.kidx)];
  if (item && isPrivacyActive() && isDigitKeyDef(item.k)) return;
  e.stopPropagation();
  state.key = state.key === el.dataset.id ? null : el.dataset.id;
  paintHeat();
});
$("board").addEventListener("mouseover", e => {
  const el = e.target.closest(".key"); if (!el) return;
  const item = keyItems[Number(el.dataset.kidx)]; if (!item) return;
  const { k } = item;
  const kind = k.kind || "key";
  const dispName = (typeof k.label === "string" && k.label.trim() && !k.label.trim().startsWith("<")) ? k.label.trim() : nameOf(k.id);
  if (kind === "screen") return showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="dim">装饰小屏模组</span>`);
  if (kind === "badge") return showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="dim">装饰铭牌模组</span>`);
  if (kind === "trackball" && !hasBoundVk(k)) return showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="dim">轨迹球模组</span>`);
  if (!hasBoundVk(k)) {
    const modDesc = kind === "knob" ? "旋钮未绑定按键码，可配置 vk / vks 参与统计" : kind === "roller" ? "滚轮未绑定按键码，可配置 vk / vks 参与统计" : "由键盘固件处理，系统无法统计";
    return showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="dim">${modDesc}</span>`);
  }
  if (isDigitKeyDef(k) && isPrivacyActive()) {
    const tipText = state.privacy === "half" ? "数字区已保护（频次均摊）" : "数字区已隐藏";
    return showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="dim">${tipText}</span>`);
  }
  const { keys } = aggregatedHeat();
  const c = keyHeatCount(k, keys);
  showTip(el, `<span class="cap">${escHtmlKey(dispName)}</span><span class="num">${isPrivacyFull() ? "•••" : `${fmt(c)} 次`}</span>`);
});
$("board").addEventListener("mouseleave", hideTip);
$("mouseBody").addEventListener("mouseover", e => {
  const el = e.target.closest("[data-mvk]"); if (!el) return;
  const mvk = el.dataset.mvk;
  const { mouse, mTotal } = aggregatedHeat();
  const c = mouse[mvk] || 0;
  const pct = mTotal ? Math.round(c / mTotal * 100) : 0;
  showTip(el, isPrivacyFull()
    ? `<span class="cap">${MOUSE_NAMES[mvk]}</span><span class="num">•••</span>`
    : `<span class="cap">${MOUSE_NAMES[mvk]}</span><span class="num">${fmt(c)} 次</span><span class="dim">${pct}%</span>`);
});
$("mouseBody").addEventListener("mouseleave", hideTip);
const tapTimers = new WeakMap();
function pulseEl(el) {
  if (!el) return;
  const old = tapTimers.get(el);
  if (old) clearTimeout(old);
  el.classList.add("tap-press");
  tapTimers.set(el, setTimeout(() => { el.classList.remove("tap-press"); tapTimers.delete(el); }, 120));
}
function pulseTap(vk, isMouse) {
  if (state.tab !== "heat") return;
  const numVk = Number(vk);
  if (!isMouse && isPrivacyActive() && isDigitVk(numVk)) return;
  if (isMouse) {
    document.querySelectorAll(`#mouseBody [data-mvk="${numVk}"]`).forEach(pulseEl);
    return;
  }
  for (const { el, k } of keyItems) {
    if (isDecorativeMod(k)) continue;
    if (k.vk === numVk || (Array.isArray(k.vks) && k.vks.includes(numVk))) pulseEl(el);
  }
}
document.addEventListener("keydown", e => {
  if (hasTauri() || state.tab !== "heat") return;
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const codeMap = {
    Escape: 27, Backquote: 192, Minus: 189, Equal: 187, BracketLeft: 219, BracketRight: 221, Backslash: 220,
    Semicolon: 186, Quote: 222, Comma: 188, Period: 190, Slash: 191, Tab: 9, CapsLock: 20, Enter: 13,
    Backspace: 8, ShiftLeft: 160, ShiftRight: 161, ControlLeft: 162, ControlRight: 163, AltLeft: 164, AltRight: 165,
    MetaLeft: 91, MetaRight: 92, Space: 32, ContextMenu: 93, Delete: 46, Insert: 45, Home: 36, End: 35,
    PageUp: 33, PageDown: 34, PrintScreen: 44, ScrollLock: 145, Pause: 19,
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
    NumLock: 144, NumpadDivide: 111, NumpadMultiply: 106, NumpadSubtract: 109, NumpadAdd: 107, NumpadEnter: 108, NumpadDecimal: 110
  };
  let vk = codeMap[e.code];
  if (!vk && /^Key([A-Z])$/.test(e.code)) vk = e.code.charCodeAt(3);
  if (!vk && /^Digit([0-9])$/.test(e.code)) vk = e.code.charCodeAt(5);
  if (!vk && /^F([1-9]|1[0-2])$/.test(e.code)) vk = 111 + Number(e.code.slice(1));
  if (!vk && /^Numpad([0-9])$/.test(e.code)) vk = 96 + Number(e.code.slice(6));
  if (vk) pulseTap(vk, false);
});

$("kbCard").addEventListener("click", e => { if (state.key && !e.target.closest(".key")) { state.key = null; paintHeat(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && state.key) { state.key = null; paintHeat(); } });

function paintBoard() {
  const { keys, mouse, kTotal, mTotal } = aggregatedHeat();
  const topDigitAvg = digitZoneAvg(keys, TOP_DIGIT_VKS);
  const numDigitAvg = digitZoneAvg(keys, NUM_DIGIT_VKS);
  let max = 0, top = null, bestNonDig = 0;
  for (const { k } of keyItems) {
    if (isDecorativeMod(k)) continue;
    const isDig = isDigitKeyDef(k);
    const c = displayKeyCount(k, keys, topDigitAvg, numDigitAvg);
    if (c > max) max = c;
    if (!(isDig && isPrivacyActive()) && c > bestNonDig) {
      bestNonDig = c;
      top = k;
    }
  }
  const floorBase = state.sensitivity === "low" ? 240 : state.sensitivity === "high" ? 30 : 100;
  const gamma = state.sensitivity === "low" ? 0.9 : state.sensitivity === "high" ? 0.55 : 0.75;
  const scale = Math.max(max, state.heatRange === "day" ? floorBase : floorBase * 3);
  for (const { el, k } of keyItems) {
    if (isDecorativeMod(k)) {
      const live = el.querySelector("[data-screen-live]");
      if (live) live.textContent = pshort(kTotal);
      el.classList.remove("has-c", "sel");
      continue;
    }
    const isDig = isDigitKeyDef(k);
    const c = displayKeyCount(k, keys, topDigitAvg, numDigitAvg);
    const t = c ? Math.pow(c / scale, gamma) : 0;
    const darkBg = state.palette === "lime" ? t > .78 : t > .56;
    el.style.setProperty("--c", c ? heat(t) : "var(--empty)");
    el.style.setProperty("--tc", !c ? "var(--muted)" : darkBg ? "#FFF8F2" : t > .18 ? "var(--ink)" : "var(--ink-2)");
    el.style.setProperty("--nbg", darkBg ? "rgba(20,16,14,.72)" : "rgba(255,255,255,.90)");
    el.style.setProperty("--ntc", darkBg ? "#FFFFFF" : "#18181B");
    const hideKeyBadge = isPrivacyFull() || (state.privacy === "half" && isDig);
    el.querySelector(".n").textContent = (!hideKeyBadge && c) ? shortFmt(c) : "";
    el.classList.toggle("has-c", !hideKeyBadge && c > 0);
    el.classList.toggle("sel", k.id === state.key);
  }
  $("board").classList.toggle("has-sel", !!state.key);

  // Paint ergonomic SVG mouse widget + percentage
  let mMax = 0;
  for (const v of Object.values(mouse)) mMax = Math.max(mMax, v);
  const mScale = Math.max(mMax, floorBase * 0.6);
  const isSoloMouse = state.trackMouse && state.heatView === "mouse";
  const showMousePct = state.mouseValMode ? state.mouseValMode === "pct" : isSoloMouse;
  document.querySelectorAll("#mouseBody [data-mvk]").forEach(part => {
    const mvk = part.dataset.mvk;
    const c = mouse[mvk] || 0;
    const pct = mTotal ? Math.round(c / mTotal * 100) : 0;
    const t = c ? Math.pow(c / mScale, gamma) : 0;
    part.style.setProperty("--c", c ? heat(t) : "var(--empty)");
    const tc = !c ? "var(--muted)" : t > .56 ? "#FFF8F2" : "var(--ink)";
    const lbl = document.querySelector(`#mouseBody [data-mlbl="${mvk}"]`);
    const val = document.querySelector(`#mouseBody [data-mval="${mvk}"]`);
    if (lbl) lbl.style.setProperty("--tc", tc);
    if (val) {
      val.style.setProperty("--tc", tc);
      val.textContent = c ? (showMousePct ? `${pct}%` : shortFmt(c)) : "";
      val.classList.toggle("has-c", c > 0 && (state.showCounts || isSoloMouse || !!state.mouseValMode));
    }
  });
  const clicks = (mouse[1001] || 0) + (mouse[1002] || 0) + (mouse[1003] || 0) + (mouse[1004] || 0) + (mouse[1005] || 0) + (mouse[1011] || 0) + (mouse[1012] || 0);
  const scrolls = (mouse[1006] || 0) + (mouse[1007] || 0) + (mouse[1008] || 0) + (mouse[1009] || 0);
  const clickPct = mTotal ? Math.round(clicks / mTotal * 100) : 0;
  const scrollPct = mTotal ? 100 - clickPct : 0;
  const leftPct = clicks ? Math.round((mouse[1001] || 0) / clicks * 100) : 0;
  const palmPctEl = $("mousePalmPct");
  if (palmPctEl) palmPctEl.textContent = (mTotal && !isPrivacyFull()) ? shortFmt(mTotal) : "";

  // Structured mouse breakdown panel (summary KPIs + 2-column grouped bars)
  const mOrder = [1001, 1006, 1002, 1007, 1003, 1005, 1004];
  if ((mouse[1008] || 0) > 0 || (mouse[1009] || 0) > 0) mOrder.push(1008, 1009);
  if ((mouse[1011] || 0) > 0) mOrder.push(1011);
  if ((mouse[1012] || 0) > 0) mOrder.push(1012);
  const mDenom = Math.max(1, mMax);
  const rowsHtml = mOrder.map(vk => {
    const c = mouse[vk] || 0;
    const pct = mTotal ? (c / mTotal * 100) : 0;
    const pctStr = pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`;
    const dotColor = c ? heat(Math.pow(c / mScale, gamma)) : "var(--empty)";
    return `<div class="md-row">
      <div class="md-top">
        <span class="md-name"><i class="md-dot" style="background:${dotColor}"></i>${MOUSE_NAMES[vk]}</span>
        <span class="md-val">${pfmt(c)}<small>${isPrivacyFull() ? "••%" : pctStr}</small></span>
      </div>
      <div class="md-bar"><div class="md-fill" style="width:${(c / mDenom * 100).toFixed(1)}%"></div></div>
    </div>`;
  }).join("");
  $("mouseDetail").innerHTML = `
    <div class="md-summary">
      <div class="md-kpi"><span>按键点击</span><b>${pfmt(clicks)}<small>${isPrivacyFull() ? "••%" : `${clickPct}%`}</small></b></div>
      <div class="md-kpi"><span>滚轮操作</span><b>${pfmt(scrolls)}<small>${isPrivacyFull() ? "••%" : `${scrollPct}%`}</small></b></div>
      <div class="md-kpi"><span>左键占比</span><b>${isPrivacyFull() ? "••%" : `${leftPct}%`}<small>点击中</small></b></div>
    </div>
    <div class="md-grid">${rowsHtml}</div>`;

  // Subtitle & hidden extra keys
  const visibleVks = new Set(keyItems.map(v => v.k.vk).filter(Boolean));
  let hiddenKinds = 0, hiddenSum = 0;
  for (const [vkStr, cnt] of Object.entries(keys)) {
    if (cnt > 0 && !visibleVks.has(Number(vkStr))) { hiddenKinds++; hiddenSum += cnt; }
  }
  const extraHtml = (!isSoloMouse && hiddenKinds) ? `<span class="extra-keys" title="当前配列未绘制的扩展键/小键盘统计">· 另有 ${hiddenKinds} 个其他键 (${isPrivacyFull() ? "•••" : `${fmt(hiddenSum)} 次`})</span>` : "";
  const rangeLabel = state.heatRange === "day"
    ? (state.selectedDay && state.selectedDay !== state.today ? dayText(parseIso(state.selectedDay)) : dayText(parseIso(state.today)) + " · 今天")
    : state.heatRange === "7d" ? "近 7 天累计" : state.heatRange === "30d" ? "近 30 天累计" : state.heatRange === "1y" ? "近 1 年累计" : "历史全部累计";
  $("kbSub").innerHTML = `${rangeLabel}${extraHtml}`;
  $("dayResetChip").innerHTML = (state.heatRange === "day" && state.selectedDay && state.selectedDay !== state.today)
    ? `<button class="chip" id="resetDayBtn">${state.selectedDay} × 回到今天</button>` : "";
  if ($("resetDayBtn")) $("resetDayBtn").onclick = () => { state.selectedDay = null; paintHeat(); };
  $("kTotal").textContent = pfmt(kTotal);
  $("mTotal").textContent = pfmt(mTotal);
  if (isSoloMouse) {
    let topMvk = null, topMc = 0;
    for (const [mvk, mc] of Object.entries(mouse)) {
      if (mc > topMc) { topMc = mc; topMvk = Number(mvk); }
    }
    $("kTop").textContent = topMvk ? (MOUSE_NAMES[topMvk] || "—") : "—";
  } else {
    $("kTop").textContent = top ? (label(top.id) || "空格") : "—";
  }
}

/* ---------- calendar ---------- */
function buildCalendar() {
  const today = parseIso(state.today);
  const dow = (today.getDay() + 6) % 7;
  const start = new Date(today); start.setDate(today.getDate() - dow - 52 * 7);
  const grid = $("grid"); grid.innerHTML = ""; cells = [];
  const mNames = localeMonths();
  if ($("wdays")) $("wdays").innerHTML = localeWdays().map(w => `<span>${w}</span>`).join("");
  let months = "", lastMonth = -1;
  for (let i = 0; i < 53 * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const el = document.createElement("div");
    el.className = "day" + (d > today ? " future" : "");
    el.dataset.d = iso(d);
    grid.appendChild(el); cells.push(el);
    if (i % 7 === 0 && d.getMonth() !== lastMonth) {
      const col = i / 7;
      if (col < 51) months += `<span style="grid-column:${col + 1}">${mNames[d.getMonth()]}</span>`;
      lastMonth = d.getMonth();
    }
  }
  $("months").innerHTML = months;
}
function valueOf(dayKey) {
  const b = state.days[dayKey]; if (!b) return 0;
  if (state.key) {
    const matched = layout && Array.isArray(layout.keys)
      ? layout.keys.find(k => k.id === state.key)
      : null;
    if (matched) return keyHeatCount(matched, b.keys || {});
    return Number((b.keys || {})[VK[state.key]] || 0);
  }
  const effView = state.trackMouse ? state.heatView : "kb";
  if (effView === "mouse") return Number(b.mouse_total || 0);
  if (effView === "kb") return Number(b.total || 0);
  return Number(b.total || 0) + Number(b.mouse_total || 0);
}
$("ovStyleSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.ovStyle = b.dataset.val; safeSet("kt.ovStyle", state.ovStyle);
  syncOvControls(); paintCalendar();
};
function syncOvControls() {
  document.querySelectorAll("#ovStyleSeg button").forEach(x => x.classList.toggle("on", x.dataset.val === state.ovStyle));
  document.querySelectorAll("#heatRangeSeg button").forEach(x => x.classList.toggle("on", x.dataset.range === state.heatRange));
}
function effectiveOvPeriod() {
  if (state.heatRange === "day") return state.key ? "7d" : "24h";
  return (state.heatRange === "7d" || state.heatRange === "30d") ? state.heatRange : "1y";
}

function overviewSeries() {
  const today = parseIso(state.today);
  const period = effectiveOvPeriod();
  if (period === "24h") {
    const dayKey = state.selectedDay || state.today;
    const b = state.days[dayKey] || {};
    const hrs = Array.isArray(b.hours) && b.hours.length === 24 ? b.hours : new Array(24).fill(0);
    return hrs.map((v, i) => ({
      label: String(i).padStart(2, "0"),
      full: `${dayKey} ${String(i).padStart(2, "0")}:00`,
      val: Number(v || 0),
      dayKey: null
    }));
  }
  if (period === "7d" || period === "30d") {
    const n = period === "7d" ? 7 : 30;
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const k = iso(d);
      out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, full: dayText(d), val: valueOf(k), dayKey: k });
    }
    return out;
  }
  // 1y (12 months for bar/line)
  const out = [];
  for (let m = 11; m >= 0; m--) {
    const d = new Date(today.getFullYear(), today.getMonth() - m, 1);
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let sum = 0;
    for (const dk of Object.keys(state.days)) if (dk.startsWith(prefix)) sum += valueOf(dk);
    out.push({ label: localeMonths()[d.getMonth()], full: prefix, val: sum, dayKey: null });
  }
  return out;
}

function paintCalendar() {
  syncOvControls();
  const period = effectiveOvPeriod();
  const isYearGrid = state.ovStyle === "grid" && period === "1y";
  const isStripGrid = state.ovStyle === "grid" && period !== "1y";
  const isChart = state.ovStyle !== "grid";
  $("calWrap").classList.toggle("hide", !isYearGrid);
  $("ovStrip").classList.toggle("hide", !isStripGrid);
  $("ovSvgBox").classList.toggle("hide", !isChart);

  const periodNames = { "24h": "当日 24 小时活跃", "7d": "近 7 天活跃统计", "30d": "近 30 天活跃统计", "1y": "过去一年活跃度" };
  $("ovTitle").textContent = periodNames[period];
  $("sAvgLbl").textContent = period === "24h" ? "时均" : (period === "1y" && isChart) ? "月均" : "日均";

  let max = 0, sum = 0, active = 0;
  const activeDay = state.heatRange === "day" ? (state.selectedDay || state.today) : null;

  if (isYearGrid) {
    const vals = cells.map(el => { const v = el.classList.contains("future") ? 0 : valueOf(el.dataset.d); if (v) { max = Math.max(max, v); sum += v; active++; } return v; });
    const sorted = vals.filter(Boolean).sort((a, b) => a - b);
    const q = [.25, .5, .75].map(p => sorted[Math.floor(p * (sorted.length - 1))] || 0);
    const grid = $("grid");
    grid.classList.remove("cal-anim");
    cells.forEach((el, i) => {
      const v = vals[i];
      const lvl = !v ? 0 : v <= q[0] ? 1 : v <= q[1] ? 2 : v <= q[2] ? 3 : 4;
      el.style.background = calLevelColor(lvl);
      el.style.animationDelay = `${Math.floor(i / 7) * 8}ms`;
      el.classList.toggle("sel-day", !!activeDay && el.dataset.d === activeDay && !el.classList.contains("future"));
    });
    if (!state._skipOverviewAnim) { void grid.offsetWidth; grid.classList.add("cal-anim"); }
  } else {
    const series = overviewSeries();
    for (const s of series) { if (s.val) { max = Math.max(max, s.val); sum += s.val; active++; } }
    if (isStripGrid) {
      const strip = $("ovStrip");
      strip.classList.remove("strip-anim");
      const todayD = parseIso(state.today);
      const cellItems = [];
      let rows = 1, cols = 24, rowLabels = [], axisLabels = [], cellSizeCss = "";

      if (period === "24h") {
        rows = 1; cols = 24;
        cellSizeCss = "--scell:clamp(14px,min(2.4vw,3.6vh),24px);--sgap:clamp(3px,0.45vw,5px)";
        series.forEach((s, h) => {
          cellItems.push({ val: s.val, tip: `${s.full} – ${String(h).padStart(2, "0")}:59`, dayKey: null, col: h });
        });
        axisLabels = [{ col: 1, text: "00" }, { col: 7, text: "06" }, { col: 13, text: "12" }, { col: 19, text: "18" }, { col: 24, text: "23" }];
      } else if (period === "7d" && !state.key) {
        rows = 7; cols = 24;
        cellSizeCss = "--scell:clamp(8px,min(1.8vw,1.65vh),12.5px);--sgap:clamp(2px,0.26vh,3px)";
        for (let di = 6; di >= 0; di--) {
          const d = new Date(todayD); d.setDate(todayD.getDate() - di);
          const dk = iso(d);
          const b = state.days[dk] || {};
          const hrs = Array.isArray(b.hours) && b.hours.length === 24 ? b.hours : new Array(24).fill(0);
          rowLabels.push(`${d.getMonth() + 1}/${d.getDate()}`);
          for (let h = 0; h < 24; h++) {
            const hh = String(h).padStart(2, "0");
            cellItems.push({ val: Number(hrs[h] || 0), tip: `${dayText(d)} ${hh}:00 – ${hh}:59`, dayKey: dk, col: h });
          }
        }
        axisLabels = [{ col: 1, text: "00" }, { col: 7, text: "06" }, { col: 13, text: "12" }, { col: 19, text: "18" }, { col: 24, text: "23" }];
      } else if (period === "30d" && !state.key) {
        rows = 6; cols = 30;
        cellSizeCss = "--scell:clamp(8px,min(1.8vw,1.85vh),13.5px);--sgap:clamp(2px,0.26vh,3px)";
        rowLabels = ["00h", "04h", "08h", "12h", "16h", "20h"];
        const dayCols = [];
        for (let di = 29; di >= 0; di--) {
          const d = new Date(todayD); d.setDate(todayD.getDate() - di);
          const dk = iso(d);
          const b = state.days[dk] || {};
          const hrs = Array.isArray(b.hours) && b.hours.length === 24 ? b.hours : new Array(24).fill(0);
          dayCols.push({ d, dk, hrs });
        }
        for (let r = 0; r < 6; r++) {
          const hStart = r * 4, hEnd = hStart + 3;
          const rangeStr = `${String(hStart).padStart(2, "0")}:00 – ${String(hEnd).padStart(2, "0")}:59`;
          dayCols.forEach((dc, ci) => {
            const v = Number(dc.hrs[hStart] || 0) + Number(dc.hrs[hStart + 1] || 0) + Number(dc.hrs[hStart + 2] || 0) + Number(dc.hrs[hStart + 3] || 0);
            cellItems.push({ val: v, tip: `${dayText(dc.d)} ${rangeStr}`, dayKey: dc.dk, col: ci });
          });
        }
        axisLabels = [
          { col: 1, text: `${dayCols[0].d.getMonth() + 1}/${dayCols[0].d.getDate()}` },
          { col: 15, text: `${dayCols[14].d.getMonth() + 1}/${dayCols[14].d.getDate()}` },
          { col: 30, text: `${dayCols[29].d.getMonth() + 1}/${dayCols[29].d.getDate()}` }
        ];
      } else {
        // Fallback for single-key filter on 7d / 30d (per-hour per-key is not stored)
        rows = 1; cols = series.length;
        cellSizeCss = cols <= 7
          ? "--scell:clamp(20px,3.2vw,30px);--sgap:6px"
          : "--scell:clamp(10px,min(1.9vw,3vh),18px);--sgap:3px";
        series.forEach((s, ci) => {
          cellItems.push({ val: s.val, tip: s.full, dayKey: s.dayKey, col: ci });
        });
        axisLabels = series.length > 1
          ? [{ col: 1, text: series[0].label }, { col: series.length, text: series[series.length - 1].label }]
          : [{ col: 1, text: series[0]?.label || "" }];
      }

      const cellMax = cellItems.reduce((m, c) => Math.max(m, c.val), 0);
      const scale = Math.max(cellMax, 10);
      const rowHtml = rowLabels.length ? `<div class="sq-rows">${rowLabels.map(l => `<span>${l}</span>`).join("")}</div>` : "";
      const axisHtml = axisLabels.length
        ? `<div class="sq-axis" style="grid-template-columns:repeat(${cols},var(--scell))">${axisLabels.map(l => `<span style="grid-column:${l.col}">${l.text}</span>`).join("")}</div>`
        : "";
      const gridHtml = cellItems.map((c, idx) => {
        const t = c.val ? Math.pow(c.val / scale, 0.72) : 0;
        const bg = c.val ? heat(t) : "var(--empty)";
        const sel = c.dayKey && c.dayKey === activeDay ? " sel-day" : "";
        return `<div class="sq-cell${sel}" data-idx="${idx}" data-day="${c.dayKey || ""}" style="background:${bg};animation-delay:${c.col * 12}ms"></div>`;
      }).join("");

      const wrapCls = rowLabels.length ? "sq-wrap" : "sq-wrap no-rows";
      strip.innerHTML = `<div class="${wrapCls}" style="${cellSizeCss}">${rowHtml}<div class="sq-grid" style="grid-template-columns:repeat(${cols},var(--scell))">${gridHtml}</div>${axisHtml}</div>`;
      if (!state._skipOverviewAnim) { void strip.offsetWidth; strip.classList.add("strip-anim"); }
      strip.onclick = e => {
        const c = e.target.closest(".sq-cell");
        if (!c || !c.dataset.day) return;
        state.heatRange = "day"; state.selectedDay = c.dataset.day;
        paintHeat();
      };
      strip.onmousemove = e => {
        const c = e.target.closest(".sq-cell"); if (!c) return hideTip();
        const item = cellItems[Number(c.dataset.idx)];
        if (!item) return hideTip();
        showTip(c, `<span class="cap">${item.tip}</span><span class="num">${isPrivacyFull() ? "•••" : `${fmt(item.val)} 次`}</span>`);
      };
      strip.onmouseleave = hideTip;
    } else {
      renderBarLineSvg($("ovSvgBox"), series, {
        line: state.ovStyle === "line",
        bars: state.ovStyle === "bar",
        area: state.ovStyle === "line",
        avg: true,
        compact: true,
        animate: !state._skipOverviewAnim
      });
    }
  }

  $("sTotal").textContent = pfmt(sum);
  $("sAvg").textContent = pfmt(active ? Math.round(sum / active) : 0);
  $("sMax").textContent = pfmt(max);
  if (state.key) {
    $("keyChip").innerHTML = `<button class="chip" id="clearKey">${nameOf(state.key)} ×</button>`;
    $("clearKey").onclick = e => { e.stopPropagation(); state.key = null; paintHeat(); };
    $("ovSub").textContent = state.heatRange === "day" ? "单键按每日汇总，已自动切换近 7 天趋势" : "单键统计趋势";
    $("ovSub").style.display = "";
  } else {
    $("keyChip").innerHTML = "";
    $("ovSub").textContent = "";
    $("ovSub").style.display = "none";
  }
}
$("grid").addEventListener("click", e => {
  const el = e.target.closest(".day"); if (!el || el.classList.contains("future")) return;
  state.heatRange = "day";
  state.selectedDay = el.dataset.d;
  document.querySelectorAll("#heatRangeSeg button").forEach(x => x.classList.toggle("on", x.dataset.range === "day"));
  paintHeat();
});
$("grid").addEventListener("mouseover", e => {
  const el = e.target.closest(".day"); if (!el || el.classList.contains("future")) return hideTip();
  const who = state.key ? `<span class="cap">${nameOf(state.key)}</span>` : "";
  showTip(el, `${who}<span class="num">${isPrivacyFull() ? "•••" : `${fmt(valueOf(el.dataset.d))} 次`}</span><span class="dim">${dayText(parseIso(el.dataset.d))}</span>`);
});
$("grid").addEventListener("mouseleave", hideTip);

function paintHeat() { paintCalendar(); paintBoard(); }

/* ---------- TAB 2: TRENDS (Native SVG Charts) ---------- */
$("trendUnitSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.trendUnit = b.dataset.unit;
  state.trendOffset = 0;
  if (state.trendUnit === "custom" && !state.trendCustom) {
    const today = parseIso(state.today);
    const s = new Date(today); s.setDate(today.getDate() - 29);
    state.trendCustom = { start: iso(s), end: state.today };
  }
  if ($("trendNav")) {
    $("trendNav").classList.toggle("open", state.trendUnit === "custom");
  }
  if (state.trendUnit === "custom" && $("trendStartInp") && $("trendEndInp")) {
    $("trendStartInp").max = state.today;
    $("trendEndInp").max = state.today;
    $("trendStartInp").value = state.trendCustom.start;
    $("trendEndInp").value = state.trendCustom.end;
  }
  document.querySelectorAll("#trendUnitSeg button").forEach(x => x.classList.toggle("on", x.dataset.unit === state.trendUnit));
  paintTrends();
};
if ($("trendPrevBtn")) {
  $("trendPrevBtn").onclick = () => { if (state.trendUnit !== "custom") { state.trendOffset++; paintTrends(); } };
}
if ($("trendNextBtn")) {
  $("trendNextBtn").onclick = () => { if (state.trendUnit !== "custom" && state.trendOffset > 0) { state.trendOffset--; paintTrends(); } };
}
if ($("trendRangeBtn") && $("trendNav")) {
  $("trendRangeBtn").onclick = e => {
    e.stopPropagation();
    if (state.trendUnit === "custom") {
      const open = $("trendNav").classList.toggle("open");
      if (open && $("trendStartInp") && $("trendEndInp")) {
        $("trendStartInp").max = state.today;
        $("trendEndInp").max = state.today;
        $("trendStartInp").value = state.trendCustom.start;
        $("trendEndInp").value = state.trendCustom.end;
      }
    } else {
      state.trendOffset = 0;
      paintTrends();
    }
  };
  document.addEventListener("click", e => {
    if ($("trendNav") && !e.target.closest("#trendNav")) $("trendNav").classList.remove("open");
  });
}
if ($("trendApplyRangeBtn") && $("trendStartInp") && $("trendEndInp")) {
  $("trendApplyRangeBtn").onclick = () => {
    let s = $("trendStartInp").value, e = $("trendEndInp").value;
    if (!s || !e) return;
    if (s > e) { [s, e] = [e, s]; $("trendStartInp").value = s; $("trendEndInp").value = e; }
    state.trendCustom = { start: s, end: e };
    $("trendNav").classList.remove("open");
    paintTrends();
  };
}
$("trendViewSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.trendView = b.dataset.val; safeSet("kt.trendView", state.trendView);
  if (state.trendView === "kb") state.rankScope = "key";
  if (state.trendView === "mouse") state.rankScope = "mouse";
  document.querySelectorAll("#trendViewSeg button").forEach(x => x.classList.toggle("on", x.dataset.val === state.trendView));
  document.querySelectorAll("#rankScopeSeg button").forEach(x => x.classList.toggle("on", x.dataset.rscope === state.rankScope));
  paintTrends();
};
$("hourScopeSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.hourScope = b.dataset.hscope;
  document.querySelectorAll("#hourScopeSeg button").forEach(x => x.classList.toggle("on", x.dataset.hscope === state.hourScope));
  paintHours();
};
$("rankScopeSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.rankScope = b.dataset.rscope;
  document.querySelectorAll("#rankScopeSeg button").forEach(x => x.classList.toggle("on", x.dataset.rscope === state.rankScope));
  paintRanking();
};

function buildSeries() {
  const today = parseIso(state.today);
  const series = [];
  if (state.trendUnit === "day") {
    const d = new Date(today); d.setDate(today.getDate() - state.trendOffset);
    const dk = iso(d), b = state.days[dk] || {};
    const hrs = Array.isArray(b.hours) && b.hours.length === 24 ? b.hours : new Array(24).fill(0);
    const kTot = Number(b.total || 0), mTot = Number(b.mouse_total || 0), sumTot = kTot + mTot;
    hrs.forEach((v, h) => {
      const val = Number(v || 0);
      const kv = sumTot ? Math.round(val * (kTot / sumTot)) : val;
      const mv = Math.max(0, val - kv);
      const hh = String(h).padStart(2, "0");
      series.push({
        label: hh,
        full: `${dk} ${hh}:00 – ${hh}:59`,
        key: kv,
        mouse: mv,
        keys: h === 0 ? (b.keys || {}) : {},
        mice: h === 0 ? (b.mouse || {}) : {}
      });
    });
  } else if (state.trendUnit === "week") {
    const dow = (today.getDay() + 6) % 7;
    const mon = new Date(today); mon.setDate(today.getDate() - dow - state.trendOffset * 7);
    const wNames = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
    for (let j = 0; j < 7; j++) {
      const d = new Date(mon); d.setDate(mon.getDate() + j);
      const k = iso(d), b = state.days[k] || {};
      series.push({
        label: `${wNames[j]}`,
        full: `${k} ${wNames[j]}`,
        key: Number(b.total || 0),
        mouse: Number(b.mouse_total || 0),
        keys: b.keys || {},
        mice: b.mouse || {}
      });
    }
  } else if (state.trendUnit === "month") {
    const mDate = new Date(today.getFullYear(), today.getMonth() - state.trendOffset, 1);
    const lastDay = new Date(mDate.getFullYear(), mDate.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= lastDay; day++) {
      const d = new Date(mDate.getFullYear(), mDate.getMonth(), day);
      const k = iso(d), b = state.days[k] || {};
      series.push({
        label: String(day),
        full: k,
        key: Number(b.total || 0),
        mouse: Number(b.mouse_total || 0),
        keys: b.keys || {},
        mice: b.mouse || {}
      });
    }
  } else if (state.trendUnit === "year") {
    const yr = today.getFullYear() - state.trendOffset;
    for (let m = 0; m < 12; m++) {
      const prefix = `${yr}-${String(m + 1).padStart(2, "0")}`;
      let kSum = 0, mSum = 0; const keys = {}, mice = {};
      for (const [dk, b] of Object.entries(state.days)) {
        if (dk.startsWith(prefix)) {
          kSum += Number(b.total || 0); mSum += Number(b.mouse_total || 0);
          for (const [kk, vv] of Object.entries(b.keys || {})) keys[kk] = (keys[kk] || 0) + Number(vv || 0);
          for (const [kk, vv] of Object.entries(b.mouse || {})) mice[kk] = (mice[kk] || 0) + Number(vv || 0);
        }
      }
      series.push({ label: localeMonths()[m], full: `${yr}年${m + 1}月`, key: kSum, mouse: mSum, keys, mice });
    }
  } else {
    const c = state.trendCustom || { start: state.today, end: state.today };
    const cur = parseIso(c.start), endD = parseIso(c.end);
    let guard = 0;
    while (cur <= endD && guard++ < 366) {
      const k = iso(cur), b = state.days[k] || {};
      series.push({ label: `${cur.getMonth() + 1}/${cur.getDate()}`, full: k, key: Number(b.total || 0), mouse: Number(b.mouse_total || 0), keys: b.keys || {}, mice: b.mouse || {} });
      cur.setDate(cur.getDate() + 1);
    }
  }
  return series;
}

function renderBarLineSvg(box, data, opts = {}) {
  box._chartArgs = { data, opts };
  const showBars = opts.bars !== false;
  const W = Math.max(240, Math.round(box.clientWidth || 720));
  const H = Math.max(96, Math.round(box.clientHeight || (opts.compact ? 120 : 190)));
  box._lastSize = { w: W, h: H };
  const vals = data.map(d => d.val);
  const rawMax = Math.max(10, ...vals);
  // Round ceiling to a clean readable number divisible by 4
  const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const norm = rawMax / mag;
  const niceNorm = norm <= 1.2 ? 1.2 : norm <= 2 ? 2 : norm <= 4 ? 4 : norm <= 6 ? 6 : norm <= 8 ? 8 : 10;
  const max = Math.max(4, Math.ceil((niceNorm * mag) / 4) * 4);
  const nonZero = vals.filter(v => v > 0);
  const avg = nonZero.length ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length : 0;
  const avgStr = isPrivacyFull() ? "均 •••" : `均 ${shortFmt(Math.round(avg))}`;
  const avgTextW = [...avgStr].reduce((w, ch) => w + (ch.charCodeAt(0) > 127 ? 9.8 : 5.8), 0);
  const avgPillW = Math.max(36, Math.ceil(avgTextW + 12));
  const padL = (avg > 0 && opts.avg) ? Math.max(48, avgPillW + 10) : 48;
  const padR = 14, padT = opts.stacked ? 26 : 12, padB = 24;
  const cw = W - padL - padR, ch = H - padT - padB;
  const step = cw / Math.max(1, data.length);
  const barW = Math.max(4, Math.min(28, step * 0.62));
  const yOf = v => padT + ch - (v / max) * ch;

  // Horizontal gridlines & Y-axis ticks (major lines slightly stronger)
  const ticks = opts.compact ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
  let gridLines = `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ch}" stroke="var(--border-strong)" stroke-width="1" opacity="0.7"/>`;
  ticks.forEach(r => {
    const gy = yOf(max * r).toFixed(1);
    const valLbl = isPrivacyFull() ? "" : (r === 0 ? "0" : shortFmt(Math.round(max * r)));
    const isBase = r === 0;
    const isMajor = r === 0.5 || r === 1;
    const strokeAttr = isBase
      ? `stroke="var(--border-strong)" stroke-width="1.2"`
      : isMajor
        ? `stroke="var(--border)" stroke-width="1.1"`
        : `stroke="var(--border)" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.75"`;
    gridLines += `<line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" ${strokeAttr}/>`;
    gridLines += `<text x="${padL - 6}" y="${(Number(gy) + 3.5).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="10">${valLbl}</text>`;
  });

  let bars = "", labels = "", pts = [], dots = "";
  const anim = opts.animate !== false;
  const labelEvery = data.length > 20 ? 4 : data.length > 12 ? 2 : 1;
  data.forEach((d, i) => {
    const cx = padL + i * step + step / 2;
    const bx = (cx - barW / 2).toFixed(1);
    const y = yOf(d.val), bh = d.val ? Math.max(2, padT + ch - y) : 0;
    const barY = (padT + ch - bh).toFixed(1);
    const delayStyle = anim ? ` style="animation-delay:${Math.min(i * 15, 280)}ms"` : "";
    pts.push(`${cx.toFixed(1)},${y.toFixed(1)}`);
    if (opts.stacked) {
      const kv = d.keyVal || 0, mv = d.mouseVal || 0;
      const baseY = padT + ch;
      const kY = yOf(kv);
      const kH = kv ? Math.max(2, baseY - kY) : 0;
      const totY = yOf(kv + mv);
      const mH = mv ? Math.max(2, (kv ? kY : baseY) - totY) : 0;
      if (kH > 0) {
        bars += `<rect class="anim-bar" x="${bx}" y="${(baseY - kH).toFixed(1)}" width="${barW.toFixed(1)}" height="${kH.toFixed(1)}" rx="${mH > 0 ? 1.5 : 3}" fill="var(--accent)" opacity="0.95" pointer-events="none"${delayStyle}/>`;
      }
      if (mH > 0) {
        const my = (kv ? (baseY - kH - mH) : (baseY - mH)).toFixed(1);
        bars += `<rect class="anim-bar" x="${bx}" y="${my}" width="${barW.toFixed(1)}" height="${mH.toFixed(1)}" rx="2.5" fill="var(--accent)" opacity="0.48" pointer-events="none"${delayStyle}/>`;
      }
      bars += `<rect class="sbar" data-idx="${i}" x="${(cx - step / 2).toFixed(1)}" y="${padT}" width="${step.toFixed(1)}" height="${ch}" fill="transparent"/>`;
    } else if (showBars) {
      bars += `<rect class="sbar anim-bar" data-idx="${i}" x="${bx}" y="${barY}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="var(--accent)" opacity="${opts.line ? "0.28" : "0.62"}"${delayStyle}/>`;
    } else {
      bars += `<rect class="sbar" data-idx="${i}" x="${(cx - step / 2).toFixed(1)}" y="${padT}" width="${step.toFixed(1)}" height="${ch}" fill="transparent"/>`;
      dots += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="var(--accent)"/>`;
    }
    if (i % labelEvery === 0 || i === data.length - 1) {
      labels += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--muted)" font-size="11">${d.label}</text>`;
    }
  });
  const legend = opts.stacked
    ? `<g transform="translate(${W - padR - 108}, 4)">
        <rect x="0" y="0" width="9" height="9" rx="2" fill="var(--accent)" opacity="0.95"/>
        <text x="13" y="8.5" fill="var(--muted)" font-size="10.5">键盘</text>
        <rect x="52" y="0" width="9" height="9" rx="2" fill="var(--accent)" opacity="0.48"/>
        <text x="65" y="8.5" fill="var(--muted)" font-size="10.5">鼠标</text>
      </g>`
    : "";
  const avgY = yOf(avg).toFixed(1);
  const area = opts.area && pts.length > 1
    ? `<polygon fill="var(--accent)" opacity="0.12" points="${(padL + step / 2).toFixed(1)},${padT + ch} ${pts.join(" ")} ${(padL + (data.length - 0.5) * step).toFixed(1)},${padT + ch}"/>`
    : "";
  const line = opts.line && pts.length > 1 ? `<polyline class="anim-line" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" points="${pts.join(" ")}"/>` : "";
  const avgPillX = Math.max(2, padL - 4 - avgPillW);
  const avgLine = avg > 0 && opts.avg
    ? `<line x1="${padL}" y1="${avgY}" x2="${W - padR}" y2="${avgY}" stroke="var(--accent)" stroke-dasharray="4 4" opacity="0.58"/>
       <rect x="${avgPillX.toFixed(1)}" y="${(Number(avgY) - 8).toFixed(1)}" width="${avgPillW.toFixed(1)}" height="16" rx="4" fill="var(--card)" stroke="var(--accent)" stroke-width="1"/>
       <text x="${(avgPillX + avgPillW / 2).toFixed(1)}" y="${(Number(avgY) + 3.2).toFixed(1)}" text-anchor="middle" fill="var(--accent-deep)" font-size="9.5" font-weight="600">${avgStr}</text>`
    : "";
  box.innerHTML = `<svg class="${anim ? "svg-anim" : ""}" viewBox="0 0 ${W} ${H}">
    ${gridLines}
    ${avgLine}${area}${bars}${line}${dots}${labels}${legend}
  </svg>`;
  if (anim) {
    const pl = box.querySelector(".anim-line");
    if (pl && pl.getTotalLength) {
      try { pl.style.setProperty("--len", Math.ceil(pl.getTotalLength())); } catch {}
    }
  }
  box.onmousemove = e => {
    const r = e.target.closest(".sbar");
    if (!r) return hideTip();
    const d = data[Number(r.dataset.idx)];
    showTip(r, isPrivacyFull()
      ? `<span class="cap">${d.full}</span><span class="num">•••</span>`
      : `<span class="cap">${d.full}</span><span class="num">${fmt(d.val)} 次</span>${d.sub ? `<span class="dim">${d.sub}</span>` : ""}`);
  };
  box.onclick = e => {
    const r = e.target.closest(".sbar"); if (!r) return;
    const d = data[Number(r.dataset.idx)];
    if (d && d.dayKey) {
      state.heatRange = "day"; state.selectedDay = d.dayKey;
      document.querySelectorAll("#heatRangeSeg button").forEach(x => x.classList.toggle("on", x.dataset.range === "day"));
      paintHeat();
    }
  };
  box.onmouseleave = hideTip;
}

function paintHours() {
  const hrs = new Array(24).fill(0);
  if (state.hourScope === "today") {
    const b = state.days[state.today];
    if (b && Array.isArray(b.hours)) b.hours.forEach((v, i) => hrs[i] = Number(v || 0));
  } else {
    for (const b of Object.values(state.days)) {
      if (Array.isArray(b.hours)) b.hours.forEach((v, i) => hrs[i] += Number(v || 0));
    }
  }
  const data = hrs.map((v, i) => ({ label: String(i).padStart(2, "0"), full: `${String(i).padStart(2, "0")}:00 – ${String(i).padStart(2, "0")}:59`, val: v }));
  renderBarLineSvg($("hourSvgBox"), data, { line: false, avg: true, animate: !state._skipOverviewAnim });
}

let cachedSeries = [];
function paintRanking() {
  const agg = {};
  for (const s of cachedSeries) {
    const src = state.rankScope === "key" ? s.keys : s.mice;
    for (const [k, v] of Object.entries(src)) {
      if (state.rankScope === "key" && isPrivacyActive() && isDigitVk(Number(k))) continue;
      agg[k] = (agg[k] || 0) + v;
    }
  }
  const list = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = list.length ? list[0][1] : 1;
  const rl = $("rankList");
  rl.classList.remove("rank-anim");
  rl.innerHTML = list.length
    ? list.map(([vk, cnt], idx) => {
        const nm = state.rankScope === "key" ? (VK_TO_ID[vk] ? nameOf(VK_TO_ID[vk]) : `Key(${vk})`) : (MOUSE_NAMES[vk] || `Mouse(${vk})`);
        return `<div class="rank-row"><span class="rank-k">${nm}</span><div class="rank-bar"><div class="rank-fill" style="width:${(cnt / max * 100).toFixed(1)}%;animation-delay:${idx * 25}ms"></div></div><span class="rank-v">${pfmt(cnt)}</span></div>`;
      }).join("")
    : `<div class="sub" style="padding:12px 0">当前周期暂无记录</div>`;
  if (list.length && !state._skipOverviewAnim) { void rl.offsetWidth; rl.classList.add("rank-anim"); }
}

function paintTrends() {
  cachedSeries = buildSeries();
  const tv = state.trackMouse ? state.trendView : "kb";
  const viewNames = { kb: "键盘", mouse: "鼠标", both: "键鼠" };
  const titles = { day: `近 30 天${viewNames[tv]}趋势`, week: `近 16 周${viewNames[tv]}趋势`, month: `近 12 个月${viewNames[tv]}趋势`, year: `历年${viewNames[tv]}对比` };
  const today = parseIso(state.today);
  let periodLbl = "";
  if (state.trendUnit === "day") {
    const d = new Date(today); d.setDate(today.getDate() - state.trendOffset);
    periodLbl = iso(d);
  } else if (state.trendUnit === "week") {
    const dow = (today.getDay() + 6) % 7;
    const mon = new Date(today); mon.setDate(today.getDate() - dow - state.trendOffset * 7);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    const fmtMD = d => `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    periodLbl = `${fmtMD(mon)} ~ ${fmtMD(sun)}`;
  } else if (state.trendUnit === "month") {
    const mDate = new Date(today.getFullYear(), today.getMonth() - state.trendOffset, 1);
    periodLbl = mDate.getFullYear() === today.getFullYear()
      ? `${mDate.getMonth() + 1}月`
      : `${mDate.getFullYear()}年${mDate.getMonth() + 1}月`;
  } else if (state.trendUnit === "year") {
    periodLbl = `${today.getFullYear() - state.trendOffset}年`;
  } else {
    const c = state.trendCustom || { start: state.today, end: state.today };
    periodLbl = `${c.start} ~ ${c.end}`;
  }
  $("trendChartTitle").textContent = `${periodLbl} ${viewNames[tv]}趋势`;
  if ($("trendStartInp") && $("trendEndInp")) {
    $("trendStartInp").max = state.today;
    $("trendEndInp").max = state.today;
  }
  if ($("trendRangeBtn")) {
    const isCustom = state.trendUnit === "custom";
    $("trendPrevBtn").disabled = isCustom;
    $("trendNextBtn").disabled = isCustom || state.trendOffset <= 0;
    const c = state.trendCustom;
    $("trendRangeBtn").textContent = isCustom && c ? `${c.start.slice(5)} ~ ${c.end.slice(5)}` : periodLbl;
  }
  document.querySelectorAll("#trendUnitSeg button").forEach(x => x.classList.toggle("on", x.dataset.unit === state.trendUnit));

  let kSum = 0, mSum = 0, peak = 0, peakLbl = "—", active = 0;
  for (const s of cachedSeries) {
    const ks = tv === "mouse" ? 0 : s.key;
    const ms = tv === "kb" ? 0 : s.mouse;
    kSum += ks; mSum += ms;
    const tot = ks + ms;
    if (tot > 0) active++;
    if (tot > peak) { peak = tot; peakLbl = s.full; }
  }
  const showMouseKpi = state.trackMouse && tv !== "kb";
  const showKeyKpi = tv !== "mouse";
  $("kpiMouse").classList.toggle("hide", !showMouseKpi);
  $("tKeySum").parentElement.classList.toggle("hide", !showKeyKpi);
  $("kpiRow").classList.toggle("no-mouse", !(showMouseKpi && showKeyKpi));

  $("tKeySum").textContent = pfmt(kSum);
  $("tMouseSum").textContent = pfmt(mSum);
  $("tKeySub").textContent = tv === "both"
    ? `占总操作 ${isPrivacyFull() ? "••%" : `${kSum + mSum ? Math.round(kSum / (kSum + mSum) * 100) : 0}%`}`
    : "纯键盘模式";
  $("tMouseSub").textContent = tv === "both"
    ? `占总操作 ${isPrivacyFull() ? "••%" : `${kSum + mSum ? Math.round(mSum / (kSum + mSum) * 100) : 0}%`}`
    : "含左/右/中键与滚轮";
  $("tAvg").textContent = pfmt(active ? Math.round((kSum + mSum) / active) : 0);
  $("tActiveDays").textContent = `${active} 个活跃周期`;
  $("tPeak").textContent = pfmt(peak);
  $("tPeakLabel").textContent = peakLbl;
  $("trendChartSub").textContent = tv === "both"
    ? "下段键盘 · 上段鼠标 · 整柱为合计（虚线为周期均值）"
    : tv === "mouse" ? "鼠标点击与滚轮总量（虚线为周期均值）" : "键盘总敲击量（虚线为周期均值）";

  const chartData = cachedSeries.map(s => {
    const ks = tv === "mouse" ? 0 : s.key;
    const ms = tv === "kb" ? 0 : s.mouse;
    return {
      label: s.label,
      full: s.full,
      val: ks + ms,
      keyVal: ks,
      mouseVal: ms,
      sub: tv === "both" ? `键盘 ${pfmt(ks)} · 鼠标 ${pfmt(ms)}` : ""
    };
  });
  const rawTs = state.trendStyle || "combo";
  const ts = tv !== "both" && rawTs === "combo" ? "bar" : rawTs;
  if ($("trendChartStyleSeg")) {
    const comboBtn = $("trendChartStyleSeg").querySelector('[data-tstyle="combo"]');
    if (comboBtn) {
      comboBtn.textContent = "堆叠柱";
      comboBtn.classList.toggle("hide", tv !== "both");
    }
    document.querySelectorAll("#trendChartStyleSeg button").forEach(b => b.classList.toggle("on", b.dataset.tstyle === ts));
  }
  const chartOpts = ts === "line"
    ? { bars: false, line: true, area: true, avg: true, animate: !state._skipOverviewAnim }
    : ts === "bar"
      ? { bars: true, line: false, stacked: false, avg: true, animate: !state._skipOverviewAnim }
      : { bars: true, stacked: true, line: false, avg: true, animate: !state._skipOverviewAnim };
  renderBarLineSvg($("trendSvgBox"), chartData, chartOpts);
  paintHours();
  paintRanking();
}
if ($("trendChartStyleSeg")) {
  $("trendChartStyleSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state.trendStyle = b.dataset.tstyle;
    safeSet("kt.trendStyle", state.trendStyle);
    paintTrends();
  };
}

/* ---------- TAB 3: OSD PANEL ---------- */
const initMod = /mac/i.test(navigator.platform || "") ? "⌘" : "Ctrl";
let mockSamples = [
  { caps: [{ t: initMod, mod: true }, { t: "C" }], rep: 2 },
  { caps: [{ t: initMod, mod: true }, { t: /mac/i.test(navigator.platform || "") ? "⇧" : "Shift", mod: true }, { t: "P" }], rep: 1 }
];
const BUILTIN_OSD_PRESETS = [
  { id: "code", name: "代码录屏", title: "深色 · 中字号 · 仅快捷键 · 左下", config: { mode: "shortcuts", show_mouse: false, position: "bottom-left", style: "dark", size: "md", duration_ms: 1500, max_lines: 4 } },
  { id: "demo", name: "演示讲解", title: "高对比 · 大字号 · 含鼠标 · 右下", config: { mode: "shortcuts", show_mouse: true, position: "bottom-right", style: "contrast", size: "lg", duration_ms: 2200, max_lines: 3 } },
  { id: "minimal", name: "极简轻量", title: "浅色 · 小字号 · 1.2s 快隐 · 中下", config: { mode: "shortcuts", show_mouse: false, position: "bottom-center", style: "light", size: "sm", duration_ms: 1200, max_lines: 2 } },
];
const OSD_CUSTOM_PRESETS_KEY = "kt.osdCustomPresets";
function loadCustomOsdPresets() {
  try {
    const raw = JSON.parse(safeGet(OSD_CUSTOM_PRESETS_KEY, "[]"));
    if (!Array.isArray(raw)) return [];
    return raw.filter(p => p && typeof p.id === "string" && typeof p.name === "string" && p.config && typeof p.config === "object");
  } catch { return []; }
}
let customOsdPresets = loadCustomOsdPresets();
let managingOsdPresets = false;
let editingOsdPresetId = null;
function saveCustomOsdPresets() {
  safeSet(OSD_CUSTOM_PRESETS_KEY, JSON.stringify(customOsdPresets));
}
function formatOsdPresetTitle(cfg) {
  const styleMap = { dark: "深色", light: "浅色", contrast: "高对比" };
  const sizeMap = { sm: "小字号", md: "中字号", lg: "大字号" };
  const posMap = { "bottom-left": "左下", "bottom-center": "中下", "bottom-right": "右下" };
  const sec = Math.max(0.5, Math.min(10, (Number(cfg.duration_ms) || 1500) / 1000)).toFixed(1);
  const lines = Math.max(1, Math.min(8, Number(cfg.max_lines) || 4));
  return [
    styleMap[cfg.style] || cfg.style,
    sizeMap[cfg.size] || cfg.size,
    cfg.mode === "all" ? "全按键" : "仅快捷键",
    cfg.show_mouse ? "含鼠标" : null,
    posMap[cfg.position] || cfg.position,
    `${sec}s`,
    `${lines}行`,
  ].filter(Boolean).join(" · ");
}
function isOsdPresetMatch(p, cur) {
  if (!p || !cur) return false;
  return p.mode === cur.mode
    && Boolean(p.show_mouse) === Boolean(cur.show_mouse)
    && p.position === cur.position
    && p.style === cur.style
    && p.size === cur.size
    && Number(p.duration_ms || 1500) === Number(cur.duration_ms || 1500)
    && Number(p.max_lines || 4) === Number(cur.max_lines || 4);
}
function findOsdPreset(id) {
  return BUILTIN_OSD_PRESETS.find(p => p.id === id) || customOsdPresets.find(p => p.id === id) || null;
}
function updateOsdPresetActive() {
  document.querySelectorAll("#osdPresets .osd-preset").forEach(b => {
    const p = findOsdPreset(b.dataset.preset);
    b.classList.toggle("on", !managingOsdPresets && isOsdPresetMatch(p && p.config, state.osd));
  });
}
function renderOsdPresets() {
  const box = $("osdPresets");
  if (!box) return;
  if (!customOsdPresets.length) managingOsdPresets = false;
  box.classList.toggle("managing", managingOsdPresets);
  if ($("osdManagePresetBtn")) {
    $("osdManagePresetBtn").classList.toggle("hide", customOsdPresets.length === 0);
    $("osdManagePresetBtn").classList.toggle("on", managingOsdPresets);
    $("osdManagePresetBtn").textContent = managingOsdPresets ? "完成" : "管理";
  }
  const builtinsHtml = BUILTIN_OSD_PRESETS.map(p =>
    `<button type="button" class="osd-preset${managingOsdPresets ? " locked" : ""}" data-preset="${p.id}" title="${escHtmlKey(p.title)}">` +
      `<strong>${escHtmlKey(p.name)}</strong>` +
      (managingOsdPresets ? `<span class="osd-preset-tag">内置</span>` : "") +
    `</button>`
  ).join("");
  const customsHtml = customOsdPresets.map(p =>
    `<button type="button" class="osd-preset custom" data-preset="${escHtmlKey(p.id)}" title="${escHtmlKey(formatOsdPresetTitle(p.config))}">` +
      `<strong>${escHtmlKey(p.name)}</strong>` +
      `<span class="osd-preset-tools">` +
        `<span class="osd-preset-tool" data-action="rename" title="重命名">✎</span>` +
        `<span class="osd-preset-tool" data-action="overwrite" title="用当前设置覆盖此预设">↻</span>` +
      `</span>` +
      `<span class="osd-preset-del" data-action="delete" title="删除此预设">×</span>` +
    `</button>`
  ).join("");
  box.innerHTML = builtinsHtml + customsHtml;
  updateOsdPresetActive();
}
function openOsdPresetForm(presetToRename = null) {
  const form = $("osdPresetForm"), inp = $("osdPresetNameInput");
  if (!form || !inp) return;
  editingOsdPresetId = presetToRename ? presetToRename.id : null;
  inp.classList.remove("err");
  inp.value = presetToRename ? presetToRename.name : "";
  inp.placeholder = presetToRename ? "输入新的预设名称" : "输入预设名称，例如：直播讲解 / 游戏录屏";
  form.classList.remove("hide");
  setTimeout(() => { inp.focus(); if (presetToRename) inp.select(); }, 20);
}
function closeOsdPresetForm() {
  editingOsdPresetId = null;
  if ($("osdPresetForm")) $("osdPresetForm").classList.add("hide");
  if ($("osdPresetNameInput")) {
    $("osdPresetNameInput").value = "";
    $("osdPresetNameInput").classList.remove("err");
  }
}
function submitOsdPresetForm() {
  const inp = $("osdPresetNameInput");
  if (!inp) return;
  const name = inp.value.trim();
  if (!name) {
    inp.classList.add("err");
    inp.focus();
    return;
  }
  if (editingOsdPresetId) {
    const target = customOsdPresets.find(p => p.id === editingOsdPresetId);
    if (target) target.name = name;
  } else {
    const id = "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    customOsdPresets.push({
      id,
      name,
      config: {
        mode: state.osd.mode,
        show_mouse: !!state.osd.show_mouse,
        position: state.osd.position,
        style: state.osd.style,
        size: state.osd.size,
        duration_ms: Number(state.osd.duration_ms) || 1500,
        max_lines: Number(state.osd.max_lines) || 4,
      },
    });
  }
  saveCustomOsdPresets();
  closeOsdPresetForm();
  renderOsdPresets();
}
function loadOsdMonitors() {
  const sel = $("osdMonitorSel");
  if (!sel || !hasTauri()) return;
  invoke("list_monitors").then(list => {
    const cur = state.osd.monitor || "cursor";
    sel.innerHTML = "";
    const addOpt = (val, text) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = text;
      sel.appendChild(o);
    };
    addOpt("cursor", "跟随鼠标（推荐）");
    addOpt("primary", "仅主显示器");
    if (Array.isArray(list)) {
      list.forEach((m, idx) => {
        const tag = m.is_primary ? " · 主屏" : "";
        const label = `${m.name || ("显示器 " + (idx + 1))} (${m.width}×${m.height}${tag})`;
        addOpt(String(m.id), label);
      });
    }
    if (cur.startsWith("hw:") && ![...sel.options].some(o => o.value === cur)) {
      addOpt(cur, "已离线显示器（当前回退主屏）");
    }
    sel.value = [...sel.options].some(o => o.value === cur) ? cur : "cursor";
  }).catch(() => {});
}
let osdShortcutRecording = false;
function formatShortcutDisplay(sc) {
  if (!sc) return "未设置";
  if (!state.isMac) return sc;
  return sc
    .replace(/\bCtrl\b/g, "⌃")
    .replace(/\bAlt\b/g, "⌥")
    .replace(/\bShift\b/g, "⇧")
    .replace(/\bMeta\b/g, "⌘");
}
function stopShortcutRecording() {
  if (!osdShortcutRecording) return;
  osdShortcutRecording = false;
  if (hasTauri()) invoke("set_shortcut_recording", { recording: false }).catch(() => {});
  syncOsdUI();
}
function keyEventToShortcutStr(e) {
  const code = e.code || "";
  const key = e.key || "";
  if (["Control", "Alt", "Shift", "Meta"].includes(key)) return null;
  let token = "";
  if (/^Key([A-Z])$/.test(code)) token = code.slice(3);
  else if (/^Digit([0-9])$/.test(code)) token = code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(code)) token = code;
  else {
    const map = {
      Space: "Space", Enter: "Enter", Tab: "Tab", Backspace: "Backspace",
      Delete: "Del", Insert: "Ins", Home: "Home", End: "End",
      PageUp: "PgUp", PageDown: "PgDn", ArrowUp: "Up", ArrowDown: "Down",
      ArrowLeft: "Left", ArrowRight: "Right", Minus: "-", Equal: "=",
      BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";",
      Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`"
    };
    token = map[code] || "";
  }
  if (!token) return null;
  const isFn = /^F([1-9]|1[0-2])$/.test(token);
  const hasMod = e.ctrlKey || e.altKey || e.metaKey;
  if (!hasMod && !isFn) return null;
  const parts = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Meta");
  parts.push(token);
  return parts.join("+");
}
function syncOsdUI() {
  const on = state.osdEnabled;
  $("osdSwitch").classList.toggle("on", on);
  document.querySelector("#view-osd .osd-grid")?.classList.toggle("is-off", !on);
  $("osdMouseSwitch").classList.toggle("on", !!state.osd.show_mouse);
  if ($("osdHidePwdSwitch")) $("osdHidePwdSwitch").classList.toggle("on", state.osd.hide_in_password !== false);
  if ($("osdFullscreenSwitch")) $("osdFullscreenSwitch").classList.toggle("on", state.osd.always_on_fullscreen !== false);
  if ($("osdShortcutBtn")) {
    const sc = state.osd.toggle_shortcut || "";
    const btn = $("osdShortcutBtn");
    btn.classList.toggle("recording", osdShortcutRecording);
    btn.classList.toggle("empty", !osdShortcutRecording && !sc);
    btn.textContent = osdShortcutRecording ? "请按下组合键… (Esc 取消)" : formatShortcutDisplay(sc);
    if ($("osdShortcutClear")) $("osdShortcutClear").classList.toggle("hide", !sc || osdShortcutRecording);
  }
  if ($("osdMonitorSel")) {
    const cur = state.osd.monitor || "cursor";
    if ([...$("osdMonitorSel").options].some(o => o.value === cur)) $("osdMonitorSel").value = cur;
  }
  if ($("osdTapModSwitch")) $("osdTapModSwitch").classList.toggle("on", state.osd.show_tap_mod !== false);
  if ($("osdMergeRepSwitch")) $("osdMergeRepSwitch").classList.toggle("on", state.osd.merge_repeat !== false);
  document.querySelectorAll("#osdModeSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.osd.mode));
  document.querySelectorAll("#osdPosSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.osd.position));
  document.querySelectorAll("#osdStyleSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.osd.style));
  document.querySelectorAll("#osdSizeSeg button").forEach(b => b.classList.toggle("on", b.dataset.val === state.osd.size));
  document.querySelectorAll("#mockBgSeg button").forEach(b => b.classList.toggle("on", b.dataset.bg === state.mockBg));
  const edge = Math.max(8, Math.min(160, Number(state.osd.edge_offset) || 28));
  if ($("osdEdgeInput")) $("osdEdgeInput").value = edge;
  document.querySelectorAll("#osdEdgeChips button").forEach(b => b.classList.toggle("on", Number(b.dataset.val) === edge));
  const op = Math.max(40, Math.min(100, Number(state.osd.opacity) || 92));
  if ($("osdOpInput")) $("osdOpInput").value = op;
  document.querySelectorAll("#osdOpacityChips button").forEach(b => b.classList.toggle("on", Number(b.dataset.val) === op));
  updateOsdPresetActive();
  const lines = Math.max(1, Math.min(8, Number(state.osd.max_lines) || 4));
  $("osdLinesInput").value = lines;
  if ($("osdLinesText")) $("osdLinesText").textContent = `最多同时显示 ${lines} 条，连打自动向上平滑堆叠`;
  const durSec = Math.max(0.5, Math.min(10, (Number(state.osd.duration_ms) || 1500) / 1000));
  $("osdDurInput").value = durSec.toFixed(1);
  if ($("osdDurText")) $("osdDurText").textContent = `${durSec.toFixed(1)} 秒后自动淡出`;
  renderOsdPreview();
}
function renderOsdPreview() {
  const m = $("desktopMock");
  m.className = `desktop-mock bg-${state.mockBg || "light"} pos-${state.osd.position}`;
  const edge = Math.max(8, Math.min(160, Number(state.osd.edge_offset) || 28));
  const mockPad = Math.max(8, Math.min(112, Math.round(6 + edge * 0.72)));
  m.style.padding = `${mockPad}px 22px`;
  const limit = Math.max(1, Math.min(6, Number(state.osd.max_lines) || 4));
  const baseAlpha = Math.max(0.4, Math.min(1, (Number(state.osd.opacity) || 92) / 100));
  const list = mockSamples.slice(-limit);
  $("mockStack").innerHTML = list.map((it, idx) => {
    const age = list.length - 1 - idx;
    const op = Math.max(0.35, (1 - age * 0.14) * baseAlpha).toFixed(2);
    const showRep = state.osd.merge_repeat !== false && it.rep > 1;
    return `<div class="mock-pill st-${state.osd.style} sz-${state.osd.size}" style="opacity:${op}">` +
      it.caps.map((c, i) => (i > 0 ? '<span style="opacity:.45">+</span>' : "") + `<span class="mock-cap${c.mod ? " mod" : ""}">${c.t}</span>`).join("") +
      (showRep ? `<span style="color:var(--accent);font-size:.82em;padding-right:1px">×${it.rep}</span>` : "") +
      `</div>`;
  }).join("");
}
function updateOsd(patch) {
  state.osd = { ...state.osd, ...patch };
  syncOsdUI();
  if (hasTauri()) invoke("set_osd_config", { config: state.osd }).catch(() => {});
}
function toggleOsdNow() {
  if (!hasTauri()) { state.osdEnabled = !state.osdEnabled; syncOsdUI(); return; }
  invoke("toggle_osd", { enabled: !state.osdEnabled }).then(on => { state.osdEnabled = !!on; syncOsdUI(); }).catch(() => {});
}
$("osdSwitch").onclick = toggleOsdNow;
$("osdModeSeg").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ mode: b.dataset.val }); };
$("osdMouseSwitch").onclick = () => updateOsd({ show_mouse: !state.osd.show_mouse });
$("osdPosSeg").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ position: b.dataset.val }); };
if ($("osdMonitorSel")) $("osdMonitorSel").onchange = e => updateOsd({ monitor: e.target.value });
$("osdStyleSeg").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ style: b.dataset.val }); };
$("osdSizeSeg").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ size: b.dataset.val }); };
const clampDurMs = sec => Math.round(Math.max(0.5, Math.min(10, Number(sec) || 1.5)) * 1000);
const clampLines = n => Math.round(Math.max(1, Math.min(8, Number(n) || 4)));
const clampEdge = n => Math.round(Math.max(8, Math.min(160, Number(n) || 28)));
const clampOpacity = n => Math.round(Math.max(40, Math.min(100, Number(n) || 92)));
$("osdDurInput").onchange = e => updateOsd({ duration_ms: clampDurMs(e.target.value) });
$("osdDurDec").onclick = () => updateOsd({ duration_ms: clampDurMs((state.osd.duration_ms || 1500) / 1000 - 0.1) });
$("osdDurInc").onclick = () => updateOsd({ duration_ms: clampDurMs((state.osd.duration_ms || 1500) / 1000 + 0.1) });
$("osdLinesInput").onchange = e => updateOsd({ max_lines: clampLines(e.target.value) });
$("osdLinesDec").onclick = () => updateOsd({ max_lines: clampLines((state.osd.max_lines || 4) - 1) });
$("osdLinesInc").onclick = () => updateOsd({ max_lines: clampLines((state.osd.max_lines || 4) + 1) });
if ($("osdEdgeChips")) $("osdEdgeChips").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ edge_offset: clampEdge(b.dataset.val) }); };
if ($("osdEdgeInput")) $("osdEdgeInput").onchange = e => updateOsd({ edge_offset: clampEdge(e.target.value) });
if ($("osdEdgeDec")) $("osdEdgeDec").onclick = () => updateOsd({ edge_offset: clampEdge((state.osd.edge_offset || 28) - 4) });
if ($("osdEdgeInc")) $("osdEdgeInc").onclick = () => updateOsd({ edge_offset: clampEdge((state.osd.edge_offset || 28) + 4) });
if ($("osdOpacityChips")) $("osdOpacityChips").onclick = e => { const b = e.target.closest("button"); if (b) updateOsd({ opacity: clampOpacity(b.dataset.val) }); };
if ($("osdOpInput")) $("osdOpInput").onchange = e => updateOsd({ opacity: clampOpacity(e.target.value) });
if ($("osdOpDec")) $("osdOpDec").onclick = () => updateOsd({ opacity: clampOpacity((state.osd.opacity || 92) - 5) });
if ($("osdOpInc")) $("osdOpInc").onclick = () => updateOsd({ opacity: clampOpacity((state.osd.opacity || 92) + 5) });
if ($("osdTapModSwitch")) $("osdTapModSwitch").onclick = () => updateOsd({ show_tap_mod: state.osd.show_tap_mod === false });
if ($("osdMergeRepSwitch")) $("osdMergeRepSwitch").onclick = () => updateOsd({ merge_repeat: state.osd.merge_repeat === false });
if ($("osdHidePwdSwitch")) $("osdHidePwdSwitch").onclick = () => updateOsd({ hide_in_password: state.osd.hide_in_password === false });
if ($("osdFullscreenSwitch")) $("osdFullscreenSwitch").onclick = () => updateOsd({ always_on_fullscreen: state.osd.always_on_fullscreen === false });
if ($("osdShortcutBtn")) {
  $("osdShortcutBtn").onclick = () => {
    if (osdShortcutRecording) { stopShortcutRecording(); return; }
    osdShortcutRecording = true;
    if (hasTauri()) invoke("set_shortcut_recording", { recording: true }).catch(() => {});
    syncOsdUI();
  };
}
if ($("osdShortcutClear")) {
  $("osdShortcutClear").onclick = () => {
    stopShortcutRecording();
    updateOsd({ toggle_shortcut: "" });
  };
}
window.addEventListener("keydown", e => {
  if (!osdShortcutRecording) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
    stopShortcutRecording();
    return;
  }
  const sc = keyEventToShortcutStr(e);
  if (sc) {
    osdShortcutRecording = false;
    if (hasTauri()) invoke("set_shortcut_recording", { recording: false }).catch(() => {});
    updateOsd({ toggle_shortcut: sc });
  }
}, true);
window.addEventListener("blur", () => { if (osdShortcutRecording) stopShortcutRecording(); });
$("mockBgSeg").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  state.mockBg = b.dataset.bg; safeSet("kt.mockBg", state.mockBg);
  syncOsdUI();
};
$("mockKeyBtn").onclick = () => {
  const presets = [
    { caps: [{ t: state.isMac ? "⌘" : "Ctrl", mod: true }, { t: "S" }], rep: 1 },
    { caps: [{ t: state.isMac ? "⌘" : "Ctrl", mod: true }, { t: state.isMac ? "⇧" : "Shift", mod: true }, { t: "P" }], rep: 1 },
    { caps: [{ t: "Esc" }], rep: 2 }
  ];
  mockSamples.push(presets[Math.floor(Math.random() * presets.length)]);
  if (mockSamples.length > 8) mockSamples.shift();
  renderOsdPreview();
};
$("mockMouseBtn").onclick = () => {
  const presets = [
    { caps: [{ t: state.isMac ? "⌘" : "Ctrl", mod: true }, { t: "滚轮↑" }], rep: 3 },
    { caps: [{ t: "右键" }], rep: 1 },
    { caps: [{ t: "左键" }], rep: 2 }
  ];
  mockSamples.push(presets[Math.floor(Math.random() * presets.length)]);
  if (mockSamples.length > 8) mockSamples.shift();
  renderOsdPreview();
};
if ($("osdAddPresetBtn")) {
  $("osdAddPresetBtn").onclick = () => openOsdPresetForm(null);
}
if ($("osdManagePresetBtn")) {
  $("osdManagePresetBtn").onclick = () => {
    managingOsdPresets = !managingOsdPresets;
    if (!managingOsdPresets && editingOsdPresetId) closeOsdPresetForm();
    renderOsdPresets();
  };
}
if ($("osdPresetSaveBtn")) $("osdPresetSaveBtn").onclick = submitOsdPresetForm;
if ($("osdPresetCancelBtn")) $("osdPresetCancelBtn").onclick = closeOsdPresetForm;
if ($("osdPresetNameInput")) {
  $("osdPresetNameInput").oninput = e => e.target.classList.remove("err");
  $("osdPresetNameInput").onkeydown = e => {
    if (e.key === "Enter") { e.preventDefault(); submitOsdPresetForm(); }
    else if (e.key === "Escape") { e.preventDefault(); closeOsdPresetForm(); }
  };
}
if ($("osdPresets")) {
  $("osdPresets").onclick = e => {
    const act = e.target.closest("[data-action]");
    const b = e.target.closest(".osd-preset");
    if (!b) return;
    const id = b.dataset.preset;
    if (act) {
      e.stopPropagation();
      const action = act.dataset.action;
      if (action === "delete") {
        customOsdPresets = customOsdPresets.filter(p => p.id !== id);
        if (editingOsdPresetId === id) closeOsdPresetForm();
        saveCustomOsdPresets();
        renderOsdPresets();
      } else if (action === "rename") {
        const target = customOsdPresets.find(p => p.id === id);
        if (target) openOsdPresetForm(target);
      } else if (action === "overwrite") {
        const target = customOsdPresets.find(p => p.id === id);
        if (target) {
          target.config = {
            mode: state.osd.mode,
            show_mouse: !!state.osd.show_mouse,
            position: state.osd.position,
            style: state.osd.style,
            size: state.osd.size,
            duration_ms: Number(state.osd.duration_ms) || 1500,
            max_lines: Number(state.osd.max_lines) || 4,
          };
          saveCustomOsdPresets();
          renderOsdPresets();
        }
      }
      return;
    }
    const p = findOsdPreset(id);
    if (!p) return;
    if (managingOsdPresets) {
      if (id.startsWith("u_")) openOsdPresetForm(p);
      return;
    }
    updateOsd(p.config);
  };
}
renderOsdPresets();
document.addEventListener("keydown", e => {
  if (state.tab !== "osd") return;
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
  const caps = [];
  const pureShift = e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1 && e.key !== " ";
  if (e.metaKey) caps.push({ t: state.isMac ? "⌘" : "Win", mod: true });
  if (e.ctrlKey) caps.push({ t: state.isMac ? "⌃" : "Ctrl", mod: true });
  if (e.altKey) caps.push({ t: state.isMac ? "⌥" : "Alt", mod: true });
  if (e.shiftKey && !pureShift) caps.push({ t: state.isMac ? "⇧" : "Shift", mod: true });
  const keyName = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  caps.push({ t: keyName, mod: false });
  const sig = caps.map(c => c.t).join("+");
  const last = mockSamples[mockSamples.length - 1];
  if (last && last.caps.map(c => c.t).join("+") === sig) {
    last.rep = (last.rep || 1) + 1;
  } else {
    mockSamples.push({ caps, rep: 1 });
    if (mockSamples.length > 8) mockSamples.shift();
  }
  renderOsdPreview();
});

/* ---------- data loading & demo ---------- */
function demoData() {
  let s = 20261207;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const w = {
    E:12.7,T:9.1,A:8.2,O:7.5,I:7,N:6.7,S:6.3,H:6.1,R:6,D:4.3,L:4,C:2.8,U:2.8,M:2.4,W:2.4,F:2.2,G:2,Y:2,P:1.9,B:1.5,V:1,K:.8,J:.45,X:.35,Q:.25,Z:.2,
    "1":5.4,"2":4.2,"3":.8,"4":.08,"5":1.2,"6":6.2,"7":.12,"8":5.8,"9":.45,"0":4.6,
    F1:.15,F2:4.8,F3:.6,F4:1.9,F5:5.6,F6:.05,F7:.04,F8:.45,F9:.08,F10:.35,F11:1.6,F12:3.9,
    Space:18,Backspace:6,Enter:3,LShift:3.5,RShift:.9,LCtrl:2.4,RCtrl:.3,LAlt:.7,RAlt:.2,LWin:.35,Tab:1.0,Caps:.45,Esc:.7,
    "`":.35,"-":.7,"=":.55,"[":.55,"]":.55,"\\":.3,";":.75,"'":.6,",":1.2,".":1.3,"/":.75,
    Del:.65,Home:.3,End:.35,PgUp:.2,PgDn:.25,PrtSc:.15,
    Left:.65,Right:.65,Up:.55,Down:.55,
    Num0:4.2,Num1:3.6,Num2:.7,Num3:.35,Num4:.06,Num5:5.2,Num6:1.1,Num7:.08,Num8:4.8,Num9:.15,NumEnter:1.4,"Num+":.45,"Num-":.35,"Num*":.12,"Num/":.15,"Num.":.5,
    VolUp:.55,VolDn:.48,Mute:.18
  };
  const tw = Object.values(w).reduce((a, b) => a + b, 0);
  const days = {}, today = new Date();
  for (let i = 0; i < 370; i++) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    if (i > 0 && rnd() < (weekend ? .42 : .08)) continue;
    const total = Math.round((weekend ? 1600 : 4800) * (.4 + rnd() * 1.2));
    const keys = {};
    for (const [k, v] of Object.entries(w)) {
      if (VK[k] === undefined) continue;
      const n = Math.round(total * v / tw * (.65 + rnd() * .7));
      if (n) keys[VK[k]] = n;
    }
    const mouse = {
      1001: Math.round(total * .18),
      1002: Math.round(total * .04),
      1003: Math.round(total * .012),
      1004: Math.round(total * .015),
      1005: Math.round(total * .009),
      1006: Math.round(total * .06),
      1007: Math.round(total * .07)
    };
    const hours = new Array(24).fill(0);
    for (let h = 9; h <= 22; h++) hours[h] = Math.round((total / 14) * (h === 10 || h === 15 || h === 21 ? 1.6 : .6 + rnd() * .8));
    days[iso(d)] = { total: Object.values(keys).reduce((a, b) => a + b, 0), mouse_total: Object.values(mouse).reduce((a, b) => a + b, 0), hours, keys, mouse };
  }
  return days;
}

function paintAll() {
  paintHeat();
  if (state.tab === "trend") paintTrends();
  if (state.tab === "osd") renderOsdPreview();
  if (state.tab === "labs") {
    renderLabsDevices();
    // Skip expensive full-canvas track redraw on high-frequency key/mouse ticks
    if (!state._skipOverviewAnim) renderLabsTracks();
  }
}

/* ---------- LABS TAB: MULTI-DEVICE & CURSOR TRACKS ---------- */
const escHtml = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function fmtMeters(m) {
  if (isPrivacyFull()) return "•••";
  if (!m || m < 0.01) return "0 m";
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  return `${m.toFixed(m >= 100 ? 1 : 2)} m`;
}

function bindLabsKpi(elId, rawText, funText, hoverTitle) {
  const el = $(elId);
  if (!el) return;
  const kpi = el.closest(".labs-track-kpi, .labs-kpi");
  el.dataset.rawText = rawText;
  el.dataset.funText = funText;
  const showFun = el.dataset.showFun === "1";
  el.textContent = isPrivacyFull() ? "•••" : (showFun ? funText : rawText);
  el.style.fontSize = (!isPrivacyFull() && showFun) ? "13.5px" : "";
  el.style.whiteSpace = "nowrap";
  el.style.overflow = "hidden";
  el.style.textOverflow = "ellipsis";
  if (kpi) {
    kpi.style.cursor = "pointer";
    kpi.title = isPrivacyFull() ? "全隐私模式已隐藏具体数值" : hoverTitle;
    if (!kpi.dataset.boundFun) {
      kpi.dataset.boundFun = "1";
      kpi.onclick = () => {
        if (isPrivacyFull()) return;
        const next = el.dataset.showFun !== "1";
        el.dataset.showFun = next ? "1" : "0";
        el.textContent = next ? (el.dataset.funText || "") : (el.dataset.rawText || "");
        el.style.fontSize = next ? "13.5px" : "";
      };
    }
  }
}

function renderLabsDevices() {
  const listEl = $("labsDeviceList");
  if (!listEl) return;
  const today = state.today || iso(new Date());
  const activeDay = state.trackDate || today;
  const dayBucket = (state.days && state.days[activeDay]) || {};
  const distDp = Number(dayBucket.mouse_dist_dp || 0);
  const distRaw = Number(dayBucket.mouse_raw_dist || 0);
  const devs = state.inputDevices || {};
  const ids = Object.keys(devs);

  const screenM = (distDp / 96) * 0.0254;
  if ($("labsDistScreen")) {
    const funScreen = screenM < 0.01 ? "0 m"
      : screenM < 12 ? `≈ ${Math.max(1, Math.round(screenM / 1.2))}圈键盘`
      : screenM < 400 ? `≈ ${Math.max(1, Math.round(screenM / 3))}层楼高`
      : `≈ ${(screenM / 400).toFixed(1)}圈操场`;
    bindLabsKpi(
      "labsDistScreen",
      fmtMeters(screenM),
      funScreen,
      "屏幕光标累计移动距离（标准层高按 3 m、键盘周长 1.2 m、操场 400 m 估算）；点击卡片可切换趣味换算"
    );
    $("labsDistScreen").closest(".labs-track-kpi, .labs-kpi")?.classList.toggle("is-off", !state.trackMouse);
  }
  if ($("labsDistRaw")) {
    const clickTotal = Number(dayBucket.mouse_total || 0);
    const funClicks = clickTotal <= 0 ? "0 次"
      : clickTotal < 200 ? `≈ 翻${Math.max(1, Math.round(clickTotal / 15))}页书`
      : `≈ 点赞${Math.max(1, Math.round(clickTotal / 10))}轮`;
    bindLabsKpi(
      "labsDistRaw",
      fmt(clickTotal),
      funClicks,
      "该日鼠标按键与滚轮累计触发次数（含左/右键、侧键与滚轮）；点击卡片可切换趣味对比",
    );
    $("labsDistRaw").closest(".labs-track-kpi, .labs-kpi")?.classList.toggle("is-off", !state.trackMouse);
  }
  if ($("labsDevCount")) $("labsDevCount").textContent = `${ids.length} 台`;

  // Preserve active input focus while typing alias/DPI on live keystroke ticks
  if (listEl.contains(document.activeElement)) return;

  if (!ids.length) {
    listEl.innerHTML = `<div class="labs-track-empty">暂未检测到外设明细。<br>敲击键盘或移动点击鼠标约 30 秒后点击「刷新」即可查看。</div>`;
    return;
  }

  const dayShard = (state.labsDeviceMonth && state.labsDeviceMonth.days && state.labsDeviceMonth.days[today]) || {};
  const kbIco = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13H6.01M6 17H6.01M10 13H10.01M14 13H14.01M18 17H18.01M18 13H18.01M16 3V5H8V9M10 17H14M5.2 21H18.8C19.9201 21 20.4802 21 20.908 20.782C21.2843 20.5903 21.5903 20.2843 21.782 19.908C22 19.4802 22 18.9201 22 17.8V12.2C22 11.0799 22 10.5198 21.782 10.092C21.5903 9.71569 21.2843 9.40973 20.908 9.21799C20.4802 9 19.9201 9 18.8 9H5.2C4.07989 9 3.51984 9 3.09202 9.21799C2.71569 9.40973 2.40973 9.71569 2.21799 10.092C2 10.5198 2 11.0799 2 12.2V17.8C2 18.9201 2 19.4802 2.21799 19.908C2.40973 20.2843 2.71569 20.5903 3.09202 20.782C3.51984 21 4.0799 21 5.2 21Z"/></svg>`;
  const msIco = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6Zm0 4v2"/></svg>`;

  listEl.innerHTML = ids.map(id => {
    const d = devs[id] || {};
    const st = dayShard[id] || {};
    const isMouse = d.kind === "mouse";
    const title = d.alias || d.name || id;
    const devScreenM = ((Number(st.dist_dp || 0)) / 96) * 0.0254;
    const statHtml = isMouse
      ? `<span>今日点击/滚轮 <b>${pfmt(st.total || 0)}</b></span>
         <span>屏幕里程 <b>${fmtMeters(devScreenM)}</b></span>`
      : `<span>今日击键 <b>${pfmt(st.total || 0)}</b></span>
         <span>最近活跃 <b>${d.last_seen || today}</b></span>`;
    return `<div class="labs-dev-item" data-devid="${escHtml(id)}">
      <div class="labs-dev-top">
        <div class="labs-dev-meta">
          ${isMouse ? msIco : kbIco}
          <span class="labs-dev-title">${escHtml(title)}</span>
        </div>
        <span class="labs-dev-tag">${escHtml(d.vid_pid || id)}</span>
      </div>
      <div class="labs-dev-stats">${statHtml}</div>
      <div class="labs-dev-edit">
        <input type="text" class="labs-inp" data-role="alias" value="${escHtml(d.alias || "")}" placeholder="自定义别名（如 MX Master 4）" style="flex:1;min-width:130px">
        <button type="button" class="btn" data-role="save" style="height:28px;padding:0 10px">保存</button>
      </div>
    </div>`;
  }).join("");

  listEl.querySelectorAll('[data-role="save"]').forEach(btn => {
    btn.onclick = async () => {
      const card = btn.closest(".labs-dev-item");
      const id = card.dataset.devid;
      const alias = (card.querySelector('[data-role="alias"]')?.value || "").trim();
      const dpi = Number(state.inputDevices[id]?.dpi || 0);
      if (hasTauri()) {
        await invoke("update_input_device", { id, alias, dpi }).catch(() => {});
      }
      if (state.inputDevices[id]) {
        state.inputDevices[id].alias = alias;
        state.inputDevices[id].dpi = dpi;
      }
      renderLabsDevices();
    };
  });
}

function parseCssColorRgb(str) {
  const s = String(str || "").trim();
  if (s.startsWith("#")) {
    const h = s.length === 4 ? s[1]+s[1]+s[2]+s[2]+s[3]+s[3] : s.slice(1, 7);
    const n = parseInt(h, 16);
    if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  return [128, 204, 40];
}

function fmtDurationSec(sec) {
  if (isPrivacyFull()) return "•••";
  if (!sec || sec < 1) return "0 秒";
  const s = Math.round(sec);
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60), r = s % 60;
  if (m < 60) return r ? `${m} 分 ${r} 秒` : `${m} 分钟`;
  const h = Math.floor(m / 60), rm = m % 60;
  return `${h} 小时 ${rm} 分`;
}

function buildColormapLut(pal, accentRgb) {
  const lut = new Uint8Array(256 * 3);
  const [ar, ag, ab] = accentRgb;
  const stopsMap = {
    inferno: [
      [0.00,   7,   7,  12],
      [0.18,  43,  16,  85],
      [0.42, 130,  36, 118],
      [0.68, 224,  92,  72],
      [0.88, 252, 178,  84],
      [1.00, 253, 251, 206],
    ],
    ice: [
      [0.00,   6,  10,  18],
      [0.20,  13,  43,  82],
      [0.48,  30, 120, 180],
      [0.76,  94, 234, 212],
      [1.00, 244, 254, 252],
    ],
    accent: [
      [0.00,   9,  11,  14],
      [0.22, Math.round(ar * 0.25), Math.round(ag * 0.25), Math.round(ab * 0.25)],
      [0.58, ar, ag, ab],
      [0.84, Math.min(255, Math.round(ar * 0.75 + 80)), Math.min(255, Math.round(ag * 0.75 + 80)), Math.min(255, Math.round(ab * 0.75 + 80))],
      [1.00, 255, 255, 250],
    ],
    ink: [
      [0.00, 250, 249, 246],
      [0.25, 206, 204, 198],
      [0.55, 118, 116, 112],
      [0.82,  46,  45,  44],
      [1.00,  16,  16,  18],
    ],
  };
  const stops = stopsMap[pal] || stopsMap.inferno;
  for (let i = 0; i < 256; i++) {
    const t = Math.pow(i / 255, 0.72);
    let j = 0;
    while (j < stops.length - 2 && t > stops[j + 1][0]) j++;
    const s0 = stops[j], s1 = stops[j + 1];
    const u = Math.max(0, Math.min(1, (t - s0[0]) / Math.max(1e-6, s1[0] - s0[0])));
    lut[i * 3]     = Math.round(s0[1] + (s1[1] - s0[1]) * u);
    lut[i * 3 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * u);
    lut[i * 3 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * u);
  }
  return lut;
}

function loadOverlayColors() {
  if (!state.trackOverlayColors) {
    try { state.trackOverlayColors = JSON.parse(safeGet("kt.trackOverlayColors", "{}")) || {}; } catch { state.trackOverlayColors = {}; }
  }
  return state.trackOverlayColors;
}

function rgbToHex(rgb) {
  return "#" + rgb.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0")).join("");
}

function pickOverlayMonitorColors(mons, accentRgb, isLightPaper) {
  const custom = loadOverlayColors();
  const pool = isLightPaper
    ? [[22, 163, 74], [2, 132, 199], [217, 119, 6], [124, 58, 237], [219, 39, 119], [5, 150, 105]]
    : [[128, 204, 40], [56, 189, 248], [251, 146, 60], [192, 132, 252], [244, 114, 182], [52, 211, 153]];
  const chosen = [];
  for (let i = 0; i < mons.length; i++) {
    const m = mons[i];
    if (m && custom[m.id]) {
      chosen.push(parseCssColorRgb(custom[m.id]));
      continue;
    }
    let pick = pool[i % pool.length];
    chosen.push(pick);
  }
  return chosen;
}

function syncTrackPalDotsUI(mons, isMultiOverlay, overlayMonRgbs) {
  const wrap = $("trackPalDots");
  if (!wrap) return;
  wrap.querySelectorAll("button[data-pal]").forEach(b => {
    b.style.display = isMultiOverlay ? "none" : "";
  });
  if (!isMultiOverlay) {
    wrap.querySelectorAll(".labs-mon-color-wrap").forEach(el => el.remove());
    delete wrap.dataset.overlayKey;
    wrap.title = "轨迹配色";
    return;
  }
  wrap.title = "点击圆点自定义各屏幕叠合颜色";
  const key = mons.map(m => m.id).join("|");
  if (wrap.dataset.overlayKey !== key) {
    wrap.querySelectorAll(".labs-mon-color-wrap").forEach(el => el.remove());
    wrap.dataset.overlayKey = key;
    mons.forEach((m, i) => {
      const hex = rgbToHex(overlayMonRgbs[i] || [128, 204, 40]);
      const lbl = document.createElement("label");
      lbl.className = "labs-pal-dot labs-mon-color-wrap";
      lbl.style.position = "relative";
      lbl.style.display = "inline-block";
      lbl.style.background = hex;
      lbl.dataset.monId = m.id;
      lbl.title = `${m.name} 颜色（点击自定义）`;
      const inp = document.createElement("input");
      inp.type = "color";
      inp.value = hex;
      inp.style.cssText = "position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;border:0;padding:0;";
      inp.oninput = () => {
        const map = loadOverlayColors();
        map[m.id] = inp.value;
        safeSet("kt.trackOverlayColors", JSON.stringify(map));
        lbl.style.background = inp.value;
        renderLabsTracks();
      };
      lbl.appendChild(inp);
      wrap.appendChild(lbl);
    });
  } else {
    wrap.querySelectorAll(".labs-mon-color-wrap").forEach((lbl, i) => {
      const hex = rgbToHex(overlayMonRgbs[i] || [128, 204, 40]);
      lbl.style.background = hex;
      const inp = lbl.querySelector("input[type=color]");
      if (inp && document.activeElement !== inp) inp.value = hex;
    });
  }
}

function splitTrackStrokes(pts, rects, onlyMon = -1, maxDrawPts = 3500) {
  const strokes = [];
  const dwells = [];
  let cur = [];
  let prevMon = -1;
  let lastPx = 0, lastPy = 0;
  // Scale minimum pixel step with raw point count, then cap total vertices
  const minDistSq = pts.length > 25000 ? 12.25 : pts.length > 10000 ? 6.25 : pts.length > 3000 ? 2.25 : 0;
  const dwellGrid = new Map();
  let totalPts = 0;
  for (let i = 0; i < pts.length; i++) {
    const [mi, u, v, dt] = pts[i];
    if (onlyMon >= 0 && mi !== onlyMon) {
      if (cur.length > 1) strokes.push(cur);
      cur = [];
      prevMon = mi;
      continue;
    }
    const r = rects[mi] || rects[0];
    if (!r) continue;
    const px = r.x + (u / 1000) * r.w;
    const py = r.y + (v / 1000) * r.h;
    if (dt > 600 && (i > 0 || dt <= 1200)) {
      const gk = `${Math.round(px * 0.25)},${Math.round(py * 0.25)}`;
      const prevD = dwellGrid.get(gk);
      if (!prevD || dt > prevD[2]) dwellGrid.set(gk, [px, py, dt]);
    }
    if (i === 0 || mi !== prevMon || dt > 1200) {
      if (cur.length > 1) { strokes.push(cur); totalPts += cur.length; }
      cur = [[px, py]];
      lastPx = px;
      lastPy = py;
    } else {
      const dx = px - lastPx, dy = py - lastPy;
      if (minDistSq === 0 || (dx * dx + dy * dy) >= minDistSq) {
        cur.push([px, py]);
        lastPx = px;
        lastPy = py;
      }
    }
    prevMon = mi;
  }
  if (cur.length > 1) { strokes.push(cur); totalPts += cur.length; }

  // Hard cap total rendered vertices via uniform stride across strokes
  if (totalPts > maxDrawPts && maxDrawPts > 0) {
    const stride = Math.ceil(totalPts / maxDrawPts);
    for (let si = 0; si < strokes.length; si++) {
      const s = strokes[si];
      if (s.length <= 3) continue;
      const out = [s[0]];
      for (let j = stride; j < s.length - 1; j += stride) out.push(s[j]);
      out.push(s[s.length - 1]);
      strokes[si] = out;
    }
  }

  for (const d of dwellGrid.values()) dwells.push(d);
  if (dwells.length > 240) {
    dwells.sort((a, b) => b[2] - a[2]);
    dwells.length = 240;
  }
  return { strokes, dwells };
}

function traceSmoothStrokes(ctx, strokes) {
  // Batch stroke() calls to avoid WebKit CoreGraphics huge-path slowdown
  const BATCH = 250;
  let segs = 0;
  ctx.beginPath();
  for (const s of strokes) {
    if (s.length < 2) continue;
    ctx.moveTo(s[0][0], s[0][1]);
    if (s.length === 2) {
      ctx.lineTo(s[1][0], s[1][1]);
      segs++;
    } else {
      for (let i = 1; i < s.length - 1; i++) {
        const mx = (s[i][0] + s[i + 1][0]) * 0.5;
        const my = (s[i][1] + s[i + 1][1]) * 0.5;
        ctx.quadraticCurveTo(s[i][0], s[i][1], mx, my);
        if (++segs >= BATCH) {
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(mx, my);
          segs = 0;
        }
      }
      const last = s[s.length - 1];
      ctx.lineTo(last[0], last[1]);
      segs++;
    }
    if (segs >= BATCH) {
      ctx.stroke();
      ctx.beginPath();
      segs = 0;
    }
  }
  if (segs > 0) ctx.stroke();
}

let _dwellSprite = null;
function getDwellSprite() {
  if (_dwellSprite) return _dwellSprite;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const gctx = c.getContext("2d");
  const g = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(255,255,255,0.32)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 64, 64);
  _dwellSprite = c;
  return c;
}

function renderLabsTracks() {
  const sw = $("trackPathSwitch");
  if (sw) sw.classList.toggle("on", !!state.trackCursorPath);
  if ($("labsTrackCard")) $("labsTrackCard").classList.toggle("is-off", !state.trackCursorPath);
  const canvas = $("labsTrackCanvas");
  const empty = $("labsTrackEmpty");
  const meta = $("labsTrackMeta");
  if (!canvas || !empty) return;

  const data = state.labsTrackData;
  const pts = (data && Array.isArray(data.points)) ? data.points : [];
  const mons = (data && Array.isArray(data.monitors)) ? data.monitors : [];
  if (meta) {
    meta.innerHTML = `今日采样点：${isPrivacyFull() ? "•••" : fmt(pts.length)} · 屏幕数：${mons.length}<br>每 25ms 且移动 ≥ 8dp 才采样 · 纯本地存储，密码框自动暂停`;
  }

  // Compute speed & active move time from segment distances / dt_ms (cached by points signature)
  const kpiSig = `${data?.date || ""}:${pts.length}:${mons.length}`;
  let avgCmS = 0, peakCmS = 0, activeMs = 0;
  if (state._trackKpiCache && state._trackKpiCache.sig === kpiSig) {
    ({ avgCmS, peakCmS, activeMs } = state._trackKpiCache);
  } else {
    let totalCm = 0;
    for (let i = 1; i < pts.length; i++) {
      const [m1, u1, v1, dt] = pts[i];
      const [m0, u0, v0] = pts[i - 1];
      if (m1 !== m0 || dt <= 0 || dt > 1200) continue;
      const mon = mons[m1] || mons[0];
      const mw = (mon && mon.width) || 1920, mh = (mon && mon.height) || 1080;
      const dxPx = ((u1 - u0) / 1000) * mw;
      const dyPx = ((v1 - v0) / 1000) * mh;
      const distPx = Math.hypot(dxPx, dyPx);
      const distCm = distPx * 2.54 / 96;
      if (distCm > 45) continue;
      totalCm += distCm;
      activeMs += dt;
      if (dt >= 18) {
        const spd = distCm / (dt / 1000);
        if (spd < 500 && spd > peakCmS) peakCmS = spd;
      }
    }
    avgCmS = activeMs > 0 ? totalCm / (activeMs / 1000) : 0;
    state._trackKpiCache = { sig: kpiSig, avgCmS, peakCmS, activeMs };
  }
  const funAvg = avgCmS <= 0 ? "静止中"
    : avgCmS < 8 ? "≈ 蜗牛爬"
    : avgCmS < 22 ? "≈ 扫地机"
    : avgCmS < 45 ? "≈ 滑板车"
    : "≈ 贴地飞";
  bindLabsKpi(
    "labsSpeedAvg",
    `${avgCmS.toFixed(1)} cm/s`,
    funAvg,
    "活跃移鼠期间光标在屏幕上的平均移动速度（不含静止停顿）；点击卡片可切换趣味评价"
  );

  const peakMS = peakCmS / 100;
  const funPeak = peakMS <= 0 ? "0 m/s"
    : peakMS < 0.8 ? "≈ 蚂蚁冲"
    : peakMS < 2.0 ? "≈ 人类走"
    : peakMS < 4.0 ? "≈ 单车风"
    : "≈ 百米冲";
  bindLabsKpi(
    "labsSpeedPeak",
    `${peakMS.toFixed(2)} m/s`,
    funPeak,
    "单次采样区间内光标达到的最高瞬时甩鼠速度；点击卡片可切换趣味对比"
  );

  const activeSec = activeMs / 1000;
  const funTime = activeSec <= 0 ? "0 秒"
    : activeSec < 60 ? "≈ 等红灯"
    : activeSec < 600 ? `≈ ${Math.max(1, Math.round(activeSec / 30))}条视频`
    : activeSec < 1800 ? `≈ ${Math.max(1, Math.round(activeSec / 180))}碗泡面`
    : `≈ ${(activeSec / 2700).toFixed(1)}集剧`;
  bindLabsKpi(
    "labsMoveTime",
    fmtDurationSec(activeSec),
    funTime,
    "该日鼠标实际处于移动状态的累计有效时长（按每段采样间隔累加）；点击卡片可切换趣味对比"
  );

  if (!pts.length || !mons.length) {
    canvas.style.display = "none";
    empty.style.display = "";
    empty.innerHTML = state.trackCursorPath
      ? "轨迹记录已开启。<br>移动鼠标几秒后自动渲染今日轨迹。"
      : "轨迹记录默认关闭。<br>打开右上角开关并移动鼠标后，即可查看今日多屏轨迹。";
    return;
  }

  empty.style.display = "none";
  canvas.style.display = "block";
  const rectW = canvas.clientWidth || (canvas.parentElement ? canvas.parentElement.clientWidth - 16 : 0);
  if (!rectW) {
    requestAnimationFrame(() => renderLabsTracks());
    return;
  }
  const isDragging = !!state._trackDrag;
  const maxDrawPts = isDragging ? 1500 : 3500;
  const dpr = isDragging ? 1 : Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
  const cw = Math.max(320, rectW);
  const ch = 360;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext("2d");

  const styleMode = state.trackStyle || "nebula"; // "nebula" | "iograph"
  const pal = state.trackPalette || "accent";      // "accent" | "inferno" | "ice" | "ink"
  const isLightPaper = pal === "ink";
  const stageEl = $("labsTrackStage");
  if (stageEl) stageEl.style.background = isLightPaper ? "#FAF9F6" : (pal === "ice" ? "#060A12" : "#07070C");

  const cs = getComputedStyle(document.documentElement);
  const accentRgb = parseCssColorRgb((cs.getPropertyValue("--accent") || "#80CC28").trim());
  const mode = state.trackViewMode || "split";
  const pad = 12;

  const loadMonOffsets = () => {
    try { return JSON.parse(safeGet("kt.trackMonOffsets", "{}")) || {}; } catch { return {}; }
  };
  if (!state.trackMonOffsets) state.trackMonOffsets = loadMonOffsets();

  // Build monitor draw rectangles in logical px
  const rects = [];
  const labels = [];
  const isMultiOverlay = mode === "overlay" && mons.length > 1;
  const overlayMonRgbsPre = isMultiOverlay ? pickOverlayMonitorColors(mons, accentRgb, isLightPaper) : null;
  syncTrackPalDotsUI(mons, isMultiOverlay, overlayMonRgbsPre);
  if (mode === "overlay" || mons.length === 1) {
    const maxW = cw - pad * 2, maxH = ch - pad * 2 - 20;
    const seenBoxes = new Set();
    let outerRect = null;
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      const ratio = (m.width || 16) / (m.height || 9);
      let rw = maxW, rh = rw / ratio;
      if (rh > maxH) { rh = maxH; rw = rh * ratio; }
      const rx = (cw - rw) / 2, ry = (ch - rh) / 2 + 8;
      rects.push({ x: rx, y: ry, w: rw, h: rh, id: m.id, idx: i });
      if (!outerRect || rw * rh > outerRect.w * outerRect.h) outerRect = { x: rx, y: ry, w: rw, h: rh };
      const boxKey = `${Math.round(rw)}x${Math.round(rh)}`;
      if (!seenBoxes.has(boxKey)) {
        seenBoxes.add(boxKey);
        labels.push({
          x: rx, y: ry, w: rw, h: rh, idx: i,
          text: isMultiOverlay ? "" : `${m.name} (${m.width}×${m.height})`
        });
      }
    }
    if (isMultiOverlay && outerRect && labels.length) {
      const soloIdx0 = (typeof state.trackOverlaySolo === "number" && state.trackOverlaySolo >= 0 && state.trackOverlaySolo < mons.length) ? state.trackOverlaySolo : -1;
      labels[0].text = soloIdx0 >= 0
        ? `仅显示 ${mons[soloIdx0].name}（点击图例恢复叠合）`
        : `叠合投影（${mons.length} 块屏幕分色叠加）`;
      labels[0].labelX = outerRect.x + 5;
      labels[0].labelY = outerRect.y - 5;
    }
  } else {
    // Scale all monitors by one unified factor so relative resolution/size & orientation are faithful
    const gap = 14;
    const totalMonW = mons.reduce((s, m) => s + (m.width || 1920), 0);
    const maxMonH = mons.reduce((s, m) => Math.max(s, m.height || 1080), 1);
    const availW = cw - pad * 2 - gap * (mons.length - 1);
    const maxH = ch - pad * 2 - 18;
    const pxScale = Math.min(availW / Math.max(1, totalMonW), maxH / maxMonH);
    const drawnTotalW = totalMonW * pxScale + gap * (mons.length - 1);
    let curX = (cw - drawnTotalW) / 2;
    const baseY = (ch - maxMonH * pxScale) / 2 + 7;
    mons.forEach((m, idx) => {
      const rw = (m.width || 1920) * pxScale;
      const rh = (m.height || 1080) * pxScale;
      const defX = curX;
      const defY = baseY + (maxMonH * pxScale - rh) / 2;
      const off = state.trackMonOffsets[m.id] || { dx: 0, dy: 0 };
      const x = Math.max(4, Math.min(cw - rw - 4, defX + (off.dx || 0) * cw));
      const y = Math.max(18, Math.min(ch - rh - 4, defY + (off.dy || 0) * ch));
      rects.push({ x, y, w: rw, h: rh, defX, defY, id: m.id, idx });
      labels.push({ x, y, w: rw, h: rh, idx, text: `${m.name} (${m.width}×${m.height})` });
      curX += rw + gap;
    });
  }
  state._trackLayout = { mode, cw, ch, rects };
  state._trackOverlayLegendHits = [];

  const soloIdx = (isMultiOverlay && typeof state.trackOverlaySolo === "number" && state.trackOverlaySolo >= 0 && state.trackOverlaySolo < mons.length)
    ? state.trackOverlaySolo
    : -1;
  const activeMonIndices = isMultiOverlay
    ? (soloIdx >= 0 ? [soloIdx] : mons.map((_, i) => i))
    : null;
  const overlayMonRgbs = isMultiOverlay ? pickOverlayMonitorColors(mons, accentRgb, isLightPaper) : null;

  const trackSens = state.trackSensitivity || safeGet("kt.trackSens", "normal") || "normal";
  const sensCfg = trackSens === "low"
    ? { mult: 0.45, gamma: 1.45, dwellCap: 0.11 }
    : trackSens === "high"
      ? { mult: 1.15, gamma: 0.68, dwellCap: 0.22 }
      : { mult: 0.72, gamma: 1.08, dwellCap: 0.15 };
  const overlayAtten = (isMultiOverlay && activeMonIndices.length > 1)
    ? (1 / Math.sqrt(activeMonIndices.length))
    : 1;
  const densityScale = Math.max(0.16, Math.min(1.0, (2400 / Math.max(700, pts.length)) * sensCfg.mult * overlayAtten));

  const paintNebulaBuffer = (octx, off, strokes, dwells) => {
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.globalCompositeOperation = "source-over";
    octx.fillStyle = "#000000";
    octx.fillRect(0, 0, cw, ch);
    octx.globalCompositeOperation = "lighter";
    octx.lineCap = "round";
    octx.lineJoin = "round";

    // Soft density cloud pass
    octx.strokeStyle = `rgba(255,255,255,${(0.05 * densityScale).toFixed(3)})`;
    octx.lineWidth = 4.6;
    traceSmoothStrokes(octx, strokes);

    // Mid-glow pass
    octx.strokeStyle = `rgba(255,255,255,${(0.10 * densityScale).toFixed(3)})`;
    octx.lineWidth = 1.9;
    traceSmoothStrokes(octx, strokes);

    // Razor-sharp silky core pass
    octx.strokeStyle = `rgba(255,255,255,${(0.22 * densityScale).toFixed(3)})`;
    octx.lineWidth = 0.8;
    traceSmoothStrokes(octx, strokes);

    // Subtle dwell density hotspots via pre-rendered radial sprite
    const sprite = getDwellSprite();
    const baseAlpha = sensCfg.dwellCap * densityScale;
    for (const [dx, dy, dt] of dwells) {
      const rad = Math.min(18, 4 + Math.sqrt(dt / 220) * 2.2);
      octx.globalAlpha = Math.min(1, baseAlpha);
      octx.drawImage(sprite, dx - rad, dy - rad, rad * 2, rad * 2);
    }
    octx.globalAlpha = 1;
    return octx.getImageData(0, 0, off.width, off.height);
  };

  if (styleMode === "nebula") {
    const off = document.createElement("canvas");
    off.width = canvas.width;
    off.height = canvas.height;
    const octx = off.getContext("2d");
    const gExp = sensCfg.gamma;
    const gammaLut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      gammaLut[v] = gExp === 1 ? v : Math.min(255, Math.round(Math.pow(v / 255, gExp) * 255));
    }

    if (!isMultiOverlay) {
      const { strokes, dwells } = splitTrackStrokes(pts, rects, -1, maxDrawPts);
      const img = paintNebulaBuffer(octx, off, strokes, dwells);
      const buf = img.data;
      const lut = buildColormapLut(pal, accentRgb);
      for (let i = 0; i < buf.length; i += 4) {
        const idx = gammaLut[buf[i]] * 3;
        buf[i]     = lut[idx];
        buf[i + 1] = lut[idx + 1];
        buf[i + 2] = lut[idx + 2];
        buf[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      ctx.scale(dpr, dpr);
    } else {
      ctx.fillStyle = isLightPaper ? "#FAF9F6" : (pal === "ice" ? "#060A12" : "#07070C");
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = isLightPaper ? "multiply" : "screen";
      const alphaLut = new Uint8Array(256);
      const alphaPow = isLightPaper ? 0.72 : 0.52;
      const alphaMax = isLightPaper ? 230 : 255;
      for (let m = 1; m < 256; m++) {
        alphaLut[m] = Math.min(alphaMax, Math.round(Math.pow(m / 255, alphaPow) * alphaMax));
      }
      for (const mi of activeMonIndices) {
        const { strokes, dwells } = splitTrackStrokes(pts, rects, mi, maxDrawPts);
        if (!strokes.length && !dwells.length) continue;
        const img = paintNebulaBuffer(octx, off, strokes, dwells);
        const buf = img.data;
        const monRgb = overlayMonRgbs[mi];
        if (!isLightPaper) {
          const lut = buildColormapLut("accent", monRgb);
          for (let i = 0; i < buf.length; i += 4) {
            const rawV = buf[i];
            if (rawV === 0) { buf[i + 3] = 0; continue; }
            const mapped = gammaLut[rawV];
            const idx = mapped * 3;
            buf[i]     = lut[idx];
            buf[i + 1] = lut[idx + 1];
            buf[i + 2] = lut[idx + 2];
            buf[i + 3] = alphaLut[mapped];
          }
        } else {
          for (let i = 0; i < buf.length; i += 4) {
            const rawV = buf[i];
            if (rawV === 0) { buf[i + 3] = 0; continue; }
            const mapped = gammaLut[rawV];
            buf[i]     = monRgb[0];
            buf[i + 1] = monRgb[1];
            buf[i + 2] = monRgb[2];
            buf[i + 3] = alphaLut[mapped];
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.drawImage(off, 0, 0);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.scale(dpr, dpr);
    }
  } else {
    // IOGraphica-style minimalist art: ultra-fine silky pen lines + geometric dwell rings
    ctx.scale(dpr, dpr);
    ctx.fillStyle = isLightPaper ? "#FAF9F6" : (pal === "ice" ? "#060A12" : "#07070C");
    ctx.fillRect(0, 0, cw, ch);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const drawIoLayer = (strokes, dwells, rgb, forceColor) => {
      const [ar, ag, ab] = rgb;
      const lineCol = forceColor
        ? `rgba(${ar},${ag},${ab},${(0.42 * densityScale + 0.14).toFixed(3)})`
        : isLightPaper
          ? `rgba(24,24,27,${(0.36 * densityScale + 0.12).toFixed(3)})`
          : pal === "ice"
            ? `rgba(125,211,252,${(0.38 * densityScale + 0.1).toFixed(3)})`
            : pal === "inferno"
              ? `rgba(251,146,100,${(0.38 * densityScale + 0.1).toFixed(3)})`
              : `rgba(${ar},${ag},${ab},${(0.42 * densityScale + 0.1).toFixed(3)})`;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 0.72;
      traceSmoothStrokes(ctx, strokes);

      const dotFill = forceColor
        ? `rgba(${ar},${ag},${ab},0.16)`
        : isLightPaper
          ? `rgba(24,24,27,0.12)`
          : pal === "ice" ? "rgba(94,234,212,0.16)"
          : pal === "inferno" ? "rgba(252,190,98,0.18)"
          : `rgba(${ar},${ag},${ab},0.18)`;
      const dotRing = forceColor
        ? `rgba(${ar},${ag},${ab},0.68)`
        : isLightPaper
          ? `rgba(24,24,27,0.52)`
          : pal === "ice" ? "rgba(186,230,253,0.62)"
          : pal === "inferno" ? "rgba(253,224,148,0.68)"
          : `rgba(255,255,255,0.62)`;
      for (const [dx, dy, dt] of dwells) {
        const rad = Math.min(22, 2.8 + Math.sqrt(dt / 320) * 2.4);
        ctx.fillStyle = dotFill;
        ctx.strokeStyle = dotRing;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(dx, dy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = dotRing;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (!isMultiOverlay) {
      const { strokes, dwells } = splitTrackStrokes(pts, rects, -1, maxDrawPts);
      drawIoLayer(strokes, dwells, accentRgb, false);
    } else {
      for (const mi of activeMonIndices) {
        const { strokes, dwells } = splitTrackStrokes(pts, rects, mi, maxDrawPts);
        if (!strokes.length && !dwells.length) continue;
        drawIoLayer(strokes, dwells, overlayMonRgbs[mi], true);
      }
    }
  }

  // Draw crisp monitor frames & labels on top
  const dragIdx = state._trackDrag ? state._trackDrag.idx : -1;
  for (const f of labels) {
    const active = f.idx === dragIdx;
    ctx.strokeStyle = active
      ? (isLightPaper ? "rgba(24,24,27,0.55)" : "rgba(255,255,255,0.48)")
      : (isLightPaper ? "rgba(24,24,27,0.14)" : "rgba(255,255,255,0.13)");
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(f.x, f.y, f.w, f.h, 6);
    ctx.stroke();
    if (f.text) {
      ctx.fillStyle = isLightPaper ? "rgba(24,24,27,0.52)" : "rgba(255,255,255,0.46)";
      ctx.font = "10.5px sans-serif";
      ctx.fillText(f.text, f.labelX != null ? f.labelX : (f.x + 5), f.labelY != null ? f.labelY : (f.y - 5));
    }
  }
  if (isMultiOverlay && overlayMonRgbs) {
    ctx.font = "10.5px sans-serif";
    const rightEdge = Math.max(...labels.map(l => l.x + l.w)) - 4;
    const baseLegendY = Math.min(...labels.map(l => l.y)) - 5;
    let curRight = rightEdge;
    for (let mi = mons.length - 1; mi >= 0; mi--) {
      const m = mons[mi];
      const text = `${m.name}`;
      const tw = ctx.measureText(text).width;
      const itemW = tw + 14;
      const itemX = curRight - itemW;
      const isDimmed = soloIdx >= 0 && soloIdx !== mi;
      const [mr, mg, mb] = overlayMonRgbs[mi];
      ctx.save();
      ctx.globalAlpha = isDimmed ? 0.35 : 0.95;
      ctx.fillStyle = `rgb(${mr},${mg},${mb})`;
      ctx.beginPath();
      ctx.arc(itemX + 4, baseLegendY - 3.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isLightPaper ? "rgba(24,24,27,0.75)" : "rgba(255,255,255,0.75)";
      ctx.fillText(text, itemX + 11, baseLegendY);
      ctx.restore();
      state._trackOverlayLegendHits.push({ idx: mi, x: itemX - 3, y: baseLegendY - 12, w: itemW + 6, h: 16 });
      curRight = itemX - 10;
    }
  }
  if (meta) {
    const dragHint = mode === "split" && mons.length > 1 ? " · 可拖动屏幕排版（双击复位）" : "";
    meta.innerHTML = `今日采样点：${isPrivacyFull() ? "•••" : fmt(pts.length)} · 屏幕数：${mons.length}${dragHint}<br>每 25ms 且移动 ≥ 8dp 才采样 · 纯本地存储，密码框自动暂停`;
  }
}

/* Interactive drag-and-snap monitor arrangement on track canvas */
(() => {
  const c = $("labsTrackCanvas");
  if (!c) return;
  const hitMon = (mx, my) => {
    const lay = state._trackLayout;
    if (!lay || lay.mode !== "split" || !lay.rects || lay.rects.length < 2) return null;
    for (let i = lay.rects.length - 1; i >= 0; i--) {
      const r = lay.rects[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y - 16 && my <= r.y + r.h) return r;
    }
    return null;
  };
  const ptOf = e => {
    const b = c.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const hitOverlayLegend = (mx, my) => {
    const hits = state._trackOverlayLegendHits;
    if (!hits || !hits.length) return null;
    for (const h of hits) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) return h;
    }
    return null;
  };
  c.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const [mx, my] = ptOf(e);
    const lh = hitOverlayLegend(mx, my);
    if (lh) {
      state.trackOverlaySolo = state.trackOverlaySolo === lh.idx ? -1 : lh.idx;
      renderLabsTracks();
      return;
    }
    const r = hitMon(mx, my);
    if (!r) return;
    state._trackDrag = { idx: r.idx, id: r.id, sx: mx, sy: my, ox: r.x, oy: r.y, defX: r.defX, defY: r.defY, w: r.w, h: r.h };
    c.setPointerCapture(e.pointerId);
    c.style.cursor = "grabbing";
    renderLabsTracks();
  });
  let dragRaf = 0;
  const scheduleDragRender = () => {
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      renderLabsTracks();
    });
  };
  c.addEventListener("pointermove", e => {
    const [mx, my] = ptOf(e);
    const d = state._trackDrag;
    if (!d) {
      c.style.cursor = (hitOverlayLegend(mx, my) ? "pointer" : (hitMon(mx, my) ? "grab" : "default"));
      return;
    }
    const lay = state._trackLayout;
    if (!lay) return;
    let nx = d.ox + (mx - d.sx);
    let ny = d.oy + (my - d.sy);
    // Gentle magnetic snap (8px) to other monitors' edges & centers
    const SNAP = 8;
    for (const o of lay.rects) {
      if (o.idx === d.idx) continue;
      const xCands = [o.x, o.x + o.w + 8, o.x - d.w - 8, o.x + o.w - d.w, o.x + (o.w - d.w) / 2];
      const yCands = [o.y, o.y + o.h + 18, o.y - d.h - 18, o.y + o.h - d.h, o.y + (o.h - d.h) / 2];
      for (const tx of xCands) { if (Math.abs(nx - tx) < SNAP) { nx = tx; break; } }
      for (const ty of yCands) { if (Math.abs(ny - ty) < SNAP) { ny = ty; break; } }
    }
    nx = Math.max(4, Math.min(lay.cw - d.w - 4, nx));
    ny = Math.max(18, Math.min(lay.ch - d.h - 4, ny));
    state.trackMonOffsets = state.trackMonOffsets || {};
    state.trackMonOffsets[d.id] = { dx: (nx - d.defX) / lay.cw, dy: (ny - d.defY) / lay.ch };
    scheduleDragRender();
  });
  const endDrag = () => {
    if (!state._trackDrag) return;
    state._trackDrag = null;
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    c.style.cursor = "grab";
    safeSet("kt.trackMonOffsets", JSON.stringify(state.trackMonOffsets || {}));
    renderLabsTracks();
  };
  c.addEventListener("pointerup", endDrag);
  c.addEventListener("pointercancel", endDrag);
  c.addEventListener("dblclick", () => {
    if (!state._trackLayout || state._trackLayout.mode !== "split") return;
    state.trackMonOffsets = {};
    safeSet("kt.trackMonOffsets", "{}");
    renderLabsTracks();
  });
})();

let _labsRefreshing = false;
async function refreshLabsView(fromPoll = false) {
  if (_labsRefreshing) return;
  _labsRefreshing = true;
  try {
  const today = state.today || iso(new Date());
  const targetDay = state.trackDate || today;
  state.trackDate = targetDay;
  if ($("trackDateInput")) {
    $("trackDateInput").value = targetDay;
    $("trackDateInput").max = today;
  }
  const month = targetDay.slice(0, 7);
  const prevTrackSig = `${state.labsTrackData?.date || ""}:${state.labsTrackData?.points?.length || 0}`;
  if (hasTauri()) {
    try {
      const [snap, shard, tracks] = await Promise.all([
        invoke("get_snapshot"),
        invoke("get_device_month_stats", { month }),
        invoke("get_daily_tracks", { day: targetDay }),
      ]);
      if (snap) {
        state.days = snap.days || state.days;
        state.inputDevices = snap.input_devices || {};
        state.trackCursorPath = !!snap.track_cursor_path;
      }
      state.labsDeviceMonth = shard || null;
      state.labsTrackData = tracks || null;
    } catch {}
  } else {
    // Rich offline browser preview data for fast UI iteration
    if (!Object.keys(state.inputDevices || {}).length) {
      state.inputDevices = {
        kb_demo01: { kind: "keyboard", name: "ASUS (0B05:1854)", vid_pid: "0B05:1854", alias: "SANWA MK8", dpi: 0, first_seen: today, last_seen: today },
        ms_demo01: { kind: "mouse", name: "Logitech (046D:C548)", vid_pid: "046D:C548", alias: "MX Master 4", dpi: 1600, first_seen: today, last_seen: today },
        ms_demo02: { kind: "mouse", name: "Logitech (046D:B01D)", vid_pid: "046D:B01D", alias: "MX Ergo 轨迹球", dpi: 1000, first_seen: today, last_seen: today },
      };
    }
    if (state.days && state.days[today] && !state.days[today].mouse_dist_dp) {
      state.days[today].mouse_dist_dp = 268400;
      state.days[today].mouse_raw_dist = 892400;
    }
    if (!state.labsDeviceMonth) {
      state.labsDeviceMonth = {
        month,
        days: {
          [today]: {
            kb_demo01: { total: 6240 },
            ms_demo01: { total: 3120, dist_dp: 196200, raw_dist: 684000 },
            ms_demo02: { total: 980, dist_dp: 72200, raw_dist: 208400 },
          }
        }
      };
    }
    if (!state.labsTrackData) {
      state.trackCursorPath = true;
      const pts = [];
      let s = 42, rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      // Generate realistic clusters (editor center, left sidebar, top tabs, bottom taskbar)
      const hubs0 = [[520, 480], [180, 360], [780, 260], [420, 820], [640, 560], [300, 120], [860, 640], [500, 300], [220, 680]];
      const hubs1 = [[480, 420], [260, 280], [720, 560], [350, 740], [620, 220], [540, 620]];
      let x = 520, y = 480, mon = 0;
      for (let seg = 0; seg < 120; seg++) {
        if (rnd() < 0.25) mon = 1 - mon;
        const hubs = mon === 0 ? hubs0 : hubs1;
        const [bx, by] = hubs[Math.floor(rnd() * hubs.length)];
        const tx = bx + (rnd() - 0.5) * 90;
        const ty = by + (rnd() - 0.5) * 80;
        const steps = 16 + Math.floor(rnd() * 20);
        const cx = (x + tx) / 2 + (rnd() - 0.5) * 280;
        const cy = (y + ty) / 2 + (rnd() - 0.5) * 220;
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          // Smooth quadratic curve without jagged per-point jitter
          const nx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * tx;
          const ny = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ty;
          const dt = k === 1 && rnd() < 0.32 ? 1500 + Math.floor(rnd() * 4200) : 22 + Math.floor(rnd() * 42);
          pts.push([mon, Math.max(10, Math.min(990, Math.round(nx))), Math.max(10, Math.min(990, Math.round(ny))), dt]);
        }
        x = tx; y = ty;
      }
      state.labsTrackData = {
        date: today,
        monitors: [
          { id: "\\\\.\\DISPLAY1", name: "DISPLAY1", width: 2560, height: 1440 },
          { id: "\\\\.\\DISPLAY2", name: "DISPLAY2", width: 1920, height: 1080 }
        ],
        points: pts
      };
    }
  }
  renderLabsDevices();
  const nextTrackSig = `${state.labsTrackData?.date || ""}:${state.labsTrackData?.points?.length || 0}`;
  if (!fromPoll || nextTrackSig !== prevTrackSig) {
    renderLabsTracks();
  }
  } finally {
    _labsRefreshing = false;
  }
}

let labsPollTimer = null;
function startLabsAutoRefresh() {
  stopLabsAutoRefresh();
  if (state.tab !== "labs") return;
  labsPollTimer = setInterval(() => {
    if (state.tab !== "labs") { stopLabsAutoRefresh(); return; }
    if (document.visibilityState !== "visible" || state._trackDrag) return;
    const today = state.today || iso(new Date());
    if ((state.trackDate || today) !== today) return;
    if (state.trackCursorPath) refreshLabsView(true);
  }, 6000);
}
function stopLabsAutoRefresh() {
  if (labsPollTimer) { clearInterval(labsPollTimer); labsPollTimer = null; }
}

if ($("trackPathSwitch")) {
  $("trackPathSwitch").onclick = async () => {
    const next = !state.trackCursorPath;
    state.trackCursorPath = next;
    $("trackPathSwitch").classList.toggle("on", next);
    if (hasTauri()) {
      await invoke("set_track_cursor_path", { enabled: next }).catch(() => {});
    }
    if (next) startLabsAutoRefresh();
    renderLabsTracks();
  };
}
if ($("trackViewSeg")) {
  $("trackViewSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state.trackViewMode = b.dataset.val;
    $("trackViewSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    refreshLabsView();
  };
}
if ($("trackStyleSeg")) {
  $("trackStyleSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state.trackStyle = b.dataset.val;
    $("trackStyleSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    renderLabsTracks();
  };
}
if ($("trackSensSeg")) {
  const initSens = state.trackSensitivity || safeGet("kt.trackSens", "normal") || "normal";
  state.trackSensitivity = initSens;
  $("trackSensSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.val === initSens));
  $("trackSensSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state.trackSensitivity = b.dataset.val;
    safeSet("kt.trackSens", state.trackSensitivity);
    $("trackSensSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    renderLabsTracks();
  };
}
if ($("trackPalDots")) {
  $("trackPalDots").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state.trackPalette = b.dataset.pal;
    $("trackPalDots").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    renderLabsTracks();
  };
}
if ($("trackDateInput")) {
  $("trackDateInput").onchange = () => {
    state.trackDate = $("trackDateInput").value || (state.today || iso(new Date()));
    refreshLabsView();
  };
}
if ($("exportTrackPngBtn")) {
  $("exportTrackPngBtn").onclick = () => {
    const c = $("labsTrackCanvas");
    if (!c || c.style.display === "none") return;
    const a = document.createElement("a");
    a.download = `keytrace-tracks-${state.trackDate || state.today || "today"}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  };
}
if ($("labsRefreshDevBtn")) $("labsRefreshDevBtn").onclick = () => refreshLabsView();
if ($("labsRefreshTrackBtn")) $("labsRefreshTrackBtn").onclick = () => refreshLabsView();
if ($("openTracksDirBtn")) $("openTracksDirBtn").onclick = () => { if (hasTauri()) invoke("open_tracks_folder").catch(() => {}); };
if ($("clearTracksBtn")) {
  $("clearTracksBtn").onclick = async () => {
    const targetDay = state.trackDate || state.today || iso(new Date());
    if (hasTauri()) await invoke("clear_daily_tracks", { day: targetDay }).catch(() => {});
    state.labsTrackData = { date: targetDay, monitors: [], points: [] };
    renderLabsTracks();
  };
}

async function loadInitial() {
  if (hasTauri()) {
    try {
      const [data, info] = await Promise.all([invoke("get_snapshot"), invoke("get_platform_info")]);
      state.live = true;
      state.days = data.days || {};
      state.today = data.today || state.today;
      state.deviceId = data.device_id || "";
      state.deviceName = data.device_name || "";
      state.isMac = !!info.is_mac;
      state.osdEnabled = !!info.osd_enabled;
      state.autostart = !!info.autostart;
      if (info.version) state.appVersion = info.version;
      const savedBeta = safeGet("kt.betaUpdate", "");
      state.includeBetaUpdate = savedBeta ? savedBeta === "1" : String(state.appVersion || "").includes("-");
      state.dataPath = data.data_path || "";
      state.stylePath = data.style_path || "";
      if (data.lang) state.lang = data.lang;
      if (data.font) state.font = data.font;
      await refreshCustomLayouts();
      await refreshCustomMice();
      if (data.layout && LAYOUTS[data.layout]) state.layout = data.layout;
      if (data.mouse_layout && MOUSE_LAYOUTS[data.mouse_layout]) applyMouseLayout(data.mouse_layout);
      if (data.theme) state.theme = data.theme;
      if (data.palette) state.palette = data.palette;
      if (data.custom_color) state.customColor = data.custom_color;
      if (data.radius) state.radius = data.radius;
      if (data.sensitivity) state.sensitivity = data.sensitivity;
      if (data.key_style) state.keyStyle = data.key_style;
      state.showCounts = !!data.show_counts;
      state.trackMouse = !!data.track_mouse;
      state.trackCursorPath = !!data.track_cursor_path;
      state.inputDevices = data.input_devices || {};
      state.autoCheckUpdate = !!data.auto_check_update;
      if (data.osd) state.osd = { ...state.osd, ...data.osd };
      await refreshCustomFonts();
      $("permBar").classList.toggle("show", info.is_mac && !info.has_permission);
      $("autostartSwitch").classList.toggle("on", state.autostart);
      $("dataPathBox").textContent = state.dataPath || "默认数据目录";
      $("dataPathBox").title = state.dataPath || "";
      $("stylePathBox").textContent = state.stylePath || "默认样式目录";
      $("stylePathBox").title = state.stylePath || "";
      return;
    } catch {}
  }
  state.live = false;
  state.days = demoData();
  $("live").classList.add("demo");
  $("liveText").textContent = "预览数据";
  $("live").title = "预览数据";
  await refreshLabsView();
}

(async () => {
  renderFontOptions();
  applyAppearance();
  renderMenu(); renderMouseMenu(); buildCalendar(); buildBoard(); paintHeat(); syncOsdUI(); syncTabPill(true);
  new ResizeObserver(() => syncTabPill(true)).observe($("navTabs"));
  const syncHeatCollapse = () => {
    const vh = $("view-heat"), kb = $("kbCard"), ov = $("ovCard") || document.querySelector("#view-heat .card.ov");
    if (!vh || !kb || !ov || !vh.classList.contains("on")) return;
    const avail = vh.clientHeight - 10;
    const autoFold = avail > 0 && avail < 480;
    const collapsed = !!state.ovManualFold || autoFold;
    ov.classList.toggle("ov-collapsed", collapsed);
    const ovH = ov.offsetHeight || 52;
    kb.classList.toggle("kb-compact", collapsed && (avail - ovH) < 320);
    sizeBoard();
  };
  if ($("ovFoldBtn")) {
    $("ovFoldBtn").onclick = () => {
      state.ovManualFold = !state.ovManualFold;
      safeSet("kt.ovFold", state.ovManualFold ? "1" : "0");
      syncHeatCollapse();
      if (!state.ovManualFold) paintCalendar();
    };
  }
  syncHeatCollapse();
  new ResizeObserver(syncHeatCollapse).observe($("view-heat"));
  new ResizeObserver(sizeBoard).observe($("boardWrap"));
  const chartRo = new ResizeObserver(entries => {
    for (const ent of entries) {
      const el = ent.target;
      if (el._chartArgs && el.clientWidth > 0 && el.clientHeight > 0) {
        if (el._lastSize && Math.abs(el.clientWidth - el._lastSize.w) <= 2 && Math.abs(el.clientHeight - el._lastSize.h) <= 2) {
          continue;
        }
        renderBarLineSvg(el, el._chartArgs.data, { ...el._chartArgs.opts, animate: false });
      }
    }
  });
  ["ovSvgBox", "trendSvgBox", "hourSvgBox"].forEach(id => { if ($(id)) chartRo.observe($(id)); });
  await loadInitial();
  renderFontOptions();
  applyAppearance();
  renderMenu(); renderMouseMenu(); buildCalendar(); buildBoard(); paintAll(); syncOsdUI(); renderUpdateUI(); syncTabPill(true);
  if (hasTauri() && window.__TAURI__.event) {
    window.__TAURI__.event.listen("keytrace://update-progress", ({ payload }) => {
      if (!payload) return;
      state.update.phase = payload.stage === "downloading" ? "downloading" : "installing";
      state.update.downloaded = Number(payload.downloaded || 0);
      state.update.percent = typeof payload.percent === "number" ? payload.percent : null;
      renderUpdateUI();
    }).catch(() => {});
    if (state.autoCheckUpdate) {
      setTimeout(() => checkForUpdate(true), 2000);
    }
    window.__TAURI__.event.listen("keytrace://tick", ({ payload }) => {
      if (payload.day !== state.today) { state.today = payload.day; buildCalendar(); }
      const b = state.days[payload.day] || (state.days[payload.day] = { total: 0, mouse_total: 0, hours: new Array(24).fill(0), keys: {}, mouse: {} });
      if (!Array.isArray(b.hours) || b.hours.length !== 24) b.hours = new Array(24).fill(0);
      b.hours[payload.hour] = payload.hour_count;
      b.total = payload.total;
      b.mouse_total = payload.mouse_total;
      if (payload.is_mouse) {
        b.mouse = b.mouse || {};
        b.mouse[String(payload.vk)] = payload.key_count;
      } else {
        b.keys = b.keys || {};
        b.keys[String(payload.vk)] = payload.key_count;
      }
      state._skipOverviewAnim = true;
      paintAll();
      pulseTap(payload.vk, payload.is_mouse);
      state._skipOverviewAnim = false;
    }).catch(() => {});
    window.__TAURI__.event.listen("keytrace://osd-state", ({ payload }) => {
      state.osdEnabled = !!payload;
      syncOsdUI();
    }).catch(() => {});
  }
})();
})();
