import config from '../../settings.js';
import { errMessage, invalidateGroup, restText } from '../../lib/myfunct.js';

export default {
  name: 'setname',
  aliases: ['gnama', 'setnamagc', 'changename'],
  category: 'Group',
  description: 'Ganti nama grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const namaBaru = restText(ctx);
    if (!namaBaru) {
      return ctx.reply(
        `📛 *SET NAMA GRUP*\n\n` +
          `> Ubah nama grup\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}setname <nama baru>\n\n` +
          `*Contoh:*\n` +
          `> ${config.mainPrefix}setname Grup Itulah\n\n`
      );
    }
    if (namaBaru.length > 100) {
      return ctx.reply('❌ Nama grup maksimal 100 karakter.');
    }

    try {
      await ctx.client.group.setSubject(ctx.chat, namaBaru);
      invalidateGroup(ctx.chat);
      await ctx.reply(`✅ Nama grup berhasil diubah menjadi:\n\n*${namaBaru}*`);
    } catch (err) {
      await ctx.reply(`❌ Gagal ganti nama: ${errMessage(err)}`);
    }
  },
};
