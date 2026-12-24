import { errMessage, invalidateGroup } from '../../lib/myfunct.js';

export default {
  name: 'leave',
  aliases: ['botkeluar', 'leavegc', 'outgc'],
  category: 'Group',
  description: 'Bot keluar dari grup (khusus owner)',
  groupOnly: true,
  ownerOnly: true,
  run: async (ctx) => {
    const nama = ctx.groupMetadata?.subject ?? 'grup ini';
    await ctx.reply(`Udah keluar dari:\n\nNama: ${nama}\nID: ${ctx.chat}`).catch(() => {});
    try {
      await ctx.client.group.leaveGroup([ctx.chat]);
      invalidateGroup(ctx.chat);
    } catch (err) {
      console.error('[LEAVE]', err);
      await ctx.reply(`Gagal: ${errMessage(err)}`).catch(() => {});
    }
  },
};
