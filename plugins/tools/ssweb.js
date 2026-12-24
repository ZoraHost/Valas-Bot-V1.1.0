import config from '../../settings.js';
import { argsText, fetchBuffer, isImageBuffer, react, sniffImageMime } from '../../lib/myfunct.js';

export default {
  name: 'ssweb',
  aliases: ['screenshot', 'ss', 'webshot'],
  category: 'Tools',
  description: 'Screenshot website dari URL',
  run: async (ctx) => {
    const alamat = argsText(ctx).trim();
    if (!alamat) {
      return ctx.reply(`Example: ${config.mainPrefix}${ctx.command || 'ssweb'} https://example.com/xxxxxxx`);
    }

    const url = /^https?:\/\//i.test(alamat) ? alamat : `https://${alamat}`;
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {}
    if (!host.includes('.')) {
      return ctx.reply('❌ Itu bukan alamat situs yang bener.');
    }

    await react(ctx, '⏳');

    try {
      const gambar = await fetchBuffer(`https://image.thum.io/get/width/1900/crop/1000/fullpage/${url}`, {
        timeoutMs: 90000,
        maxBytes: 16 * 1024 * 1024,
      });
      if (!isImageBuffer(gambar)) {
        throw new Error('layanan screenshotnya nggak ngasih gambar');
      }
      await ctx.reply({
        type: 'image',
        media: gambar,
        mimetype: sniffImageMime(gambar),
        caption: 'Done',
      });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[SSWEB]', err?.message ?? err);
      return ctx.reply('Error');
    }
  },
};
