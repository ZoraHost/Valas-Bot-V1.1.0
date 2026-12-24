const TTL = 30_000;
const cache = new Map();

export function digits(value) {
  return String(value ?? '')
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '');
}

function toUserJid(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (raw.includes('@')) return raw;
  const number = raw.replace(/\D/g, '');
  return number ? `${number}@s.whatsapp.net` : '';
}

function participantNumbers(participant) {
  return [participant?.jid, participant?.lid, participant?.phoneNumber]
    .filter(Boolean)
    .map(digits)
    .filter(Boolean);
}

export function findParticipant(participants, ids) {
  const wanted = (ids ?? []).map(digits).filter(Boolean);
  if (!wanted.length) return null;

  return (
    participants.find((participant) =>
      participantNumbers(participant).some((number) => wanted.includes(number)),
    ) ?? null
  );
}

export async function getGroupMetadata(client, chat) {
  const now = Date.now();
  const cached = cache.get(chat);
  if (cached && cached.expires > now) return cached.metadata;

  const metadata = await client.group.queryGroupMetadata(chat);
  cache.set(chat, { metadata, expires: now + TTL });
  return metadata;
}

export function invalidateGroup(chat) {
  cache.delete(chat);
}

export function resolveTargets({ mentionedJids, quotedSender, args }) {
  const targets = new Set();

  for (const jid of mentionedJids ?? []) {
    const value = toUserJid(jid);
    if (value) targets.add(value);
  }

  if (quotedSender) {
    const value = toUserJid(quotedSender);
    if (value) targets.add(value);
  }

  if (args?.[0]) {
    const number = digits(args[0]);
    if (number.length >= 10) targets.add(`${number}@s.whatsapp.net`);
  }

  return [...targets];
}
