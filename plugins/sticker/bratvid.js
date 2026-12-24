import { dirname } from 'node:path';
import config from '../../settings.js';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { addExif, getStickerPack, videoToWebp } from '../../lib/sticker.js';
import { argsText, react } from '../../lib/myfunct.js';

try {
  const folderFfmpeg = dirname(ffmpegInstaller.path);
  const isiPath = String(process.env.PATH || '').split(':').filter(Boolean);
  if (!isiPath.includes(folderFfmpeg)) {
    process.env.PATH = [folderFfmpeg, ...isiPath].join(':');
  }
} catch {}

export default {
  name: 'bratvid',
  aliases: ['bvid'],
  category: 'Sticker',
  description: 'Stiker brat animasi dari teks',
  run: async (ctx) => {
    const teks = argsText(ctx);
    if (!teks) {
      return ctx.reply(`Teksnya belum ada.\nContoh: ${config.mainPrefix}bratvid halo semua`);
    }
    if (teks.length > 200) {
      return ctx.reply('❌ Teksnya kepanjangan, maksimal 200 karakter.');
    }

    await react(ctx, '⏳');
    try {
      const { bratVid } = await import('brat-canvas/video');
      const mp4 = await bratVid(teks, { outputFormat: 'mp4' });
      if (!mp4?.length) throw new Error('generator bratvid-nya balik kosong');

      const webp = await videoToWebp(Buffer.from(mp4));
      const pack = getStickerPack();
      const stiker = await addExif(webp, pack.packname, pack.author, ['🎬']);
      await ctx.reply({ type: 'sticker', media: stiker });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Bratvid]', err);
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
