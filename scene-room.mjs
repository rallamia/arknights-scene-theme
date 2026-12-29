// 稀音（Scene）专属房间 CDP 注入与守护脚本（零第三方依赖，兼容独立 Node 与 Antigravity 原生 Sidecar 宿主）
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT_FILES = (() => {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return [path.join(appData, 'Antigravity', 'DevToolsActivePort')];
  }
  if (process.platform === 'darwin') {
    return [path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')];
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return [path.join(xdg, 'Antigravity', 'DevToolsActivePort')];
})();
const PID_FILE = path.join(__dirname, '.scene-room.pid');
const CLIENT_SCRIPT_PATH = path.join(__dirname, 'scene-room-client.js');
const STATE_DIR = path.join(__dirname, 'state');
const PREFS_FILE = path.join(STATE_DIR, 'prefs.json');
const CUSTOM_BG_FILE = path.join(STATE_DIR, 'custom-bg.txt');
const CMD_FILE = path.join(STATE_DIR, 'command.json');

const args = new Set(process.argv.slice(2));
const MODE_REMOVE = args.has('--remove');
const MODE_WATCH = args.has('--watch');
const MODE_FORCE = args.has('--force') || args.has('--once');

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function readExistingPid() {
  try {
    if (!fs.existsSync(PID_FILE)) return null;
    const raw = fs.readFileSync(PID_FILE, 'utf8').trim();
    const pid = Number(raw);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function stopExistingWatcher() {
  const pid = readExistingPid();
  if (pid && pid !== process.pid && isPidAlive(pid)) {
    try { process.kill(pid, 'SIGTERM'); } catch {}
  }
  try { if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE); } catch {}
}

function readCdpPort() {
  for (const pf of PORT_FILES) {
    try {
      if (!fs.existsSync(pf)) continue;
      const lines = fs.readFileSync(pf, 'utf8').trim().split(/\r?\n/);
      const port = Number(lines[0]);
      if (Number.isInteger(port) && port > 0) return port;
    } catch {}
  }
  return null;
}

function loadAssetDataUri(filename, mime) {
  const fullPath = path.join(__dirname, 'assets', filename);
  if (!fs.existsSync(fullPath)) return '';
  const b64 = fs.readFileSync(fullPath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function ensureStateDir() {
  try { fs.mkdirSync(STATE_DIR, { recursive: true }); } catch {}
}

function atomicWriteText(filePath, content) {
  ensureStateDir();
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

function readDiskStateSafe() {
  const out = { prefs: null, customBgDataUrl: '' };
  try {
    if (fs.existsSync(PREFS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') out.prefs = parsed;
    }
  } catch {}
  try {
    if (out.prefs?.useCustomBg && fs.existsSync(CUSTOM_BG_FILE)) {
      out.customBgDataUrl = fs.readFileSync(CUSTOM_BG_FILE, 'utf8').trim();
    }
  } catch {}
  return out;
}

function buildInjectPayload() {
  const clientCode = fs.readFileSync(CLIENT_SCRIPT_PATH, 'utf8');
  const assets = {
    roomDefaultNight: loadAssetDataUri('room-default-night.png', 'image/png'),
    roomDefaultDay: loadAssetDataUri('room-default-day.png', 'image/png'),
    roomBetsushiDay: loadAssetDataUri('room-betsushi-day.png', 'image/png'),
    winkAvatar: loadAssetDataUri('scene-wink-avatar.jpg', 'image/jpeg'),
    winkSticker: loadAssetDataUri('scene-wink-sticker.png', 'image/png'),
    chibiSceneDefault: loadAssetDataUri('chibi-scene-default.png', 'image/png'),
    chibiRoverDefault: loadAssetDataUri('chibi-rover-default.png', 'image/png'),
    chibiSceneBetsushi: loadAssetDataUri('chibi-scene-betsushi.png', 'image/png'),
    chibiRoverBetsushi: loadAssetDataUri('chibi-rover-betsushi.png', 'image/png'),
  };
  const diskState = readDiskStateSafe();
  return `window.__AG_SCENE_ASSETS__ = ${JSON.stringify(assets)};\nwindow.__AG_SCENE_DISK_STATE__ = ${JSON.stringify(diskState)};\n${clientCode}`;
}

const REMOVE_EXPRESSION = `(() => {
  try { window.__agSceneRoom?.destroy?.(); } catch (_) {}
  try { delete window.__AG_SCENE_ASSETS__; } catch (_) {}
  return { ok: true };
})()`;

function httpGetJson(urlStr) {
  return new Promise((resolve, reject) => {
    const req = http.get(urlStr, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.setTimeout(4000, () => req.destroy(new Error('HTTP timeout')));
  });
}

// 兼容无全局 WebSocket 的精简 Node/Electron 宿主的 RFC 6455 客户端
function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  const mask = crypto.randomBytes(4);
  let header;
  if (len < 126) {
    header = Buffer.alloc(6);
    header[0] = 0x81;
    header[1] = 0x80 | len;
    mask.copy(header, 2);
  } else if (len < 65536) {
    header = Buffer.alloc(8);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
    mask.copy(header, 4);
  } else {
    header = Buffer.alloc(14);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
    mask.copy(header, 10);
  }
  const masked = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i & 3];
  return Buffer.concat([header, masked]);
}

function evalOnTarget(wsUrl, expression) {
  if (typeof globalThis.WebSocket === 'function') {
    return new Promise((resolve, reject) => {
      const ws = new globalThis.WebSocket(wsUrl);
      const id = 1;
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP timeout'));
      }, 8000);
      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
      });
      ws.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.id === id) {
            clearTimeout(timer);
            ws.close();
            if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
            else resolve(msg.result?.result?.value);
          }
        } catch {}
      });
      ws.addEventListener('error', (err) => { clearTimeout(timer); reject(err); });
    });
  }

  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const socket = net.createConnection({ host: u.hostname, port: Number(u.port) });
    const key = crypto.randomBytes(16).toString('base64');
    let upgraded = false;
    let buf = Buffer.alloc(0);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('CDP raw WS timeout'));
    }, 8000);

    socket.on('connect', () => {
      socket.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
        `Host: ${u.host}\r\n` +
        `Upgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
      );
    });

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        upgraded = true;
        buf = buf.subarray(idx + 4);
        const cmd = JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } });
        socket.write(encodeWsTextFrame(cmd));
      }
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          off = 10;
        }
        if (buf.length < off + len) return;
        const frame = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (opcode === 0x08) { clearTimeout(timer); socket.end(); return; }
        if (opcode === 0x01 || opcode === 0x00) {
          try {
            const msg = JSON.parse(frame.toString('utf8'));
            if (msg.id === 1) {
              clearTimeout(timer);
              socket.end();
              if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
              else resolve(msg.result?.result?.value);
              return;
            }
          } catch {}
        }
      }
    });
    socket.on('error', (err) => { clearTimeout(timer); reject(err); });
  });
}

async function listEligiblePages(port) {
  const pages = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
  return (Array.isArray(pages) ? pages : []).filter(
    (p) =>
      p.type === 'page' &&
      typeof p.url === 'string' &&
      p.url.startsWith('http://127.0.0.1:') &&
      typeof p.webSocketDebuggerUrl === 'string'
  );
}

async function runPass(payload, force = MODE_FORCE, remove = MODE_REMOVE) {
  const port = readCdpPort();
  if (!port) return;

  let pages = [];
  try {
    pages = await listEligiblePages(port);
  } catch {
    return;
  }

  for (const page of pages) {
    try {
      if (remove) {
        await evalOnTarget(page.webSocketDebuggerUrl, REMOVE_EXPRESSION);
        console.log(`[scene-room] 已清理页面: ${page.title || page.id}`);
      } else {
        if (!force) {
          const mounted = await evalOnTarget(page.webSocketDebuggerUrl, 'Boolean(window.__agSceneRoom)');
          if (mounted) continue;
        }
        await evalOnTarget(page.webSocketDebuggerUrl, payload);
        console.log(`[scene-room] 已注入稀音房间: ${page.title || page.id}`);
      }
    } catch {}
  }
}

async function main() {
  if (MODE_REMOVE) {
    stopExistingWatcher();
    await runPass('', true, true);
    return;
  }

  const payload = buildInjectPayload();
  if (MODE_WATCH) {
    const existing = readExistingPid();
    if (existing && existing !== process.pid && isPidAlive(existing)) {
      stopExistingWatcher();
    }
    try { fs.writeFileSync(PID_FILE, String(process.pid), 'utf8'); } catch {}

    const cleanup = async () => {
      try { if (readExistingPid() === process.pid) fs.unlinkSync(PID_FILE); } catch {}
      await runPass('', true, true);
      process.exit(0);
    };
    process.on('SIGTERM', () => { cleanup().catch(() => process.exit(0)); });
    process.on('SIGINT', () => { cleanup().catch(() => process.exit(0)); });
  }

  await runPass(payload, true, false);

  if (MODE_WATCH) {
    console.log('[scene-room] 守护模式已启动（每 3 秒检查新窗口，并双向实时同步左栏主题控制台）。');
    let lastPrefsMtime = 0;
    let lastBgMtime = 0;
    let lastCmdId = '';
    try { if (fs.existsSync(PREFS_FILE)) lastPrefsMtime = fs.statSync(PREFS_FILE).mtimeMs; } catch {}
    try { if (fs.existsSync(CUSTOM_BG_FILE)) lastBgMtime = fs.statSync(CUSTOM_BG_FILE).mtimeMs; } catch {}

    // 初次同步：若磁盘尚未建立 prefs.json，从当前窗口读取配置落地；否则若磁盘配置比窗口新则下发
    async function seedOrReconcileDisk() {
      const port = readCdpPort();
      if (!port) return;
      try {
        const pages = await listEligiblePages(port);
        if (!pages.length) return;
        const disk = readDiskStateSafe();
        if (!disk.prefs) {
          const curPrefs = await evalOnTarget(pages[0].webSocketDebuggerUrl, 'window.__agSceneRoom?.getPrefs?.()');
          if (curPrefs && typeof curPrefs === 'object') {
            atomicWriteText(PREFS_FILE, JSON.stringify(curPrefs, null, 2));
            lastPrefsMtime = fs.statSync(PREFS_FILE).mtimeMs;
          }
        }
      } catch {}
    }
    seedOrReconcileDisk().catch(() => {});

    // 高频轻量本地 mtime 监控：MCP Studio 写入 prefs.json / custom-bg.txt / command.json 时立即推送到 CDP 窗口
    setInterval(async () => {
      try {
        let pMtime = 0;
        let bMtime = 0;
        let cmdObj = null;
        if (fs.existsSync(PREFS_FILE)) pMtime = fs.statSync(PREFS_FILE).mtimeMs;
        if (fs.existsSync(CUSTOM_BG_FILE)) bMtime = fs.statSync(CUSTOM_BG_FILE).mtimeMs;
        if (fs.existsSync(CMD_FILE)) {
          try { cmdObj = JSON.parse(fs.readFileSync(CMD_FILE, 'utf8')); } catch {}
        }
        const hasCmd = Boolean(cmdObj?.id && cmdObj.id !== lastCmdId && cmdObj.command);
        const prefsChanged = pMtime > 0 && pMtime !== lastPrefsMtime;
        const bgChanged = bMtime > 0 && bMtime !== lastBgMtime;
        if (!prefsChanged && !bgChanged && !hasCmd) return;

        let pushPrefs = null;
        if (prefsChanged) {
          lastPrefsMtime = pMtime;
          try {
            const parsed = JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8'));
            if (parsed && parsed.updatedBy !== 'client') pushPrefs = parsed;
          } catch {}
        }
        let pushBg = '';
        if (bgChanged) {
          lastBgMtime = bMtime;
          try { pushBg = fs.readFileSync(CUSTOM_BG_FILE, 'utf8').trim(); } catch {}
        }
        let pushCmd = '';
        if (hasCmd) {
          lastCmdId = cmdObj.id;
          pushCmd = String(cmdObj.command || '');
        }
        if (!pushPrefs && !pushBg && !pushCmd) return;

        const port = readCdpPort();
        if (!port) return;
        const pages = await listEligiblePages(port);
        const extPayload = {
          ...(pushPrefs ? { prefs: pushPrefs } : {}),
          ...(pushBg ? { customBgDataUrl: pushBg } : {}),
          ...(pushPrefs && pushPrefs.useCustomBg === false && prefsChanged ? { clearCustomBg: true } : {}),
          ...(pushCmd ? { command: pushCmd } : {}),
        };
        const expr = `window.__agSceneRoom?.applyExternalState?.(${JSON.stringify(extPayload)})`;
        for (const page of pages) {
          await evalOnTarget(page.webSocketDebuggerUrl, expr).catch(() => {});
        }
      } catch {}
    }, 450);

    // 反向同步 + 新窗口巡检（客户端悬浮面板改动时实时写回 prefs.json）
    setInterval(async () => {
      try {
        const freshPayload = buildInjectPayload();
        await runPass(freshPayload, false, false);

        const port = readCdpPort();
        if (!port) return;
        const pages = await listEligiblePages(port);
        for (const page of pages) {
          const drained = await evalOnTarget(page.webSocketDebuggerUrl, 'window.__agSceneRoom?.drainClientState?.()').catch(() => null);
          if (drained && drained.prefs) {
            atomicWriteText(PREFS_FILE, JSON.stringify(drained.prefs, null, 2));
            try { lastPrefsMtime = fs.statSync(PREFS_FILE).mtimeMs; } catch {}
            if (typeof drained.customBgDataUrl === 'string' && drained.customBgDataUrl) {
              atomicWriteText(CUSTOM_BG_FILE, drained.customBgDataUrl);
              try { lastBgMtime = fs.statSync(CUSTOM_BG_FILE).mtimeMs; } catch {}
            }
            break;
          }
        }
      } catch {}
    }, 1800);
  }
}

main().catch((err) => {
  console.error('[scene-room] 错误:', err);
  process.exit(1);
});
