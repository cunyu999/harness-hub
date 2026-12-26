// 生成 README 用的界面截图: 无头 Edge + CDP 打开真实页面, 按固定视口截图。
// 用法: 先起一个已含任务的服务(建议用数据副本), 再 node scripts/screenshots.mjs <baseUrl> [outDir]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const base = (process.argv[2] ?? process.env.HH_BASE ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const outDir = path.resolve(process.argv[3] ?? 'docs/images');
const emptyBase = (process.argv[4] ?? base).replace(/\/$/, '');
const WIDTH = 1440;
const HEIGHT = 900;
const SCALE = 1.5;

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findEdge() {
  for (const file of EDGE_CANDIDATES) {
    try {
      if (process.getBuiltinModule('node:fs').existsSync(file)) return file;
    } catch {
      /* ignore */
    }
  }
  throw new Error('没有找到 Edge, 可以用 HH_EDGE 指定');
}

const edge = process.env.HH_EDGE ?? findEdge();
const debugPort = 9500 + Math.floor(Math.random() * 400);
const profileDir = path.join(process.cwd(), '.local', 'tmp', `shots-${process.pid}`);

mkdirSync(outDir, { recursive: true });
rmSync(profileDir, { recursive: true, force: true });
// Edge 自己也会往系统 %TEMP% 建 scoped_dir / BITS 目录; 让它只写进项目内。
const edgeTmp = path.join(process.cwd(), '.local', 'tmp', 'edge-tmp');
mkdirSync(edgeTmp, { recursive: true });

const child = spawn(
  edge,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-crash-reporter',
    '--disable-background-networking',
    '--disable-component-update',
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${debugPort}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    `--force-device-scale-factor=${SCALE}`,
    'about:blank',
  ],
  { stdio: 'ignore', env: { ...process.env, TEMP: edgeTmp, TMP: edgeTmp } },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function wsUrl() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const list = await res.json();
      const page = Array.isArray(list) ? list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl) : null;
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error('Edge 调试端口没起来');
}

const ws = new WebSocket(await wsUrl());
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
ws.addEventListener('message', (event) => {
  let msg;
  try {
    msg = JSON.parse(event.data);
  } catch {
    return;
  }
  const entry = pending.get(msg.id);
  if (msg.id && entry) {
    const { resolve, reject } = entry;
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
});

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`${method} 超时`));
      }
    }, 30000);
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return result.result?.value;
}

async function goto(url) {
  await send('Page.navigate', { url });
  await sleep(900);
}

async function waitFor(expression, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await evaluate(expression)) return true;
    await sleep(200);
  }
  return false;
}

async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(outDir, name), Buffer.from(data, 'base64'));
  console.log(`saved ${name}`);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: WIDTH,
  height: HEIGHT,
  deviceScaleFactor: SCALE,
  mobile: false,
});

// 1) 首屏(深色) + 2) 首屏(浅色)
await goto(`${emptyBase}/?theme=dark`);
await waitFor(`!!document.querySelector('.kn')`);
await sleep(4200);
await shot('01-first-run-dark.png');

await goto(`${emptyBase}/?theme=light`);
await waitFor(`!!document.querySelector('.kn')`);
await sleep(4200);
await shot('02-first-run-light.png');

// 3) 任务视图: 协作图 + 计划
const taskList = await (await fetch(`${base}/api/tasks`)).json();
const tasks = Array.isArray(taskList) ? taskList : (taskList.tasks ?? []);
const taskId = tasks[0]?.id ?? null;
if (!taskId) throw new Error('库里没有任务, 先造一条再截图');
await goto(`${base}/?theme=dark&task=${taskId}&tab=plan`);
await waitFor(`!!document.querySelector('.cy-wire-path')`, 25000);
await sleep(800);
await shot('03-task-plan.png');

// 4) 产物页
await goto(`${base}/?theme=dark&task=${taskId}&tab=artifacts`);
await waitFor(`!!document.querySelector('.inspector')`);
await sleep(500);
await shot('04-task-artifacts.png');

// 5) 执行配置: 自动检测提示
await goto(`${emptyBase}/?theme=light`);
await waitFor(`!!document.querySelector('.side-actions') || !!document.querySelector('button')`);
const clicked = await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('执行配置'));
  if (!btn) return false;
  btn.click();
  return true;
})()`);
if (clicked) {
  await waitFor(`!!document.querySelector('.pf-detect, .pf-miss')`, 25000);
  await sleep(700);
  await shot('05-profiles-detect.png');
}

ws.close();
child.kill();
await sleep(600);
try {
  rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
} catch {
  console.warn('临时 profile 没删掉, 可手动清: ' + profileDir);
}
console.log('done');
