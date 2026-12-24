import config from '../../settings.js';
import { digits, errMessage, formatDateTime } from '../../lib/myfunct.js';

export default {
  name: 'requestlist',
  aliases: ['listrequest', 'daftarrequest', 'pendingrequest'],
  category: 'Group',
  description: 'Daftar permintaan bergabung yang menunggu approval',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    try {
      const permintaan = await ctx.client.group.queryMembershipApprovalRequests(ctx.chat);
      if (!permintaan?.length) {
        return ctx.reply('Antriannya kosong, nggak ada yang lagi nunggu approval.');
      }

      const baris = [`${permintaan.length} permintaan gabung yang nunggu:`, ''];
      permintaan.forEach((r, i) => {
        const nomor = digits(r.requestorPhone || r.jid);
        const kapan = formatDateTime(r.requestTime);
        baris.push(`${i + 1}. @${nomor}${kapan !== '-' ? ` — ${kapan}` : ''}${r.requestMethod ? ` (${r.requestMethod})` : ''}`);
      });
      baris.push(
        '',
        `buat nerima: ${config.mainPrefix}acc @nomor atau ${config.mainPrefix}acc all`,
        `buat nolak: ${config.mainPrefix}reject @nomor atau ${config.mainPrefix}reject all`,
      );

      await ctx.reply({
        type: 'text',
        text: baris.join('\n'),
        contextInfo: { mentionedJids: permintaan.map((r) => r.jid).filter(Boolean) },
      });
    } catch (err) {
      await ctx.reply(`❌ Gagal ngambil daftar permintaan: ${errMessage(err)}`);
    }
  },
};
