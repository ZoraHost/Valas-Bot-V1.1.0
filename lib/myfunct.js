import axios from 'axios';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promises as fsp } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import sharp from 'sharp';
import { proto } from 'zapo-js';
import config from '../settings.js';
import { addExif, getStickerPack, MAX_STICKER_BYTES } from './sticker.js';
import {
  digits,
  findParticipant,
  resolveTargets,
  invalidateGroup,
  getGroupMetadata,
} from './groups.js';
import { isBot } from './state.js';

export { digits, invalidateGroup };


export function restText(ctx) {
  let raw = String(ctx?.text ?? '');
  const prefix = ctx?.prefix ?? '';
  if (prefix && raw.startsWith(prefix)) raw = raw.slice(prefix.length);
  raw = raw.trim();
  const sp = raw.search(/\s/);
  return sp === -1 ? '' : raw.slice(sp + 1).trim();
}

export function argsText(ctx) {
  return (ctx.args ?? []).join(' ').trim();
}

export function normalizeNumberId(value) {
  let d = digits(value);
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return d;
}

function normalizeTargetJid(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (value.endsWith('@lid') || value.endsWith('@g.us')) return value;
  const n = normalizeNumberId(value);
  return n ? `${n}@s.whatsapp.net` : '';
}


export function resolveTargetJids(ctx) {
  const raw = resolveTargets({
    mentionedJids: ctx.mentionedJids,
    quotedSender: ctx.quotedSender,
    args: ctx.args,
  });
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const jid = normalizeTargetJid(item);
    if (!jid || seen.has(jid)) continue;
    seen.add(jid);
    out.push(jid);
  }
  return out;
}

export function toTargetObjects(ctx) {
  const seen = new Set();
  const out = [];
  for (const jid of resolveTargetJids(ctx)) {
    const participant = findParticipant(ctx.participants ?? [], [jid]);
    const finalJid = participant?.jid || jid;
    if (seen.has(finalJid)) continue;
    seen.add(finalJid);
    out.push({
      jid: finalJid,
      participant: participant ?? null,
      number: digits(participant?.phoneNumber || participant?.jid || jid),
    });
  }
  return out;
}

export function parseMemberJids(ctx) {
  const seen = new Set();
  const out = [];
  const push = (value) => {
    const n = normalizeNumberId(value);
    if (n.length < 9 || n.length > 15) return;
    const jid = `${n}@s.whatsapp.net`;
    if (seen.has(jid)) return;
    seen.add(jid);
    out.push(jid);
  };
  for (const jid of ctx.mentionedJids ?? []) push(jid);
  if (ctx.quotedSender) push(ctx.quotedSender);
  for (const token of ctx.args ?? []) {
    for (const piece of String(token).split(',')) push(piece);
  }
  return out;
}


export function senderParticipant(ctx) {
  return findParticipant(
    ctx.participants ?? [],
    [ctx.sender, ctx.key?.participantAlt, ctx.key?.remoteJidAlt].filter(Boolean),
  );
}

export function isBotParticipant(participant) {
  return isBot(
    [participant?.jid, participant?.lid, participant?.phoneNumber].filter(Boolean),
  );
}

export function isAdminParticipant(participant) {
  return Boolean(participant?.isAdmin || participant?.isSuperAdmin);
}

export function isSuperAdminParticipant(participant) {
  return Boolean(participant?.isSuperAdmin);
}

export function isGroupCreator(participant, metadata) {
  if (!participant) return false;
  const wanted = [metadata?.owner, metadata?.ownerPhoneNumber]
    .filter(Boolean)
    .map(digits)
    .filter(Boolean);
  if (!wanted.length) return false;
  return [participant.jid, participant.lid, participant.phoneNumber]
    .filter(Boolean)
    .map(digits)
    .some((n) => wanted.includes(n));
}


export async function freshMetadata(ctx) {
  invalidateGroup(ctx.chat);
  return getGroupMetadata(ctx.client, ctx.chat);
}

export async function setAnnouncement(ctx, closed) {
  await ctx.client.group.setSetting(ctx.chat, 'announcement', Boolean(closed));
}


export function formatDateTime(ts) {
  if (ts === undefined || ts === null || ts === '') return '-';
  let ms = Number(ts);
  if (!Number.isFinite(ms)) return '-';
  if (ms < 1e12) ms *= 1000; 
  const timeZone = config.timeZone ?? 'Asia/Jakarta';
  return new Date(ms).toLocaleString('id-ID', { hour12: false, timeZone });
}

export function formatEphemeral(seconds) {
  const s = Number(seconds) || 0;
  if (!s) return 'Nonaktif';
  if (s === 86400) return '24 jam';
  if (s === 604800) return '7 hari';
  if (s === 7776000) return '90 hari';
  return `${s} detik`;
}

export function formatMB(bytes) {
  return (Number(bytes) / 1024 / 1024).toFixed(2);
}

export function formatPhoneDisplay(number) {
  const d = digits(number);
  if (!d) return '-';
  if (d.startsWith('62') && d.length > 2) {
    const rest = d.slice(2);
    const groups = [rest.slice(0, 3), rest.slice(3, 7), rest.slice(7)].filter(Boolean);
    return `+62 ${groups.join('-')}`;
  }
  return `+${d}`;
}

