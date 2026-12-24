import config from '../../settings.js';
import { errMessage, restText } from '../../lib/myfunct.js';

function kodeDariTeks(ctx) {
  const masukan = restText(ctx) || (ctx.args ?? []).join(' ');
  const dariLink = String(masukan).match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
  if (dariLink) return dariLink[1];
  return String(masukan).trim().split(/\s+/)[0].replace(/[?&#].*$/, '').trim();
}

export default {
  name: 'join',
  aliases: ['joingc', 'joingroup', 'gabung'],
  category: 'Group',
  description: 'Gabung grup lewat link undangan',
  run: async (ctx) => {
    const kode = kodeDariTeks(ctx);
    if (!kode) {
      return ctx.reply('Masukan Link Group!');
    }

    try {
      const hasil = await ctx.client.group.joinGroupViaLink(kode);
      let namaGrup = '';
      if (hasil.groupJid) {
        try {
          const info = await ctx.client.group.queryGroupMetadata(hasil.groupJid);
          namaGrup = info?.subject ? ` (${info.subject})` : '';
        } catch {}
      }
      if (hasil.status === 'pending') {
        await ctx.reply(`Permintaan gabung ke ${namaGrup.trim() || 'grup itu'} sudah dikirim, tinggal nunggu di-approve adminnya.`);
      } else {
        await ctx.reply('Bot Berhasil Bergabung Ke Group❗');
      }
    } catch (err) {
      await ctx.reply(
        `❌ Gagal gabung ke grup: ${errMessage(err)}\nBiasanya link-nya sudah kedaluwarsa, grupnya penuh, atau bot sudah jadi member.`,
      );
    }
  },
};
