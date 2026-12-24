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

import config from './settings.js';
import { logger } from './lib/logger.js';
import { colors } from './lib/colors.js';
import { getFeature, listFeatures } from './lib/loader.js';
import { getGroupMetadata, findParticipant, digits } from './lib/groups.js';
import { bareNumber, getBotJid, isOwner, resolvePermissions } from './lib/state.js';
import { handleAfkNotices } from './lib/afk.js';
import { isBlacklisted } from './lib/blacklist.js';
import { isMuted } from './lib/mute.js';
import { isPremium as isPremiumUser } from './lib/premium.js';
import { recordCommand, recordMessage, setGroupName } from './lib/stats.js';

function unwrapMessage(message) {
  let current = message;
  while (
    current?.ephemeralMessage?.message ||
    current?.viewOnceMessage?.message ||
    current?.viewOnceMessageV2?.message ||
    current?.documentWithCaptionMessage?.message
  ) {
    current =
      current.ephemeralMessage?.message ??
      current.viewOnceMessage?.message ??
      current.viewOnceMessageV2?.message ??
      current.documentWithCaptionMessage?.message;
  }
  return current;
}

function extractText(message) {
  if (!message) return '';

  let buttonId =
    message.buttonsResponseMessage?.selectedButtonId ??
    message.templateButtonReplyMessage?.selectedId ??
    message.listResponseMessage?.singleSelectReply?.selectedRowId;

  if (!buttonId && message.interactiveResponseMessage) {
    const irm = message.interactiveResponseMessage;
    const nf = irm.nativeFlowResponseMessage;
    if (nf?.paramsJson) {
      try {
        const p = JSON.parse(nf.paramsJson);
        buttonId =
          p.id ??
          p.selectedId ??
          p.rowId ??
          p.selectedRowId ??
          p.singleSelectReply?.selectedRowId ??
          null;
      } catch {}
    }
    buttonId =
      buttonId ??
      irm.listResponseMessage?.singleSelectReply?.selectedRowId ??
      irm.buttonReplyMessage?.selectedButtonId ??
      null;
  }

  if (buttonId) {
    const idTeks = String(buttonId);
    const sudahBerawalan =
      config.prefixes.some((item) => idTeks.startsWith(item)) ||
      idTeks.startsWith('>') ||
      idTeks.startsWith('$') ||
      idTeks.startsWith('=>');
    return sudahBerawalan ? idTeks : `${config.mainPrefix}${idTeks}`;
  }

  return (
    message.conversation ??
    message.extendedTextMessage?.text ??
    message.imageMessage?.caption ??
    message.videoMessage?.caption ??
    message.documentMessage?.caption ??
    ''
  );
}

function getContextInfo(message) {
  return (
    message?.extendedTextMessage?.contextInfo ??
    message?.imageMessage?.contextInfo ??
    message?.videoMessage?.contextInfo ??
    message?.documentMessage?.contextInfo ??
    message?.audioMessage?.contextInfo ??
    message?.stickerMessage?.contextInfo ??
    null
  );
}

const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

function visibleLength(text) {
  return [...String(text).replace(ANSI_PATTERN, '')].length;
}

function padVisible(text, width) {
  return `${text}${' '.repeat(Math.max(0, width - visibleLength(text)))}`;
}

function usageBox(title, lines, width = 52, paint = colors.cyan) {
  const inner = width;
  const left = Math.max(0, Math.floor((inner - visibleLength(title)) / 2));
  const right = Math.max(0, inner - left - visibleLength(title));
  const out = [
    paint(`╔${'═'.repeat(inner)}╗`),
    `${paint('║')}${' '.repeat(left)}${colors.bold(paint(title))}${' '.repeat(right)}${paint('║')}`,
    paint(`╟${'─'.repeat(inner)}╢`),
  ];

  for (const line of lines) {
    out.push(`${paint('║')} ${padVisible(line, inner - 2)} ${paint('║')}`);
  }

  out.push(paint(`╚${'═'.repeat(inner)}╝`));
  return out.join('\n');
}

