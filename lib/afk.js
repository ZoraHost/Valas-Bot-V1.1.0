import { digits } from './groups.js';

const afkMap = new Map(); 

function wantedNumbers(jids) {
  const list = Array.isArray(jids) ? jids : [jids];
  return new Set(list.filter(Boolean).map(digits).filter(Boolean));
}

export function findAfkKey(jids) {
  const wanted = wantedNumbers(jids);
  if (!wanted.size) return null;
  for (const key of afkMap.keys()) {
    if (wanted.has(digits(key))) return key;
  }
  return null;
}

export function setAfk(jid, reason) {
  if (!jid) return;
  afkMap.set(String(jid), {
    reason: String(reason || 'Tanpa alasan'),
    time: Date.now(),
  });
}

export function getAfk(jid) {
  const key = findAfkKey(jid);
  return key ? afkMap.get(key) : undefined;
}

export function deleteAfk(jid) {
  const key = findAfkKey(jid);
  if (!key) return false;
  return afkMap.delete(key);
}

export function isAfk(jid) {
  return Boolean(findAfkKey(jid));
}

export function formatAfkDuration(ms) {
  const totalSec = Math.max(0, Math.floor(Number(ms) / 1000));
  if (totalSec < 60) return `${totalSec} detik`;
  const minutes = Math.floor(totalSec / 60);
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam`;
  return `${Math.floor(hours / 24)} hari`;
}

export async function handleAfkNotices(client, { chat, senderJids = [], mentionedJids = [], isAfkCommand = false } = {}) {
  if (!client || !chat) return;

  const sendText = async (text, mentions = []) => {
    try {
      const clean = (mentions || []).filter(Boolean);
      await client.message.send(
        chat,
        clean.length
          ? { type: 'text', text, contextInfo: { mentionedJids: clean } }
          : text,
      );
    } catch {}
  };

  if (!isAfkCommand) {
    const key = findAfkKey(senderJids);
    if (key) {
      const data = afkMap.get(key);
      afkMap.delete(key);
      await sendText(
        `✅ @${digits(key)} sudah tidak AFK\n\n` +
          `📝 Alasan : ${data.reason || 'Tanpa alasan'}\n` +
          `⏱ Durasi : ${Math.floor((Date.now() - data.time) / 1000)} detik`,
        [key],
      );
    }
  }

  const senderNumbers = wantedNumbers(senderJids);
  for (const jid of mentionedJids || []) {
    const number = digits(jid);
    if (!number || senderNumbers.has(number)) continue;
    const key = findAfkKey([jid]);
    if (!key) continue;
    const data = afkMap.get(key);
    await sendText(
      `@${number} sedang AFK\n\nAlasan: ${data.reason}\nSudah ${Math.floor((Date.now() - data.time) / 1000)} detik`,
      [jid],
    );
  }
}
