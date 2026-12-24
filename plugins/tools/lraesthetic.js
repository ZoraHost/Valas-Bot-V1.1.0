import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadImage, createCanvas } from '@napi-rs/canvas';
import config from '../../settings.js';
import * as yt from '../../scrape/tools/ytdlp.js';
import { renderVideo, fontPreview, ratioPreview, RATIOS, findRatio, FONTS, findFont } from '../../scrape/tools/aestheticRender.js';
import { findSong, fmt } from '../../scrape/tools/lyricSong.js';
import { estimateTempo } from '../../scrape/tools/lrcodeTempo.js';
import { renderLock } from '../../scrape/tools/renderLock.js';
import { parseInput } from './lrcode.js';
import { argsText, getOwnMedia, getQuoted, pickVideoThumbnail, react, sendListPicker, sendQuickButtons } from '../../lib/myfunct.js';

const MIN_SEC = 5;
const MAX_SEC = Number(process.env.LRCODE_MAX_SEC) || 90;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const SESSION_MS = 10 * 60 * 1000;
const MAX_SESSIONS = 30;
const sessions = new Map();

function parse(raw) {
  const parts = String(raw || '').split('|').map((v) => v.trim());
  const extras = parts.slice(2);
  const fontText = extras.find((v) => findFont(v));
  const ratioText = extras.find((v) => findRatio(v));
  const rest = parts.filter((v, i) => i < 2 || (!findFont(v) && !findRatio(v)));
  const input = parseInput(rest.join(' | '));
  return input && { ...input, font: fontText ? findFont(fontText) : null, ratio: ratioText ? findRatio(ratioText) : null };
}

async function getMessageImage(ctx) {
  const own = getOwnMedia(ctx);
  if (own.type === 'imageMessage') {
    return ctx.client.message.downloadBytes(own.message);
  }
  const quoted = getQuoted(ctx);
  if (quoted.type === 'imageMessage') {
    return ctx.client.message.downloadBytes(quoted.quotedMessage);
  }
  return null;
}

async function normalizeImage(buffer) {
  const img = await loadImage(buffer);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = createCanvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toBuffer('image/jpeg', 92);
}

