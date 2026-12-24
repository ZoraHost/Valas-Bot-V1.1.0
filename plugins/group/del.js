import config from '../../settings.js';
import { errMessage, getQuotedKey } from '../../lib/myfunct.js';

export default {
  name: 'del',
  aliases: ['delete', 'hapuspesan', 'deletemsg'],
  category: 'Group',
  description: 'Hapus pesan yang dibalas',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const kunci = getQuotedKey(ctx);
    if (!kunci) {
      return ctx.reply('Reply pesan yang mau dihapus, terus ketik .del');
    }
    try {
      await ctx.client.message.send(ctx.chat, { type: 'revoke', target: kunci });
    } catch (err) {
      console.error('[DEL] Error:', err);
      await ctx.reply(`Gagal hapus: ${errMessage(err)}`);
    }
  },
};
