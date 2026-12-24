//<================================================>//
/*
                 [ VALAS BASE ]
 
            < SCRIPT BASE BY ZORA >

         ┏⊱┈┈┈┈┈┈┈┈┈┈WARNING┈┈┈┈┈┈┈┈┈┈┈┈
         ╎☞ Script Ini Gratis! Bukan Untuk Di Jual 
         ╎☞ Recode/Reupload?                     
         ╎☞ Tag Me @ZoraHost                    
         ╚┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
*/
//<================================================>//

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, watch, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import chalk from 'chalk';
import boxen from 'boxen';
import figlet from 'figlet';
import lolcatjs from 'lolcatjs';
import { WaClient, createStore } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';
import config from './settings.js';
import { logger, clientLogger } from './lib/logger.js';
import { colors } from './lib/colors.js';
import { printSeparator } from './lib/ui.js';
import { setupQR } from './lib/qrHandler.js';
import { setupPairing } from './lib/pairingHandler.js';
import { setupConnection, markShutdown } from './lib/connectionManager.js';
import { handleIncomingCall } from './lib/anticall.js';
import { handleGroupEvent } from './lib/groupEvents.js';
import { mediaProcessor } from './lib/myfunct.js';
import { loadFeatures, reloadFeatures } from './lib/loader.js';
import { setBotJid } from './lib/state.js';
import { route as initialRoute } from './handler.js';

const SESSION_ID = 'default';
const SESSION_DIR = './session';
const PAIRING_CUSTOM_CODE = 'N9XABT52';

mkdirSync(SESSION_DIR, { recursive: true });

const INSTANCE_LOCK_PATH = join(SESSION_DIR, '.bot.lock');

