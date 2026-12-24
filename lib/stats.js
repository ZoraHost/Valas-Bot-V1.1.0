import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digits } from './groups.js';

const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));
const STATS_PATH = join(DATA_DIR, 'stats.json');

function emptyData() {
  return {
    commands: {},
    groups: {},
    users: {},
    totalMessages: 0,
    startedAt: Date.now(),
  };
}

function loadFromDisk() {
  try {
    const data = JSON.parse(readFileSync(STATS_PATH, 'utf8'));
    if (!data || typeof data !== 'object') return emptyData();
    return {
      commands: data.commands && typeof data.commands === 'object' ? data.commands : {},
      groups: data.groups && typeof data.groups === 'object' ? data.groups : {},
      users: data.users && typeof data.users === 'object' ? data.users : {},
      totalMessages: Number(data.totalMessages) || 0,
      startedAt: Number(data.startedAt) || Date.now(),
    };
  } catch {
    return emptyData();
  }
}

let cache = loadFromDisk();
let saveTimer = null;

function writeNow() {
  try {
    mkdirSync(dirname(STATS_PATH), { recursive: true });
    writeFileSync(STATS_PATH, JSON.stringify(cache, null, 2));
  } catch {}
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeNow();
  }, 5000);
  saveTimer.unref?.();
}

function ensureGroup(data, chatId) {
  if (!data.groups[chatId]) {
    data.groups[chatId] = { messages: 0, commands: 0, warns: 0, name: '' };
  }
  return data.groups[chatId];
}

function ensureUser(data, sender) {
  const user = digits(sender);
  if (!user) return null;
  if (!data.users[user]) data.users[user] = { commands: 0, warns: 0 };
  return data.users[user];
}

export function recordCommand(command, chatId, sender) {
  if (!command) return;
  const data = cache;
  data.commands[command] = (data.commands[command] || 0) + 1;
  if (chatId?.endsWith('@g.us')) ensureGroup(data, chatId).commands += 1;
  const user = ensureUser(data, sender);
  if (user) user.commands += 1;
  scheduleSave();
}

export function recordMessage(chatId, sender) {
  if (!chatId) return;
  const data = cache;
  data.totalMessages += 1;
  if (chatId.endsWith('@g.us')) ensureGroup(data, chatId).messages += 1;
  ensureUser(data, sender);
  scheduleSave();
}

export function recordWarn(chatId, sender) {
  const data = cache;
  if (chatId?.endsWith('@g.us')) ensureGroup(data, chatId).warns += 1;
  const user = ensureUser(data, sender);
  if (user) user.warns += 1;
  scheduleSave();
}

export function setGroupName(chatId, name) {
  if (!chatId || !name) return;
  const group = ensureGroup(cache, chatId);
  if (group.name !== name) {
    group.name = name;
    scheduleSave();
  }
}

export function getSummary() {
  const data = cache;
  const commands = data.commands || {};
  const groups = data.groups || {};
  const users = data.users || {};

  const topCommands = Object.entries(commands)
    .sort((a, b) => (b[1] || 0) - (a[1] || 0))
    .slice(0, 10);

  const topGroups = Object.entries(groups)
    .sort((a, b) => {
      const totalA = (a[1]?.messages || 0) + (a[1]?.commands || 0);
      const totalB = (b[1]?.messages || 0) + (b[1]?.commands || 0);
      return totalB - totalA;
    })
    .slice(0, 5);

  const topUsers = Object.entries(users)
    .sort((a, b) => (b[1]?.commands || 0) - (a[1]?.commands || 0))
    .slice(0, 5);

  return {
    startedAt: data.startedAt || Date.now(),
    totalCommands: Object.values(commands).reduce((a, b) => a + (Number(b) || 0), 0),
    totalMessages: Number(data.totalMessages) || 0,
    totalWarns: Object.values(groups).reduce((a, b) => a + (b?.warns || 0), 0),
    totalGroups: Object.keys(groups).length,
    totalUsers: Object.keys(users).length,
    topCommands,
    topGroups,
    topUsers,
  };
}

export function getGroupStats(chatId) {
  return cache.groups[chatId] || null;
}

export function getUserStats(sender) {
  return cache.users[digits(sender)] || null;
}

export function getCommandStats(command) {
  return cache.commands[command] || 0;
}

export function resetStats() {
  cache = emptyData();
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  writeNow();
  return cache;
}
