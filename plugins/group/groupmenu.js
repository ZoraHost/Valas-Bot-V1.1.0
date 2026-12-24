import config from '../../settings.js';

function isiMenuGrup() {
  const p = config.mainPrefix;
  return [
    `Fitur grup ${config.botName}`,
    '',
    'Info & tag:',
    `  ${p}groupinfo — info grup`,
    `  ${p}listadmin — siapa saja adminnya`,
    `  ${p}tagall — tag semua member (tambah "admin" buat khusus admin)`,
    `  ${p}hidetag — tag diam-diam, khusus admin`,
    '',
    'Kelola member (admin):',
    `  ${p}add 628xxx — masukkan member`,
    `  ${p}kick @user / reply — keluarkan`,
    `  ${p}promote @user / reply — jadikan admin`,
    `  ${p}demote @user / reply — turunkan admin`,
    '',
    'Pengaturan (admin):',
    `  ${p}open / ${p}close — izinkan semua chat / khusus admin`,
    `  ${p}setname <nama baru>`,
    `  ${p}setdesc <isi> atau ${p}setdesc hapus`,
    `  ${p}setephemeral off, 24jam, 7hari, 90hari, atau jumlah detik`,
    `  ${p}groupsetting addmode|linkmode|historymode admin|all`,
    `  ${p}groupsetting restrict|approval on|off`,
    `  ${p}linkgc, ${p}revokelink`,
    '',
    'Moderasi pesan (admin, sambil reply pesan target):',
    `  ${p}del`,
    '',
    'Approval member baru (admin):',
    `  ${p}requestlist — lihat permintaan masuk`,
    `  ${p}acc @user atau all — setujui`,
    `  ${p}reject @user atau all — tolak`,
    '',
    'Keanggotaan bot:',
    `  ${p}creategc <nama> | <nomor,...> — buat grup (owner)`,
    `  ${p}join <link undangan>`,
    `  ${p}leave — bot keluar (owner)`,
    '',
    'Ingat: member baru, yang keluar, naik jadi admin, dan turun jabatan otomatis diumumkan bot.',
  ].join('\n');
}

export default {
  name: 'group',
  aliases: ['groupmenu', 'fiturgroup', 'gchelp', 'helpgrup'],
  category: 'Group',
  description: 'Menu fitur grup',
  run: async (ctx) => {
    await ctx.reply(isiMenuGrup());
  },
};