export function errMessage(error) {
  return error?.message ?? String(error);
}

export function mentionOf(participant) {
  return `@${digits(participant?.jid || participant?.phoneNumber)}`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));


export async function sendText(ctx, text, mentionedJids = []) {
  const mentions = (mentionedJids ?? []).filter(Boolean);
  if (!mentions.length) return ctx.reply(text);
  return ctx.reply({
    type: 'text',
    text,
    contextInfo: { mentionedJids: mentions },
  });
}

export async function sendMentionBatches(ctx, participants, makeText) {
  const BATCH = 100;
  const totalBatch = Math.max(1, Math.ceil(participants.length / BATCH));
  for (let i = 0; i < participants.length; i += BATCH) {
    const batch = participants.slice(i, i + BATCH);
    await ctx.reply({
      type: 'text',
      text: makeText(batch, Math.floor(i / BATCH), totalBatch),
      contextInfo: { mentionedJids: batch.map((p) => p.jid).filter(Boolean) },
    });
  }
}

export async function reportActions(ctx, title, results, extraLines = []) {
  const ok = results.filter((r) => r.status === 'ok').length;
  const lines = [
    title,
    '',
    `✅ Berhasil : ${ok}`,
    `❌ Gagal    : ${results.length - ok}`,
  ];
  if (extraLines.length) lines.push('', ...extraLines);
  lines.push('');
  for (const r of results) {
    const label = `@${digits(r.phoneNumber || r.jid)}`;
    lines.push(
      r.status === 'ok' ? `✅ ${label}` : `❌ ${label} (kode ${r.code})`,
    );
  }
  return sendText(
    ctx,
    lines.join('\n'),
    results.map((r) => r.jid),
  );
}

export async function react(ctx, emoji) {
  try {
    await ctx.client.message.send(ctx.chat, {
      type: 'reaction',
      emoji,
      target: ctx.event,
    });
  } catch {}
}

export async function sendButtons(ctx, { body, title = 'DOWNLOADER', footer, buttons = [], chat, image } = {}) {
  const targetChat = chat || ctx.chat;
  const btns = (buttons || []).slice(0, 3).map((b) => ({
    buttonId: String(b.id ?? b.buttonId ?? 'menu'),
    buttonText: { displayText: String(b.label ?? b.displayText ?? 'Menu').slice(0, 25) },
    type: proto.Message.ButtonsMessage.Button.Type.RESPONSE,
  }));

  const content = {
    buttonsMessage: {
      contentText: String(body ?? ''),
      footerText: footer || `${config.botName}`,
      headerType: image
        ? proto.Message.ButtonsMessage.HeaderType.IMAGE
        : proto.Message.ButtonsMessage.HeaderType.TEXT,
      text: String(title).slice(0, 60),
      ...(image ? { imageMessage: image } : {}),
      buttons: btns,
    },
  };

  try {
    if (targetChat === ctx.chat) await ctx.reply(content);
    else await ctx.client.message.send(targetChat, content);
    return true;
  } catch {
    try {
      if (targetChat === ctx.chat) await ctx.reply(String(body ?? ''));
      else await ctx.client.message.send(targetChat, String(body ?? ''));
    } catch {}
    return false;
  }
}

export async function sendNativeButtons(ctx, { body, title = 'HASIL', footer, buttons = [], chat } = {}) {
  const targetChat = chat || ctx.chat;
  const NF = proto.Message.InteractiveMessage.NativeFlowMessage;
  const btns = (buttons || []).slice(0, 3).map((b) => {
    const label = String(b.label ?? b.displayText ?? 'Tombol').slice(0, 25);
    if (b.url) {
      return new NF.NativeFlowButton({
        name: 'cta_url',
        buttonParamsJson: JSON.stringify({ display_text: label, url: String(b.url) }),
      });
    }
    return new NF.NativeFlowButton({
      name: 'cta_copy',
      buttonParamsJson: JSON.stringify({
        display_text: label,
        copy_code: String(b.copyText ?? b.text ?? ''),
      }),
    });
  });

  const content = new proto.Message({
    interactiveMessage: new proto.Message.InteractiveMessage({
      header: new proto.Message.InteractiveMessage.Header({
        title: String(title).slice(0, 60),
        hasMediaAttachment: false,
      }),
      body: new proto.Message.InteractiveMessage.Body({ text: String(body ?? '') }),
      footer: new proto.Message.InteractiveMessage.Footer({
        text: footer || `${config.botName}`,
      }),
      nativeFlowMessage: new NF({ buttons: btns, messageVersion: 1 }),
    }),
  });

  try {
    if (targetChat === ctx.chat) await ctx.reply(content);
    else await ctx.client.message.send(targetChat, content);
    return true;
  } catch {
    try {
      if (targetChat === ctx.chat) await ctx.reply(String(body ?? ''));
      else await ctx.client.message.send(targetChat, String(body ?? ''));
    } catch {}
    return false;
  }
}

