#!/usr/bin/env node
/**
 * 明日方舟 · 稀音 (Scene) 主题控制台 MCP App 服务
 * 提供客户端左侧边栏原生「稀音 · 主题控制台」入口（带稀音头像图标），
 * 点击全屏打开主题装扮工坊，并通过 state/prefs.json 与场景守护实时双向同步。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_DIR = path.join(__dirname, 'state');
const PREFS_FILE = path.join(STATE_DIR, 'prefs.json');
const CUSTOM_BG_FILE = path.join(STATE_DIR, 'custom-bg.txt');
const CMD_FILE = path.join(STATE_DIR, 'command.json');
const STUDIO_URI = 'ui://arknights-scene/studio.html';

const DEFAULT_PREFS = {
  skin: 'betsushi',
  daySkin: 'defaultDay',
  autoDayNight: false,
  bgStyle: 'window',
  useCustomBg: false,
  customBgFeather: true,
  eyeTracking: true,
  bgOpacity: 0.72,
  companionMode: 'caret',
  companionPos: 0.25,
  customIcons: true,
  fontPreset: 'default',
  customFontName: '',
  showWhispers: true,
  showProps: true,
  showAmbience: true,
  showGlass: true,
  showDockPill: true,
  autoHideOverview: true,
  panelOpen: false,
  migratedBatch1: true,
  shots: [],
  updatedAt: 0,
  updatedBy: 'mcp',
};

function ensureStateDir() {
  try { fs.mkdirSync(STATE_DIR, { recursive: true }); } catch {}
}

function atomicWriteText(filePath, content) {
  ensureStateDir();
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

function readPrefs() {
  try {
    if (fs.existsSync(PREFS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_PREFS,
          ...parsed,
          shots: Array.isArray(parsed.shots) ? parsed.shots.slice(0, 8) : [],
        };
      }
    }
  } catch {}
  return { ...DEFAULT_PREFS };
}

function savePrefsPatch(patch) {
  const cur = readPrefs();
  const next = {
    ...cur,
    ...patch,
    updatedAt: Date.now(),
    updatedBy: 'mcp',
  };
  if (patch.skin === 'defaultDay' || patch.skin === 'betsushi') {
    next.daySkin = patch.skin;
  }
  atomicWriteText(PREFS_FILE, JSON.stringify(next, null, 2));
  return next;
}

function readAssetDataUri(filename, mime) {
  try {
    const p = path.join(__dirname, 'assets', filename);
    if (!fs.existsSync(p)) return '';
    return `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
  } catch {
    return '';
  }
}

let cachedExtAppsIife = '';
function getExtAppsInlineIife() {
  if (cachedExtAppsIife) return cachedExtAppsIife;
  const bundlePath = require.resolve('@modelcontextprotocol/ext-apps/app-with-deps');
  const rawCode = fs.readFileSync(bundlePath, 'utf8');
  const exportMatch = rawCode.match(/export\s*\{([^}]+)\}\s*;?\s*$/);
  if (!exportMatch) {
    throw new Error('无法解析 @modelcontextprotocol/ext-apps 导出声明');
  }
  const mappings = exportMatch[1].split(',').map((item) => {
    const parts = item.trim().split(/\s+as\s+/);
    return parts.length === 2
      ? `${JSON.stringify(parts[1].trim())}:${parts[0].trim()}`
      : `${JSON.stringify(parts[0].trim())}:${parts[0].trim()}`;
  });
  const body = rawCode.slice(0, exportMatch.index).replace(/<\/script/gi, '<\\/script');
  cachedExtAppsIife = `(function(){${body}\nglobalThis.__MCP_EXT_APPS__={${mappings.join(',')}};})();`;
  return cachedExtAppsIife;
}

let cachedHtml = '';
function buildStudioHtml() {
  if (cachedHtml) return cachedHtml;
  const extIife = getExtAppsInlineIife();
  const winkAvatar = readAssetDataUri('scene-wink-avatar.jpg', 'image/jpeg');
  const previewNight = readAssetDataUri('center-default-night.jpg', 'image/jpeg');
  const previewDay = readAssetDataUri('home-default-cream.jpg', 'image/jpeg');
  const previewBetsushi = readAssetDataUri('center-betsushi-day.jpg', 'image/jpeg');
  const chibiDef = readAssetDataUri('chibi-scene-default.png', 'image/png');
  const roverDef = readAssetDataUri('chibi-rover-default.png', 'image/png');

  cachedHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>稀音 · 主题控制台</title>
<style>
  :root {
    --bg: #F7F1E1;
    --surface: #FCF8EC;
    --surface2: #EFE7D4;
    --ink: #353028;
    --muted: #6E6557;
    --accent: #B84B39;
    --accent-soft: rgba(184, 75, 57, 0.16);
    --border: rgba(74, 67, 56, 0.15);
    --btn-fg: #FCF9F0;
    --shadow: 0 10px 26px rgba(74, 62, 42, 0.10);
  }
  html[data-skin="default"] {
    --bg: #161A17;
    --surface: #1F2521;
    --surface2: #272F2A;
    --ink: #E8ECE4;
    --muted: #9AA398;
    --accent: #9BC44D;
    --accent-soft: rgba(155, 196, 77, 0.18);
    --border: rgba(155, 196, 77, 0.20);
    --btn-fg: #141815;
    --shadow: 0 14px 34px rgba(0, 0, 0, 0.42);
  }
  html[data-skin="defaultDay"] {
    --bg: #F7F1E1;
    --surface: #FCF8EC;
    --surface2: #EFE7D4;
    --ink: #353028;
    --muted: #6E6557;
    --accent: #5C7B22;
    --accent-soft: rgba(92, 123, 34, 0.18);
    --border: rgba(74, 67, 56, 0.16);
    --btn-fg: #FCF9F0;
    --shadow: 0 10px 26px rgba(74, 62, 42, 0.10);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    background: var(--bg);
    color: var(--ink);
    font-family: var(--font-sans, "Microsoft YaHei UI", system-ui, sans-serif);
    padding: 22px 24px 36px;
    transition: background 0.25s ease, color 0.25s ease;
  }
  .wrap { max-width: 980px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .hero {
    display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
    background: var(--surface); border: 1px solid var(--border); border-radius: 18px;
    padding: 16px 20px; box-shadow: var(--shadow);
  }
  .hero-left { display: flex; align-items: center; gap: 14px; }
  .avatar {
    width: 56px; height: 56px; border-radius: 50%; object-fit: cover;
    border: 2.5px solid var(--accent); box-shadow: 0 4px 12px rgba(0,0,0,0.16);
  }
  .hero-title { font-size: 18px; font-weight: 700; letter-spacing: 0.3px; }
  .hero-sub { font-size: 12px; color: var(--muted); margin-top: 3px; font-family: ui-monospace, Menlo, monospace; }
  .hero-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .chibi-strip { display: flex; align-items: flex-end; gap: 3px; padding: 0 6px; }
  .chibi-strip img.c1 { height: 44px; object-fit: contain; }
  .chibi-strip img.c2 { height: 28px; object-fit: contain; }
  .btn {
    border: 1px solid var(--border); background: var(--surface2); color: var(--ink);
    border-radius: 10px; padding: 8px 13px; font-size: 12px; font-weight: 600;
    cursor: pointer; transition: transform 0.14s ease, border-color 0.2s ease, background 0.2s ease;
  }
  .btn:hover { transform: translateY(-1px); border-color: var(--accent); }
  .btn.primary { background: var(--accent); color: var(--btn-fg); border-color: transparent; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 14px; }
  .card {
    background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
    padding: 16px 18px; box-shadow: var(--shadow); display: flex; flex-direction: column; gap: 12px;
  }
  .card-hd { font-size: 13px; font-weight: 700; color: var(--accent); display: flex; justify-content: space-between; align-items: center; }
  .skin-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .skin-card {
    border: 1.5px solid var(--border); background: var(--surface2); border-radius: 12px;
    overflow: hidden; cursor: pointer; text-align: center; padding-bottom: 8px;
    transition: transform 0.15s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    color: var(--ink);
  }
  .skin-card:hover { transform: translateY(-2px); }
  .skin-card.active { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }
  .skin-card-img-box { width: 100%; height: 68px; overflow: hidden; }
  .skin-card img { width: 100%; height: 100%; object-fit: cover; object-position: center 22%; display: block; }
  .skin-card[data-skin="defaultDay"] img { object-position: 78% 28%; transform: scale(1.42); transform-origin: 73% 32%; }
  .skin-card span { display: block; margin-top: 6px; font-size: 11px; font-weight: 600; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: var(--surface2); padding: 4px; border-radius: 10px; }
  .seg.cols2 { grid-template-columns: repeat(2, 1fr); }
  .seg button {
    border: none; background: transparent; color: var(--muted); border-radius: 8px;
    padding: 7px 6px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.16s ease;
  }
  .seg button.active { background: var(--accent); color: var(--btn-fg); }
  .toggle {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    font-size: 12.5px; cursor: pointer; padding: 3px 0;
  }
  .toggle input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--accent); cursor: pointer; }
  .slider-row { display: flex; flex-direction: column; gap: 5px; font-size: 12px; }
  .slider-row .top { display: flex; justify-content: space-between; color: var(--muted); }
  .slider-row input[type="range"] { width: 100%; accent-color: var(--accent); cursor: pointer; }
  .font-row { display: flex; gap: 6px; }
  .font-row input {
    flex: 1; min-width: 0; border: 1px solid var(--border); background: var(--surface2); color: var(--ink);
    border-radius: 9px; padding: 7px 10px; font-size: 12px; outline: none;
  }
  .font-row input:focus { border-color: var(--accent); }
  .shots { display: flex; flex-direction: column; gap: 6px; max-height: 128px; overflow-y: auto; }
  .shot {
    display: flex; justify-content: space-between; align-items: center;
    padding: 6px 10px; border-radius: 9px; background: var(--surface2); font-size: 11.5px;
  }
  .toast {
    position: fixed; right: 20px; bottom: 20px; background: var(--ink); color: var(--surface);
    padding: 9px 14px; border-radius: 999px; font-size: 12px; font-weight: 600;
    opacity: 0; transform: translateY(8px); transition: opacity 0.2s ease, transform 0.2s ease;
    pointer-events: none;
  }
  .toast.show { opacity: 1; transform: translateY(0); }
</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div class="hero-left">
      <img class="avatar" src="${winkAvatar}" alt="稀音" />
      <div>
        <div class="hero-title">SCENE // 明日方舟 · 稀音主题控制台</div>
        <div class="hero-sub" id="status-line">RHODES ISLAND · R162 · 正在同步客户端房间状态...</div>
      </div>
    </div>
    <div class="hero-actions">
      <div class="chibi-strip">
        <img class="c1" src="${chibiDef}" alt="稀音小人" />
        <img class="c2" src="${roverDef}" alt="小车" />
      </div>
      <button class="btn primary" id="btn-snap">📸 咔嚓拍照</button>
      <button class="btn" id="btn-whisper">💬 冒一句悄悄话</button>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-hd"><span>1. 皮肤模式与昼夜切换</span><span id="skin-badge">别枝 · 日常</span></div>
      <div class="skin-cards" id="skin-cards">
        <button class="skin-card" data-skin="default"><div class="skin-card-img-box"><img src="${previewNight}" alt="" /></div><span>🌙 原皮·夜</span></button>
        <button class="skin-card" data-skin="defaultDay"><div class="skin-card-img-box"><img src="${previewDay}" alt="" /></div><span>🌤️ 原皮·日</span></button>
        <button class="skin-card" data-skin="betsushi"><div class="skin-card-img-box"><img src="${previewBetsushi}" alt="" /></div><span>🌸 别枝·日</span></button>
      </div>
      <label class="toggle"><span>随本机时间切换昼夜（06:00–19:00 日间）</span><input type="checkbox" id="chk-autodn" /></label>
      <div class="seg cols2" id="bgstyle-seg">
        <button data-bg="window">🪟 晴空窗景</button>
        <button data-bg="wink">🫰 比框大头</button>
      </div>
    </div>

    <div class="card">
      <div class="card-hd"><span>2. 窗景浓度与自选本地壁纸</span></div>
      <div class="slider-row">
        <div class="top"><span>背景窗景/立绘浓度</span><span id="op-val">72%</span></div>
        <input type="range" id="op-slider" min="15" max="95" step="1" />
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="btn primary" id="btn-pick-bg" style="flex:1;">🖼️ 上传本地壁纸</button>
        <button class="btn" id="btn-reset-bg" style="display:none;">恢复稀音默认</button>
        <input type="file" id="file-bg" accept="image/png,image/jpeg,image/webp" style="display:none;" />
      </div>
      <label class="toggle" id="row-feather" style="display:none;"><span>自选壁纸左侧柔和渐隐融入底色</span><input type="checkbox" id="chk-feather" /></label>
      <label class="toggle"><span>背景 Live2D 目光跟随鼠标 & 眨眼</span><input type="checkbox" id="chk-eyes" /></label>
      <label class="toggle"><span>工作时头侧冒悄悄话</span><input type="checkbox" id="chk-whisper" /></label>
    </div>

    <div class="card">
      <div class="card-hd"><span>3. 输入框 Q 版小人 & 摄影车</span></div>
      <div class="seg" id="comp-seg">
        <button data-mode="caret">跟随光标</button>
        <button data-mode="walk">慢速散步</button>
        <button data-mode="slider">手动滑杆</button>
        <button data-mode="left">靠左</button>
        <button data-mode="doze">打盹</button>
        <button data-mode="off">隐藏</button>
      </div>
      <div class="slider-row">
        <div class="top"><span>小伙伴停靠位置</span><span id="pos-val">25%</span></div>
        <input type="range" id="pos-slider" min="4" max="96" step="1" />
      </div>
      <div style="font-size:11.5px;color:var(--muted);line-height:1.5;">
        「跟随光标」仅在你在输入框获得文本输入光标时才跑去光标旁，平时滑过输入区也会悠闲散步。
      </div>
    </div>

    <div class="card">
      <div class="card-hd"><span>4. 双色图标包与界面字体</span></div>
      <label class="toggle"><span>稀音/罗德岛风双色 SVG 图标</span><input type="checkbox" id="chk-icons" /></label>
      <div class="seg cols2" id="font-seg">
        <button data-font="default">系统默认</button>
        <button data-font="dengxian">清润等线</button>
        <button data-font="notoSerif">铃兰手札</button>
        <button data-font="kaiti">温润楷书</button>
      </div>
      <div class="font-row">
        <input type="text" id="custom-font" placeholder="自定义本机字体名（如 霞鹜文楷）" />
        <button class="btn primary" id="btn-apply-font">应用</button>
      </div>
    </div>

    <div class="card">
      <div class="card-hd"><span>5. 氛围装饰与窗口联动</span></div>
      <label class="toggle"><span>背景小元素 & 窗边摇曳风铃流云</span><input type="checkbox" id="chk-props" /></label>
      <label class="toggle"><span>取景框角标 & 漂浮光斑/落叶</span><input type="checkbox" id="chk-ambience" /></label>
      <label class="toggle"><span>毛玻璃对焦框 & 侧栏胶片齿孔</span><input type="checkbox" id="chk-glass" /></label>
      <label class="toggle"><span>显示主界面左下角快捷悬浮胶囊</span><input type="checkbox" id="chk-dockpill" /></label>
      <label class="toggle"><span>自动收起主界面右上角概览面板</span><input type="checkbox" id="chk-hide-ov" /></label>
    </div>

    <div class="card">
      <div class="card-hd"><span>6. 摄影小车纪念相册</span></div>
      <div class="shots" id="shots-box"></div>
    </div>
  </div>
</div>
<div class="toast" id="toast">已同步到主界面</div>

<script>${extIife}</script>
<script>
(function () {
  var ext = window.__MCP_EXT_APPS__ || {};
  var AppClass = ext.App;
  var app = AppClass ? new AppClass({ name: '稀音 · 主题控制台', version: '1.2.0' }, {}, { autoResize: false }) : null;
  var state = {};
  var dragging = false;

  function showToast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__tTimer);
    window.__tTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function render() {
    var p = state.prefs || {};
    var skin = p.skin || 'betsushi';
    document.documentElement.setAttribute('data-skin', skin);
    var skinLabels = { default: '原皮 · 夜间', defaultDay: '原皮 · 日常', betsushi: '别枝 · 日常' };
    document.getElementById('skin-badge').textContent = skinLabels[skin] || '别枝 · 日常';
    document.getElementById('status-line').textContent = 'RHODES ISLAND · R162 · 当前主题：' + (skinLabels[skin] || skin);

    document.querySelectorAll('#skin-cards button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.skin === skin);
    });
    document.querySelectorAll('#bgstyle-seg button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.bg === (p.bgStyle || 'window'));
    });
    document.querySelectorAll('#comp-seg button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === (p.companionMode || 'caret'));
    });
    document.querySelectorAll('#font-seg button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.font === (p.fontPreset || 'default'));
    });

    var customFontEl = document.getElementById('custom-font');
    if (document.activeElement !== customFontEl) customFontEl.value = p.customFontName || '';

    var opPct = Math.round((p.bgOpacity != null ? p.bgOpacity : 0.72) * 100);
    if (!dragging) document.getElementById('op-slider').value = opPct;
    document.getElementById('op-val').textContent = opPct + '%';

    var posPct = Math.round((p.companionPos != null ? p.companionPos : 0.25) * 100);
    if (!dragging) document.getElementById('pos-slider').value = posPct;
    document.getElementById('pos-val').textContent = posPct + '%';

    var hasBg = Boolean(p.useCustomBg && state.hasCustomBg);
    document.getElementById('btn-reset-bg').style.display = hasBg ? 'inline-block' : 'none';
    document.getElementById('row-feather').style.display = hasBg ? 'flex' : 'none';

    document.getElementById('chk-autodn').checked = Boolean(p.autoDayNight);
    document.getElementById('chk-feather').checked = p.customBgFeather !== false;
    document.getElementById('chk-eyes').checked = p.eyeTracking !== false;
    document.getElementById('chk-whisper').checked = p.showWhispers !== false;
    document.getElementById('chk-icons').checked = p.customIcons !== false;
    document.getElementById('chk-props').checked = p.showProps !== false;
    document.getElementById('chk-ambience').checked = p.showAmbience !== false;
    document.getElementById('chk-glass').checked = p.showGlass !== false;
    document.getElementById('chk-dockpill').checked = p.showDockPill !== false;
    document.getElementById('chk-hide-ov').checked = p.autoHideOverview !== false;

    var shotsBox = document.getElementById('shots-box');
    var shots = Array.isArray(p.shots) ? p.shots : [];
    shotsBox.innerHTML = shots.length
      ? shots.map(function (s) {
          return '<div class="shot"><span>📷 ' + (s.title || '日常瞬间').replace(/</g, '&lt;') + '</span><span style="opacity:0.7">' + (s.time || '') + '</span></div>';
        }).join('')
      : '<div class="shot"><span>还没有抓拍记录，点击上方「咔嚓拍照」试试~</span></div>';
  }

  async function callTool(name, args) {
    if (!app) return null;
    var res = await app.callServerTool({ name: name, arguments: args || {} });
    if (res && res.structuredContent) return res.structuredContent;
    return null;
  }

  async function refreshState() {
    try {
      var st = await callTool('scene_studio_get_state', {});
      if (st && st.prefs) {
        state = st;
        render();
      }
    } catch (_) {}
  }

  async function patchPrefs(patch, msg) {
    state.prefs = Object.assign({}, state.prefs || {}, patch);
    render();
    try {
      var st = await callTool('scene_studio_save_prefs', { patch: patch });
      if (st && st.prefs) {
        state = st;
        render();
      }
      if (msg) showToast(msg);
    } catch (err) {
      showToast('同步失败：' + (err && err.message ? err.message : '连接中断'));
    }
  }

  // 事件绑定
  document.querySelectorAll('#skin-cards button').forEach(function (b) {
    b.addEventListener('click', function () {
      var skin = b.dataset.skin;
      var p = { skin: skin, autoDayNight: false };
      if (skin === 'defaultDay' || skin === 'betsushi') p.daySkin = skin;
      patchPrefs(p, '已切换主题皮肤');
    });
  });
  document.querySelectorAll('#bgstyle-seg button').forEach(function (b) {
    b.addEventListener('click', function () { patchPrefs({ bgStyle: b.dataset.bg }, '已切换背景风格'); });
  });
  document.querySelectorAll('#comp-seg button').forEach(function (b) {
    b.addEventListener('click', function () { patchPrefs({ companionMode: b.dataset.mode }, '已更新小人互动模式'); });
  });
  document.querySelectorAll('#font-seg button').forEach(function (b) {
    b.addEventListener('click', function () { patchPrefs({ fontPreset: b.dataset.font }, '已切换界面字体'); });
  });
  document.getElementById('btn-apply-font').addEventListener('click', function () {
    var val = (document.getElementById('custom-font').value || '').trim();
    patchPrefs(val ? { customFontName: val, fontPreset: 'custom' } : { customFontName: '', fontPreset: 'default' }, '已应用字体设置');
  });

  var opEl = document.getElementById('op-slider');
  opEl.addEventListener('input', function () {
    dragging = true;
    document.getElementById('op-val').textContent = opEl.value + '%';
  });
  opEl.addEventListener('change', function () {
    dragging = false;
    patchPrefs({ bgOpacity: Math.max(0.15, Math.min(0.95, Number(opEl.value) / 100)) }, '已调整背景浓度');
  });

  var posEl = document.getElementById('pos-slider');
  posEl.addEventListener('input', function () {
    dragging = true;
    document.getElementById('pos-val').textContent = posEl.value + '%';
  });
  posEl.addEventListener('change', function () {
    dragging = false;
    patchPrefs({ companionPos: Number(posEl.value) / 100, companionMode: 'slider' }, '已固定小人位置');
  });

  [
    ['chk-autodn', 'autoDayNight'],
    ['chk-feather', 'customBgFeather'],
    ['chk-eyes', 'eyeTracking'],
    ['chk-whisper', 'showWhispers'],
    ['chk-icons', 'customIcons'],
    ['chk-props', 'showProps'],
    ['chk-ambience', 'showAmbience'],
    ['chk-glass', 'showGlass'],
    ['chk-dockpill', 'showDockPill'],
    ['chk-hide-ov', 'autoHideOverview'],
  ].forEach(function (pair) {
    document.getElementById(pair[0]).addEventListener('change', function (e) {
      var patch = {};
      patch[pair[1]] = e.target.checked;
      patchPrefs(patch, '设置已实时同步');
    });
  });

  var fileEl = document.getElementById('file-bg');
  document.getElementById('btn-pick-bg').addEventListener('click', function () { fileEl.click(); });
  fileEl.addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var im = new Image();
      im.onload = async function () {
        var sc = Math.min(1, 1920 / im.naturalWidth, 1200 / im.naturalHeight);
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * sc));
        c.height = Math.max(1, Math.round(im.naturalHeight * sc));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var dataUrl = c.toDataURL('image/webp', 0.92);
        var st = await callTool('scene_studio_save_custom_bg', { dataUrl: dataUrl });
        if (st && st.prefs) {
          state = st;
          render();
          showToast('自选壁纸已应用到主界面');
        }
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(f);
    e.target.value = '';
  });
  document.getElementById('btn-reset-bg').addEventListener('click', async function () {
    var st = await callTool('scene_studio_save_custom_bg', { reset: true });
    if (st && st.prefs) {
      state = st;
      render();
      showToast('已恢复稀音默认窗景');
    }
  });

  document.getElementById('btn-snap').addEventListener('click', async function () {
    await callTool('scene_studio_trigger_action', { command: 'snap' });
    showToast('已通知稀音与小车抓拍');
    setTimeout(refreshState, 900);
  });
  document.getElementById('btn-whisper').addEventListener('click', async function () {
    await callTool('scene_studio_trigger_action', { command: 'whisper' });
    showToast('稀音已悄悄说完一句');
  });

  if (app) {
    app.ontoolresult = function (res) {
      if (res && res.structuredContent && res.structuredContent.prefs) {
        state = res.structuredContent;
        render();
      }
    };
    app.onhostcontextchanged = function (ctx) {
      if (ctx && ctx.styles && ctx.styles.variables && ext.applyHostStyleVariables) {
        ext.applyHostStyleVariables(ctx.styles.variables);
      }
    };
    app.connect().then(function () {
      var ctx = app.getHostContext && app.getHostContext();
      if (ctx && ctx.styles && ctx.styles.variables && ext.applyHostStyleVariables) {
        ext.applyHostStyleVariables(ctx.styles.variables);
      }
      refreshState();
      setInterval(refreshState, 2500);
    }).catch(function () {
      render();
    });
  } else {
    render();
  }
})();
</script>
</body>
</html>`;
  return cachedHtml;
}

function buildStatePayload() {
  const prefs = readPrefs();
  return {
    ok: true,
    prefs,
    hasCustomBg: fs.existsSync(CUSTOM_BG_FILE),
  };
}

export function createSceneStudioMcpServer() {
  let avatarIcons;
  try {
    const jpgBuf = fs.readFileSync(path.join(__dirname, 'assets', 'scene-wink-avatar.jpg'));
    avatarIcons = [
      {
        src: `data:image/jpeg;base64,${jpgBuf.toString('base64')}`,
        mimeType: 'image/jpeg',
        sizes: ['128x128'],
      },
    ];
  } catch {}

  const resourceMeta = {
    ui: { prefersBorder: false },
    'com.google.antigravity/ui': { appOrigin: 'agy-mcp-app' },
  };

  const server = new McpServer({
    name: 'arknights-scene-theme-console',
    version: '1.2.0',
    ...(avatarIcons ? { icons: avatarIcons } : {}),
  });

  server.registerResource(
    'scene-studio-ui',
    STUDIO_URI,
    {
      title: '稀音 · 主题控制台',
      description: '明日方舟「稀音 (Scene)」主题美化与双色图标/小人交互全功能控制台。',
      mimeType: 'text/html;profile=mcp-app',
      _meta: resourceMeta,
    },
    async () => ({
      contents: [
        {
          uri: STUDIO_URI,
          mimeType: 'text/html;profile=mcp-app',
          text: buildStudioHtml(),
          _meta: resourceMeta,
        },
      ],
    }),
  );

  server.registerTool(
    'open_scene_console',
    {
      title: '稀音 · 主题控制台',
      description: '打开明日方舟「稀音 (Scene)」主题控制台，实时切换原皮夜间/原皮日常/别枝日常、自选壁纸、双色图标、字体与 Q 版小人模式。',
      inputSchema: z.object({}),
      _meta: {
        ui: {
          resourceUri: STUDIO_URI,
          visibility: ['model', 'app'],
        },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'global', title: '稀音 · 主题控制台' },
            { type: 'aux_pane', title: '稀音控制台' },
          ],
        },
      },
    },
    async () => {
      const payload = buildStatePayload();
      return {
        content: [
          {
            type: 'text',
            text: `已打开稀音 · 主题控制台（当前皮肤：${payload.prefs.skin}，双色图标：${payload.prefs.customIcons ? '开启' : '关闭'}）。`,
          },
        ],
        structuredContent: payload,
      };
    },
  );

  server.registerTool(
    'scene_studio_get_state',
    {
      title: 'Get Scene Studio State',
      description: 'Internal app-only state reader.',
      inputSchema: z.object({}),
      _meta: { ui: { visibility: ['app'] } },
    },
    async () => {
      const payload = buildStatePayload();
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    },
  );

  server.registerTool(
    'scene_studio_save_prefs',
    {
      title: 'Save Scene Studio Preferences',
      description: 'Internal app-only preference writer.',
      inputSchema: z.object({
        patch: z.record(z.string(), z.unknown()),
      }),
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ patch }) => {
      savePrefsPatch(patch || {});
      const payload = buildStatePayload();
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    },
  );

  server.registerTool(
    'scene_studio_save_custom_bg',
    {
      title: 'Save Scene Custom Wallpaper',
      description: 'Internal app-only custom wallpaper updater.',
      inputSchema: z.object({
        dataUrl: z.string().optional(),
        reset: z.boolean().optional(),
      }),
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ dataUrl, reset }) => {
      if (reset) {
        savePrefsPatch({ useCustomBg: false });
      } else if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/') && dataUrl.length < 10 * 1024 * 1024) {
        atomicWriteText(CUSTOM_BG_FILE, dataUrl);
        savePrefsPatch({ useCustomBg: true });
      }
      const payload = buildStatePayload();
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    },
  );

  server.registerTool(
    'scene_studio_trigger_action',
    {
      title: 'Trigger Scene Live Action',
      description: 'Internal app-only command trigger.',
      inputSchema: z.object({
        command: z.enum(['snap', 'whisper', 'togglePanel']),
      }),
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ command }) => {
      const cmdObj = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, command };
      atomicWriteText(CMD_FILE, JSON.stringify(cmdObj));
      return {
        content: [{ type: 'text', text: JSON.stringify({ ok: true, command }) }],
        structuredContent: { ok: true, command },
      };
    },
  );

  if (avatarIcons) {
    server.setToolRequestHandlers();
    const origListTools = server.server._requestHandlers.get('tools/list');
    if (typeof origListTools === 'function') {
      server.server._requestHandlers.set('tools/list', async (req, extra) => {
        const out = await origListTools(req, extra);
        if (out && Array.isArray(out.tools)) {
          for (const t of out.tools) {
            if (t && t.name === 'open_scene_console') {
              t.icons = avatarIcons;
            }
          }
        }
        return out;
      });
    }
  }

  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = createSceneStudioMcpServer();
  await server.connect(new StdioServerTransport());
  const onClose = () => process.exit(0);
  process.stdin?.on?.('end', onClose);
  process.stdin?.on?.('close', onClose);
}
