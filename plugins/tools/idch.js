import config from '../../settings.js';
import { argsText, react } from '../../lib/myfunct.js';

export default {
  name: 'idch',
  aliases: ['cekidch'],
  category: 'Tools',
  description: 'Lihat ID channel WhatsApp dari link atau balasan',
  run: async (ctx) => {
    const p = config.mainPrefix;
    const argumen = argsText(ctx).trim();
    const tautan = argumen.match(/https?:\/\/\S+/i)?.[0] || '';
    const kodeUndangan = argumen.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i)?.[1] || null;
    const jidDariArgumen = argumen.match(/(\d{10,})@newsletter/)?.[0] || null;
    const jidKutipan = [ctx.chat, ctx.quotedSender].find((j) => typeof j === 'string' && j.endsWith('@newsletter')) || null;

    if (!kodeUndangan && !jidDariArgumen && !jidKutipan) {
      return ctx.reply(
        `Kirim link channelnya, contoh: ${p}idch https://whatsapp.com/channel/xxxxx\nBisa juga balas pesan dari channelnya.`,
      );
    }

    await react(ctx, '⏳');
    try {
      let info = null;
      if (kodeUndangan) {
        info = await ctx.client.newsletter.fetchByInvite(kodeUndangan);
      } else if (jidDariArgumen) {
        info = await ctx.client.newsletter.fetch(jidDariArgumen);
      } else {
        info = await ctx.client.newsletter.fetch(jidKutipan).catch(() => ({ jid: jidKutipan }));
      }
      if (!info?.jid) throw new Error('channelnya tidak ketemu');

      const baris = [`ID channel: ${info.jid}`];
      if (info.name) baris.push(`Nama: ${info.name}`);
      if (info.handle) baris.push(`Handle: @${String(info.handle).replace(/^@/, '')}`);
      if (info.subscribersCount) baris.push(`Pengikut: ${Number(info.subscribersCount).toLocaleString('id-ID')}`);
      await react(ctx, '✅');
      return ctx.reply(baris.join('\n'));
    } catch (err) {
      console.error('[IDCH]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
