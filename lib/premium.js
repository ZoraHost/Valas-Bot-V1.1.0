import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePhone } from './state.js';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const PREMIUM_PATH = join(DATA_DIR, 'premium.json');

function load() {
  try {
    const data = JSON.parse(readFileSync(PREMIUM_PATH, 'utf8'));
    if (!Array.isArray(data)) return [];
    return data.map(normalizePhone).filter(Boolean);
  } catch {
    return [];
  }
}

let cache = load();

function save() {
  mkdirSync(dirname(PREMIUM_PATH), { recursive: true });
  writeFileSync(PREMIUM_PATH, JSON.stringify(cache, null, 2));
}

export function listPremium() {
  return [...cache];
}

export function hasPremium(jid) {
  const number = normalizePhone(jid);
  return Boolean(number) && cache.includes(number);
}

export function isPremium(jids) {
  const list = Array.isArray(jids) ? jids : [jids];
  return list.filter(Boolean).some((jid) => hasPremium(jid));
}

export function addPremium(jid) {
  const number = normalizePhone(jid);
  if (!number) return { ok: false, reason: 'invalid' };
  if (cache.includes(number)) return { ok: false, reason: 'exists' };
  cache.push(number);
  save();
  return { ok: true, number };
}

export function removePremium(jid) {
  const number = normalizePhone(jid);
  const index = cache.indexOf(number);
  if (index === -1) return { ok: false, reason: 'missing' };
  cache.splice(index, 1);
  save();
  return { ok: true, number };
}
