"use strict";
(() => {
const stage = document.getElementById("stage");
let cfg = { position: "bottom-center", style: "dark", size: "md", duration_ms: 1500, max_lines: 4, opacity: 92, edge_offset: 28, show_tap_mod: true, merge_repeat: true };
let items = [];

function isTopPos() {
  return String(cfg.position || "").startsWith("top-");
}

function applyAccent(hex) {
  if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    document.documentElement.style.setProperty("--accent", hex);
  }
}

function applyConfig(next) {
  if (!next) return;
  cfg = { ...cfg, ...next };
  stage.className = "stage pos-" + (cfg.position || "bottom-center");
  const edge = Math.max(8, Math.min(160, Number(cfg.edge_offset) || 28));
  stage.style.padding = `${edge}px 24px`;
  const limit = Math.max(1, Math.min(6, Number(cfg.max_lines) || 4));
  while (items.length > limit) removeItem(items[0]);
  updateStackOpacity();
}

function updateStackOpacity() {
  const n = items.length;
  const baseAlpha = Math.max(0.4, Math.min(1, (Number(cfg.opacity) || 92) / 100));
  const top = isTopPos();
  for (let i = 0; i < n; i++) {
    const age = top ? i : (n - 1 - i); // newest is first when top, last when bottom
    const op = Math.max(0.35, (1 - age * 0.14) * baseAlpha);
    items[i].el.style.opacity = String(op.toFixed(2));
  }
}

const SHIFT_SYMBOL_MAP = {
  "/": "?", ".": ">", ",": "<", ";": ":", "'": "\"", "[": "{", "]": "}", "\\": "|",
  "-": "_", "=": "+", "`": "~",
  "1": "!", "2": "@", "3": "#", "4": "$", "5": "%", "6": "^", "7": "&", "8": "*", "9": "(", "0": ")"
};

function formatCaps(ev) {
  const parts = [];
  const m = ev.modifiers || {};
  const label = ev.label || "";
  const pureShift = !!m.shift && !m.ctrl && !m.alt && !m.meta && !ev.is_mouse;
  if (pureShift && SHIFT_SYMBOL_MAP[label]) {
    return [{ text: SHIFT_SYMBOL_MAP[label], mod: false }];
  }
  if (pureShift && /^[A-Z]$/.test(label)) {
    return [{ text: label, mod: false }];
  }
  if (m.ctrl) parts.push({ text: ev.is_mac ? "⌃" : "Ctrl", mod: true });
  if (m.alt) parts.push({ text: ev.is_mac ? "⌥" : "Alt", mod: true });
  if (m.shift) parts.push({ text: ev.is_mac ? "⇧" : "Shift", mod: true });
  if (m.meta) parts.push({ text: ev.is_mac ? "⌘" : "Win", mod: true });
  parts.push({ text: label, mod: !!ev.is_modifier });
  return parts;
}

function removeItem(item) {
  clearTimeout(item.fadeT);
  clearTimeout(item.clearT);
  if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
  items = items.filter(x => x !== item);
  updateStackOpacity();
}

function scheduleFade(item) {
  clearTimeout(item.fadeT);
  clearTimeout(item.clearT);
  const dur = Math.max(600, Math.min(4000, Number(cfg.duration_ms) || 1500));
  item.fadeT = setTimeout(() => item.el.classList.add("fade"), dur);
  item.clearT = setTimeout(() => removeItem(item), dur + 260);
}

function showEvent(ev) {
  const caps = formatCaps(ev);
  const sig = caps.map(c => c.text).join("+");
  const top = isTopPos();
  const last = top ? items[0] : items[items.length - 1];

  if (cfg.merge_repeat !== false && last && last.sig === sig) {
    last.count++;
    let rep = last.el.querySelector(".repeat");
    if (!rep) {
      rep = document.createElement("span");
      rep.className = "repeat";
      last.el.appendChild(rep);
    }
    rep.textContent = "×" + last.count;
    last.el.classList.remove("fade");
    scheduleFade(last);
    return;
  }

  const limit = Math.max(1, Math.min(6, Number(cfg.max_lines) || 4));
  while (items.length >= limit) {
    removeItem(top ? items[items.length - 1] : items[0]);
  }

  const el = document.createElement("div");
  el.className = `pill st-${cfg.style || "dark"} sz-${cfg.size || "md"}`;
  el.innerHTML = caps.map((c, i) =>
    (i > 0 ? '<span class="plus">+</span>' : "") +
    `<span class="cap${c.mod ? " mod" : ""}">${c.text}</span>`
  ).join("");
  if (top && stage.firstChild) {
    stage.insertBefore(el, stage.firstChild);
  } else {
    stage.appendChild(el);
  }

  const item = { sig, count: 1, el, fadeT: null, clearT: null };
  if (top) items.unshift(item);
  else items.push(item);
  updateStackOpacity();
  scheduleFade(item);
}

if (window.__TAURI__ && window.__TAURI__.core) {
  window.__TAURI__.core.invoke("get_osd_config").then(applyConfig).catch(() => {});
  window.__TAURI__.core.invoke("get_osd_accent").then(applyAccent).catch(() => {});
}
if (window.__TAURI__ && window.__TAURI__.event) {
  window.__TAURI__.event.listen("keytrace://osd", ({ payload }) => showEvent(payload));
  window.__TAURI__.event.listen("keytrace://osd-config", ({ payload }) => applyConfig(payload));
  window.__TAURI__.event.listen("keytrace://osd-accent", ({ payload }) => applyAccent(payload));
}
})();
