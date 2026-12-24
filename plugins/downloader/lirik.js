import config from '../../settings.js';
import Lyrics from '../../scrape/tools/lyrics.js';
import { searchYouTube, ytAudio, ytVideo } from '../../scrape/downloader/youtube.js';
import {
  argsText,
  createCache,
  fetchBuffer,
  newCacheId,
  pickVideoThumbnail,
  react,
  safeFileName,
  sendButtons,
  sniffImageMime,
} from '../../lib/myfunct.js';

const MB = 1024 * 1024;
const cacheLirik = createCache(10 * 60 * 1000);

function ambilCache(ctx) {
  const id = argsText(ctx).split(/\s+/)[0];
  if (!id) return { error: '❌ Sesi tidak valid.' };
  const data = cacheLirik.get(id);
  if (!data) return { error: '❌ Sesi kadaluarsa. Cari lirik ulang.' };
  return { data };
}

async function kirimAudio(ctx) {
  const { data, error } = ambilCache(ctx);
  if (error) return ctx.reply(error);

  await react(ctx, '⏳');
  let tahap = 'cari';
  try {
    await ctx.progress.update(`🎵 *Mencari audio...*\n\n_${data.trackName} — ${data.artistName}_`);
    const ketemu = await searchYouTube(`${data.trackName} ${data.artistName}`);
    if (!ketemu) {
      await react(ctx, '❌');
      const teksKosong = '❌ Audio tidak ditemukan.';
      if (!(await ctx.progress.update(teksKosong))) return ctx.reply(teksKosong);
      return;
    }

    tahap = 'unduh';
    const hasil = await ytAudio(ketemu.url);
    const buffer = await fetchBuffer(hasil.downloadUrl, { maxBytes: 64 * MB });
    await ctx.reply({
      type: 'audio',
      media: buffer,
      mimetype: 'audio/mpeg',
      fileName: safeFileName(data.trackName, 'audio', 'mp3'),
      ptt: false,
    });
    await react(ctx, '✅');
  } catch (err) {
    await react(ctx, '❌');
    console.error('[Lirik audio]', err);
    const teks = tahap === 'unduh' ? '❌ Gagal download audio.' : `❌ Gagal: ${err?.message ?? err}`;
    if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
  }
}

async function kirimVideo(ctx) {
  const { data, error } = ambilCache(ctx);
  if (error) return ctx.reply(error);

  await react(ctx, '⏳');
  try {
    const ketemu = await searchYouTube(`${data.trackName} ${data.artistName}`);
    if (!ketemu) {
      await react(ctx, '❌');
      return ctx.reply('❌ Video tidak ditemukan.');
    }

    if (ketemu.thumbnail) {
      try {
        const sampul = await fetchBuffer(ketemu.thumbnail, { timeoutMs: 15000, maxBytes: 8 * MB });
        const captionSampul = [
          `🎬 *${ketemu.title}*`,
          '',
          `👤 ${ketemu.channel}`,
          `⏱ ${ketemu.duration}`,
          ...(ketemu.views ? [`👁 ${ketemu.views}`] : []),
        ].join('\n');
        await ctx.reply({
          type: 'image',
          media: sampul,
          mimetype: sniffImageMime(sampul),
          caption: captionSampul,
        });
      } catch {}
    }

    const hasil = await ytVideo(ketemu.url);
    const buffer = await fetchBuffer(hasil.downloadUrl, { maxBytes: 100 * MB });
    const sampulVideo = await pickVideoThumbnail(buffer).catch(() => null);
    await ctx.reply({
      type: 'video',
      media: buffer,
      mimetype: 'video/mp4',
      fileName: safeFileName(hasil.title, 'video', 'mp4'),
      caption: hasil.title || '',
      ...(sampulVideo ? { jpegThumbnail: sampulVideo } : {}),
    });
    await react(ctx, '✅');
  } catch (err) {
    await react(ctx, '❌');
    console.error('[Lirik video]', err);
    return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
  }
}

