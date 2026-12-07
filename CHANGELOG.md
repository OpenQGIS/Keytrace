# 更新日志 / CHANGELOG

本文档记录 **Keytrace（键痕）** 的主要功能更新、体验优化与问题修复。

## [v0.1.1] - 2026-12-07

### 新增
- **跨平台托盘快速预览小窗**：左键点击顶部菜单栏 / 右下角托盘图标，弹出毛玻璃风格快速预览浮窗（带自动对齐图标的小三角指针，支持今日 / 7 天 / 30 天 / 全部切换、24 小时活跃柱状图、Top 5 高频按键、一键开关录屏浮层 OSD、一键展开完整热力图，点击窗外或按 `Esc` 自动收起）。

### 优化与修复
- **macOS 原生菜单栏模板图标**：改为 36×36 (@2x) 透明底单色镂空键帽并启用 `icon_templated`，自动适配深浅色菜单栏（纯白/纯黑），不再随主题色变化。
- **macOS Dock 自动隐藏**：关闭主窗口后自动切换为 `ActivationPolicy::Accessory` 从 Dock 栏消失，仅保留菜单栏常驻；打开完整主窗口时自动恢复 Dock 图标。
- **macOS 输入监控权限修复**：为 macOS 打包启用包级 ad-hoc 签名（`signingIdentity: "-"`），正确绑定 `Info.plist` 与 `app.keytrace.desktop`，修复授权「输入监控」后仍提示无权限的问题。
- **检查更新适配**：改为直接查询 GitHub Releases API 比对最新版本号，无需额外 `latest.json` 即可正常检测更新。
- **CI/CD 升级**：构建流水线重构为两阶段发布（先构建上传产物、再统一创建 Release），并将官方 Actions 升级至 Node 24 版本。

## [v0.1.0] - 2026-12-07

### 核心基础
- 跨平台底层监听（Windows Raw Input / macOS CoreGraphics），空闲 0% CPU，关闭窗口销毁 WebView。
- 11 种主流配列键盘热力图、年度贡献图、趋势分析、24 小时节律与 Top 10 按键排行。
- 透明置顶鼠标穿透的录屏按键浮层（OSD）与实时预览。
- 8 语言国际化（i18n）、`data/` 与 `style/` 分离存储、自定义字体与自定义配列（Keytrace / KLE JSON，支持旋转键位）。
- 可选 GitHub Releases 应用内签名更新。