export async function fetchBuffer(url, options = {}) {
  const {
    timeoutMs = 120000,
    maxBytes = 64 * 1024 * 1024,
    headers = {},
  } = options;

  try {
    const head = await axios.head(String(url), {
      timeout: 15000,
      maxRedirects: 5,
      headers,
    });
    const len = Number(head.headers?.['content-length']);
    if (Number.isFinite(len) && len > maxBytes) {
      throw new Error(
        `File terlalu besar (${formatMB(len)} MB). Maksimal ${formatMB(maxBytes)} MB.`,
      );
    }
  } catch (error) {
    if (String(error?.message || '').includes('terlalu besar')) throw error;
  }

  try {
    const res = await axios.get(String(url), {
      responseType: 'arraybuffer',
      timeout: timeoutMs,
      maxContentLength: maxBytes,
      maxBodyLength: maxBytes,
      headers,
    });
    const buffer = Buffer.from(res.data);
    if (buffer.length > maxBytes) {
      throw new Error(
        `File terlalu besar (${formatMB(buffer.length)} MB). Maksimal ${formatMB(maxBytes)} MB.`,
      );
    }
    return buffer;
  } catch (error) {
    if (String(error?.message || '').includes('maxContentLength')) {
      throw new Error(`File terlalu besar. Maksimal ${formatMB(maxBytes)} MB.`);
    }
    throw error;
  }
}

export async function sendMediaAlbum(ctx, items, options = {}) {
  const fetchImpl = options.fetchImpl || ((url, opts) => fetchBuffer(url, opts));
  const imageMaxBytes = options.imageMaxBytes ?? 16 * 1024 * 1024;
  const videoMaxBytes = options.videoMaxBytes ?? 100 * 1024 * 1024;
  const logTag = options.logTag || '[ALBUM item]';

  const ready = [];
  let failedItems = 0;
  for (const item of items) {
    try {
      const buffer =
        item.buffer ||
        (await fetchImpl(item.url, {
          maxBytes: item.type === 'video' ? videoMaxBytes : imageMaxBytes,
        }));
      const kind = sniffMediaKind(buffer);
      ready.push({ item: kind === 'unknown' ? item : { ...item, type: kind }, buffer });
    } catch (itemError) {
      failedItems += 1;
      console.error(logTag, itemError?.message ?? itemError);
    }
  }
  if (!ready.length) throw new Error('Semua media gagal diunduh.');

  const imageCount = ready.filter((r) => r.item.type === 'image').length;
  const videoCount = ready.length - imageCount;
  const useAlbum = ready.length >= 2 && imageCount >= 1;

  if (useAlbum) {
    try {
      await ctx.reply(
        { albumMessage: { expectedImageCount: imageCount, expectedVideoCount: videoCount } },
        { quote: undefined },
      );
    } catch (albumError) {
      console.error('[ALBUM herald]', albumError?.message ?? albumError);
    }
  }

  let sent = 0;
  for (const { item, buffer } of ready) {
    const isVideo = item.type === 'video';
    await ctx.reply(
      {
        type: isVideo ? 'video' : 'image',
        media: buffer,
        mimetype: isVideo ? sniffVideoMime(buffer) : sniffImageMime(buffer),
      },
      { quote: undefined },
    );
    sent += 1;
  }
  return { sent, failedItems, album: useAlbum };
}

export async function sendCarousel(ctx, { body = '', footer = '', cards = [], chat } = {}) {
  const IM = proto.Message.InteractiveMessage;
  const NF = IM.NativeFlowMessage;
  const targetChat = chat || ctx.chat;
  const good = [];

  for (const c of (cards || []).slice(0, 10)) {
    try {
      const btns = (c.buttons || []).slice(0, 2).map((b) => {
        const label = String(b.label ?? b.displayText ?? '').slice(0, 25);
        if (!label) throw new Error('label tombol kosong');
        if (b.type === 'url' || b.url) {
          const url = String(b.value ?? b.url ?? '');
          return new NF.NativeFlowButton({
            name: 'cta_url',
            buttonParamsJson: JSON.stringify({ display_text: label, url, merchant_url: url }),
          });
        }
        return new NF.NativeFlowButton({
          name: 'quick_reply',
          buttonParamsJson: JSON.stringify({ display_text: label, id: String(b.value ?? b.id ?? label).slice(0, 200) }),
        });
      });
      if (!btns.length) throw new Error('kartu tanpa tombol');

      let imageBuffer = c.imageBuffer || null;
      if (!imageBuffer && c.imageUrl) {
        imageBuffer = await fetchBuffer(c.imageUrl, { timeoutMs: 20000, maxBytes: 12 * 1024 * 1024 });
      }
      let header;
      if (imageBuffer?.length) {
        const mime = sniffImageMime(imageBuffer);
        const naik = await uploadMedia(ctx, imageBuffer, 'image', mime);
        header = new IM.Header({
          title: String(c.title || '').slice(0, 60),
          hasMediaAttachment: true,
          imageMessage: {
            url: naik.url,
            directPath: naik.directPath,
            mediaKey: naik.mediaKey,
            mimetype: naik.mimetype || mime,
            fileSha256: naik.fileSha256,
            fileEncSha256: naik.fileEncSha256,
            fileLength: naik.fileLength,
            mediaKeyTimestamp: naik.mediaKeyTimestamp ?? Math.floor(Date.now() / 1000),
            ...(naik.jpegThumbnail ? { jpegThumbnail: naik.jpegThumbnail } : {}),
            ...(naik.width ? { width: naik.width } : {}),
            ...(naik.height ? { height: naik.height } : {}),
          },
        });
      } else {
        header = new IM.Header({ title: String(c.title || '').slice(0, 60), hasMediaAttachment: false });
      }

      good.push(
        new IM({
          header,
          body: new IM.Body({ text: String(c.body || c.title || '').slice(0, 1024) }),
          ...(c.footer ? { footer: new IM.Footer({ text: String(c.footer).slice(0, 60) }) } : {}),
          nativeFlowMessage: new NF({ buttons: btns }),
        }),
      );
    } catch (kartuError) {
      console.error('[CAROUSEL kartu]', kartuError?.message ?? kartuError);
    }
  }

  if (!good.length) return false;

  try {
    let content;
    if (good.length === 1) {
      content = new proto.Message({ interactiveMessage: good[0] });
    } else {
      content = new proto.Message({
        interactiveMessage: new IM({
          body: new IM.Body({ text: String(body || 'Geser untuk melihat pilihan').slice(0, 1024) }),
          ...(footer ? { footer: new IM.Footer({ text: String(footer).slice(0, 60) }) } : {}),
          carouselMessage: new IM.CarouselMessage({ cards: good }),
        }),
      });
    }
    const bizNode = {
      tag: 'biz',
      attrs: {},
      content: [
        {
          tag: 'interactive',
          attrs: { type: 'native_flow', v: '1' },
          content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' }, content: undefined }],
        },
      ],
    };
    if (targetChat === ctx.chat) await ctx.reply(content, { customNodes: [bizNode] });
    else await ctx.client.message.send(targetChat, content, { customNodes: [bizNode] });
    return true;
  } catch (kirimError) {
    console.error('[CAROUSEL kirim]', kirimError?.message ?? kirimError);
    return false;
  }
}

