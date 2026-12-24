import { getSummary } from '../../lib/stats.js';

function angka(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(v);
}

function lamaSejak(ts) {
  const detik = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
  const hari = Math.floor(detik / 86400);
  const jam = Math.floor((detik % 86400) / 3600);
  const menit = Math.floor((detik % 3600) / 60);
  if (hari) return `${hari} hari ${jam} jam`;
  if (jam) return `${jam} jam ${menit} menit`;
  if (menit) return `${menit} menit`;
  return `${detik} detik`;
}

function uptimeBot() {
  const detik = Math.floor(process.uptime());
  const hari = Math.floor(detik / 86400);
  const jam = Math.floor((detik % 86400) / 3600);
  const menit = Math.floor((detik % 3600) / 60);
  if (hari) return `${hari} hari, ${jam} jam`;
  if (jam) return `${jam} jam, ${menit} menit`;
  return `${menit} menit`;
}

function susunTeks(s) {
  const baris = [
    '📊 *STATISTIK BOT*',
    '',
    `⚡ Total Command : ${angka(s.totalCommands)}`,
    `💬 Total Pesan   : ${angka(s.totalMessages)}`,
    `👥 Total Grup    : ${angka(s.totalGroups)}`,
    `👤 Total User    : ${angka(s.totalUsers)}`,
    `⏱ Uptime Bot    : ${uptimeBot()}`,
    `⏱ Uptime Stats  : ${lamaSejak(s.startedAt)}`,
  ];

  if (s.topCommands?.length) {
    baris.push('', '🏆 *Top 10 Command:*');
    s.topCommands.forEach(([nama, jumlah], i) => baris.push(`${i + 1}. ${nama} — ${angka(jumlah)}x`));
  }
  if (s.topUsers?.length) {
    baris.push('', '👑 *Top 5 User Aktif:*');
    s.topUsers.forEach(([jid, info], i) => baris.push(`${i + 1}. @${jid} — ${angka(info.commands)} cmd`));
  }
  if (s.topGroups?.length) {
    baris.push('', '📋 *Top 5 Grup Aktif:*');
    s.topGroups.forEach(([jid, info], i) => {
      const nama = info.name || jid.split('@')[0];
      baris.push(`${i + 1}. ${nama} — ${angka((info.messages || 0) + (info.commands || 0))} aktivitas`);
    });
  }
  if (!s.totalCommands && !s.totalMessages) {
    baris.push('', '_Belum ada data statistik._');
  }
  return baris.join('\n');
}

export default {
  name: 'stats',
  aliases: ['statistik'],
  category: 'Owner',
  description: 'Lihat statistik bot (resetnya pakai .resetstats, khusus owner)',
  run: async (ctx) => {
    try {
      await ctx.reply(susunTeks(getSummary()));
    } catch (err) {
      await ctx.reply(`❌ Gagal ngambil statistik: ${err?.message ?? err}`);
    }
  },
};
