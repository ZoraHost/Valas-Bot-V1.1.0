import config from '../../settings.js';
import { bacaTeksDariGambar } from '../../scrape/tools/ocr.js';
import { downloadMedia, react } from '../../lib/myfunct.js';

export default {
  name: 'ocr',
  aliases: ['bacateks'],
  category: 'Tools',
  description: 'Baca teks dari gambar',
  run: async (ctx) => {
    const media = await downloadMedia(ctx).catch(() => null);
    if (!media?.buffer?.length || media.type !== 'imageMessage') {
      return ctx.reply(`Kirim fotonya dengan caption ${config.mainPrefix}ocr, atau balas fotonya dulu.`);
    }
    await react(ctx, '⏳');
    try {
      const teks = await bacaTeksDariGambar(media.buffer);
      await react(ctx, '✅');
      return ctx.reply(teks || 'Teksnya tidak terbaca dari gambar itu.');
    } catch (err) {
      console.error('[OCR]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
