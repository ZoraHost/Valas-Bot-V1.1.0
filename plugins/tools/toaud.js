import config from '../../settings.js';
import { konversiKeMp3 } from '../../scrape/tools/audioconv.js';
import { downloadMedia, react } from '../../lib/myfunct.js';

async function ambilMediaSuara(ctx) {
  const media = await downloadMedia(ctx).catch(() => null);
  if (!media?.buffer?.length) return null;
  if (!/audio|video|ptt/.test(media.type || '') && !/^audio\//.test(media.mime || '')) return null;
  return media;
}

export default {
  name: 'toaud',
  aliases: ['toaudio'],
  category: 'Tools',
  description: 'Ubah audio atau video jadi file audio',
  run: async (ctx) => {
    const media = await ambilMediaSuara(ctx);
    if (!media) {
      return ctx.reply(`Balas audio atau videonya dulu, baru ketik ${config.mainPrefix}toaud.`);
    }
    await react(ctx, '⏳');
    try {
      const suara = await konversiKeMp3(media.buffer);
      await ctx.reply({ type: 'audio', media: suara, mimetype: 'audio/mpeg', ptt: false });
      await react(ctx, '✅');
    } catch (err) {
      console.error('[TOAUD]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
