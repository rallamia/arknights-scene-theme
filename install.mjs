#!/usr/bin/env node
/**
 * 跨平台一键安装脚本：将本插件安装到用户 ~/.gemini/config/plugins/arknights-scene-theme，
 * 保留已有的 state/ 个人配置，并绕过 Windows PowerShell 脚本执行策略限制安装生产依赖。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const targetOverrideIdx = process.argv.indexOf('--target');
const targetDir =
  targetOverrideIdx >= 0 && process.argv[targetOverrideIdx + 1]
    ? path.resolve(process.argv[targetOverrideIdx + 1])
    : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'arknights-scene-theme');

console.log(`[1/3] 正在安装到插件目录: ${targetDir}`);
fs.mkdirSync(targetDir, { recursive: true });

const filesToCopy = [
  'plugin.json',
  'package.json',
  'package-lock.json',
  'mcp_config.json',
  'mcp-scene-studio.mjs',
  'scene-room.mjs',
  'scene-room-client.js',
  'start-scene-room.bat',
  'stop-scene-room.bat',
  'README.md',
];

for (const file of filesToCopy) {
  const from = path.join(srcDir, file);
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, path.join(targetDir, file));
  }
}

for (const dir of ['themes', 'sidecars', 'assets']) {
  const fromDir = path.join(srcDir, dir);
  if (fs.existsSync(fromDir)) {
    fs.cpSync(fromDir, path.join(targetDir, dir), { recursive: true, force: true });
  }
}

if (process.argv.includes('--skip-npm')) {
  console.log('[2/3] 已按参数跳过 npm install。');
} else {
  console.log('[2/3] 正在安装左侧栏控制台依赖 (npm install --omit=dev)...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const res = spawnSync(npmCmd, ['install', '--omit=dev', '--no-audit', '--no-fund'], {
    cwd: targetDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error('[安装失败] npm install 返回非零退出码，请检查 Node.js 与网络状态。');
    process.exit(res.status || 1);
  }
}

console.log('[3/3] 安装完成！');
console.log('请确认使用 --remote-debugging-port=9222 参数启动 Antigravity，并在插件页面启用「明日方舟 · 稀音 (Scene)」后重启一次客户端。');
