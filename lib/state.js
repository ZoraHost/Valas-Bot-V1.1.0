import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../settings.js';
import { findParticipant } from './groups.js';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const STATE_FILE = join(DATA_DIR, 'state.json');
const OWNERS_FILE = join(DATA_DIR, 'owners.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2));
}

export function bareNumber(jid) {
  return String(jid ?? '').split('@')[0].split(':')[0];
}

export function normalizePhone(value) {
  const number = String(bareNumber(value)).replace(/\D/g, '');
  if (number.startsWith('0')) return `62${number.slice(1)}`;
  return number;
}

const savedState = readJson(STATE_FILE, {});
if (savedState.mode === 'self' || savedState.mode === 'public') {
  config.mode = savedState.mode;
}

let owners = readJson(OWNERS_FILE, []);
if (!Array.isArray(owners)) owners = [];
owners = owners.map(normalizePhone).filter(Boolean);

let botJid = '';

export function getBotJid() {
  return botJid;
}

export function setBotJid(value) {
  botJid = String(value ?? '').trim();
}

export function getMode() {
  return config.mode;
}

export function setMode(mode) {
  config.mode = mode;
  writeJson(STATE_FILE, { ...readJson(STATE_FILE, {}), mode });
}

export function listOwners() {
  return [...owners];
}

function hasOwner(number) {
  const value = normalizePhone(number);
  return Boolean(value) && owners.includes(value);
}

export function addOwner(number) {
  const value = normalizePhone(number);
  if (!value) return { ok: false, reason: 'invalid' };
  if (owners.includes(value)) return { ok: false, reason: 'exists' };

  owners.push(value);
  writeJson(OWNERS_FILE, owners);
  return { ok: true, number: value };
}

export function removeOwner(number) {
  const value = normalizePhone(number);
  const index = owners.indexOf(value);
  if (index === -1) return { ok: false, reason: 'missing' };

  owners.splice(index, 1);
  writeJson(OWNERS_FILE, owners);
  return { ok: true, number: value };
}

export function isOwner(jids) {
  const numbers = (Array.isArray(jids) ? jids : [jids]).map(normalizePhone).filter(Boolean);

  return numbers.some((number) => {
    if (hasOwner(number)) return true;
    return (config.staff ?? []).some(
      (member) => member.role === 'owner' && normalizePhone(member.number) === number,
    );
  });
}

export function isCreator(jids) {
  return isOwner(jids);
}

export function isBot(jids, targetJid = getBotJid()) {
  const bot = normalizePhone(targetJid);
  if (!bot) return false;
  const numbers = (Array.isArray(jids) ? jids : [jids]).map(normalizePhone).filter(Boolean);
  return numbers.includes(bot);
}

export function isAdmin(participants, jids) {
  const participant = findParticipant(participants ?? [], jids ?? []);
  return Boolean(participant?.isAdmin || participant?.isSuperAdmin);
}

export function isBotAdmin(participants) {
  const participant = findParticipant(participants ?? [], [getBotJid()]);
  return Boolean(participant?.isAdmin || participant?.isSuperAdmin);
}

export function resolvePermissions({ participants = [], senderIds = [], isGroup = false }) {
  const owner = isOwner(senderIds);
  const admin = isGroup ? isAdmin(participants, senderIds) : false;
  const botAdmin = isGroup ? isBotAdmin(participants) : false;
  const bot = isBot(senderIds);

  return {
    owner,
    isOwner: owner,
    isCreator: owner,
    isAdmin: admin,
    isAdmins: admin,
    isBotAdmin: botAdmin,
    isBotAdmins: botAdmin,
    isBot: bot,
  };
}
