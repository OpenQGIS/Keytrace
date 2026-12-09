# 鼠标 SVG 图层命名规范

在 Inkscape / Figma / Illustrator 中推荐只建 **2 个顶层图层**（中英文均可，解析器按子图形的 `id` 或 `inkscape:label` 自动识别，不区分大小写）：

```text
鼠标.svg
├── heat（或 热力区）     ← 放需要统计热力的按键与滚轮
└── base（或 非热力区）   ← 放外壳、侧裙、实体不统计键、箭头与原色装饰
```

## 1. 热力区（参与统计）

| 命名 | 兼容别名 | 对应动作 |
| :--- | :--- | :--- |
| `left` | `lmb`, `button0` | 左键 |
| `right` | `rmb`, `button1` | 右键 |
| `middle` | `mmb`, `button2` | 中键 |
| `back` | `side-back`, `button3` | 后退侧键 |
| `forward` | `side-forward`, `button4` | 前进侧键 |
| `wheel-up` | `scroll-up` | 滚轮向上 |
| `wheel-down` | `scroll-down` | 滚轮向下 |
| `wheel-left` | `tilt-left` | 滚轮左倾 |
| `wheel-right` | `tilt-right` | 滚轮右倾 |
| `trackball` | `ball` | 轨迹球 |
| `vk-<数字>` | 如 `vk-124` (F13) | 自定义扩展键 |

## 2. 非热力区（不参与统计）

| 命名 | 视觉效果 |
| :--- | :--- |
| `shell` / `body` / `palm` / `trim` | 浅色外壳（自动随深浅主题变色） |
| `grip` / `rubber` | 深色侧裙（比外壳深一档，随深浅主题变色） |
| `dpi` / `mode` / `dummy` | 实体按键外观（有缝隙质感，不统计） |
| `arrow` / `icon` | 辅助标记（如滚轮上下三角，随主题变灰、不挡热区悬停） |
| `highlight` / `shine` | 球体高光 / 亮面（保留原色与透明度，不挡轨迹球悬停） |
| 其他任意名称（如 `logo` / `accent`） | **保留 SVG 原本的颜色**，不统计 |

> 同类多块图形可加数字后缀，如 `shell-1`、`grip-1`。

## 3. 推荐画布与默认配色（矢量软件所见即所得参考）

- **画布尺寸**：不强制统一（程序会按 `viewBox` 自动缩放并统一描边像素），但**推荐高 `168px` 左右**（如 `112×168` 或 `128×168`），这样在 Inkscape / Figma 里的描边比例与软件真实渲染 1:1 一致。
- **端点与拐角**：默认统一圆角（`stroke-linecap: round; stroke-linejoin: round`）。

| 图层类型 | 填充色（浅色参考） | 描边色 | 描边宽度 |
| :--- | :--- | :--- | :--- |
| 按键热力区 / 实体不统计键 | `#E6E6E9` | `#FFFFFF` | `1.6px` |
| 滚轮热力区 | `#E6E6E9` | `#D4D4D8` | `1.0px` |
| 浅色外壳 (`shell`) | `#F2F2F3` | `#D4D4D8` | `1.4px` |
| 深色侧裙 (`grip`) | `#DCDCE0` | `#D4D4D8` | `1.2px` |
| 辅助标记 (`arrow` / `icon`) | `#71717A` | 无 | — |
