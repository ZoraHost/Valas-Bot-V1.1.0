import { setAfk } from '../../lib/afk.js';
import { argsText } from '../../lib/myfunct.js';

export default {
  name: 'afk',
  aliases: [],
  category: 'Tools',
  description: 'Set status AFK; hilang otomatis saat kamu chat lagi',
  run: async (ctx) => {
    const alasan = argsText(ctx) || 'nggak ditulis alasannya';
    setAfk(ctx.sender, alasan);
    await ctx.reply(
      `😴 *AFK Mode Aktif*\n\n` +
          `👤 ${ctx.pushName}\n` +
          `📝 ${alasan}\n\n` +
          `_Bot akan memberitahu orang yang mention kamu._`,
    );
  },
};
