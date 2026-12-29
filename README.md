<div align="center">

<img src="assets/scene-wink-avatar.jpg" width="116" height="116" alt="明日方舟稀音头像" style="border-radius: 50%;" />

# Arknights · Scene Room

**明日方舟「稀音（Scene）」Google Antigravity 全套桌面美化与交互主题插件**

![Version](https://img.shields.io/badge/Version-v1.2.0-9BC44D?style=flat-square)
![Platform](https://img.shields.io/badge/Antigravity-Plugin%20%2B%20MCP%20App-5C7B22?style=flat-square)
![Skins](https://img.shields.io/badge/%E4%B8%89%E6%A8%A1%E5%BC%8F-%E5%8E%9F%E7%9A%AE%C2%B7%E5%A4%9C%20%7C%20%E5%8E%9F%E7%9A%AE%C2%B7%E6%97%A5%20%7C%20%E5%88%AB%E6%9E%9D%C2%B7%E6%97%A5-D8735E?style=flat-square)

> *“……摄影车电量充足。博士，今天要在月光暗房里调焦，还是去晴空下的窗台坐会儿？”*

[效果预览](#-效果预览) · [功能亮点](#-功能亮点) · [安装指南](#-安装指南) · [常见问题](#-常见问题)

</div>

---

## 📸 效果预览

<table>
  <tr>
    <td align="center" width="50%">
      <strong>🌙 原皮 · 夜间（月光暗房 × 悬浮控制台）</strong><br/><br/>
      <img src="docs/images/preview-night.jpg" alt="原皮夜间与悬浮房间控制台效果预览" />
    </td>
    <td align="center" width="50%">
      <strong>🌸 别枝 · 日常（春庭和伞 × 护眼黄白）</strong><br/><br/>
      <img src="docs/images/preview-betsushi.jpg" alt="别枝日常与稀有彩蛋气泡效果预览" />
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" valign="top" width="29%">
      <strong>🧩 悬浮房间控制台（左下角胶囊展开）</strong><br/><br/>
      <img src="docs/images/preview-popover.jpg" alt="稀音房间悬浮控制台细节预览" />
    </td>
    <td align="center" valign="top" width="71%">
      <strong>🎛️ 左侧边栏原生「稀音 · 主题控制台」（MCP App）</strong><br/><br/>
      <img src="docs/images/preview-studio.jpg" alt="稀音主题控制台界面预览" />
    </td>
  </tr>
</table>

---

## ✨ 功能亮点

| 模块 | 特性说明 |
| :--- | :--- |
| **三套昼夜皮肤** | `原皮 · 夜间`（战地深橄榄炭黑配荧光苔绿与暖金高亮）、`原皮 · 日常`（晴空风铃黄白窗景）、`别枝 · 日常`（春庭和伞暖奶油纸感）；支持 **06:00–19:00 按本机时间自动切换昼夜**。 |
| **Live2D 目光跟随** | 窗景/居中大稀音眼球实时追踪鼠标位置并自然眨眼；支持切换 **「晴空窗景」** 与 **「比框大头」** 两种构图，以及调节背景浓度（15%–95%）。 |
| **工作态与稀有彩蛋** | 回复思考时头部旁亮起 **12 刻度脉冲旋转光环**；头侧弹出磨砂悄悄话气泡（含 32 句工作/收尾/闲置对白与 **~2.5% 极低概率 `★` 金框稀有暗房彩蛋**）。 |
| **Q 版小人与摄影车** | 输入框顶边随伴跑跳：支持 **「跟随光标」**（仅在获得文本输入焦点时跑向光标旁，移出或滑过时悠闲散步）、**「慢速散步」**、**「手动滑杆」**、**「打盹」**、**「隐藏」**；点击小人或小车可触发快门闪光并弹出纪念拍立得卡片。 |
| **全套双色手绘图标** | 覆盖主侧边栏、顶栏、输入框工具栏及「设置」弹窗内的 19+ 常用图标，随深浅皮肤自动切换配色方案，也可一键还原系统原生图标。 |
| **定制字体与自选壁纸** | 内置「系统默认」「清润等线」「铃兰手札」「温润楷书」与本机字体输入（代码区与终端严格锁定等宽字体）；支持上传任意本地壁纸并开启左侧柔和渐隐融入底色。 |
| **左侧栏主题控制台** | 通过 Antigravity 原生 MCP App 注册 **「稀音 · 主题控制台」**，带头像常驻左侧「插件」区，所有开关与主画面即时联动。 |

---

## 📦 安装指南

### 方式一：发给你的 Antigravity 助手直接安装（最省心）

在 Antigravity 里新开一个对话，直接把本仓库地址发给助手：

> `请帮我安装并配置这个 Antigravity 插件：https://github.com/rallamia/arknights-scene-theme`

---

### 方式二：手动下载 / 克隆安装

#### 环境要求
- 已安装 **Google Antigravity** 桌面端
- 已安装 **Node.js**（建议 v20 及以上）

#### 1. 获取并运行安装脚本

- **Windows（推荐直接双击）**：下载本仓库 ZIP（右上角 `Code -> Download ZIP`）并解压后，**双击运行 `install.bat`**。
- **命令行安装（Windows / macOS / Linux 通用）**：

```bash
git clone https://github.com/rallamia/arknights-scene-theme.git
cd arknights-scene-theme
node install.mjs
```

> 若自行复制到 `~/.gemini/config/plugins/arknights-scene-theme`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\arknights-scene-theme`），请记得在目录内运行一次 `npm install --omit=dev`。

#### 2. 为 Antigravity 开启调试端口（启用动态场景必备）

- **Windows**：右键 Antigravity 快捷方式 → **属性** → 在「目标」栏最后面先敲一个空格，再追加：
  `--remote-debugging-port=9222`
- **macOS**：
  `open -a "Antigravity" --args --remote-debugging-port=9222`
- **Linux**：在启动命令或 `.desktop` 文件的 `Exec=` 末尾追加 `--remote-debugging-port=9222`。

#### 3. 启用并重启一次

1. 打开 Antigravity 左侧栏的 **插件（Plugins）** 页面；
2. 找到 **明日方舟 · 稀音 (Scene)**，将开关切换为 **启用（Enabled）**；
3. **完全退出并重新启动一次 Antigravity**（以带 `--remote-debugging-port=9222` 的方式启动）；
4. 重启后左侧边栏会出现 **「稀音 · 主题控制台」**，也可在 **设置 → 外观 → 预设** 中搭配选用配套皮肤。

---

## ❓ 常见问题

<details>
<summary><strong>1. 插件启用后，没看到背景大稀音或桌面小人？</strong></summary>

1. 确认已经**彻底退出所有 Antigravity 窗口**，再通过带 `--remote-debugging-port=9222` 的快捷方式重新打开。
2. 新装含后台守护进程（`sidecar`）的插件初始默认处于关闭状态，请确认在 **插件管理页** 已打开开关并重启过一次。

</details>

<details>
<summary><strong>2. 点小人「咔嚓拍照」会真的打开摄像头或截屏吗？</strong></summary>

**不会**。拍照是一个纯本地趣味互动彩蛋：只会在页面内播放柔和闪光、弹出预设的比框 Wink 拍立得贴纸，并在相册记录「当前时间 + 当前对话标题前几个字」的纯文字条，不会调用摄像头，也不会截取保存任何电脑屏幕画面。

</details>

<details>
<summary><strong>3. 怎么恢复原始图标，或收起左下角的「稀音」悬浮小胶囊？</strong></summary>

打开左侧边栏的 **「稀音 · 主题控制台」**（或点击左下角胶囊）：
- 取消勾选 **「稀音/罗德岛风双色 SVG 图标」** 即可秒切回原生图标；
- 取消勾选 **「显示主界面左下角快捷悬浮胶囊」** 即可隐藏底部浮动胶囊，日常仅从左侧边栏控制台调节。

</details>

---

## 🌿 免责声明与致谢

- 本项目中的角色形象与世界观元素源自鹰角网络《明日方舟（Arknights）》干员 **稀音（Scene）**，仅用于个人桌面美化与非商业同人技术交流。
- 交互设计与房间灵感致敬开源主题项目 [codex-sunroom-theme](https://github.com/sunmy0619/codex-sunroom-theme) 与 Antigravity 生态插件 [agy-hakimipara](https://github.com/LeisureLake/agy-hakimipara)。
- 本仓库已通过 `.gitignore` 过滤运行态目录，向他人打包分享时请勿手动夹带个人目录下的 `state/` 与 `.scene-room.pid`。
