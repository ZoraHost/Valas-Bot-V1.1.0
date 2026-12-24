import config from '../../settings.js';
import { addExif, getStickerPack } from '../../lib/sticker.js';
import { argsText, downloadMedia, getOwnMedia, getQuoted, react } from '../../lib/myfunct.js';

export default {
  name: 'swm',
  aliases: ['setwm'],
  category: 'Tools',
  description: 'Ganti watermark sticker: .swm packname|author (reply sticker)',
  run: async (ctx) => {
    const dikutip = getQuoted(ctx);
    const punyaSendiri = getOwnMedia(ctx);
    const mime = dikutip.quotedMessage ? dikutip.mime : punyaSendiri.mime;
    const tipe = dikutip.quotedMessage ? dikutip.type : punyaSendiri.type;

    if (tipe !== 'stickerMessage' && !/webp/.test(mime)) {
      return ctx.reply(
        `Reply sticker dengan caption:\n` +
          `*${config.mainPrefix}swm <packname>|<author>*\n\n` +
          `Contoh: *${config.mainPrefix}swm Zora|Nova Bot*`,
      );
    }

    const ketikan = argsText(ctx);
    if (!ketikan.includes('|')) {
      return ctx.reply(`Format: *${config.mainPrefix}swm packname|author*`);
    }

    const [packUser, authorUser] = ketikan.split('|').map((v) => (v || '').trim());
    const bawaan = getStickerPack();
    const packname = (packUser || bawaan.packname).slice(0, 50);
    const author = (authorUser || bawaan.author).slice(0, 50);

    await react(ctx, '⏳');
    await ctx.progress.update('⏳ Mengganti watermark...');

    try {
      const media = await downloadMedia(ctx);
      if (!media?.buffer?.length) throw new Error('stikernya nggak keunduh');
      const stiker = await addExif(media.buffer, packname, author);
      await ctx.reply({ type: 'sticker', media: stiker });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[SWM]', err);
      const teks = /nggak keunduh|download/i.test(String(err?.message ?? err))
        ? '❌ Gagal download sticker.'
        : `❌ Gagal: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
