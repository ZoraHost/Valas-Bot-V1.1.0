import config from '../../settings.js';
import { isBotParticipant, restText, sendMentionBatches } from '../../lib/myfunct.js';

export default {
  name: 'hidetag',
  aliases: ['taghidden', 'htag'],
  category: 'Group',
  description: 'Tag semua member secara tersembunyi',
  groupOnly: true,
  adminOnly: true,
  run: async (ctx) => {
    const member = (ctx.participants ?? []).filter((p) => !isBotParticipant(p));
    if (!member.length) return ctx.reply('Nggak ada member yang bisa ditag diam-diam.');

    const pesan = restText(ctx);
    if (!pesan) {
      const p = config.mainPrefix;
      return ctx.reply(
        `📢 *HIDE TAG*\n\n` +
          `> Tag semua member tanpa muncul nama\n\n` +
          `*Cara pakai:*\n` +
          `> ${p}hidetag <teks>\n\n` +
          `*Contoh:*\n` +
          `> ${p}hidetag rapat jam 8\n\n` +
          `_Teks wajib diisi._`,
      );
    }
    await sendMentionBatches(ctx, member, (_batch, urutan, totalBatch) =>
      totalBatch > 1 ? `${pesan} (${urutan + 1}/${totalBatch})` : pesan,
    );
  },
};