function isProcessAlive(pid) {
  if (!pid || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

function acquireInstanceLock() {
  try {
    writeFileSync(INSTANCE_LOCK_PATH, String(process.pid), { flag: 'wx' });
  } catch {
    let existingPid = NaN;
    try {
      existingPid = Number(readFileSync(INSTANCE_LOCK_PATH, 'utf8').trim());
    } catch {}
    const isParentProcess = existingPid === process.ppid;
    if (Number.isFinite(existingPid) && existingPid > 0 && isProcessAlive(existingPid) && !isParentProcess) {
      console.error(
        `[ERROR] Bot sudah berjalan di proses lain (PID ${existingPid}). ` +
          `Matikan instance duplikat dulu (cek: pm2 list / ps aux | grep "node index.js"), lalu jalankan lagi. ` +
          `Bila yakin tidak ada bot lain yang berjalan, hapus file ${INSTANCE_LOCK_PATH}.`,
      );
      process.exit(1);
    }
    try {
      writeFileSync(INSTANCE_LOCK_PATH, String(process.pid));
    } catch {}
  }
  process.on('exit', () => {
    try {
      const current = Number(readFileSync(INSTANCE_LOCK_PATH, 'utf8').trim());
      if (current === process.pid) unlinkSync(INSTANCE_LOCK_PATH);
    } catch {}
  });
}

acquireInstanceLock();

const store = createStore({
  backends: {
    sqlite: createSqliteStore({
      path: `${SESSION_DIR}/state.sqlite`,
      driver: 'auto',
    }),
  },
  providers: {
    auth: 'sqlite',
    signal: 'sqlite',
    preKey: 'sqlite',
    session: 'sqlite',
    identity: 'sqlite',
    senderKey: 'sqlite',
    appState: 'sqlite',
    privacyToken: 'sqlite',
    messages: 'sqlite',
    threads: 'sqlite',
    contacts: 'sqlite',
  },
});

const client = new WaClient(
  {
    store,
    sessionId: SESSION_ID,
    recoverFromClientTooOld: true,
    history: { enabled: true },
    media: { processor: mediaProcessor },
  },
  clientLogger,
);

const ROOT = dirname(fileURLToPath(import.meta.url));
const RELOAD_DEBOUNCE_MS = 700;
const RELOAD_IGNORE_DIRS = new Set([
  'node_modules',
  'session',
  'data',
  '.git',
  'backups',
  '.cache',
  'tmp',
]);

let reloadTimer = null;
let reloading = false;
let pending = new Set();
const watchedTargets = new Set();

let routeRef = initialRoute;
let handlerGeneration = 0;
let settingsGeneration = 0;

function isCorePath(filename) {
  const name = String(filename ?? '').replace(/\\/g, '/');
  return name === 'index.js' || name.startsWith('lib/') || name.startsWith('scrape/');
}

async function reloadSettings() {
  try {
    settingsGeneration += 1;
    const module = await import(`./settings.js?reload=${settingsGeneration}`);
    const next = module.default ?? {};
    for (const key of Object.keys(config)) delete config[key];
    Object.assign(config, next);
  } catch (error) {
    logger.error(`Gagal reload settings: ${error?.message ?? error}`);
  }
}

async function reloadHandler() {
  try {
    handlerGeneration += 1;
    const module = await import(`./handler.js?reload=${handlerGeneration}`);
    if (typeof module.route === 'function') routeRef = module.route;
  } catch (error) {
    logger.error(`Gagal reload handler: ${error?.message ?? error}`);
  }
}

let restartingForCore = false;

async function restartForCoreChange(changedFiles) {
  if (restartingForCore) return;
  restartingForCore = true;
  logger.warn(
    `Perubahan core terdeteksi (${changedFiles.join(', ')}), bot restart otomatis...`,
  );
  try {
    markShutdown();
    await Promise.race([
      client.disconnect().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  } catch {}
  const underPm2 = Boolean(
    process.env.PM2_HOME ||
      process.env.pm_id !== undefined ||
      process.env.NODE_APP_INSTANCE !== undefined,
  );
  if (!underPm2) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    try {
      spawn(process.argv[0], process.argv.slice(1), {
        detached: true,
        stdio: 'inherit',
      }).unref();
    } catch {}
  }
  process.exit(0);
}

async function applyReload(changed) {
  if (reloading) {
    for (const filename of changed) pending.add(filename);
    scheduleReload();
    return;
  }

  reloading = true;
  const list = [...changed].filter(Boolean);
  const coreChanged = list.filter(isCorePath);

  try {
    await reloadSettings();
    await reloadHandler();
    await reloadFeatures();
  } catch (error) {
    logger.error(`Gagal reload: ${error?.message ?? error}`);
  } finally {
    reloading = false;
  }

  if (coreChanged.length) {
    await restartForCoreChange(coreChanged);
  }
}

function scheduleReload(filename) {
  if (filename) pending.add(filename);
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    const changed = pending;
    pending = new Set();
    applyReload(changed);
  }, RELOAD_DEBOUNCE_MS);
}

function isIgnoredReloadPath(filename) {
  const name = String(filename ?? '').replace(/\\/g, '/');
  if (!name) return false;
  return name.split('/').some((segment) => RELOAD_IGNORE_DIRS.has(segment));
}

function watchTarget(target, recursive, filter) {
  const key = `${target}::${recursive}`;
  if (watchedTargets.has(key)) return;
  watchedTargets.add(key);

  try {
    const watcher = watch(target, { recursive }, (_event, filename) => {
      const name = String(filename ?? '');
      if (!name) return;

      const fullPath = join(target, name);
      const projectName = relative(ROOT, fullPath).replace(/\\/g, '/');
      if (isIgnoredReloadPath(projectName)) return;
      if (filter && !filter(fullPath, projectName)) return;
      scheduleReload(projectName);
    });

    watcher.on('error', () => {
      watchedTargets.delete(key);
      try {
        watcher.close();
      } catch {}
    });
  } catch {
    watchedTargets.delete(key);
  }
}

function startAutoReload() {
  for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (RELOAD_IGNORE_DIRS.has(entry.name)) continue;
    watchTarget(join(ROOT, entry.name), true);
  }

  watchTarget(ROOT, false, (fullPath, projectName) => {
    if (!projectName) return false;

    try {
      if (statSync(fullPath).isDirectory()) {
        const base = projectName.split('/')[0];
        if (RELOAD_IGNORE_DIRS.has(base)) return false;
        watchTarget(fullPath, true);
      }
    } catch {}

    return true;
  });
}