export async function sendQuickButtons(ctx, { body = '', title = '', footer = '', imageBuffer = null, buttons = [], chat } = {}) {
  const IM = proto.Message.InteractiveMessage;
  const NF = IM.NativeFlowMessage;
  const targetChat = chat || ctx.chat;
  const btns = (buttons || []).slice(0, 5).map((b) => {
    const label = String(b.label ?? b.displayText ?? 'Pilih').slice(0, 25);
    return new NF.NativeFlowButton({
      name: 'quick_reply',
      buttonParamsJson: JSON.stringify({ display_text: label, id: String(b.id ?? b.value ?? label).slice(0, 256) }),
    });
  });
  if (!btns.length) return false;

  let header;
  if (imageBuffer?.length) {
    try {
      const mime = sniffImageMime(imageBuffer);
      const naik = await uploadMedia(ctx, imageBuffer, 'image', mime);
      header = new IM.Header({
        title: String(title).slice(0, 60),
        hasMediaAttachment: true,
        imageMessage: {
          url: naik.url,
          directPath: naik.directPath,
          mediaKey: naik.mediaKey,
          mimetype: naik.mimetype || mime,
          fileSha256: naik.fileSha256,
          fileEncSha256: naik.fileEncSha256,
          fileLength: naik.fileLength,
          mediaKeyTimestamp: naik.mediaKeyTimestamp ?? Math.floor(Date.now() / 1000),
          ...(naik.jpegThumbnail ? { jpegThumbnail: naik.jpegThumbnail } : {}),
          ...(naik.width ? { width: naik.width } : {}),
          ...(naik.height ? { height: naik.height } : {}),
        },
      });
    } catch {}
  }
  header = header || new IM.Header({ title: String(title).slice(0, 60), hasMediaAttachment: false });

  const content = new proto.Message({
    interactiveMessage: new IM({
      header,
      body: new IM.Body({ text: String(body ?? '').slice(0, 1024) }),
      ...(footer ? { footer: new IM.Footer({ text: String(footer).slice(0, 60) }) } : {}),
      nativeFlowMessage: new NF({ buttons: btns, messageVersion: 1 }),
    }),
  });

  try {
    if (targetChat === ctx.chat) await ctx.reply(content);
    else await ctx.client.message.send(targetChat, content);
    return true;
  } catch (kirimError) {
    console.error('[QUICK BUTTONS kirim]', kirimError?.message ?? kirimError);
    return false;
  }
}

export async function sendListPicker(ctx, { body = '', title = '', buttonText = 'Pilih', footer = '', sections = [], chat } = {}) {
  const targetChat = chat || ctx.chat;
  const LM = proto.Message.ListMessage;
  const content = new proto.Message({
    listMessage: new LM({
      title: String(title).slice(0, 60),
      description: String(body ?? '').slice(0, 1024),
      buttonText: String(buttonText).slice(0, 20),
      listType: LM.ListType.SINGLE_SELECT,
      ...(footer ? { footerText: String(footer).slice(0, 60) } : {}),
      sections: (sections || []).slice(0, 10).map((s) => ({
        title: String(s.title || 'Pilihan').slice(0, 24),
        rows: (s.rows || []).slice(0, 10).map((r) => ({
          title: String(r.title || '').slice(0, 24),
          description: String(r.description || '').slice(0, 72),
          rowId: String(r.id ?? r.rowId ?? r.title ?? '').slice(0, 256),
        })),
      })),
    }),
  });

  try {
    if (targetChat === ctx.chat) await ctx.reply(content);
    else await ctx.client.message.send(targetChat, content);
    return true;
  } catch (kirimError) {
    console.error('[LIST kirim]', kirimError?.message ?? kirimError);
    return false;
  }
}

