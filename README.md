# 明日方舟 · 稀音 (Scene) Antigravity 主题美化插件

适用于 Google Antigravity 桌面端的《明日方舟》干员**稀音（Scene）**全套界面美化与交互插件，提供双时段皮肤、Live2D 视线跟随与眨眼、思考期悄悄话气泡、输入框 Q 版伴随小人与摄影车、高对比度双色手绘图标以及左侧边栏原生「稀音 · 主题控制台」。

---

## 主要功能

- **三套皮肤预设**：
  - `原皮 · 夜间`：温和战地深橄榄炭黑配荧光苔绿与暖金高亮，暗室长曝光氛围。
  - `原皮 · 日常`：晴空护眼黄白纸感窗景，配柔和浅草绿点缀。
  - `别枝 · 日常`：春庭和伞暖奶油纸页风格，支持随本机时间（06:00–19:00）自动切换昼夜。
- **Live2D 眼神跟随 & 思考反馈**：
  - 居中与窗景立绘眼球跟随鼠标移动并自然眨眼（即使停留在默认无壁纸外观预设下也会自动挂载渲染）。
  - 回复思考时触发头像旁 12 刻度脉冲转动光环与发饰侧悄悄话气泡。
  - 窗边动态流云、摇曳星星风铃与星点/落叶氛围粒子。
- **输入框 Q 版稀音与摄影小车**：
  - 支持「跟随光标（仅在输入框获得文本光标时前往光标处，移出后悠闲散步）」「慢速散步」「手动滑杆」「打盹」「隐藏」。
  - 点击小人或小车可触发快门闪光并弹出纪念拍立得卡片。
- **全套双色手绘风 SVG 图标与字体**：
  - 覆盖主侧边栏、顶栏、输入框工具栏及「设置」弹窗内的导航与操作图标。
  - 内置「系统默认」「清润等线」「铃兰手札」「温润楷书」预设与自定义本机字体名输入（代码块严格保持等宽），支持上传自选本地壁纸与左侧柔和渐隐。
- **左侧栏原生「稀音 · 主题控制台」（MCP App）**：
  - 直接在左侧边栏「插件」栏目下方提供带头像的原生控制入口，与主窗口实时双向同步。

---

## 环境要求

1. 已安装 **Google Antigravity** 桌面端与 **Node.js**（建议 v20 及以上）。
2. 为启用动态立绘、双色图标与桌面小人挂载，请使用远程调试参数启动 Antigravity：
   `--remote-debugging-port=9222`

---

## 安装步骤

### 1. 安装插件文件

#### Windows

方式一：下载 GitHub 仓库压缩包（`Code -> Download ZIP`）解压后，直接**双击 `install.bat`** 即可自动安装。

方式二：使用终端克隆安装（无需额外调整 PowerShell 脚本执行权限）：

```powershell
git clone https://github.com/rallamia/arknights-scene-theme.git
cd arknights-scene-theme
node install.mjs
```

#### macOS / Linux

```bash
git clone https://github.com/rallamia/arknights-scene-theme.git
cd arknights-scene-theme
node install.mjs
```

> 或手动安装：将本仓库复制到 `~/.gemini/config/plugins/arknights-scene-theme`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\arknights-scene-theme`），并在目录内运行 `npm install --omit=dev`。

### 2. 开启 Antigravity 调试端口

为了让守护进程连接到窗口注入动态界面，请按系统设置启动参数：

- **Windows**：右键 Antigravity 桌面快捷方式 -> **属性** -> 在「目标」栏末尾空格后追加：
  `--remote-debugging-port=9222`
- **macOS**：从终端启动：
  `open -a "Antigravity" --args --remote-debugging-port=9222`
- **Linux**：在 `.desktop` 启动命令或命令行末尾追加 `--remote-debugging-port=9222`。

### 3. 启用插件

1. 打开 Antigravity，进入 **自定义 / 插件（Customizations / Plugins）**。
2. 找到 **明日方舟 · 稀音 (Scene)**，将开关切换为 **启用（Enabled）**。
3. **完全退出并重新启动一次 Antigravity**（带该参数启动）。
4. 重启后即可在左侧边栏看到 **「稀音 · 主题控制台」**，主界面也会自动加载稀音房间；也可以到 **设置 > 外观 > 预设** 中搭配选用 `稀音 · 原皮` 或 `稀音 · 别枝`。

---

## 注意事项与免责声明

- 本插件中的角色立绘与设定元素源自《明日方舟（Arknights）》干员「稀音（Scene）」，仅作个人桌面美化与非商业同人技术交流使用。
- 请勿将个人运行目录下的 `state/` 与 `.scene-room.pid` 打包分享给他人（内含个人偏好、本地壁纸与本机进程号）。
