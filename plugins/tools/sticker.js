import { getStickerPack, makeSticker } from '../../lib/sticker.js';
import { argsText, downloadMedia, getOwnMedia, getQuoted, react } from '../../lib/myfunct.js';

export default {
  name: 'sticker',
  aliases: ['s', 'stiker'],
  category: 'Tools',
  description: 'Buat sticker dari gambar/video (reply media atau kirim dengan caption)',
  run: async (ctx) => {
    const dikutip = getQuoted(ctx);
    const punyaSendiri = getOwnMedia(ctx);
    const mime = dikutip.quotedMessage ? dikutip.mime : punyaSendiri.mime;
    const tipe = dikutip.quotedMessage ? dikutip.type : punyaSendiri.type;

    if (!/image|video|webp/.test(mime) && tipe !== 'stickerMessage') {
      return ctx.reply('❌ Reply atau kirim gambar/video/sticker!');
    }

    const bawaan = getStickerPack();
    let packname = bawaan.packname;
    let author = bawaan.author;
    const argumen = argsText(ctx);
    if (argumen.includes('|')) {
      const [packUser, authorUser] = argumen.split('|').map((v) => (v || '').trim());
      if (packUser) packname = packUser.slice(0, 50);
      if (authorUser) author = authorUser.slice(0, 50);
    }

    await react(ctx, '⏳');
    try {
      const media = await downloadMedia(ctx);
      if (!media?.buffer?.length) throw new Error('medianya nggak keunduh');
      const stiker = await makeSticker(media.buffer, media.mime || mime, { packname, author });
      await ctx.reply({ type: 'sticker', media: stiker });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Sticker]', err);
      return ctx.reply('❌ Gagal: ' + (err?.message ?? err));
    }
  },
};
