import config from '../../settings.js';
import { errMessage, normalizeNumberId, restText } from '../../lib/myfunct.js';

function uraiBuatGrup(teks) {
  const [bagianNama, bagianNomor] = String(teks ?? '').split('|');
  const nama = (bagianNama ?? '').trim();
  const member = [];
  if (bagianNomor) {
    for (const potongan of bagianNomor.split(/[\s,]+/)) {
      const nomor = normalizeNumberId(potongan);
      const jid = `${nomor}@s.whatsapp.net`;
      if (nomor.length >= 9 && nomor.length <= 15 && !member.includes(jid)) member.push(jid);
    }
  }
  return { nama, member };
}

export default {
  name: 'creategc',
  aliases: ['creategroup', 'buatgc', 'buatgroup'],
  category: 'Group',
  description: 'Buat grup baru (khusus owner)',
  ownerOnly: true,
  run: async (ctx) => {
    const { nama, member } = uraiBuatGrup(restText(ctx));
    if (!nama) {
      return ctx.reply(
        `bikin grupnya gini: ${config.mainPrefix}creategc Nama Grup | 628111, 628222\nkalau mau bikin grup kosong tinggal namanya aja: ${config.mainPrefix}creategc Nama Grup`,
      );
    }
    if (nama.length > 100) {
      return ctx.reply('❌ Nama grupnya kepanjangan, maksimal 100 karakter.');
    }

    try {
      const grup = await ctx.client.group.createGroup(nama, member);
      let tautan = '';
      try {
        const kode = await ctx.client.group.queryInviteCode(grup.jid);
        tautan = `\nLink: https://chat.whatsapp.com/${kode}`;
      } catch {}
      await ctx.reply(
        `Grup "${grup.subject ?? nama}" jadi.\n` +
          `Isi sekarang: ${grup.participants?.length ?? member.length + 1} orang (bot ikut).\n` +
          `JID: ${grup.jid}${tautan}`,
      );
    } catch (err) {
      await ctx.reply(`❌ Gagal membuat grup: ${errMessage(err)}`);
    }
  },
};
