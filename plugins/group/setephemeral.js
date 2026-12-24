import config from '../../settings.js';
import { errMessage, formatEphemeral, invalidateGroup } from '../../lib/myfunct.js';

function ubahKeDetik(input) {
  const teks = String(input ?? '').trim().toLowerCase();
  if (!teks) return null;
  if (['off', 'mati', 'disable', 'nonaktif', '0'].includes(teks)) return 0;

  const preset = {
    '24jam': 86400, '24j': 86400, '24h': 86400, '1hari': 86400,
    '7hari': 604800, '7d': 604800, 'seminggu': 604800,
    '90hari': 90 * 86400, '90d': 90 * 86400,
  };
  if (preset[teks] !== undefined) return preset[teks];

  const cocok = teks.match(/^(\d+)\s*(s|m|h|d|detik|menit|jam|hari)?$/);
  if (!cocok) return null;
  const angka = Number(cocok[1]);
  const pengali = { s: 1, detik: 1, m: 60, menit: 60, h: 3600, jam: 3600, d: 86400, hari: 86400 }[cocok[2] ?? 's'];
  return Number.isFinite(angka) && pengali ? angka * pengali : null;
}

export default {
  name: 'setephemeral',
  aliases: ['ephemeral', 'settimer', 'setexp'],
  category: 'Group',
  description: 'Atur pesan sementara grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const detik = ubahKeDetik(ctx.args?.[0]);
    if (detik === null) {
      return ctx.reply(
        `mau hilang sendiri setelah berapa lama? tulis off / 24jam / 7hari / 90hari / angka detik. contoh: ${config.mainPrefix}setephemeral 24jam`,
      );
    }

    try {
      await ctx.client.group.setEphemeralDuration(ctx.chat, detik);
      invalidateGroup(ctx.chat);
      await ctx.reply(
        detik === 0
          ? 'Pesan sementara dimatikan. Chat nggak akan hilang sendiri lagi.'
          : `Pesan di grup ini sekarang hilang sendiri setelah ${formatEphemeral(detik)}.`,
      );
    } catch (err) {
      await ctx.reply(`❌ Gagal mengatur pesan sementara: ${errMessage(err)}`);
    }
  },
};
