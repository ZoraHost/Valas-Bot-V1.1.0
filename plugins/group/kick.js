import config from '../../settings.js';
import { isOwner } from '../../lib/state.js';
import {
  errMessage,
  invalidateGroup,
  isAdminParticipant,
  isBotParticipant,
  isGroupCreator,
  isSuperAdminParticipant,
  reportActions,
  senderParticipant,
  toTargetObjects,
} from '../../lib/myfunct.js';

export default {
  name: 'kick',
  aliases: ['remove', 'keluarkan', 'tendang'],
  category: 'Group',
  description: 'Keluarkan member dari grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const sasaran = toTargetObjects(ctx);
    if (!sasaran.length) {
      return ctx.reply(
        `👢 *KICK MEMBER*\n\n` +
          `> ${config.mainPrefix}kick @user\n` +
          `> ${config.mainPrefix}kick (balas pesan)\n` +
          `> ${config.mainPrefix}kick 628xxx`,
      );
    }

    const pengirim = senderParticipant(ctx);
    const bolehKickAdmin = ctx.isOwner || isSuperAdminParticipant(pengirim);
    const valid = [];
    const dilewati = [];

    for (const t of sasaran) {
      const peserta = t.participant;
      if (!peserta) {
        dilewati.push(`❌ @${t.number} bukan member grup.`);
      } else if (isBotParticipant(peserta)) {
        dilewati.push('❌ Tidak bisa kick bot.');
      } else if (isGroupCreator(peserta, ctx.groupMetadata)) {
        dilewati.push(`- @${t.number} pembuat grup, nggak bisa dikeluarkan`);
      } else if (!ctx.isOwner && isOwner([peserta.jid, peserta.lid, peserta.phoneNumber].filter(Boolean))) {
        dilewati.push(`- @${t.number} owner bot`);
      } else if (!bolehKickAdmin && isAdminParticipant(peserta)) {
        dilewati.push('❌ Tidak bisa kick admin.');
      } else {
        valid.push(t.jid);
      }
    }

    if (!valid.length) {
      return ctx.reply(['Nggak ada yang bisa dikeluarkan dari daftar itu.', '', ...dilewati].join('\n'));
    }

    try {
      const hasil = await ctx.client.group.removeParticipants(ctx.chat, valid);
      invalidateGroup(ctx.chat);
      await reportActions(ctx, '*KICK MEMBER*', hasil, dilewati);
    } catch (err) {
      await ctx.reply(`❌ Gagal kick: ${errMessage(err)}`);
    }
  },
};