export function createCache(ttlMs = 10 * 60 * 1000) {
  const map = new Map();
  return {
    set(id, value) {
      map.set(id, value);
      const timer = setTimeout(() => map.delete(id), ttlMs);
      timer.unref?.();
    },
    get(id) {
      return map.get(id);
    },
  };
}

let cacheSeq = 0;
export function newCacheId(prefix) {
  cacheSeq += 1;
  return `${prefix}_${Date.now()}_${cacheSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export function safeFileName(name, fallback = 'file', ext) {
  let base = String(name ?? '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!base) base = fallback;
  if (ext && !base.toLowerCase().endsWith(`.${ext}`)) base = `${base}.${ext}`;
  return base;
}


const CONTEXT_KEYS = [
  'extendedTextMessage',
  'imageMessage',
  'videoMessage',
  'documentMessage',
  'audioMessage',
  'stickerMessage',
];

function getContextInfoOf(ctx) {
  const msg = ctx?.message ?? {};
  for (const key of CONTEXT_KEYS) {
    if (msg[key]?.contextInfo) return msg[key].contextInfo;
  }
  return null;
}

function unwrapMediaMessage(message) {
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

export function getQuoted(ctx) {
  const ci = getContextInfoOf(ctx);
  const quotedMessage = unwrapMediaMessage(ci?.quotedMessage ?? null);
  const type = quotedMessage ? Object.keys(quotedMessage)[0] : '';
  return {
    quotedMessage,
    type,
    inner: quotedMessage?.[type] ?? {},
    mime: quotedMessage?.[type]?.mimetype || '',
    participant: ci?.participant ?? ctx?.quotedSender ?? null,
    id: ci?.stanzaId ?? null,
  };
}

export function getOwnMedia(ctx) {
  const msg = unwrapMediaMessage(ctx?.message ?? {});
  const type = msg ? Object.keys(msg)[0] || '' : '';
  return {
    message: msg,
    type,
    inner: msg?.[type] ?? {},
    mime: msg?.[type]?.mimetype || '',
  };
}

const MEDIA_TYPE_RE = /image|video|audio|document|sticker/;

export async function downloadMedia(ctx, options = {}) {
  const quoted = getQuoted(ctx);
  if (quoted.quotedMessage && MEDIA_TYPE_RE.test(quoted.type)) {
    return {
      buffer: await ctx.client.message.downloadBytes(quoted.quotedMessage, options),
      mime: quoted.mime,
      type: quoted.type,
      inner: quoted.inner,
      quoted: true,
    };
  }

  const own = getOwnMedia(ctx);
  if (MEDIA_TYPE_RE.test(own.type)) {
    return {
      buffer: await ctx.client.message.downloadBytes(own.message, options),
      mime: own.mime,
      type: own.type,
      inner: own.inner,
      quoted: false,
    };
  }

  return null;
}

export function hasQuotedMedia(ctx) {
  const q = getQuoted(ctx);
  return Boolean(q.quotedMessage && MEDIA_TYPE_RE.test(q.type));
}

export function hasOwnMedia(ctx) {
  return MEDIA_TYPE_RE.test(getOwnMedia(ctx).type);
}

export function sniffImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return 'image/jpeg';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buffer.toString('ascii', 0, 3) === 'GIF') return 'image/gif';
  return 'image/jpeg';
}

export function sniffMediaKind(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return 'unknown';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image';
  if (buffer.toString('ascii', 0, 3) === 'GIF') return 'image';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image';
  if (buffer.toString('ascii', 4, 8) === 'ftyp') return 'video';
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'video';
  return 'unknown';
}

export function sniffVideoMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return 'video/mp4';
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'video/webm';
  return 'video/mp4';
}

export function isImageBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return true; 
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true; 
  if (buffer.toString('ascii', 0, 3) === 'GIF') return true;
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return true;
  return false;
}

export function getQuotedKey(ctx) {
  const msg = ctx?.message ?? {};
  const ci =
    msg.extendedTextMessage?.contextInfo ??
    msg.imageMessage?.contextInfo ??
    msg.videoMessage?.contextInfo ??
    msg.documentMessage?.contextInfo ??
    msg.audioMessage?.contextInfo ??
    msg.stickerMessage?.contextInfo ??
    null;
  const id = ci?.stanzaId ?? null;
  if (!id) return null;
  const participant = ci?.participant ?? ctx.quotedSender ?? undefined;
  return {
    remoteJid: ctx.chat,
    id: String(id),
    fromMe: participant ? isBot([participant]) : false,
    ...(participant ? { participant } : {}),
  };
}

export const FFMPEG_PATH = ffmpegInstaller.path;

function runFFmpeg(args, input) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG_PATH, args);
    const out = [];
    let err = '';
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => {
      err += d;
      if (err.length > 8000) err = err.slice(-8000);
    });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(err.trim().split('\n').pop() || `ffmpeg exit ${code}`));
      }
      resolve(Buffer.concat(out));
    });
    p.stdin.on('error', () => {});
    if (input) p.stdin.end(input);
    else p.stdin.end();
  });
}

async function runFFmpegFile(input, makeArgs) {
  const inPath = join(tmpdir(), `valas-ffmpeg-${randomUUID()}.input`);
  await fsp.writeFile(inPath, input);
  try {
    return await runFFmpeg(makeArgs(inPath), null);
  } finally {
    await fsp.rm(inPath, { force: true }).catch(() => {});
  }
}

async function runFFmpegToFile(input, makeArgs) {
  const id = randomUUID();
  const inPath = join(tmpdir(), `valas-ffmpeg-${id}.input`);
  const outPath = join(tmpdir(), `valas-ffmpeg-${id}.output`);
  await fsp.writeFile(inPath, input);
  try {
    await runFFmpeg(makeArgs(inPath, outPath), null);
    return await fsp.readFile(outPath);
  } finally {
    await fsp.rm(inPath, { force: true }).catch(() => {});
    await fsp.rm(outPath, { force: true }).catch(() => {});
  }
}

export async function extractFrameFromBuffer(buffer, seekSec = 1) {
  if (!buffer?.length) return null;
  const tmpPath = join(tmpdir(), `valas-frame-${randomUUID()}.input`);
  await fsp.writeFile(tmpPath, buffer);
  try {
    return await new Promise((resolve) => {
      const p = spawn(FFMPEG_PATH, [
        '-v', 'error', '-ss', String(seekSec), '-i', tmpPath,
        '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1',
      ]);
      const potongan = [];
      let total = 0;
      let selesai = false;
      const selesaiDengan = (nilai) => {
        if (selesai) return;
        selesai = true;
        clearTimeout(timer);
        resolve(nilai);
      };
      const timer = setTimeout(() => {
        p.kill('SIGKILL');
        selesaiDengan(null);
      }, 30000);
      p.stdout.on('data', (d) => {
        potongan.push(d);
        total += d.length;
        if (total > 16 * 1024 * 1024) p.kill('SIGKILL');
      });
      p.stderr.on('data', () => {});
      p.stdin.on('error', () => {});
      p.on('error', () => selesaiDengan(null));
      p.on('close', (code) => {
        const buf = Buffer.concat(potongan);
        selesaiDengan(code === 0 && buf.length > 1000 ? buf : null);
      });
      p.stdin.end();
    });
  } finally {
    await fsp.rm(tmpPath, { force: true }).catch(() => {});
  }
}

export async function pickVideoThumbnail(buffer, seeks = [1, 3, 5]) {
  let terbaik = null;
  let skorTerbaik = -1;
  for (const seek of seeks) {
    const frame = await extractFrameFromBuffer(buffer, seek);
    if (!frame) continue;
    try {
      const statistik = await sharp(frame).stats();
      const skor = Math.max(...statistik.channels.map((c) => c.stdev));
      if (skor > skorTerbaik) {
        skorTerbaik = skor;
        terbaik = frame;
      }
    } catch {
      if (!terbaik) terbaik = frame;
    }
    if (skorTerbaik > 40) break;
  }
  if (!terbaik) return null;
  try {
    return await sharp(terbaik).jpeg({ quality: 82 }).toBuffer();
  } catch {
    return terbaik;
  }
}

export async function probeMedia(buffer) {
  if (!buffer?.length) return { durationSec: null };
  const tmpPath = join(tmpdir(), `valas-probe-${randomUUID()}.input`);
  await fsp.writeFile(tmpPath, buffer);
  try {
    return await new Promise((resolve) => {
      const p = spawn(FFMPEG_PATH, ['-i', tmpPath]);
      let err = '';
      p.stderr.on('data', (d) => { err += d; });
      p.on('error', () => resolve({ durationSec: null }));
      p.on('close', () => {
        const m = err.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
        resolve({ durationSec: m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null });
      });
      p.stdin.on('error', () => {});
      p.stdin.end();
    });
  } finally {
    await fsp.rm(tmpPath, { force: true }).catch(() => {});
  }
}

export async function bacaInfoMedia(buffer) {
  if (!buffer?.length) return { durationSec: null, width: 0, height: 0 };
  const tmpPath = join(tmpdir(), `valas-info-${randomUUID()}.input`);
  await fsp.writeFile(tmpPath, buffer);
  try {
    return await new Promise((resolve) => {
      const p = spawn(FFMPEG_PATH, ['-i', tmpPath]);
      let err = '';
      p.stderr.on('data', (d) => {
        err += d;
        if (err.length > 16384) err = err.slice(-16384);
      });
      p.stdin.on('error', () => {});
      p.stdin.end();
      p.on('error', () => resolve({ durationSec: null, width: 0, height: 0 }));
      p.on('close', () => {
        const dur = err.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
        const vid = err.match(/Video:[^\n]*?\b(\d{2,5})x(\d{2,5})\b/);
        resolve({
          durationSec: dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : null,
          width: vid ? Number(vid[1]) : 0,
          height: vid ? Number(vid[2]) : 0,
        });
      });
    });
  } finally {
    await fsp.rm(tmpPath, { force: true }).catch(() => {});
  }
}

async function bufferDariInputProcessor(input, maksByte = Infinity) {
  if (!input) return Buffer.alloc(0);
  if (typeof input === 'string') {
    if (!Number.isFinite(maksByte)) return fsp.readFile(input);
    const handle = await fsp.open(input, 'r');
    try {
      const buf = Buffer.alloc(maksByte);
      const { bytesRead } = await handle.read(buf, 0, maksByte, 0);
      return buf.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  }
  if (Buffer.isBuffer(input) || input instanceof Uint8Array) {
    return Buffer.from(Number.isFinite(maksByte) ? input.subarray(0, maksByte) : input);
  }
  if (typeof input[Symbol.asyncIterator] === 'function') {
    const potongan = [];
    let total = 0;
    for await (const bagian of input) {
      const buf = Buffer.from(bagian);
      potongan.push(buf);
      total += buf.length;
      if (total >= maksByte) break;
    }
    return Buffer.concat(potongan).subarray(0, Number.isFinite(maksByte) ? maksByte : undefined);
  }
  return Buffer.alloc(0);
}

function deteksiMimeDariBuffer(buf) {
  if (!buf?.length) return null;
  const kind = sniffMediaKind(buf);
  if (kind === 'image') return sniffImageMime(buf);
  if (kind === 'video') return sniffVideoMime(buf);
  if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav';
  if (buf[0] === 0xff && buf.length > 1 && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  if (buf.length >= 8 && buf.toString('ascii', 0, 4) === 'ID3') return 'audio/mpeg';
  return null;
}

async function processorGenerateImageThumbnail(input, maxEdge = 100) {
  try {
    const buf = await bufferDariInputProcessor(input);
    if (!buf.length) return null;
    const meta = await sharp(buf).metadata();
    if (!meta?.width || !meta?.height) return null;
    const thumb = await sharp(buf)
      .rotate()
      .resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
    return { jpegThumbnail: new Uint8Array(thumb), width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

async function processorGenerateVideoThumbnail(input, maxEdge = 100) {
  try {
    const buf = await bufferDariInputProcessor(input);
    if (!buf.length) return null;
    let frame = await extractFrameFromBuffer(buf, 1).catch(() => null);
    if (!frame) frame = await extractFrameFromBuffer(buf, 0.2).catch(() => null);
    if (!frame) return null;
    const info = await bacaInfoMedia(buf).catch(() => ({ width: 0, height: 0 }));
    const thumb = await sharp(frame)
      .resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer()
      .catch(() => frame);
    return { jpegThumbnail: new Uint8Array(thumb), width: info.width || 0, height: info.height || 0 };
  } catch {
    return null;
  }
}

async function processorProbeMedia(input) {
  const buf = await bufferDariInputProcessor(input);
  const info = await bacaInfoMedia(buf);
  return {
    durationSeconds: info.durationSec ?? undefined,
    width: info.width || undefined,
    height: info.height || undefined,
  };
}

async function processorDetectMimetype(input) {
  try {
    const buf = await bufferDariInputProcessor(input, 262144);
    return deteksiMimeDariBuffer(buf);
  } catch {
    return null;
  }
}

export const mediaProcessor = {
  generateImageThumbnail: processorGenerateImageThumbnail,
  generateVideoThumbnail: processorGenerateVideoThumbnail,
  probeMedia: processorProbeMedia,
  detectMimetype: processorDetectMimetype,
};

export async function toOpus(input, maxSeconds = 30) {
  return runFFmpegFile(input, (inputPath) => [
    '-v', 'info',
    '-i', inputPath,
    '-vn',
    '-map', '0:a:0',
    '-t', String(maxSeconds),
    '-map_metadata', '-1',
    '-c:a', 'libopus',
    '-b:a', '64k',
    '-ar', '48000',
    '-ac', '1',
    '-f', 'ogg',
    'pipe:1',
  ]).then((buf) => {
    if (!buf?.length) throw new Error('sumber video/audio tidak punya trek audio');
    return { buf, mimetype: 'audio/ogg; codecs=opus', seconds: undefined };
  }).catch((error) => {
    if (/invalid stream specifier|does not contain any stream|matches no streams/i.test(error?.message || '')) {
      throw new Error('sumber video/audio tidak punya trek audio');
    }
    throw error;
  });
}

export async function toWaveform(input) {
  const buf = await runFFmpeg(
    ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'],
    input,
  ).catch(() => null);
  if (!buf?.length) return null;
  const samples = Math.floor(buf.length / 2);
  if (!samples) return null;
  const n = 64;
  const step = Math.max(1, Math.floor(samples / n));
  const w = Buffer.alloc(n);
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    let cnt = 0;
    const start = i * step;
    const end = Math.min((i + 1) * step, samples);
    for (let j = start; j < end; j += 1) {
      sum += Math.abs(buf.readInt16LE(j * 2));
      cnt += 1;
    }
    w[i] = Math.min(100, Math.floor((sum / (cnt || 1)) / 327));
  }
  return w;
}

export function parseWebp(b) {
  if (!b || b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  let off = 12;
  while (off + 8 <= b.length) {
    const chunk = b.toString('ascii', off, off + 4);
    const size = b.readUInt32LE(off + 4);
    const d = off + 8;
    if (d + size > b.length) break;
    if (chunk === 'VP8 ') {
      if (size < 10) break;
      return { width: b.readUInt16LE(d + 6) & 0x3fff, height: b.readUInt16LE(d + 8) & 0x3fff, isAnimated: false };
    }
    if (chunk === 'VP8L') {
      if (size < 5) break;
      return {
        width: 1 + (b[d + 1] | ((b[d + 2] & 0x3f) << 8)),
        height: 1 + ((b[d + 2] >> 6) | (b[d + 3] << 2) | ((b[d + 4] & 0x0f) << 10)),
        isAnimated: false,
      };
    }
    if (chunk === 'VP8X') {
      if (size < 10) break;
      return {
        width: 1 + b.readUIntLE(d + 4, 3),
        height: 1 + b.readUIntLE(d + 7, 3),
        isAnimated: (b[d] & 2) !== 0,
      };
    }
    off = d + size + (size % 2);
  }
  return null;
}

const ANIMATED_ATTEMPTS = [
  { size: 512, fps: 12, q: 45 },
  { size: 512, fps: 10, q: 32 },
  { size: 448, fps: 8, q: 25 },
  { size: 384, fps: 8, q: 20 },
  { size: 320, fps: 6, q: 15 },
];

export async function animatedWebpFromVideo(input, { maxSeconds = 30, maxBytes = MAX_STICKER_BYTES } = {}) {
  let smallest = null;
  for (const { size, fps, q } of ANIMATED_ATTEMPTS) {
    const buf = await runFFmpegToFile(input, (inputPath, outputPath) => [
      '-v', 'error',
      '-i', inputPath,
      '-vf',
      `scale=${size}:${size}:force_original_aspect_ratio=decrease,fps=${fps},format=rgba,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
      '-t', String(maxSeconds),
      '-c:v', 'libwebp',
      '-q:v', String(q),
      '-loop', '0',
      '-an',
      '-f', 'webp',
      outputPath,
    ]);
    if (buf.length <= maxBytes) return buf;
    if (!smallest || buf.length < smallest.length) smallest = buf;
  }
  throw new Error(
    `Animasi sticker terlalu besar (${(smallest.length / 1024 / 1024).toFixed(2)} MB, batas WhatsApp ~1 MB). Coba video yang lebih pendek.`,
  );
}

