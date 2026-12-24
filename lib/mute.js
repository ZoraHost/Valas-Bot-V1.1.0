import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const MUTE_PATH = join(DATA_DIR, 'mute.json');

function load() {
  try {
    const data = JSON.parse(readFileSync(MUTE_PATH, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function save(data) {
  mkdirSync(dirname(MUTE_PATH), { recursive: true });
  writeFileSync(MUTE_PATH, JSON.stringify(data, null, 2));
}

export function isMuted(chatJid) {
  if (!chatJid) return false;
  return Boolean(load()[chatJid]);
}

export function muteChat(chatJid, { by = '', groupName = '-' } = {}) {
  const data = load();
  if (data[chatJid]) return { ok: false, reason: 'exists', data };
  data[chatJid] = { by, at: Date.now(), groupName };
  save(data);
  return { ok: true, data };
}

export function unmuteChat(chatJid) {
  const data = load();
  if (!data[chatJid]) return { ok: false, reason: 'missing', data };
  delete data[chatJid];
  save(data);
  return { ok: true, data };
}

export function listMuted() {
  return Object.entries(load()).map(([jid, info]) => ({ jid, ...(info || {}) }));
}
