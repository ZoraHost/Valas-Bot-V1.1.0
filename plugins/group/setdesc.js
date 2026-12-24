import config from '../../settings.js';
import { errMessage, freshMetadata, invalidateGroup, restText } from '../../lib/myfunct.js';

const kataHapus = new Set(['hapus', 'clear', 'kosongkan', '-']);

export default {
  name: 'setdesc',
  aliases: ['setdeskripsi', 'gantidesc'],
  category: 'Group',
  description: 'Atur atau hapus deskripsi grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const isi = restText(ctx);
    if (!isi) {
      return ctx.reply(
        `Isi deskripsinya ditulis setelah command, atau ketik hapus buat ngosongin.\nContoh: ${config.mainPrefix}setdesc Grup buat ngobrol santai`,
      );
    }

    let idDeskripsi = ctx.groupMetadata?.descId;
    try {
      idDeskripsi = (await freshMetadata(ctx))?.descId ?? idDeskripsi;
    } catch {}

    try {
      if (kataHapus.has(isi.toLowerCase())) {
        await ctx.client.group.setDescription(ctx.chat, null, idDeskripsi);
        invalidateGroup(ctx.chat);
        return ctx.reply('Deskripsi grup sudah dikosongkan.');
      }
      if (isi.length > 512) {
        return ctx.reply('❌ Deskripsi maksimal 512 karakter.');
      }
      await ctx.client.group.setDescription(ctx.chat, isi, idDeskripsi);
      invalidateGroup(ctx.chat);
      await ctx.reply('✅ Deskripsi grup berhasil diubah.');
    } catch (err) {
      await ctx.reply(`❌ Gagal ganti deskripsi: ${errMessage(err)}`);
    }
  },
};
