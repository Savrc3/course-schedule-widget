const { app, BrowserWindow, Menu, Tray, nativeImage, screen } = require('electron');
const { execSync } = require('child_process');
const path = require('path');

let win = null;
let tray = null;
let resizeState = null;

const BALL = 50;
const BASE_W = 540;
const BASE_H = 620;
const MIN_W = 480;
const MIN_H = 500;

// 记住上次展开时的窗口大小
let lastW = BASE_W;
let lastH = BASE_H;

// 自启动 — 直接写注册表 (app.setLoginItemSettings 在开发模式下不可靠)
const REG_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const REG_NAME = 'CourseScheduleWidget';
const startupCmd = `"${process.execPath}" "${__dirname}"`;

const autoLaunch = {
  enable: () => {
    try {
      execSync(`reg add "${REG_KEY}" /v ${REG_NAME} /d "${startupCmd}" /f`, { windowsHide: true });
    } catch (_) {}
  },
  disable: () => {
    try {
      execSync(`reg delete "${REG_KEY}" /v ${REG_NAME} /f`, { windowsHide: true });
    } catch (_) {}
  },
  isEnabled: () => {
    try {
      execSync(`reg query "${REG_KEY}" /v ${REG_NAME}`, { windowsHide: true });
      return true;
    } catch (_) {
      return false;
    }
  },
};

function createWindow() {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  win = new BrowserWindow({
    width: BALL,
    height: BALL,
    x: sw - BALL - 20,
    y: sh - BALL - 20,
    frame: false,
    transparent: true,
    alwaysOnTop: false,
    skipTaskbar: true,
    resizable: true,        // 始终 true，避免 OS 标为不可拉伸
    hasShadow: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false },
  });

  // 初始小球模式：锁定尺寸 50x50
  win.setMinimumSize(BALL, BALL);
  win.setMaximumSize(BALL, BALL);

  win.loadFile('课表备忘录.html');

  // 控制台消息路由
  win.webContents.on('console-message', (e, level, msg) => {
    if (msg === 'expand') expandPanel();
    else if (msg === 'collapse') collapsePanel();
    else if (msg.startsWith('resize-start:')) handleResizeStart(msg);
    else if (msg.startsWith('resize-move:')) handleResizeMove(msg);
    else if (msg === 'resize-end') resizeState = null;
  });

  win.on('close', (e) => {
    if (!app.isQuitting) { e.preventDefault(); win.hide(); }
  });

  return win;
}

// ---- 手动窗口缩放 ----
function handleResizeStart(msg) {
  if (!win) return;
  const [_, dir, sx, sy] = msg.split(':');
  resizeState = {
    dir,
    startX: parseInt(sx),
    startY: parseInt(sy),
    bounds: win.getBounds(),
  };
}

function handleResizeMove(msg) {
  if (!win || !resizeState) return;
  const [_, dir, sx, sy] = msg.split(':');
  const dx = parseInt(sx) - resizeState.startX;
  const dy = parseInt(sy) - resizeState.startY;
  const b = { ...resizeState.bounds };

  if (dir.includes('e')) b.width += dx;
  if (dir.includes('w')) { b.x += dx; b.width -= dx; }
  if (dir.includes('s')) b.height += dy;
  if (dir.includes('n')) { b.y += dy; b.height -= dy; }

  // 下限约束
  if (b.width < MIN_W) {
    if (dir.includes('w')) b.x -= (MIN_W - b.width);
    b.width = MIN_W;
  }
  if (b.height < MIN_H) {
    if (dir.includes('n')) b.y -= (MIN_H - b.height);
    b.height = MIN_H;
  }

  win.setBounds(b);
}

// ---- 展开/收起 ----
function expandPanel(center) {
  if (!win) return;
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  // 解锁尺寸 → 允许自由拉伸
  win.setMinimumSize(MIN_W, MIN_H);
  win.setMaximumSize(9999, 9999);
  win.setSize(lastW, lastH);

  if (center) {
    // 居中
    const cx = Math.round((sw - lastW) / 2);
    const cy = Math.round((sh - lastH) / 2);
    win.setPosition(cx, cy);
  } else {
    win.setPosition(sw - lastW - 20, sh - lastH - 20);
  }
}

function collapsePanel() {
  if (!win) return;
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  const [w, h] = win.getSize();
  if (w > BALL) { lastW = w; lastH = h; }

  // 锁定尺寸 → 50x50（小球不可拉伸）
  win.setMinimumSize(BALL, BALL);
  win.setMaximumSize(BALL, BALL);
  win.setSize(BALL, BALL);
  win.setPosition(sw - BALL - 20, sh - BALL - 20);
}

// ---- 托盘 ----
function createTray() {
  const buf = Buffer.alloc(16 * 16 * 4);
  for (let i = 0; i < 16 * 16; i++) { buf[i * 4] = 102; buf[i * 4 + 1] = 126; buf[i * 4 + 2] = 234; buf[i * 4 + 3] = 255; }
  const icon = nativeImage.createFromBuffer(buf, { width: 16, height: 16 });

  tray = new Tray(icon);
  tray.setToolTip('课表备忘录');

  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示/隐藏', click: () => { if (win) win.isVisible() ? win.hide() : win.show(); } },
    { label: '开机自启动', type: 'checkbox', checked: autoLaunch.isEnabled(), click: (mi) => mi.checked ? autoLaunch.enable() : autoLaunch.disable() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } },
  ]));

  tray.on('click', () => { if (win) win.isVisible() ? win.hide() : win.show(); });
}

app.whenReady().then(() => {
  createWindow();
  createTray();

  // 每次启动都居中展开
  win.webContents.on('did-finish-load', () => {
    expandPanel(true);
    win.webContents.executeJavaScript("document.body.className='expanded'");
  });

  win.show();
});

app.on('window-all-closed', () => {});
app.on('activate', () => { if (win) win.show(); });
