import { errMessage, freshMetadata, setAnnouncement } from '../../lib/myfunct.js';

export default {
  name: 'close',
  aliases: ['tutup', 'closegroup', 'tutupgc'],
  category: 'Group',
  description: 'Tutup grup — hanya admin boleh chat',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    let info = ctx.groupMetadata;
    try {
      info = await freshMetadata(ctx);
    } catch {}
    if (info?.announce) {
      return ctx.reply('🔒 Grup sudah terkunci.');
    }

    try {
      await setAnnouncement(ctx, true);
      let statusSetelah = null;
      try {
        statusSetelah = (await freshMetadata(ctx))?.announce;
      } catch {}
      if (statusSetelah === false) {
        return ctx.reply('Perintah tutup sudah terkirim, tapi grup masih kebaca terbuka. Tunggu sebentar lalu coba .close lagi.');
      }
      await ctx.reply('🔒 Grup berhasil dikunci.\n\n_Cuma admin yang bisa chat._');
    } catch (err) {
      await ctx.reply(`❌ Gagal kunci grup: ${errMessage(err)}`);
    }
  },
};
