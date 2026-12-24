import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logger } from './logger.js';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const CONFIG_PATH = join(DATA_DIR, 'anticall.json');

function load() {
  try {
    const cfg = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
    return {
      enabled: Boolean(cfg?.enabled),
      action: cfg?.action === 'reject-message' ? 'reject-message' : 'reject',
    };
  } catch {
    return { enabled: false, action: 'reject' };
  }
}

export function getAntiCall() {
  return load();
}

export function setAntiCall(enabled, action = 'reject') {
  const cfg = {
    enabled: Boolean(enabled),
    action: action === 'reject-message' ? 'reject-message' : 'reject',
  };
  mkdirSync(dirname(CONFIG_PATH), { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  return cfg;
}

export async function handleIncomingCall(client, event) {
  const cfg = load();
  if (!cfg.enabled || !event || event.type !== 'offer') return;

  const callerJid =
    event.callerPnJid || event.callCreatorJid || event.senderLidJid || event.peerJid || null;
  if (!callerJid) return;

  let rejectedViaApi = false;
  try {
    if (typeof client?.voip?.rejectCall === 'function') {
      await client.voip.rejectCall(event);
      rejectedViaApi = true;
    }
  } catch (error) {
    logger.warn(`[ANTI-CALL] rejectCall gagal: ${error?.message ?? error}`);
  }

  logger.warn(
    `[ANTI-CALL] panggilan masuk dari ${callerJid} ` +
      (rejectedViaApi ? 'ditolak via voip.' : 'tidak dijawab (zapo core tanpa rejectCall).'),
  );

  if (cfg.action === 'reject-message') {
    try {
      await client.message.send(
        callerJid,
        '📵 *Anti-Call Aktif*\n\nMaaf, bot tidak menerima panggilan. Silakan kirim pesan teks.',
      );
    } catch {}
  }
}
