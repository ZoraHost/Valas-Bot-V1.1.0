import config from '../../settings.js';
import { digits, errMessage, normalizeNumberId, resolveTargetJids } from '../../lib/myfunct.js';

export default {
  name: 'reject',
  aliases: ['rejectrequest', 'tolakrequest', 'tolak'],
  category: 'Group',
  description: 'Tolak permintaan bergabung',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const tolakSemua = (ctx.args ?? []).some((a) => String(a).toLowerCase() === 'all');
    const p = config.mainPrefix;

    try {
      const permintaan = await ctx.client.group.queryMembershipApprovalRequests(ctx.chat);
      if (!permintaan?.length) return ctx.reply('Antriannya kosong, nggak ada yang perlu ditolak.');

      let yangDitolak;
      if (tolakSemua) {
        yangDitolak = permintaan.map((r) => r.jid).filter(Boolean);
      } else {
        const dicari = new Set(resolveTargetJids(ctx).map((j) => normalizeNumberId(j)));
        if (!dicari.size) {
          return ctx.reply(`Sebutin orangnya: ${p}reject @6281234567890 — atau ${p}reject all buat tolak semua.`);
        }
        yangDitolak = permintaan
          .filter((r) => [r.jid, r.requestorPhone].filter(Boolean).some((v) => dicari.has(normalizeNumberId(v))))
          .map((r) => r.jid);
        if (!yangDitolak.length) {
          return ctx.reply('❌ Nomor itu nggak ada di antrean permintaan gabung.');
        }
      }

      await ctx.client.group.rejectMembershipRequests(ctx.chat, yangDitolak);
      const daftar = yangDitolak.map((j) => `- @${digits(j)}`).join('\n');
      await ctx.reply({
        type: 'text',
        text: `${yangDitolak.length} permintaan ditolak:\n${daftar}`,
        contextInfo: { mentionedJids: yangDitolak },
      });
    } catch (err) {
      await ctx.reply(`❌ Gagal menolak permintaan: ${errMessage(err)}`);
    }
  },
};
