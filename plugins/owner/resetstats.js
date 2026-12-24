import config from '../../settings.js';
import { resetStats } from '../../lib/stats.js';
import { argsText, react, sendButtons } from '../../lib/myfunct.js';

export default {
  name: 'resetstats',
  aliases: [],
  category: 'Owner',
  description: 'Reset statistik bot (khusus owner)',
  ownerOnly: true,
  run: async (ctx) => {
    if (!ctx.isOwner) return ctx.reply(config.messages.ownerOnly);

    const sub = argsText(ctx).toLowerCase();
    if (sub === 'yes') {
      resetStats();
      await react(ctx, '✅');
      return ctx.reply('*Statistik sudah kembali ke nol.*');
    }
    if (sub === 'no') {
      return ctx.reply('Baik, dibatalkan.');
    }

    return sendButtons(ctx, {
      title: 'RESET STATISTIK',
      body: 'Semua hitungan pesan, command, user, dan grup akan kembali ke nol. Lanjutkan?',
      buttons: [
        { label: 'Ya', id: 'resetstats yes' },
        { label: 'Batal', id: 'resetstats no' },
      ],
    });
  },
};
