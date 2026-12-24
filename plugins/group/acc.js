import config from '../../settings.js';
import { digits, errMessage, normalizeNumberId, resolveTargetJids } from '../../lib/myfunct.js';

export default {
  name: 'acc',
  aliases: ['approve', 'accmember', 'terimarequest'],
  category: 'Group',
  description: 'Setujui permintaan bergabung',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const terimaSemua = (ctx.args ?? []).some((a) => String(a).toLowerCase() === 'all');
    const p = config.mainPrefix;

    try {
      const permintaan = await ctx.client.group.queryMembershipApprovalRequests(ctx.chat);
      if (!permintaan?.length) return ctx.reply('Antriannya kosong, nggak ada yang perlu di-approve.');

      let yangDiterima;
      if (terimaSemua) {
        yangDiterima = permintaan.map((r) => r.jid).filter(Boolean);
      } else {
        const dicari = new Set(resolveTargetJids(ctx).map((j) => normalizeNumberId(j)));
        if (!dicari.size) {
          return ctx.reply(`Sebutin orangnya: ${p}acc @6281234567890 — atau ${p}acc all buat terima semua.`);
        }
        yangDiterima = permintaan
          .filter((r) => [r.jid, r.requestorPhone].filter(Boolean).some((v) => dicari.has(normalizeNumberId(v))))
          .map((r) => r.jid);
        if (!yangDiterima.length) {
          return ctx.reply('❌ Nomor itu nggak ada di antrean permintaan gabung.');
        }
      }

      await ctx.client.group.approveMembershipRequests(ctx.chat, yangDiterima);
      const daftar = yangDiterima.map((j) => `- @${digits(j)}`).join('\n');
      await ctx.reply({
        type: 'text',
        text: `${yangDiterima.length} orang sekarang sudah masuk grup:\n${daftar}`,
        contextInfo: { mentionedJids: yangDiterima },
      });
    } catch (err) {
      await ctx.reply(`❌ Gagal menyetujui permintaan: ${errMessage(err)}`);
    }
  },
};