function normalizeNumber(value) {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return digits;
}

async function ask(question) {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return (await rl.question(question)).trim();
  } catch {
    return null;
  } finally {
    rl.close();
  }
}

async function buildPairingInput() {
  const customCode = String(PAIRING_CUSTOM_CODE);

  printSeparator('PAIRING WHATSAPP');
  console.log(colors.yellow('  Masukkan nomor WhatsApp anda'));
  console.log(colors.bold(colors.white('  Format: 628xxx (tanpa + atau 0)')));
  console.log('');

  let phoneNumber = '';
  while (!phoneNumber) {
    const answer = await ask(colors.bold(colors.green('  📱 Nomor : ')));
    if (answer === null) {
      logger.warn('Input terminal tertutup, memakai QR');
      return { method: 'qr' };
    }
    phoneNumber = normalizeNumber(answer);
    if (!phoneNumber) logger.warn('Nomor tidak valid.');
  }

  return { method: 'pairing', phoneNumber, customCode };
}

async function chooseAuth() {
  printSeparator('AUTENTIKASI');
  console.log(`  ${colors.cyan('[1]')} QR Code`);
  console.log(`  ${colors.cyan('[2]')} Pairing Code`);
  console.log('');
  console.log(colors.gray('  Ketik 1 atau 2 lalu Enter.'));
  console.log('');

  const answer = await ask(colors.bold(colors.green('  Pilih : ')));
  if (answer === null) {
    logger.warn('Input terminal tertutup, memakai QR');
    return { method: 'qr' };
  }
  if (answer !== '2') return { method: 'qr' };

  return buildPairingInput();
}

async function hasStoredSession() {
  try {
    const credentials = await store.session(SESSION_ID).auth.load();
    if (credentials?.meJid) setBotJid(credentials.meJid);
    return Boolean(credentials?.meJid);
  } catch {
    return false;
  }
}

const LOGO_TEXT = String(config.botName ?? 'Valas').trim().split(/\s+/)[0] || 'Valas';

async function displayLogo() {
  const maxWidth = process.stdout.columns || 80;
  const logo = await figlet.text(LOGO_TEXT, {
    font: 'ANSI Shadow',
    horizontalLayout: 'default',
    verticalLayout: 'default',
    width: Math.min(maxWidth, 60),
    whitespaceBreak: true,
  });
  lolcatjs.fromString(`\n${logo}\n`);
}

function displayInfo() {
  const infoBox = boxen(
    chalk.white.bold(`
${chalk.green('📃 INFORMASI SCRIPT')}

${chalk.cyan(' Author')}   : Zora
${chalk.cyan(' GitHub')}   : https://github.com/ZoraHost
${chalk.cyan(' Instagram')}: https://www.instagram.com/frrwll
${chalk.cyan(' YouTube')}  : @ZoraHost
${chalk.cyan(' Base')}     : Valas
    `),
    {
      padding: 1,
      margin: 1,
      borderStyle: 'double',
      borderColor: 'cyan',
      backgroundColor: '#0a0a0a',
      title: '🌟 WELCOME 🌟',
      titleAlignment: 'center',
    },
  );
  console.log(infoBox);
}

function createTmpFolder() {
  const folderPath = join(ROOT, 'tmp');
  if (!existsSync(folderPath)) {
    mkdirSync(folderPath);
    lolcatjs.fromString(`Folder 'tmp' berhasil dibuat.`);
  } else {
    lolcatjs.fromString(`Folder 'tmp' sudah ada.`);
  }
}

