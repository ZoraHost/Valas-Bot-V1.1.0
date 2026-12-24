import config from '../../settings.js';
import { BAHASA_TUJUAN, terjemahkanTeks } from '../../scrape/tools/translate.js';
import { argsText, getQuoted, react } from '../../lib/myfunct.js';

export default {
  name: 'tr',
  aliases: ['translate', 'terjemah'],
  category: 'Tools',
  description: 'Terjemahkan teks ke bahasa lain',
  run: async (ctx) => {
    const p = config.mainPrefix;
    const dikutip = getQuoted(ctx);
    const teksKutipan = String(dikutip.inner?.text || dikutip.inner?.caption || '').trim();
    const token = argsText(ctx).trim().split(/\s+/).filter(Boolean);

    let target = 'id';
    let sisa = token.join(' ');
    if (token.length && BAHASA_TUJUAN[token[0].toLowerCase()]) {
      target = BAHASA_TUJUAN[token[0].toLowerCase()];
      sisa = token.slice(1).join(' ');
    }
    const sumber = sisa || teksKutipan;
    if (!sumber) {
      return ctx.reply(
        `Balas pesan teksnya, atau tulis teksnya sesudah kode bahasa.\n\nContoh: ${p}tr en halo, apa kabar\nTanpa kode bahasa, hasilnya Bahasa Indonesia.`,
      );
    }

    await react(ctx, '⏳');
    try {
      const hasil = await terjemahkanTeks(sumber, target);
      await react(ctx, '✅');
      return ctx.reply(hasil);
    } catch (err) {
      console.error('[TR]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
