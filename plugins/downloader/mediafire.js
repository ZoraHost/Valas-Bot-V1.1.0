import config from '../../settings.js';
import { mediafire } from '../../scrape/downloader/mediafire.js';
import { argsText, react, sniffImageMime } from '../../lib/myfunct.js';

const MB = 1024 * 1024;
const extGambar = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];
const extVideo = ['mp4', 'mkv', 'avi', 'mov', 'webm'];
const extAudio = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'];

export default {
  name: 'mediafire',
  aliases: ['mf', 'mediafiredl'],
  category: 'Downloader',
  description: 'Download file dari MediaFire',
  run: async (ctx) => {
    const link = argsText(ctx).trim();
    if (!link) {
      return ctx.reply(`Pakai: ${config.mainPrefix}mediafire <link>\nContoh: ${config.mainPrefix}mediafire https://www.mediafire.com/file/xxx`);
    }
    if (!/mediafire\.com/i.test(link)) {
      return ctx.reply('❌ *Link tidak valid!*');
    }

    await react(ctx, '⏳');
    await ctx.progress.update('⏳ *Sedang memproses...*');

    try {
      const file = await mediafire(link);
      const keterangan =
        `📁 *ᴍᴇᴅɪᴀғɪʀᴇ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*\n\n` +
        `┃ • Nama: *${file.fileName}*\n` +
        `┃ • Format: *${file.ext.toUpperCase()}*\n` +
        `┃ • Ukuran: *${(file.buffer.length / 1024 / 1024).toFixed(2)} MB*\n\n` +
        `_Powered by ${config.botName}_`;

      if (extGambar.includes(file.ext) && file.buffer.length < 16 * MB) {
        await ctx.reply({ type: 'image', media: file.buffer, mimetype: sniffImageMime(file.buffer), caption: keterangan });
      } else if (extVideo.includes(file.ext) && file.buffer.length < 100 * MB) {
        await ctx.reply({
          type: 'video',
          media: file.buffer,
          mimetype: 'video/mp4',
          fileName: file.fileName,
          caption: keterangan,
        });
      } else if (extAudio.includes(file.ext) && file.buffer.length < 16 * MB) {
        await ctx.reply({ type: 'audio', media: file.buffer, mimetype: file.mimeType, ptt: false });
        await ctx.reply(keterangan);
      } else {
        await ctx.reply({
          type: 'document',
          media: file.buffer,
          mimetype: file.mimeType,
          fileName: file.fileName,
          caption: keterangan,
        });
      }

      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      const pesan = String(err?.message ?? err);
      const teks = /link download|download.*tidak ditemukan|tidak menemukan/i.test(pesan)
        ? '❌ Gagal menemukan link download.'
        : `❌ Error: ${pesan.slice(0, 200)}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
