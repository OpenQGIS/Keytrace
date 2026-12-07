"use strict";
(() => {
const stage = document.getElementById("stage");
let currentCombo = "", repeatCount = 1, fadeTimer = null, clearTimer = null, currentEl = null;

function formatCaps(ev) {
  const parts = [];
  const m = ev.modifiers || {};
  if (m.ctrl) parts.push({text: ev.is_mac ? "⌃" : "Ctrl", mod: true});
  if (m.alt) parts.push({text: ev.is_mac ? "⌥" : "Alt", mod: true});
  if (m.shift) parts.push({text: ev.is_mac ? "⇧" : "Shift", mod: true});
  if (m.meta) parts.push({text: ev.is_mac ? "⌘" : "Win", mod: true});
  parts.push({text: ev.label || "", mod: false});
  return parts;
}

function showEvent(ev) {
  const caps = formatCaps(ev);
  const sig = caps.map(c => c.text).join("+");
  clearTimeout(fadeTimer);
  clearTimeout(clearTimer);

  if (currentEl && sig === currentCombo) {
    repeatCount++;
    let rep = currentEl.querySelector(".repeat");
    if (!rep) {
      rep = document.createElement("span");
      rep.className = "repeat";
      currentEl.appendChild(rep);
    }
    rep.textContent = "×" + repeatCount;
    currentEl.classList.remove("fade");
  } else {
    currentCombo = sig;
    repeatCount = 1;
    stage.innerHTML = "";
    const el = document.createElement("div");
    el.className = "pill";
    el.innerHTML = caps.map((c, i) =>
      (i > 0 ? '<span class="plus">+</span>' : '') +
      `<span class="cap${c.mod ? ' mod' : ''}">${c.text}</span>`
    ).join("");
    stage.appendChild(el);
    currentEl = el;
  }

  fadeTimer = setTimeout(() => { if (currentEl) currentEl.classList.add("fade"); }, 1400);
  clearTimer = setTimeout(() => { stage.innerHTML = ""; currentEl = null; currentCombo = ""; }, 1750);
}

if (window.__TAURI__ && window.__TAURI__.event) {
  window.__TAURI__.event.listen("keytrace://osd", ({payload}) => showEvent(payload));
}
})();
