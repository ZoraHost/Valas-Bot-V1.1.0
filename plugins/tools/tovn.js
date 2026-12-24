import config from '../../settings.js';
import { konversiKeVoiceNote } from '../../scrape/tools/audioconv.js';
import { argsText, downloadMedia, react } from '../../lib/myfunct.js';

async function ambilMediaSuara(ctx) {
  const media = await downloadMedia(ctx).catch(() => null);
  if (!media?.buffer?.length) return null;
  if (!/audio|video|ptt/.test(media.type || '') && !/^audio\//.test(media.mime || '')) return null;
  return media;
}

export default {
  name: 'tovn',
  aliases: ['toptt', 'tovoice'],
  category: 'Tools',
  description: 'Ubah audio atau video jadi pesan suara',
  run: async (ctx) => {
    const media = await ambilMediaSuara(ctx);
    if (!media) {
      return ctx.reply(`Balas audio atau videonya dulu, baru ketik ${config.mainPrefix}tovn.`);
    }
    await react(ctx, '⏳');
    try {
      const suara = await konversiKeVoiceNote(media.buffer);
      await ctx.reply({ type: 'audio', media: suara, mimetype: 'audio/ogg; codecs=opus', ptt: true });
      await react(ctx, '✅');
    } catch (err) {
      console.error('[TOVN]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