async function kirimFileTeks(ctx) {
  const { data, error } = ambilCache(ctx);
  if (error) return ctx.reply(error);

  await ctx.reply({
    type: 'document',
    media: Buffer.from(
      `${data.trackName}\n${data.artistName}\n${data.albumName}\n\n━━━━━━━━━━━━━━━━━━\n\n${data.lyrics}\n\n━━━━━━━━━━━━━━━━━━\n© ${config.botName} Lyrics`,
      'utf-8',
    ),
    mimetype: 'text/plain',
    fileName: `${safeFileName(data.trackName, 'lyrics')}_lyrics.txt`,
    caption: `*Full Lirik*\n\n${data.trackName}\n${data.artistName}\n${data.lyrics.length} karakter`,
  });
  await react(ctx, '✅');
}

async function kirimGoogle(ctx) {
  const { data, error } = ambilCache(ctx);
  if (error) return ctx.reply(error);

  const url = `https://www.google.com/search?q=${encodeURIComponent(`${data.trackName} ${data.artistName} lyrics`)}`;
  return ctx.reply(
    `*Cari Lirik di Google*\n\n` +
      `${data.trackName} — ${data.artistName}\n\n` +
      `${url}\n\n` +
      `_Klik tautannya buat membuka Google_`,
  );
}

export default {
  name: 'lirik',
  aliases: ['lyrics', 'lyric', 'lirikaudio', 'lirikvideo', 'lirikfile', 'lirikgoogle', 'ytdl_audio', 'ytdl_video'],
  category: 'Downloader',
  description: 'Cari lirik lagu (LRCLIB/Genius) + tombol audio, video, file lirik',
  run: async (ctx) => {
    const perintah = String(ctx.command || 'lirik').toLowerCase();
    if (perintah === 'lirikaudio' || perintah === 'ytdl_audio') return kirimAudio(ctx);
    if (perintah === 'lirikvideo' || perintah === 'ytdl_video') return kirimVideo(ctx);
    if (perintah === 'lirikfile') return kirimFileTeks(ctx);
    if (perintah === 'lirikgoogle') return kirimGoogle(ctx);

    const judul = argsText(ctx).trim();
    if (!judul) {
      return ctx.reply(
        `🎵 *LYRICS SEARCH*\n\n` +
          `> Cari lirik lagu + audio\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}lirik <judul lagu>\n\n` +
          `*Contoh:*\n` +
          `> ${config.mainPrefix}lirik Shape of You`,
      );
    }

    await react(ctx, '🔍');
    try {
      const hasil = await Lyrics.auto(judul);
      if (!hasil.success) {
        await react(ctx, '❌');
        return ctx.reply(`❌ Lirik tidak ditemukan untuk: *${judul}*`);
      }

      const { trackName, artistName, albumName, duration, lyrics } = hasil.data;
      if (!lyrics?.trim()) {
        await react(ctx, '❌');
        return ctx.reply('❌ Lirik kosong.');
      }

      const idCache = newCacheId('lrc');
      cacheLirik.set(idCache, { trackName, artistName, albumName, lyrics });

      const durasiTeks = duration ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}` : '-';
      const potongan = lyrics.length > 800 ? `${lyrics.slice(0, 800)}\n\n... (lirik lengkap di file)` : lyrics;
      await react(ctx, '✅');
      await sendButtons(ctx, {
        title: 'LIRIK',
        body:
          `*${trackName}*\n\n` +
          `${artistName}\n` +
          `${albumName}\n` +
          `${durasiTeks}\n` +
          `━━━━━━━━━━━━━━━━━━\n\n` +
          `${potongan}\n\n` +
          `━━━━━━━━━━━━━━━━━━\n\n` +
          `_Pilih aksinya di bawah._`,
        footer: config.botName,
        buttons: [
          { label: 'Download Audio', id: `lirikaudio ${idCache}` },
          { label: 'Video Musik', id: `lirikvideo ${idCache}` },
          { label: 'Full Lirik (.txt)', id: `lirikfile ${idCache}` },
        ],
      });
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Lirik]', err);
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
