import config from '../../settings.js';
import { argsText, react } from '../../lib/myfunct.js';

export default {
  name: 'idgc',
  aliases: ['cekidgc', 'groupid'],
  category: 'Tools',
  description: 'Lihat ID grup dari chat ini atau dari link undangan',
  run: async (ctx) => {
    const p = config.mainPrefix;
    const argumen = argsText(ctx).trim();
    const kodeUndangan = argumen.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i)?.[1] || null;
    const diGrup = typeof ctx.chat === 'string' && ctx.chat.endsWith('@g.us');

    if (!kodeUndangan && !diGrup) {
      return ctx.reply(
        `Jalankan di dalam grup buat melihat ID-nya, atau kirim link undangannya:\n${p}idgc https://chat.whatsapp.com/xxxxx`,
      );
    }

    await react(ctx, '⏳');
    try {
      if (kodeUndangan) {
        const info = await ctx.client.group.queryGroupInviteInfo(kodeUndangan);
        if (!info?.jid) throw new Error('grupnya tidak ketemu dari link itu');
        const baris = [`ID grup: ${info.jid}`];
        if (info.subject) baris.push(`Nama: ${info.subject}`);
        await react(ctx, '✅');
        return ctx.reply(baris.join('\n'));
      }
      const baris = [`ID grup ini: ${ctx.chat}`];
      const namaGrup = ctx.groupMetadata?.subject;
      if (namaGrup) baris.push(`Nama: ${namaGrup}`);
      await react(ctx, '✅');
      return ctx.reply(baris.join('\n'));
    } catch (err) {
      console.error('[IDGC]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
