import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import config from '../../settings.js';
import * as yt from '../../scrape/tools/ytdlp.js';
import { findSong, fmt } from '../../scrape/tools/lyricSong.js';
import { renderLock } from '../../scrape/tools/renderLock.js';
import { buildScript } from '../../scrape/tools/lrcodeScript.js';
import { renderVideo } from '../../scrape/tools/lrcodeRender.js';
import { estimateTempo } from '../../scrape/tools/lrcodeTempo.js';
import { LANGS, findLang } from '../../scrape/tools/lrcodeLang.js';
import { findTheme } from '../../scrape/tools/lrcodeThemes.js';
import { argsText, pickVideoThumbnail, react, sendQuickButtons } from '../../lib/myfunct.js';

const MIN_SEC = 5;
const MAX_SEC = Number(process.env.LRCODE_MAX_SEC) || 90;

const THEME_INFO = {
  dark: 'Gelap kebiruan (default)',
  light: 'Putih bersih dan terang',
};

const toSec = (s) => {
  const p = s.split(':').map(Number);
  if (p.length > 1 && p.slice(1).some((n) => n >= 60)) return NaN;
  return p.reduce((a, n) => a * 60 + n, 0);
};

export function parseInput(raw) {
  const [title = '', range = '', ...extra] = String(raw || '').split('|').map((v) => v.trim());
  const isSpeed = (v) => /^\d+([.,]\d+)?\s*x$/i.test(v);
  const speedText = extra.find(isSpeed);
  const langText = extra.find((v) => findLang(v));
  const lang = langText ? findLang(langText) : 'ts';
  const themeText = extra.find((v) => findTheme(v));
  const themeId = themeText ? findTheme(themeText) : null;
  const theme = themeId === 'light' ? 'light' : 'dark';
  const shift = extra.find((v) => v && !isSpeed(v) && !findLang(v) && !findTheme(v)) || '';
  const speed = speedText ? Number(speedText.replace(',', '.').replace(/\s*x$/i, '')) : 1;
  const m = range.match(/^(\d{1,3}(?::\d{1,2}){1,2})\s*(?:-|–|—|s\/d|sampai)\s*(\d{1,3}(?::\d{1,2}){1,2})$/i);
  if (!title || !m) return null;
  const start = toSec(m[1]);
  const end = toSec(m[2]);
  const offset = shift ? Number(shift.replace(',', '.').replace(/\s*(s|detik)$/i, '')) : 0;
  if (![start, end, offset].every(Number.isFinite) || Math.abs(offset) > 60 || speed < 0.5 || speed > 2) return null;
  return { title, start, end, offset, speed, lang, theme, themeChosen: themeId === 'dark' || themeId === 'light' };
}

function themeCommand(prefix, { title, start, end, offset, speed, lang }, theme) {
  const tail = [`${fmt(start)}-${fmt(end)}`];
  if (offset) tail.push(`${offset > 0 ? '+' : ''}${offset}`);
  if (speed !== 1) tail.push(`${speed}x`);
  if (lang !== 'ts') tail.push(lang);
  tail.push(theme);
  const head = `${prefix}lrcode `;
  const rest = ` | ${tail.join(' | ')}`;
  return head + title.slice(0, 200 - head.length - rest.length).trim() + rest;
}

async function sendThemePicker(ctx, prefix, input) {
  const pilihan = [
    { id: 'dark', label: 'Gelap', desc: THEME_INFO.dark },
    { id: 'light', label: 'Terang', desc: THEME_INFO.light },
  ];
  const text = `Pilih tema untuk *${input.title}* (${fmt(input.start)}-${fmt(input.end)})\n\n${pilihan.map((p) => `• *${p.label}* — ${p.desc}`).join('\n')}`;
  const sent = await sendQuickButtons(ctx, {
    title: 'Pilih tema',
    body: text,
    buttons: pilihan.map((p) => ({ label: p.label, id: themeCommand(prefix, input, p.id) })),
  });
  if (!sent) {
    const lines = pilihan.map((p) => `• *${p.label}*\n  ${themeCommand(prefix, input, p.id)}`);
    await ctx.reply(`Pilih tema dengan mengirim salah satu perintah ini:\n\n${lines.join('\n')}`);
  }
}

async function make(ctx, input) {
  const { title, speed, lang, theme } = input;
  await ctx.progress.update(`Mencari lirik *${title}*...`);
  const song = await findSong(input, MIN_SEC);
  if (song.error) {
    await ctx.reply(song.error);
    return false;
  }
  const { track, video, lines, start, end } = song;
  await ctx.progress.update(song.notice);

  let audio = null;
  const out = path.join(yt.TMP_DIR, `lrcode-${crypto.randomBytes(6).toString('hex')}.mp4`);
  try {
    audio = await yt.download(video.url, 'audio');
    const tempo = await estimateTempo(audio.path, start, end - start).catch(() => ({ bpm: 100, beatOffset: 0 }));
    const { fn, rows } = buildScript(lines, track.trackName, speed, lang);
    await renderVideo({
      rows,
      fn,
      lang,
      theme,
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
    yt.cleanup(out);
  }
}

export default {
  name: 'lrcode',
  aliases: ['lyriccode', 'lirikcode'],
  category: 'Tools',
  description: 'Bikin video lirik bergaya ketik kode',
  run: async (ctx) => {
    const prefix = ctx.prefix || config.mainPrefix;
    const input = parseInput(argsText(ctx));
    if (!input) {
      return ctx.reply(
        `*${prefix}lrcode* bikin video lirik bergaya kode\n\nFormat:\n${prefix}lrcode <judul lagu> | <awal>-<akhir>\n\nContoh:\n${prefix}lrcode multo cup of joe | 01:00-02:00\n\nLirik kurang pas? Geser (detik):\n${prefix}lrcode multo | 01:00-02:00 | +1.5\n(+ = lirik lebih lambat, - = lebih cepat)\n\nKecepatan ketik (0.5x-2x):\n${prefix}lrcode multo | 01:00-02:00 | 0.8x\n\nBahasa pemrograman (default ts):\n${prefix}lrcode multo | 01:00-02:00 | python\nPilihan: ${Object.keys(LANGS).join(', ')}\n\nTema editor:\nKalau tema tidak ditulis, bot kasih tombol Gelap dan Terang.\nBisa juga langsung: ${prefix}lrcode multo | 01:00-02:00 | terang\nPilihan: gelap, terang\n\nDurasi ${MIN_SEC}-${MAX_SEC} detik.`,
      );
    }
    const length = input.end - input.start;
    if (length < MIN_SEC || length > MAX_SEC) return ctx.reply(`❌ Panjang potongan harus ${MIN_SEC}-${MAX_SEC} detik.`);
    if (!input.themeChosen) return sendThemePicker(ctx, prefix, input);
    if (!renderLock.acquire()) return ctx.reply('Masih ada video lain yang sedang dirender, coba lagi sebentar.');

    await react(ctx, '⏳');
    try {
      const ok = await make(ctx, input);
      await react(ctx, ok === false ? '❌' : '✅');
    } catch (err) {
      console.error('[LRCODE]', err);
      await react(ctx, '❌');
      const teks = `❌ Gagal membuat video: ${String(err?.message ?? err).slice(0, 200)}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    } finally {
      renderLock.release();
    }
  },
};