function logUsage({
  feature,
  args,
  pushName,
  senderNumber,
  isGroup,
  groupMetadata,
  chat,
  isOwner: owner,
}) {
  const clip = (value, max = 42) => {
    const text = String(value ?? '');
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  const row = (label, value) => `${colors.gray(label.padEnd(5))} : ${value}`;
  const timeZone = config.timeZone ?? 'Asia/Jakarta';
  const now = new Date();
  const time = now.toLocaleTimeString('en-GB', {
    timeZone,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const zone =
    new Intl.DateTimeFormat('id-ID', { timeZone, timeZoneName: 'short' })
      .formatToParts(now)
      .find((part) => part.type === 'timeZoneName')?.value ?? timeZone;
  const label = String(config.botName ?? 'Valas').trim().split(/\s+/)[0].toUpperCase() || 'VALAS';
  const where = isGroup
    ? String(groupMetadata?.subject ?? '').trim() || bareNumber(chat)
    : 'Pribadi';

  const lines = [
    row('Fitur', colors.bold(colors.white(clip(`${config.mainPrefix}${feature.name}`)))),
    row('User', colors.white(clip(pushName))),
    row('Nomor', colors.white(clip(senderNumber))),
    row('Chat', isGroup ? colors.yellow(clip(where)) : colors.green(clip(where))),
  ];

  if (args?.length) lines.push(row('Args', colors.white(clip(args.join(' ')))));
  if (owner) lines.push(row('Role', colors.green('owner')));

  console.log(usageBox(`${label} • ${time} ${zone}`, lines, 52));
}

function logTerminalError({ feature, error, pushName, senderNumber, isGroup, groupMetadata, chat, note } = {}) {
  try {
    const where = isGroup
      ? String(groupMetadata?.subject ?? '').trim() || bareNumber(chat)
      : 'Pribadi';
    const featureName = feature?.name ? `${config.mainPrefix}${feature.name}` : '-';
    const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
    const message = String(error?.message ?? error ?? 'unknown error');

    console.log(
      `[ERROR] [${time}] Fitur ${featureName} gagal${note ? ` (${note})` : ''} — ` +
        `${pushName || '-'} (${senderNumber || '-'}) di ${where}: ${message}`,
    );
    if (error?.stack) {
      console.log(String(error.stack));
    }
  } catch {}
}

export async function route(client, event) {
  const key = event?.key;
  const chat = key?.remoteJid;
  if (!chat || key.fromMe) return;
  if (chat === 'status@broadcast' || key.isNewsletter || chat.endsWith('@newsletter')) return;

  const message = unwrapMessage(event.message);
  const text = extractText(message).trim();

  try {
    recordMessage(chat, key.participant || chat);
  } catch {}

  const earlySenderIds = [key.participant || chat, key.participantAlt, key.remoteJidAlt].filter(Boolean);
  if (!isOwner(earlySenderIds)) {
    try {
      if (isBlacklisted([chat, ...earlySenderIds])) return;
    } catch (error) {
      logger.warn(`Cek blacklist gagal: ${error?.message ?? error}`);
    }
    try {
      if (isMuted(chat)) return;
    } catch (error) {
      logger.warn(`Cek mute gagal: ${error?.message ?? error}`);
    }
  }

  try {
    const sessionFeatures = listFeatures().filter(
      (f) => typeof f.onMessage === 'function' && typeof f.hasSession === 'function',
    );
    if (sessionFeatures.length) {
      const sessionContextInfo = getContextInfo(message);
      let sessionRaw = text;
      for (const item of config.prefixes) {
        if (sessionRaw.startsWith(item)) {
          sessionRaw = sessionRaw.slice(item.length);
          break;
        }
      }
      const sessionParts = sessionRaw.trim() ? sessionRaw.trim().split(/\s+/) : [];
      const sessionCtx = {
        client,
        event,
        key,
        chat,
        message,
        text,
        prefix: config.prefixes.find((item) => text.startsWith(item)) || null,
        command: (sessionParts[0] || '').toLowerCase(),
        args: sessionParts.slice(1),
        sender: key.participant || chat,
        senderJids: earlySenderIds,
        senderNumber: digits(key.participant || chat),
        isGroup: Boolean(key.isGroup),
        mentionedJids: sessionContextInfo?.mentionedJid ?? [],
        quotedSender: sessionContextInfo?.participant ?? null,
        pushName: String(event.pushName ?? '').trim() || digits(key.participant || chat),
        reply: (content, options) =>
          client.message.send(
            chat,
            content,
            options && 'quote' in options ? options : { ...options, quote: event },
          ),
      };
      for (const feature of sessionFeatures) {
        if (await feature.hasSession(sessionCtx)) {
          const handled = await feature.onMessage(sessionCtx);
          if (handled) return;
          break;
        }
      }
    }
  } catch (error) {
    logger.warn(`Session hook gagal: ${error?.message ?? error}`);
  }

  try {
    const rawFeatures = listFeatures().filter(
      (f) => f.customPrefix && typeof f.run === 'function',
    );
    if (rawFeatures.length && text) {
      const rawContextInfo = getContextInfo(message);
      const rawPushName = String(event.pushName ?? '').trim() || digits(key.participant || chat);
      const rawCtx = {
        client,
        event,
        key,
        chat,
        message,
        text,
        prefix: config.prefixes.find((item) => text.startsWith(item)) || null,
        command: '',
        args: text.trim() ? text.trim().split(/\s+/).slice(1) : [],
        sender: key.participant || chat,
        senderJids: earlySenderIds,
        senderNumber: digits(key.participant || chat),
        isGroup: Boolean(key.isGroup),
        isOwner: isOwner(earlySenderIds),
        isCreator: isOwner(earlySenderIds),
        isPremium: false,
        isAdmin: false,
        mentionedJids: rawContextInfo?.mentionedJid ?? [],
        quotedSender: rawContextInfo?.participant ?? null,
        pushName: rawPushName,
        reply: (content, options) =>
          client.message.send(
            chat,
            content,
            options && 'quote' in options ? options : { ...options, quote: event },
          ),
      };
      for (const feature of rawFeatures) {
        const handled = await feature.run(rawCtx);
        if (handled) return;
      }
    }
  } catch (error) {
    logger.warn(`Raw feature hook gagal: ${error?.message ?? error}`);
  }

  if (!text) return;

  try {
    let afkRaw = text;
    for (const item of config.prefixes) {
      if (afkRaw.startsWith(item)) {
        afkRaw = afkRaw.slice(item.length);
        break;
      }
    }
    const afkCommand = afkRaw.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    await handleAfkNotices(client, {
      chat,
      senderJids: [key.participant || chat, key.participantAlt, key.remoteJidAlt].filter(Boolean),
      mentionedJids: getContextInfo(message)?.mentionedJid ?? [],
      isAfkCommand: afkCommand === 'afk',
    });
  } catch (error) {
    logger.warn(`Hook AFK gagal: ${error?.message ?? error}`);
  }

  const prefix = config.prefixes.find((item) => text.startsWith(item));
  if (!prefix && !config.noPrefix) return;

  const body = (prefix ? text.slice(prefix.length) : text).trim();
  if (!body) return;

  const [name, ...args] = body.split(/\s+/);
  const feature = getFeature(name);
  if (!feature) {
    try {
      logger.warn(
        `Command tidak ditemukan: ${config.mainPrefix}${name} dari ${key.participant || chat} di ${chat}`,
      );
    } catch {}
    return;
  }

  const sender = key.participant || chat;
  const senderIds = [sender, key.participantAlt, key.remoteJidAlt].filter(Boolean);
  const isGroup = Boolean(key.isGroup);

  const contextInfo = getContextInfo(message);
  const mentionedJids = contextInfo?.mentionedJid ?? [];
  const quotedSender = contextInfo?.participant ?? null;

  let groupMetadata = null;
  let participants = [];
  if (isGroup) {
    try {
      groupMetadata = await getGroupMetadata(client, chat);
    } catch (error) {
      logger.warn(`Gagal ambil metadata grup ${chat}: ${error?.message ?? error}`);
    }
    participants = groupMetadata?.participants ?? [];
    try {
      setGroupName(chat, groupMetadata?.subject);
    } catch {}
  }

  const senderParticipant = isGroup
    ? findParticipant(participants, senderIds)
    : null;

  const ownerIds = [
    ...senderIds,
    senderParticipant?.jid,
    senderParticipant?.lid,
    senderParticipant?.phoneNumber,
  ].filter(Boolean);
  const perms = resolvePermissions({ participants, senderIds: ownerIds, isGroup });
  const owner = perms.owner;
  if (config.mode === 'self' && !owner && !feature.bypassSelf) {
    logger.warn(`Fitur ${feature.name} ditolak: mode self dan pengirim bukan owner (${digits(sender)})`);
    return;
  }

  if (config.autoRead) {
    await client.message.sendReceipt(event, { type: 'read' }).catch(() => {});
  }

  const senderNumber = digits(
    senderParticipant?.phoneNumber ??
      key.remoteJidAlt ??
      key.participantAlt ??
      sender,
  );
  const pushName = String(event.pushName ?? '').trim() || senderNumber;
  const premium = (() => {
    try {
      return isPremiumUser([senderNumber, ...ownerIds]);
    } catch {
      return false;
    }
  })();
  const isAdmin = perms.isAdmin;
  const isBotAdmin = perms.isBotAdmin;

  const reply = (content, options) => {
    try {
      const replyText = typeof content === 'string' ? content : content?.text;
      if (typeof replyText === 'string') {
        const t = replyText.trim();
        const isUsageError =
          /(tidak valid|Cara pakai|Contoh:|Masukkan|terlalu panjang|terlalu besar|Maksimal|belum diatur|kedaluwarsa|Sesi tidak valid|tidak punya suara|Format:|sudah ada di|bukan owner|tidak ditemukan)/i.test(t);
        const isGenuineError =
          /(?:^❌\s*Gagal|Gagal (?:download|mendownload|upload|membuat|mengambil|memproses|mengirim|mengubah|convert|unduh)|Error:|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|timed out|fetch failed|HTTP 413|status code 413)/i.test(t);
        if (isGenuineError && !isUsageError) {
          logTerminalError({
            feature,
            error: new Error(t),
            pushName,
            senderNumber,
            isGroup,
            groupMetadata,
            chat,
            note: 'via reply',
          });
        }
      }
    } catch {}
    const finalOptions =
      options && 'quote' in options ? options : { ...options, quote: event };
    return client.message.send(chat, content, finalOptions);
  };

  let progressId = null;
  const progress = {
    get started() {
      return Boolean(progressId);
    },
    async update(text) {
      const value = String(text ?? '').trim();
      if (!value) return false;
      try {
        if (!progressId) {
          progressId =
            '3EB0' +
            Array.from({ length: 16 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
          await client.message.send(chat, { type: 'text', text: value }, { quote: event, id: progressId });
        } else {
          const botJid = getBotJid();
          await client.message.send(chat, { type: 'text', text: value }, {
            editKey: { id: progressId, ...(isGroup && botJid ? { participant: botJid } : {}) },
            disableGroupEphemeralAutoInject: true,
            disableDirectEphemeralAutoInject: true,
          });
        }
        return true;
      } catch {
        return false;
      }
    },
  };

  if (feature.groupOnly && !isGroup) {
    logger.warn(`Fitur ${feature.name} ditolak: khusus grup (${senderNumber})`);
    await reply(config.messages.groupOnly).catch(() => {});
    return;
  }

  if (feature.adminOnly && (!isGroup || !(isAdmin || owner))) {
    logger.warn(`Fitur ${feature.name} ditolak: bukan admin grup/owner (${senderNumber})`);
    await reply(config.messages.adminOnly).catch(() => {});
    return;
  }

  if (feature.botAdminRequired && (!isGroup || !isBotAdmin)) {
    logger.warn(`Fitur ${feature.name} ditolak: bot bukan admin grup (${senderNumber})`);
    await reply(config.messages.botAdmin).catch(() => {});
    return;
  }

  if (feature.ownerOnly && !owner) {
    logger.warn(`Fitur ${feature.name} ditolak: bukan owner (${senderNumber})`);
    await reply(config.messages.ownerOnly).catch(() => {});
    return;
  }

  logUsage({
    feature,
    args,
    pushName,
    senderNumber,
    isGroup,
    groupMetadata,
    chat,
    isOwner: owner,
  });

  const context = {
    client,
    event,
    key,
    chat,
    message,
    text,
    prefix,
    command: name,
    args,
    sender,
    senderNumber,
    isGroup,
    isOwner: owner,
    isCreator: perms.isCreator,
    isAdmin,
    isAdmins: perms.isAdmins,
    isBotAdmin,
    isBotAdmins: perms.isBotAdmins,
    isBot: perms.isBot,
    isPremium: premium,
    isPrem: premium,
    groupMetadata,
    participants,
    mentionedJids,
    quotedSender,
    pushName,
    reply,
    progress,
  };

  try {
    recordCommand(feature.name, chat, sender);
  } catch {}

  try {
    await feature.run(context);
  } catch (error) {
    logTerminalError({ feature, error, pushName, senderNumber, isGroup, groupMetadata, chat });
    await reply(config.messages.error).catch(() => {});
  }
}
