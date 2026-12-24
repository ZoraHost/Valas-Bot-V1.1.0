import config from '../../settings.js';
import {
  errMessage,
  invalidateGroup,
  isAdminParticipant,
  isGroupCreator,
  isSuperAdminParticipant,
  reportActions,
  toTargetObjects,
} from '../../lib/myfunct.js';

export default {
  name: 'demote',
  aliases: ['demoteadmin', 'turunkanadmin'],
  category: 'Group',
  description: 'Turunkan admin grup menjadi member biasa',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const sasaran = toTargetObjects(ctx);
    if (!sasaran.length) {
      return ctx.reply(
        `⬇️ *DEMOTE ADMIN*\n\n` +
          `> Turunkan admin jadi member biasa\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}demote @user\n` +
          `> ${config.mainPrefix}demote (balas pesan user)\n` +
          `> ${config.mainPrefix}demote 628xxx\n\n`
      );
    }

    const turun = [];
    const dilewati = [];
    for (const t of sasaran) {
      const peserta = t.participant;
      if (!peserta) {
        dilewati.push(`❌ @${t.number} bukan member grup.`);
      } else if (isGroupCreator(peserta, ctx.groupMetadata) || isSuperAdminParticipant(peserta)) {
        dilewati.push(`❌ @${t.number} bukan admin.`)
      } else if (!isAdminParticipant(peserta)) {
        dilewati.push(`❌ @${t.number} bukan admin.`);
      } else {
        turun.push(t.jid);
      }
    }

    if (!turun.length) {
      return ctx.reply(['Nggak ada admin yang bisa diturunkan.', '', ...dilewati].join('\n'));
    }

    try {
      const hasil = await ctx.client.group.demoteParticipants(ctx.chat, turun);
      invalidateGroup(ctx.chat);
      await reportActions(ctx, '*DEMOTE ADMIN*', hasil, dilewati);
    } catch (err) {
      await ctx.reply(`❌ Gagal demote: ${errMessage(err)}`);
    }
  },
};