export async function applyStickerExif(webpBuffer, meta = {}) {
  const pack = getStickerPack();
  return addExif(
    webpBuffer,
    meta.packName || meta.packname || pack.packname,
    meta.author || pack.author,
    meta.emojis || ['🤖'],
  );
}

export function extractIdentityPair(keyLike) {
  const candidates = [
    keyLike?.participantAlt,
    keyLike?.remoteJidAlt,
    keyLike?.participantPn,
    keyLike?.participant,
    keyLike?.remoteJidPn,
    keyLike?.remoteJid,
    keyLike?.senderJid,
    keyLike?.pnJid,
    keyLike?.lidJid,
    keyLike?.jid,
    keyLike?.sender,
  ].filter(Boolean);
  const clean = (v) => String(v).replace(/:\d+@/, '@');
  let lidJid = null;
  let pnJid = null;
  for (const raw of candidates) {
    const v = clean(raw);
    if (!lidJid && v.endsWith('@lid')) lidJid = v;
    if (!pnJid && v.endsWith('@s.whatsapp.net')) pnJid = v;
  }
  return { lidJid, pnJid };
}

export async function relayMessage(client, chat, payload, options = {}) {
  return client.message.send(chat, payload, options);
}

export async function uploadMedia(ctx, buffer, type, mimetype, extra = {}) {
  const r = await ctx.client.message.upload(buffer, { type, mimetype, ...extra });
  const hasil = {
    url: r.url,
    directPath: r.directPath,
    mediaKey: r.mediaKey,
    fileSha256: r.fileSha256,
    fileEncSha256: r.fileEncSha256,
    fileLength: r.fileLength,
    mediaKeyTimestamp: r.mediaKeyTimestamp ?? Math.floor(Date.now() / 1000),
    ...(r.streamingSidecar ? { streamingSidecar: r.streamingSidecar } : {}),
    ...(r.firstFrameSidecar ? { firstFrameSidecar: r.firstFrameSidecar } : {}),
    ...(r.firstFrameLength != null ? { firstFrameLength: r.firstFrameLength } : {}),
    ...(r.waveform ? { waveform: r.waveform } : {}),
    ...(r.jpegThumbnail ? { jpegThumbnail: r.jpegThumbnail } : {}),
    ...(r.width ? { width: r.width } : {}),
    ...(r.height ? { height: r.height } : {}),
  };
  if (type === 'image' && buffer?.length && !hasil.jpegThumbnail) {
    try {
      const thumb = await processorGenerateImageThumbnail(buffer, 100);
      if (thumb?.jpegThumbnail) {
        hasil.jpegThumbnail = thumb.jpegThumbnail;
        if (!hasil.width && thumb.width) hasil.width = thumb.width;
        if (!hasil.height && thumb.height) hasil.height = thumb.height;
      }
    } catch {}
  }
  return hasil;
}

export async function extractNestedStickerAudio(ctx) {
  try {
    const q = getQuoted(ctx);
    const nested = q.inner?.audioMessage;
    if (!nested?.url && !nested?.mediaKey) return null;
    const buffer = Buffer.from(await ctx.client.message.downloadBytes({ audioMessage: nested }));
    if (!buffer.length) return null;
    return { buffer, mime: nested.mimetype || 'audio/ogg; codecs=opus' };
  } catch {
    return null;
  }
}
