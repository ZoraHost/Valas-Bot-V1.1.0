import { errMessage, freshMetadata, setAnnouncement } from '../../lib/myfunct.js';

export default {
  name: 'open',
  aliases: ['buka', 'opengroup', 'bukagc'],
  category: 'Group',
  description: 'Buka grup — semua member boleh chat',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    let info = ctx.groupMetadata;
    try {
      info = await freshMetadata(ctx);
    } catch {}
    if (info && !info.announce) {
      return ctx.reply('🔓 Grup sudah terbuka.');
    }

    try {
      await setAnnouncement(ctx, false);
      let statusSetelah = null;
      try {
        statusSetelah = (await freshMetadata(ctx))?.announce;
      } catch {}
      if (statusSetelah === true) {
        return ctx.reply('Perintah buka sudah terkirim, tapi grup masih kebaca tertutup. Tunggu sebentar lalu coba .open lagi.');
      }
      await ctx.reply('🔓 Grup berhasil dibuka.\n\n_Semua member bisa chat._');
    } catch (err) {
      await ctx.reply(`❌ Gagal buka grup: ${errMessage(err)}`);
    }
  },
};