function displayFooter() {
  lolcatjs.fromString(`\n> Terima kasih sudah menggunakan ${config.botName} - Zora\n`);
}

async function showTerminalUI() {
  await displayLogo();
  displayInfo();
  createTmpFolder();
  displayFooter();
}

function checkPendingRestart() {
  try {
    const file = join(ROOT, 'data', 'pending_restart.json');
    if (!existsSync(file)) return;
    const data = JSON.parse(readFileSync(file, 'utf8'));
    unlinkSync(file);
    if (!data?.chat) return;
    const uptimeSec = Math.floor(process.uptime());
    const upText = uptimeSec < 60 ? `${uptimeSec} detik` : `${Math.floor(uptimeSec / 60)} menit`;
    setTimeout(() => {
      client.message
        .send(
          data.chat,
          `*Sudah online lagi*\n\nOwner: ${data.pushName || 'Owner'}\nUptime: ${upText}\nWaktu: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n\nSilakan dipakai kembali.`,
        )
        .catch(() => {});
    }, 3000);
  } catch {}
}

async function main() {
  await loadFeatures();
  setupConnection(client);

  client.on('connection', (event) => {
    if (event.status !== 'open') return;
    console.clear();
    showTerminalUI()
      .then(() => {
        console.log(chalk.yellow('Bot success connected ✓\nWait 15-20 seconds to use'));
      })
      .catch((error) => {
        logger.error(`Gagal menampilkan terminal UI: ${error?.message ?? error}`);
      });
    checkPendingRestart();
  });

  client.on('auth_paired', ({ credentials }) => {
    if (credentials?.meJid) setBotJid(credentials.meJid);
  });

  client.on('call', (event) => {
    handleIncomingCall(client, event).catch(() => {});
  });

  client.on('group', (event) => {
    handleGroupEvent(client, event).catch((error) => {
      logger.error(`Gagal menangani event grup: ${error?.message ?? error}`);
    });
  });

  client.on('message', (event) => {
    Promise.resolve()
      .then(() => routeRef(client, event))
      .catch((error) => {
        logger.error(`Gagal memproses pesan: ${error?.message ?? error}`);
        if (error?.stack) {
          console.log(
            String(error.stack)
              .split('\n')
              .slice(0, 5)
              .join('\n'),
          );
        }
      });
  });

  const registered = await hasStoredSession();
  const auth = registered ? { method: 'qr' } : await chooseAuth();

  logger.info(registered ? 'Sesi tersimpan ditemukan, login ulang...' : 'Menunggu pairing...');

  if (auth.method === 'pairing') {
    const requestPairing = setupPairing(client, auth);
    const connectPromise = client.connect();
    connectPromise.catch(() => {});

    await Promise.race([
      connectPromise,
      new Promise((resolve) => setTimeout(resolve, 12000)),
    ]);

    await requestPairing();
  } else {
    setupQR(client);
    await client.connect();
  }

  if (!registered) logger.info('Menunggu autentikasi selesai...');

  startAutoReload();
}

main().catch((error) => {
  logger.error(`Gagal menjalankan bot: ${error?.message ?? error}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled rejection: ${reason?.message ?? reason}`);
  if (reason?.stack) {
    console.log(
      String(reason.stack)
        .split('\n')
        .slice(0, 5)
        .join('\n'),
    );
  }
});

process.on('uncaughtException', (error) => {
  logger.error(`Uncaught exception: ${error?.message ?? error}`);
  if (error?.stack) {
    console.log(
      String(error.stack)
        .split('\n')
        .slice(0, 5)
        .join('\n'),
    );
  }
});

async function shutdownWithTimeout() {
  markShutdown();
  await Promise.race([
    client.disconnect().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
  process.exit(0);
}

process.on('SIGINT', async () => {
  logger.info('Mematikan bot...');
  await shutdownWithTimeout();
});

process.on('SIGTERM', async () => {
  logger.info('Mematikan bot...');
  await shutdownWithTimeout();
});