function saveSession(data) {
  const now = Date.now();
  for (const [id, s] of sessions) if (s.expires < now || (s.jid === data.jid && s.sender === data.sender)) sessions.delete(id);
  while (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
  const token = crypto.randomBytes(5).toString('hex');
  sessions.set(token, { ...data, expires: now + SESSION_MS });
  return token;
}

async function sendFontPicker(ctx, prefix, token, { input, image }) {
  const id = (font) => `${prefix}lraesthetic font ${token} ${font}`;
  const text = `Pilih font untuk *${input.title}* (${fmt(input.start)}-${fmt(input.end)})\n\nContoh tiap font ada di gambar. Pilihan berlaku 10 menit, boleh coba beberapa font.`;
  try {
    const sample = input.title.split(/\s+/).slice(0, 3).join(' ').slice(0, 18);
    const preview = await fontPreview(await loadImage(image), sample);
    await ctx.reply({ type: 'image', media: preview, mimetype: 'image/jpeg', caption: text });
    const sent = await sendListPicker(ctx, {
      body: 'Pilih font di bawah ini ya.',
      buttonText: 'Pilih font',
      sections: [
        {
          title: 'Font lirik',
          rows: Object.entries(FONTS).map(([font, f]) => ({ title: f.name, description: f.desc, id: id(font) })),
        },
      ],
    });
    if (!sent) throw new Error('list font gagal dikirim');
  } catch (err) {
    console.error('[LRAESTHETIC] button list gagal:', err.message);
    await ctx.reply(`${text}\n\nBalas dengan salah satu:\n${Object.keys(FONTS).map(id).join('\n')}`);
  }
}

const ratioName = (ratio) => (ratio === 'asli' ? 'Asli' : ratio);

async function sendRatioPicker(ctx, prefix, token, { input, image }, font) {
  const id = (ratio) => `${prefix}lraesthetic rasio ${token} ${font} ${ratio}`;
  const text = `Font *${FONTS[font].name}* dipilih. Sekarang pilih rasio videonya.\n\n${Object.entries(RATIOS).map(([r, v]) => `• ${ratioName(r)}: ${v.desc}`).join('\n')}`;
  try {
    const sample = input.title.split(/\s+/).slice(0, 3).join(' ').slice(0, 18);
    const preview = await ratioPreview(await loadImage(image), font, sample);
    const sent = await sendQuickButtons(ctx, {
      title: 'Pilih rasio',
      body: text,
      imageBuffer: preview,
      buttons: Object.keys(RATIOS).map((r) => ({ label: ratioName(r), id: id(r) })),
    });
    if (!sent) throw new Error('tombol rasio gagal dikirim');
  } catch (err) {
    console.error('[LRAESTHETIC] tombol rasio gagal:', err.message);
    await ctx.reply(`${text}\n\nBalas dengan salah satu:\n${Object.keys(RATIOS).map(id).join('\n')}`);
  }
}

async function make(ctx, { input, image, font, ratio }) {
  await ctx.progress.update(`Mencari lirik *${input.title}*...`);
  const song = await findSong(input, MIN_SEC);
  if (song.error) {
    await ctx.reply(song.error);
    return false;
  }
  const { track, video, lines, start, end } = song;
  await ctx.progress.update(`${song.notice}\nFont: ${FONTS[font].name}\nRasio: ${ratioName(ratio)}`);

  const id = crypto.randomBytes(6).toString('hex');
  const imagePath = path.join(yt.TMP_DIR, `lraes-${id}.jpg`);
  const out = path.join(yt.TMP_DIR, `lraes-${id}.mp4`);
  let audio = null;
  try {
    audio = await yt.download(video.url, 'audio');
    fs.writeFileSync(imagePath, image);
    const tempo = await estimateTempo(audio.path, start, end - start).catch(() => ({ bpm: 100, beatOffset: 0 }));
    await renderVideo({
      imagePath,
      lines,
      font,
      ratio,
      speed: input.speed,
      title: track.trackName,
      artist: track.artistName,
      watermark: config.botName,
      audio: audio.path,
      audioStart: start,
      duration: end - start,
      bpm: tempo.bpm,
      beatOffset: tempo.beatOffset,
      out,
    });
    const buffer = fs.readFileSync(out);
    const sampul = await pickVideoThumbnail(buffer).catch(() => null);
    await ctx.reply({
      type: 'video',
      media: buffer,
      mimetype: 'video/mp4',
      caption: `${track.trackName} - ${track.artistName} (${fmt(start)}-${fmt(end)})`,
      ...(sampul ? { jpegThumbnail: sampul } : {}),
    });
  } finally {
    if (audio) yt.cleanup(audio.path);
    yt.cleanup(imagePath);
    yt.cleanup(out);
  }
}

async function render(ctx, job) {
  if (!renderLock.acquire()) return ctx.reply('Masih ada video lain yang sedang dirender, coba lagi sebentar.');
  await react(ctx, '⏳');
  try {
    const ok = await make(ctx, job);
    await react(ctx, ok === false ? '❌' : '✅');
  } catch (err) {
    console.error('[LRAESTHETIC]', err);
    await react(ctx, '❌');
    const teks = `❌ Gagal membuat video: ${String(err?.message ?? err).slice(0, 200)}`;
    if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
  } finally {
    renderLock.release();
  }
}

const help = (p) =>
  `*${p}lraesthetic* bikin video lirik aesthetic dari gambarmu\n\nKirim gambar dengan caption (atau reply gambar):\n${p}lraesthetic <judul lagu> | <awal>-<akhir>\n\nContoh:\n${p}lraesthetic multo cup of joe | 01:00-01:30\n\nNanti muncul tombol untuk memilih font lalu rasio video. Bisa juga langsung ditulis:\n${p}lraesthetic multo | 01:00-01:30 | sambung | 1:1\nFont: ${Object.keys(FONTS).join(', ')}\nRasio: ${Object.keys(RATIOS).join(', ')}\n\nOpsional: | +1.5 (geser lirik), | 0.8x (kecepatan munculnya kata)\nDurasi ${MIN_SEC}-${MAX_SEC} detik.`;

export default {
  name: 'lraesthetic',
  aliases: ['lyricaesthetic', 'lirikaesthetic'],
  category: 'Tools',
  description: 'Bikin video lirik aesthetic dari gambar',
  run: async (ctx) => {
    const prefix = ctx.prefix || config.mainPrefix;
    const sender = ctx.sender || ctx.chat;
    const pick = argsText(ctx).trim().match(/^(font|rasio)\s+([a-f0-9]{10})\s+(\S+)(?:\s+(\S+))?$/i);
    if (pick) {
      const [, step, token] = pick;
      const s = sessions.get(token);
      const font = findFont(pick[3]);
      const ratio = step.toLowerCase() === 'rasio' ? findRatio(pick[4]) : s?.input.ratio;
      if (!s || s.expires < Date.now() || !font || (step.toLowerCase() === 'rasio' && !ratio)) {
        return ctx.reply(`Pilihan sudah kedaluwarsa. Kirim ulang gambar dengan *${prefix}lraesthetic*.`);
      }
      if (s.sender !== sender || s.jid !== ctx.chat) {
        return ctx.reply(`Menu ini milik orang lain. Kirim gambarmu sendiri dengan *${prefix}lraesthetic*.`);
      }
      if (!ratio) return sendRatioPicker(ctx, prefix, token, s, font);
      return render(ctx, { ...s, font, ratio });
    }

    const input = parse(argsText(ctx));
    if (!input) return ctx.reply(help(prefix));
    const length = input.end - input.start;
    if (length < MIN_SEC || length > MAX_SEC) return ctx.reply(`❌ Panjang potongan harus ${MIN_SEC}-${MAX_SEC} detik.`);

    let image;
    try {
      const buffer = await getMessageImage(ctx);
      if (!buffer) return ctx.reply(`Gambarnya belum ada.\n\n${help(prefix)}`);
      if (buffer.length > MAX_IMAGE_BYTES) return ctx.reply('❌ Gambar terlalu besar (maks 10MB).');
      image = await normalizeImage(buffer);
    } catch (err) {
      console.error('[LRAESTHETIC gambar]', err?.message ?? err);
      return ctx.reply('❌ Gambar tidak bisa dibaca. Coba kirim ulang sebagai foto JPG/PNG.');
    }

    const job = { input, image, jid: ctx.chat, sender };
    const token = saveSession(job);
    if (input.font && input.ratio) return render(ctx, { ...job, font: input.font, ratio: input.ratio });
    if (input.font) return sendRatioPicker(ctx, prefix, token, job, input.font);
    return sendFontPicker(ctx, prefix, token, job);
  },
};
