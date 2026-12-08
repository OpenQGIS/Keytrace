# Keytrace（键痕）

[![Release](https://img.shields.io/github/v/release/OpenQGIS/Keytrace?label=Keytrace&color=4c1)](https://github.com/OpenQGIS/Keytrace/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/OpenQGIS/Keytrace/total?label=downloads&color=brightgreen)](https://github.com/OpenQGIS/Keytrace/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-1f78b4)](#下载与安装)
[![Layout Studio](https://img.shields.io/badge/Layout%20Studio-在线配列编辑器-80cc28)](https://openqgis.github.io/Keytrace/)
[![Preset Library](https://img.shields.io/badge/Presets-在线配列预设库-5a9e18)](https://openqgis.github.io/Keytrace/presets.html)
[![Privacy](https://img.shields.io/badge/privacy-100%25%20Offline-007ec6)](#隐私与低功耗设计)

极简、100% 离线、后台零功耗的跨平台键盘热力统计与录屏按键显示工具（Windows / macOS）。

![Keytrace 键盘热力与 24 小时活跃视图](assets/screenshots/app-heatmap.png)

---

## 核心特性

- **键盘热力图与多维趋势**：支持单日 / 7 天 / 30 天 / 1 年 / 全部时间维度切换，包含 24 小时活跃节律（贡献格 / 柱状 / 折线）、年度贡献图与 Top 10 高频按键排行。
- **11 款内置配列 + 任意自定义布局**：内置 61 / 64 / 68 / **MacBook 78** / 82 / 84 / 87 / 98 / 100 / 104 / 108 键，自动适配 Windows / macOS 键帽；支持导入 **Keytrace JSON / KLE JSON**，完整支持分体、斜角旋转（如 ±8° 人体工学键盘）等异形配列。
- **录屏按键显示（OSD 浮层）**：托盘或主界面一键开启透明、置顶、鼠标穿透的极简键帽浮层；默认「仅显示快捷键」防录屏泄密，支持切换「全按键」模式；关闭即彻底销毁浮层窗口。
- **多主题与多语言**：跟随系统深浅色切换、多套热力配色、自定义字体、8 语言国际化（i18n），支持 `data/` 与 `style/` 外置目录分离管理。

---

## 在线配列配置网站

针对客制化、分体或人体工学键盘，我们提供了免安装的纯前端配套网站（托管于 GitHub Pages）：

| 在线工具 | 访问地址 | 功能说明 |
| :--- | :--- | :--- |
| **Keytrace Layout Studio** | [openqgis.github.io/Keytrace](https://openqgis.github.io/Keytrace/) | 浏览器端可视化配列编辑器：拖拽、框选、步长吸附、旋转角度、导入 KLE / Keytrace JSON、一键复制或下载 `.json` |
| **在线配列预设库** | [openqgis.github.io/Keytrace/presets.html](https://openqgis.github.io/Keytrace/presets.html) | 浏览全部 11 款软件内置配列与社区扩展预设（如山业 SANWA MK8 人体工学 106 键），支持实时矢量预览、灯箱缩放与一键载入编辑 |

### 1. 可视化配列编辑器（Layout Studio）

![Keytrace Layout Studio 键盘配列可视化编辑器](assets/screenshots/layout-studio.png)

### 2. 在线配列预设库（Preset Library）

![Keytrace 在线配列预设库](assets/screenshots/preset-library.png)

> [!TIP]
> **如何将网站上的配列导入桌面端？**
> 1. 在 [配列预设库](https://openqgis.github.io/Keytrace/presets.html) 或 [Layout Studio](https://openqgis.github.io/Keytrace/) 中点击 **「复制 JSON」**（或下载 `.json`）。
> 2. 打开桌面端 Keytrace → 右上角配列下拉菜单底部点击 **「+ 导入配列」**（或「设置 → 导入配列」）。
> 3. 粘贴保存即可生效，文件自动写入外置 `style/layouts/` 目录，软件升级永不覆盖。也欢迎通过预设库右上角 **「+ 投稿配列到 GitHub」** 分享你的键盘布局。

---

## 下载与安装

点击下方对应系统即可直接下载最新版（历史版本见 [GitHub Releases](https://github.com/OpenQGIS/Keytrace/releases)）：

| 平台 | 直接下载 | 使用说明 |
| :--- | :--- | :--- |
| **[Windows 安装版（推荐）](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-Windows-x64-setup.exe)** | [![Download Windows Setup](https://img.shields.io/badge/Windows%20安装版-点击下载%20.exe-0078D6?logo=windows&logoColor=white)](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-Windows-x64-setup.exe) | **标准安装版（推荐）**：数据统一保存在 `%LOCALAPPDATA%\Keytrace\`，后续覆盖升级自动延续历史统计与样式配置 |
| **[Windows 绿色便携版](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-Windows-x64-portable.zip)** | [![Download Windows Portable](https://img.shields.io/badge/Windows%20便携版-点击下载%20.zip-005A9E?logo=windows&logoColor=white)](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-Windows-x64-portable.zip) | **绿色免安装**：解压后双击 `Keytrace.exe` 直接运行，数据保存在同级 `data/` 目录；换目录升级可在「设置 → 导入合并」一键合并旧 `stats.json` |
| **[macOS](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-macOS-universal.dmg)** | [![Download macOS](https://img.shields.io/badge/macOS-点击下载%20.dmg-333333?logo=apple&logoColor=white)](https://github.com/OpenQGIS/Keytrace/releases/download/v0.1.5/Keytrace-v0.1.5-macOS-universal.dmg) | Universal 通用包，同时支持 Apple Silicon（M 系列）与 Intel 芯片 |

> [!NOTE]
> - **Windows SmartScreen 提示**：由于未购买商业代码签名证书，首次运行如遇系统拦截，点击「更多信息 → 仍要运行」即可。
> - **macOS 权限说明**：首次在 macOS 上运行时，需在「系统设置 → 隐私与安全性 → 输入监控」中勾选 **Keytrace**，主界面会自动检测并提供一键跳转按钮。

---

## 隐私与低功耗设计

- **100% 离线、零端口暴露**：纯本地 Tauri IPC 通信，**不开启任何网络或本地 HTTP 端口**（仅当用户主动点击「检查更新」或「在线配列库」时访问外部链接）。
- **只记次数，不记内容**：仅保存「每天各按键的累计次数」到单个 `stats.json`（**绝不记录**按键顺序、输入文本、时间戳或前台窗口）；OSD 浮层纯内存瞬时渲染、绝不落盘。
- **后台 0% CPU 占用**：
  - 关闭主窗口与录屏浮层后**彻底销毁 WebView**，仅保留原生 Rust 托盘进程。
  - Windows 使用 Raw Input (`RIDEV_INPUTSINK`)、macOS 使用 CoreGraphics (`CGEventTap`) 纯内核阻塞监听，空闲时 **0% CPU**。
  - 按键触发的一次性 30 秒延迟原子落盘，无空闲轮询唤醒。

---

## 本地开发与构建

前置条件：Rust 1.77+ 与 Tauri CLI v2（`cargo install tauri-cli --version "^2"`）。

```powershell
# 启动开发模式
cargo tauri dev

# 打包发布版本
cargo tauri build
```

> 也可以直接用浏览器打开 `ui/index.html` 预览热力图界面（内置演示数据）。

---

## 更新日志与路线图

- 更新日志：[CHANGELOG.md](./CHANGELOG.md)
- 产品路线图：[ROADMAP.md](./ROADMAP.md)
