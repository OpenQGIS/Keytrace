"use strict";
(() => {
const stage = document.getElementById("stage");
let cfg = { position: "bottom-center", style: "dark", size: "md", duration_ms: 1500, max_lines: 4 };
let items = [];

function applyConfig(next) {
  if (!next) return;
  cfg = { ...cfg, ...next };
  stage.className = "stage pos-" + (cfg.position || "bottom-center");
  const limit = Math.max(1, Math.min(6, Number(cfg.max_lines) || 4));
  while (items.length > limit) removeItem(items[0]);
  updateStackOpacity();
}

function updateStackOpacity() {
  const n = items.length;
  for (let i = 0; i < n; i++) {
    const age = n - 1 - i; // 0 = newest (bottom)
    const op = Math.max(0.42, 1 - age * 0.14);
    items[i].el.style.opacity = String(op.toFixed(2));
  }
}

function formatCaps(ev) {
  const parts = [];
  const m = ev.modifiers || {};
  if (m.ctrl) parts.push({ text: ev.is_mac ? "⌃" : "Ctrl", mod: true });
  if (m.alt) parts.push({ text: ev.is_mac ? "⌥" : "Alt", mod: true });
  if (m.shift) parts.push({ text: ev.is_mac ? "⇧" : "Shift", mod: true });
  if (m.meta) parts.push({ text: ev.is_mac ? "⌘" : "Win", mod: true });
  parts.push({ text: ev.label || "", mod: false });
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
  const last = items[items.length - 1];

  if (last && last.sig === sig) {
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
    removeItem(items[0]);
  }

  const el = document.createElement("div");
  el.className = `pill st-${cfg.style || "dark"} sz-${cfg.size || "md"}`;
  el.innerHTML = caps.map((c, i) =>
    (i > 0 ? '<span class="plus">+</span>' : "") +
    `<span class="cap${c.mod ? " mod" : ""}">${c.text}</span>`
  ).join("");
  stage.appendChild(el);

  const item = { sig, count: 1, el, fadeT: null, clearT: null };
  items.push(item);
  updateStackOpacity();
  scheduleFade(item);
}

if (window.__TAURI__ && window.__TAURI__.core) {
  window.__TAURI__.core.invoke("get_osd_config").then(applyConfig).catch(() => {});
}
if (window.__TAURI__ && window.__TAURI__.event) {
  window.__TAURI__.event.listen("keytrace://osd", ({ payload }) => showEvent(payload));
  window.__TAURI__.event.listen("keytrace://osd-config", ({ payload }) => applyConfig(payload));
}
})();
