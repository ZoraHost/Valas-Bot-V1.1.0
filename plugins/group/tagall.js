import config from '../../settings.js';
import { isBotParticipant, mentionOf, restText, sendMentionBatches } from '../../lib/myfunct.js';

export default {
  name: 'tagall',
  aliases: ['semua', 'mentionall'],
  category: 'Group',
  description: 'Tag semua member grup',
  groupOnly: true,
  run: async (ctx) => {
    const khususAdmin = String(ctx.args?.[0] || '').toLowerCase() === 'admin';
    const isi = khususAdmin ? restText(ctx).replace(/^admin\b/i, '').trim() : restText(ctx);

    if (!isi) {
      const p = config.mainPrefix;
      return ctx.reply(
        `📢 *TAG ALL*\n\n` +
          `> Tag semua member grup\n\n` +
          `*Cara pakai:*\n` +
          `> ${p}tagall <teks>\n\n` +
          `*Contoh:*\n` +
          `> ${p}tagall rapat jam 8\n\n` +
          `_Teks wajib diisi._`,
      );
    }

    let yangDitarget = (ctx.participants ?? []).filter((p) => !isBotParticipant(p));
    if (khususAdmin) yangDitarget = yangDitarget.filter((p) => p.isAdmin || p.isSuperAdmin);
    if (!yangDitarget.length) {
      return ctx.reply(khususAdmin ? 'Nggak ada admin yang bisa ditag.' : 'Membernya nggak ada yang bisa ditag.');
    }

    await sendMentionBatches(ctx, yangDitarget, (batch) => {
      const daftar = batch.map((p) => mentionOf(p)).join('\n');
      return `📢 *${isi}*\n\n${daftar}`;
    });
  },
};
