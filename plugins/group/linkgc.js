import { errMessage } from '../../lib/myfunct.js';

export default {
  name: 'linkgc',
  aliases: ['grouplink', 'linkgroup'],
  category: 'Group',
  description: 'Link undangan grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    try {
      const kode = await ctx.client.group.queryInviteCode(ctx.chat);
      const nama = ctx.groupMetadata?.subject;
      await ctx.reply(`Link ${nama ? `grup ${nama}` : 'grup ini'}:\nhttps://chat.whatsapp.com/${kode}`);
    } catch (err) {
      await ctx.reply(`❌ Gagal ngambil link grup: ${errMessage(err)}`);
    }
  },
};
