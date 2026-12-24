import config from '../../settings.js';
import { isYouTubeUrl, searchYouTube, ytAudio, ytVideo } from '../../scrape/downloader/youtube.js';
import { argsText, fetchBuffer, react, safeFileName, sniffImageMime } from '../../lib/myfunct.js';

const MB = 1024 * 1024;

function teksBantuan(ctx, perintah) {
  const p = config.mainPrefix;
  if (perintah === 'play') {
    return ctx.reply(`Ketik judul lagu.\nContoh: ${p}play perfect ed sheeran`);
  }
  return ctx.reply(`Kirim judul atau link YouTube.\nContoh: ${p}${perintah} https://youtu.be/xxxx`);
}

async function kirimAudio(ctx, input) {
  const hasil = await ytAudio(input);
  const buffer = await fetchBuffer(hasil.downloadUrl, { maxBytes: 64 * MB });
  await ctx.reply({
    type: 'audio',
    media: buffer,
    mimetype: 'audio/mpeg',
    fileName: safeFileName(hasil.title, 'audio', 'mp3'),
    ptt: false,
  });
  await react(ctx, '✅');
  return hasil;
}

async function kirimVideo(ctx, input) {
  const hasil = await ytVideo(input);
  const buffer = await fetchBuffer(hasil.downloadUrl, { maxBytes: 100 * MB });
  await ctx.reply({
    type: 'video',
    media: buffer,
    mimetype: 'video/mp4',
    caption: hasil.title || '',
    fileName: safeFileName(hasil.title, 'video', 'mp4'),
  });
  await react(ctx, '✅');
  return hasil;
}

export default {
  name: 'play',
  aliases: ['ytmp3', 'ytmp4', 'youtube', 'yt', 'ytplay'],
  category: 'Downloader',
  description: 'Download YouTube MP3/MP4 dari judul atau link',
  run: async (ctx) => {
    const perintah = String(ctx.command || 'play').toLowerCase();
    const teks = argsText(ctx);
    if (!teks) return teksBantuan(ctx, perintah);

    await react(ctx, '⏳');
    try {
      if (perintah === 'play' && !isYouTubeUrl(teks)) {
        await ctx.progress.update('Mencari...');
        const ketemu = await searchYouTube(teks);
        if (!ketemu) {
          await react(ctx, '❌');
          const teksKosong = 'Video tidak ditemukan.';
          if (!(await ctx.progress.update(teksKosong))) return ctx.reply(teksKosong);
          return;
        }

        if (ketemu.thumbnail) {
          try {
            const sampul = await fetchBuffer(ketemu.thumbnail, { timeoutMs: 15000, maxBytes: 8 * MB });
            await ctx.reply({
              type: 'image',
              media: sampul,
              mimetype: sniffImageMime(sampul),
              caption: `🎵 *${ketemu.title}*\n⏱ ${ketemu.duration}\n\n_Mendownload audio..._`,
            });
          } catch {}
        }

        await kirimAudio(ctx, ketemu.url);
        return;
      }

      let input = teks;
      let urlVideo = isYouTubeUrl(teks) ? teks : null;
      if (!urlVideo && perintah !== 'play') {
        await ctx.progress.update('Mencari...');
        const ketemu = await searchYouTube(teks);
        if (!ketemu) {
          await react(ctx, '❌');
          const teksKosong = 'Video tidak ditemukan.';
          if (!(await ctx.progress.update(teksKosong))) return ctx.reply(teksKosong);
          return;
        }
        urlVideo = ketemu.url;
        input = ketemu.url;
      }

      await ctx.progress.update('Memproses...');
      if (perintah === 'ytmp4') await kirimVideo(ctx, input);
      else await kirimAudio(ctx, input);
    } catch (err) {
      await react(ctx, '❌');
      console.error('[YT Error]', err?.message ?? err);
      const pesan = String(err?.message ?? err);
      const teksGagal = /link audio tidak ditemukan/i.test(pesan)
        ? 'Gagal: link audio tidak ditemukan.'
        : /link video tidak ditemukan/i.test(pesan)
          ? 'Gagal: link video tidak ditemukan.'
          : 'Terjadi kesalahan. Coba lagi.';
      if (!(await ctx.progress.update(teksGagal))) return ctx.reply(teksGagal);
    }
  },
};
