(function () {
  const invoke = window.__TAURI__?.core?.invoke;
  const listen = window.__TAURI__?.event?.listen;
  const $ = (id) => document.getElementById(id);

  let snapshot = null;
  let platformInfo = { is_mac: true, has_permission: true, osd_enabled: false };
  let activeRange = "today";

  const VK_LABELS_COMMON = {
    8: ["⌫", "Bksp"],
    9: ["⇥", "Tab"],
    13: ["↩", "Enter"],
    16: ["⇧", "Shift"],
    17: ["⌃", "Ctrl"],
    18: ["⌥", "Alt"],
    20: ["⇪", "Caps"],
    27: ["⎋", "Esc"],
    32: ["␣", "Space"],
    33: ["PgUp", "PgUp"],
    34: ["PgDn", "PgDn"],
    35: ["End", "End"],
    36: ["Home", "Home"],
    37: ["←", "←"],
    38: ["↑", "↑"],
    39: ["→", "→"],
    40: ["↓", "↓"],
    46: ["⌦", "Del"],
    91: ["⌘", "Win"],
    92: ["⌘", "Win"],
    160: ["⇧", "Shift"],
    161: ["⇧", "Shift"],
    162: ["⌃", "Ctrl"],
    163: ["⌃", "Ctrl"],
    164: ["⌥", "Alt"],
    165: ["⌥", "Alt"],
    186: [";", ";"],
    187: ["=", "="],
    188: [",", ","],
    189: ["-", "-"],
    190: [".", "."],
    191: ["/", "/"],
    192: ["`", "`"],
    219: ["[", "["],
    220: ["\\", "\\"],
    221: ["]", "]"],
    222: ["'", "'"],
  };

  function vkLabel(vkNum) {
    const vk = Number(vkNum);
    if (VK_LABELS_COMMON[vk]) {
      return platformInfo.is_mac ? VK_LABELS_COMMON[vk][0] : VK_LABELS_COMMON[vk][1];
    }
    if (vk >= 48 && vk <= 57) return String.fromCharCode(vk);
    if (vk >= 65 && vk <= 90) return String.fromCharCode(vk);
    if (vk >= 112 && vk <= 123) return "F" + (vk - 111);
    return "#" + vk;
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function dateList(daysCount) {
    const list = [];
    const now = new Date();
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      list.push(`${y}-${m}-${day}`);
    }
    return list;
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("en-US");
  }

  function render() {
    if (!snapshot) return;
    const days = snapshot.days || {};
    const today = todayStr();

    let selectedKeys = [];
    if (activeRange === "today") {
      selectedKeys = [today];
    } else if (activeRange === "7d") {
      selectedKeys = dateList(7);
    } else if (activeRange === "30d") {
      selectedKeys = dateList(30);
    } else {
      selectedKeys = Object.keys(days).sort();
    }

    let keySum = 0;
    let mouseSum = 0;
    const mergedKeys = Object.create(null);

    for (const k of selectedKeys) {
      const b = days[k];
      if (!b) continue;
      keySum += b.total || 0;
      mouseSum += b.mouse_total || 0;
      const map = b.keys || {};
      for (const vk of Object.keys(map)) {
        mergedKeys[vk] = (mergedKeys[vk] || 0) + (map[vk] || 0);
      }
    }

    $("keyTotal").textContent = fmtNum(keySum);
    const mouseEl = $("mouseTotal");
    if (snapshot.track_mouse || mouseSum > 0) {
      mouseEl.classList.remove("muted");
      mouseEl.textContent = fmtNum(mouseSum);
    } else {
      mouseEl.classList.add("muted");
      mouseEl.textContent = "未开启";
    }

    // Sparkline
    const sparkBars = $("sparkBars");
    let series = [];
    let highlightIdx = -1;
    if (activeRange === "today") {
      const b = days[today];
      series = b && Array.isArray(b.hours) ? b.hours.slice(0, 24) : new Array(24).fill(0);
      highlightIdx = new Date().getHours();
      $("sparkTitle").textContent = "今日 24 小时活跃";
      $("sparkMeta").textContent = `当前 ${String(highlightIdx).padStart(2, "0")}:00`;
    } else if (activeRange === "7d" || activeRange === "30d") {
      series = selectedKeys.map((k) => (days[k]?.total || 0));
      highlightIdx = series.length - 1;
      $("sparkTitle").textContent = activeRange === "7d" ? "近 7 天趋势" : "近 30 天趋势";
      $("sparkMeta").textContent = `日均 ${fmtNum(Math.round(keySum / Math.max(1, series.length)))}`;
    } else {
      const recent = selectedKeys.slice(-24);
      series = recent.map((k) => (days[k]?.total || 0));
      highlightIdx = series.length - 1;
      $("sparkTitle").textContent = `累计 ${selectedKeys.length} 天`;
      $("sparkMeta").textContent = recent.length ? recent[recent.length - 1] : "";
    }

    const maxV = Math.max(1, ...series);
    sparkBars.innerHTML = series
      .map((v, i) => {
        const pct = v > 0 ? Math.max(10, Math.round((v / maxV) * 100)) : 6;
        const cls = v === 0 ? "spark-bar empty" : i === highlightIdx ? "spark-bar hi" : "spark-bar";
        return `<div class="${cls}" style="height:${pct}%"></div>`;
      })
      .join("");

    // Top 5 keys
    const sorted = Object.entries(mergedKeys)
      .filter(([, c]) => c > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const topList = $("topList");
    $("topMeta").textContent = sorted.length ? `共 ${Object.keys(mergedKeys).length} 键` : "";

    if (!sorted.length) {
      topList.innerHTML = `<div class="empty-hint">暂无按键记录，敲击键盘即刻统计</div>`;
      return;
    }

    const topMax = sorted[0][1] || 1;
    topList.innerHTML = sorted
      .map(([vk, count]) => {
        const pct = Math.max(6, Math.round((count / topMax) * 100));
        return `
          <div class="top-row">
            <span class="keycap">${vkLabel(vk)}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            <span class="top-cnt">${fmtNum(count)}</span>
          </div>
        `;
      })
      .join("");
  }

  const PALETTE_ACCENTS = {
    lime: "#80CC28",
    terracotta: "#C85A32",
    forest: "#2E7D5B",
    slate: "#3B669C",
    mono: "#52525B",
  };

  function applyThemeAndPalette() {
    if (!snapshot) return;
    const rawTheme = snapshot.theme || "auto";
    const resolved = rawTheme === "auto"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : rawTheme;
    document.documentElement.dataset.theme = resolved;
    const pal = snapshot.palette || "lime";
    const hex = pal === "custom" && snapshot.custom_color ? snapshot.custom_color : (PALETTE_ACCENTS[pal] || "#80CC28");
    const r = document.documentElement.style;
    r.setProperty("--accent", hex);
    r.setProperty("--accent-hi", hex);
    r.setProperty("--accent-lo", hex);
    r.setProperty("--accent-soft", `color-mix(in srgb, ${hex} 22%, transparent)`);
  }

  function renderStatus() {
    const needPerm = platformInfo.is_mac && !platformInfo.has_permission;
    $("statusDot").classList.toggle("warn", needPerm);
    $("permChip").classList.toggle("show", needPerm);
  }

  async function refreshAll() {
    if (!invoke) return;
    try {
      const [snap, info] = await Promise.all([
        invoke("get_snapshot"),
        invoke("get_platform_info"),
      ]);
      snapshot = snap;
      platformInfo = info;
      applyThemeAndPalette();
      renderStatus();
      render();
    } catch (e) {
      console.error("[Keytrace popover] refresh error:", e);
    }
  }

  // Tabs
  $("tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (!btn) return;
    activeRange = btn.dataset.range;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === btn));
    render();
  });

  // Buttons
  $("footerOpenBtn").addEventListener("click", () => invoke && invoke("open_main_from_popover"));
  $("quitBtn").addEventListener("click", () => invoke && invoke("quit_app"));
  if ($("closeBtn")) {
    $("closeBtn").addEventListener("click", () => invoke && invoke("hide_popover"));
  }
  $("permChip").addEventListener("click", () => invoke && invoke("open_mac_permission_settings"));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && invoke) {
      invoke("hide_popover");
    }
  });

  window.addEventListener("blur", () => {
    if (invoke) {
      invoke("hide_popover");
    }
  });

  if (listen) {
    listen("keytrace://popover-anchor", (ev) => {
      const { edge, arrow_x } = ev.payload || {};
      const wrap = $("wrap");
      wrap.classList.toggle("edge-bottom", edge === "bottom");
      if (typeof arrow_x === "number") {
        document.documentElement.style.setProperty("--arrow-x", `${arrow_x}px`);
      }
    });

    listen("keytrace://popover-refresh", () => {
      refreshAll();
    });

    listen("keytrace://tick", (ev) => {
      if (!snapshot) return;
      const p = ev.payload;
      if (!p || !p.day) return;
      if (!snapshot.days) snapshot.days = {};
      if (!snapshot.days[p.day]) {
        snapshot.days[p.day] = {
          total: 0,
          mouse_total: 0,
          hours: new Array(24).fill(0),
          keys: {},
          mouse: {},
        };
      }
      const b = snapshot.days[p.day];
      b.total = p.total;
      b.mouse_total = p.mouse_total;
      if (Array.isArray(b.hours) && p.hour >= 0 && p.hour < 24) {
        b.hours[p.hour] = p.hour_count;
      }
      if (!p.is_mouse) {
        b.keys[String(p.vk)] = p.key_count;
      }
      render();
    });
  }

  refreshAll();
})();
