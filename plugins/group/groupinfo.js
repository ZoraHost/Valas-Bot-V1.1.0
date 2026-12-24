import {
  digits,
  errMessage,
  formatDateTime,
  formatEphemeral,
  freshMetadata,
  sendText,
} from '../../lib/myfunct.js';

const iyaTidak = (v) => (v ? 'Ya' : 'Tidak');

export default {
  name: 'groupinfo',
  aliases: ['gcinfo', 'infogc', 'infogrup', 'ginfo'],
  category: 'Group',
  description: 'Info lengkap grup',
  groupOnly: true,
  run: async (ctx) => {
    let info = ctx.groupMetadata;
    try {
      info = await freshMetadata(ctx);
    } catch {}
    if (!info) return ctx.reply('❌ Gagal ngambil info grup.');

    const member = info.participants ?? ctx.participants ?? [];
    const jmlAdmin = member.filter((p) => p.isAdmin || p.isSuperAdmin).length;
    const jmlSuper = member.filter((p) => p.isSuperAdmin).length;
    const nomorPembuat = digits(info.owner || info.ownerPhoneNumber);
    const deskripsi = info.desc?.trim();

    const isi = [
      `*${info.subject ?? 'Grup'}*`,
      '',
      `JID: ${info.jid ?? ctx.chat}`,
      `Dibuat: ${formatDateTime(info.creation)} oleh ${nomorPembuat ? `@${nomorPembuat}` : '-'}`,
      `Member: ${member.length || info.size || 0} (admin ${jmlAdmin}, superadmin ${jmlSuper})`,
      `Deskripsi: ${deskripsi || '(kosong)'}`,
      `Mode alamat: ${info.addressingMode ?? '-'}`,
      '',
      `Yang boleh kirim pesan: ${info.announce ? 'admin saja' : 'semua member'}`,
      `Yang boleh ubah info grup: ${info.restrict ? 'admin saja' : 'semua member'}`,
      `Pesan sementara: ${formatEphemeral(info.ephemeral)}`,
      `Member baru perlu approval: ${iyaTidak(info.membershipApprovalEnabled)}`,
      `Grup komunitas/induk: ${iyaTidak(info.isParentGroup)}`,
      info.linkedParentJid ? `Induknya: ${info.linkedParentJid}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await sendText(ctx, isi, info.owner ? [info.owner] : []);
    } catch (err) {
      await ctx.reply(`❌ Gagal nampilin info grup: ${errMessage(err)}`);
    }
  },
};
