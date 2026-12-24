import config from '../../settings.js';
import { findParticipant } from '../../lib/groups.js';
import {
  errMessage,
  invalidateGroup,
  normalizeNumberId,
  parseMemberJids,
  reportActions,
} from '../../lib/myfunct.js';

export default {
  name: 'add',
  aliases: ['tambah', 'addmember', 'tambahmember'],
  category: 'Group',
  description: 'Tambahkan member ke grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const kandidat = parseMemberJids(ctx);
    if (!kandidat.length) {
      return ctx.reply(
        `➕ *ADD MEMBER*\n\n` +
          `> Tambah member ke grup\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}add 628xxx\n\n` +
          `*Contoh:*\n` +
          `> ${config.mainPrefix}add 628123456789\n\n` +
          `_Nomor harus pakai format 62xxx_`
      );
    }

    const buatDitambah = [];
    const dilewati = [];
    for (const jid of kandidat) {
      if (findParticipant(ctx.participants ?? [], [jid])) {
        dilewati.push(`❌ @${normalizeNumberId(jid)} sudah ada di grup.`);
      } else {
        buatDitambah.push(jid);
      }
    }

    if (!buatDitambah.length) {
      return ctx.reply(['Nggak ada nomor baru yang bisa dimasukkan.', '', ...dilewati].join('\n'));
    }

    try {
      const hasil = await ctx.client.group.addParticipants(ctx.chat, buatDitambah);
      invalidateGroup(ctx.chat);
      await reportActions(ctx, '*ADD MEMBER*', hasil, dilewati);
    } catch (err) {
      await ctx.reply(`❌ Gagal add: ${errMessage(err)}`);
    }
  },
};
