import config from '../../settings.js';
import { webpToPng } from '../../lib/sticker.js';
import { downloadMedia, getOwnMedia, getQuoted, react } from '../../lib/myfunct.js';

export default {
  name: 'toimg',
  aliases: ['toimage', 'unsticker'],
  category: 'Tools',
  description: 'Ubah sticker yang di-reply menjadi gambar PNG',
  run: async (ctx) => {
    const dikutip = getQuoted(ctx);
    const punyaSendiri = getOwnMedia(ctx);
    const mime = dikutip.quotedMessage ? dikutip.mime : punyaSendiri.mime;
    const tipe = dikutip.quotedMessage ? dikutip.type : punyaSendiri.type;

    if (!/webp/.test(mime) && tipe !== 'stickerMessage') {
      return ctx.reply('Reply sticker-nya, terus ketik .toimg');
    }

    await react(ctx, '⏳');
    try {
      const media = await downloadMedia(ctx);
      if (!media?.buffer?.length) throw new Error('stikernya nggak keunduh');
      const png = await webpToPng(media.buffer);
      await ctx.reply({ type: 'image', media: png, mimetype: 'image/png' });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[ToImG]', err);
      return ctx.reply('Gagal convert. Coba lagi.');
    }
  },
};
