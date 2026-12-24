import config from '../../settings.js';
import { konversiKeMp3 } from '../../scrape/tools/audioconv.js';
import { downloadMedia, react, safeFileName } from '../../lib/myfunct.js';

async function ambilMediaSuara(ctx) {
  const media = await downloadMedia(ctx).catch(() => null);
  if (!media?.buffer?.length) return null;
  if (!/audio|video|ptt/.test(media.type || '') && !/^audio\//.test(media.mime || '')) return null;
  return media;
}

export default {
  name: 'tomp3',
  aliases: [],
  category: 'Tools',
  description: 'Ubah audio atau video jadi MP3',
  run: async (ctx) => {
    const media = await ambilMediaSuara(ctx);
    if (!media) {
      return ctx.reply(`Balas audio atau videonya dulu, baru ketik ${config.mainPrefix}tomp3.`);
    }
    await react(ctx, '⏳');
    try {
      const suara = await konversiKeMp3(media.buffer);
      const namaAsli = String(media.inner?.fileName || 'audio').replace(/\.[^.]+$/, '');
      await ctx.reply({
        type: 'document',
        media: suara,
        mimetype: 'audio/mpeg',
        fileName: safeFileName(namaAsli, 'audio', 'mp3'),
      });
      await react(ctx, '✅');
    } catch (err) {
      console.error('[TOMP3]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
