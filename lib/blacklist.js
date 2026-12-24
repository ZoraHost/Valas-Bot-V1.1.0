import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digits } from './groups.js';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const BL_PATH = join(DATA_DIR, 'blacklist.json');

function load() {
  try {
    const data = JSON.parse(readFileSync(BL_PATH, 'utf8'));
    if (!data || typeof data !== 'object') return { users: [], groups: [] };
    return {
      users: Array.isArray(data.users) ? data.users : [],
      groups: Array.isArray(data.groups) ? data.groups : [],
    };
  } catch {
    return { users: [], groups: [] };
  }
}

function save(data) {
  mkdirSync(dirname(BL_PATH), { recursive: true });
  writeFileSync(BL_PATH, JSON.stringify(data, null, 2));
}

export function getBlacklist() {
  return load();
}

export function isBlacklisted(jids) {
  const list = (Array.isArray(jids) ? jids : [jids]).filter(Boolean);
  if (!list.length) return false;
  const data = load();
  const userNumbers = new Set(data.users.map(digits).filter(Boolean));
  const groupNumbers = new Set(data.groups.map(digits).filter(Boolean));

  for (const jid of list) {
    const raw = String(jid);
    const number = digits(raw);
    if (!number) continue;
    if (raw.endsWith('@g.us') && groupNumbers.has(number)) return 'group';
    if (userNumbers.has(number)) return 'user';
  }
  return false;
}

export function addBlacklist(jid, type = 'user') {
  const data = load();
  const number = digits(jid);
  if (!number) return { ok: false, reason: 'invalid' };

  if (type === 'group') {
    const groupJid = String(jid).endsWith('@g.us') ? String(jid) : `${number}@g.us`;
    if (data.groups.some((g) => digits(g) === number)) return { ok: false, reason: 'exists' };
    data.groups.push(groupJid);
  } else {
    if (data.users.some((u) => digits(u) === number)) return { ok: false, reason: 'exists' };
    data.users.push(`${number}@s.whatsapp.net`);
  }
  save(data);
  return { ok: true, data };
}

export function removeBlacklist(jid, type = 'user') {
  const data = load();
  const number = digits(jid);
  if (!number) return { ok: false, reason: 'invalid' };

  const before = type === 'group' ? data.groups.length : data.users.length;
  if (type === 'group') data.groups = data.groups.filter((g) => digits(g) !== number);
  else data.users = data.users.filter((u) => digits(u) !== number);

  const after = type === 'group' ? data.groups.length : data.users.length;
  if (after !== before) save(data);
  return { ok: after !== before, data };
}
