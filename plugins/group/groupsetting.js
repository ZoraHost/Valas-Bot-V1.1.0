import config from '../../settings.js';
import { errMessage, invalidateGroup } from '../../lib/myfunct.js';

function bantuan(prefix) {
  return [
    `formatnya: ${prefix}groupsetting <bagian> <nilai>`,
    '',
    'addmode admin|all — siapa yang boleh nambah member',
    'linkmode admin|all — siapa yang boleh share link grup',
    'historymode admin|all — siapa yang boleh share histori chat',
    'restrict on|off — edit info grup khusus admin, atau bebas',
    'approval on|off — member baru wajib di-approve dulu, atau langsung masuk',
  ].join('\n');
}

export default {
  name: 'groupsetting',
  aliases: ['gsetting', 'pengaturangrup'],
  category: 'Group',
  description: 'Pengaturan lanjutan grup (addmode/linkmode/historymode/restrict/approval)',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const bagian = String(ctx.args?.[0] ?? '').toLowerCase();
    const nilai = String(ctx.args?.[1] ?? '').toLowerCase();
    const { client, chat } = ctx;
    const cumaAdmin = 'khusus admin';
    const semua = 'semua member';

    try {
      if (bagian === 'addmode' && (nilai === 'admin' || nilai === 'all')) {
        await client.group.setMemberAddMode(chat, nilai === 'admin' ? 'admin_add' : 'all_member_add');
        await ctx.reply(`Nambah member sekarang: ${nilai === 'admin' ? cumaAdmin : semua}.`);
      } else if (bagian === 'linkmode' && (nilai === 'admin' || nilai === 'all')) {
        await client.group.setMemberLinkMode(chat, nilai === 'admin' ? 'admin_link' : 'all_member_link');
        await ctx.reply(`Share link grup sekarang: ${nilai === 'admin' ? cumaAdmin : semua}.`);
      } else if (bagian === 'historymode' && (nilai === 'admin' || nilai === 'all')) {
        await client.group.setMemberShareGroupHistoryMode(chat, nilai === 'admin' ? 'admin_share' : 'all_member_share');
        await ctx.reply(`Share histori chat sekarang: ${nilai === 'admin' ? cumaAdmin : semua}.`);
      } else if (bagian === 'restrict' && (nilai === 'on' || nilai === 'off')) {
        await client.group.setSetting(chat, 'restrict', nilai === 'on');
        await ctx.reply(
          nilai === 'on'
            ? 'Edit info grup sekarang cuma admin yang bisa.'
            : 'Edit info grup sekarang bebas buat semua member.',
        );
      } else if (bagian === 'approval' && (nilai === 'on' || nilai === 'off')) {
        await client.group.setSetting(chat, 'membership_approval_mode', nilai === 'on');
        await ctx.reply(
          nilai === 'on'
            ? 'Member baru sekarang harus di-approve admin dulu sebelum masuk.'
            : 'Member baru sekarang bisa langsung masuk tanpa approval.',
        );
      } else {
        return ctx.reply(bantuan(config.mainPrefix));
      }
      invalidateGroup(chat);
    } catch (err) {
      await ctx.reply(`❌ Gagal mengubah pengaturan grup: ${errMessage(err)}`);
    }
  },
};
