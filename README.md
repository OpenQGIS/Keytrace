# Keytrace（键痕）

极简、100% 离线、后台零功耗的跨平台键盘热力统计与录屏按键显示工具（Windows / macOS）。

## 核心特性

- **实时键盘热力 + 年度贡献图**：复用极简暖陶土 2D 视觉与 Source Serif 字体，支持 11 种主流配列（61 / 64 / 68 / **MacBook 78** / 82 / 84 / 87 / 98 / 100 / 104 / 108 键），自动适配 Win / macOS 键帽与跟随系统深浅色主题。
- **录屏按键显示（OSD 浮层）**：托盘或主界面一键开启透明、置顶、鼠标穿透的极简键帽浮层；默认「仅显示快捷键」防录屏泄密，支持切换「全按键」模式；关闭即彻底销毁浮层窗口。
- **100% 离线与极致隐私**：
  - 纯本地 Tauri IPC 通信，**不开启任何网络或本地 HTTP 端口**。
  - 仅保存「每天各按键的累计次数」到单个 `stats.json`（不记录顺序、文本、时间戳或前台窗口）；OSD 浮层纯内存瞬时渲染、绝不落盘。
  - 同级目录存在 `data/` 文件夹时自动切换便携模式（读写 `data/stats.json`）。
- **后台极低功耗**：
  - 关闭主窗口与录屏浮层后**彻底销毁 WebView**，仅保留原生 Rust 托盘进程。
  - Windows 使用 Raw Input (`RIDEV_INPUTSINK`)、macOS 使用 CoreGraphics (`CGEventTap`) 纯内核阻塞监听，空闲时 **0% CPU**。
  - 采用按键触发的一次性 30 秒延迟原子落盘，无空闲轮询唤醒。

## 本地开发与构建

前置条件：Rust 1.77+ 与 Tauri CLI v2（`cargo install tauri-cli --version "^2"`）。

```powershell
# 启动开发模式
cargo tauri dev

# 打包发布版本
cargo tauri build
```

> 也可以直接用浏览器打开 `ui/index.html` 预览热力图界面（内置演示数据）。

## macOS 权限说明

首次在 macOS 上运行时，需在「系统设置 → 隐私与安全性 → 输入监控」中勾选 **Keytrace**，主界面会自动检测并提供一键跳转按钮。

## 产品路线图

查看完整开发排期与甘特图请见 [ROADMAP.md](./ROADMAP.md)。
