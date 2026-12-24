import config from '../../settings.js';
import {
  errMessage,
  invalidateGroup,
  isAdminParticipant,
  reportActions,
  toTargetObjects,
} from '../../lib/myfunct.js';

export default {
  name: 'promote',
  aliases: ['promoteadmin', 'jadikanadmin'],
  category: 'Group',
  description: 'Jadikan member sebagai admin grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const sasaran = toTargetObjects(ctx);
    if (!sasaran.length) {
      return ctx.reply(
        `👑 *PROMOTE MEMBER*\n\n` +
          `> Jadikan member sebagai admin\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}promote @user\n` +
          `> ${config.mainPrefix}promote (balas pesan user)\n` +
          `> ${config.mainPrefix}promote 628xxx\n\n`
      );
    }

    const naik = [];
    const dilewati = [];
    for (const t of sasaran) {
      if (!t.participant) dilewati.push(`❌ @${t.number} bukan member grup.`);
      else if (isAdminParticipant(t.participant)) dilewati.push(`❌ @${t.number} sudah admin.`);
      else naik.push(t.jid);
    }

    if (!naik.length) {
      return ctx.reply(['Nggak ada yang bisa dinaikkan jadi admin.', '', ...dilewati].join('\n'));
    }

    try {
      const hasil = await ctx.client.group.promoteParticipants(ctx.chat, naik);
      invalidateGroup(ctx.chat);
      await reportActions(ctx, '*PROMOTE MEMBER*', hasil, dilewati);
    } catch (err) {
      await ctx.reply(`❌ Gagal promote: ${errMessage(err)}`);
    }
  },
};
