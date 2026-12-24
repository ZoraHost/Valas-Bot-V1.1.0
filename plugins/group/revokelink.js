import config from '../../settings.js';
import { errMessage, invalidateGroup, react, sendButtons } from '../../lib/myfunct.js';

export default {
  name: 'revokelink',
  aliases: ['revoke', 'resetlink', 'gantilink'],
  category: 'Group',
  description: 'Reset link undangan grup',
  groupOnly: true,
  adminOnly: true,
  botAdminRequired: true,
  run: async (ctx) => {
    const jawaban = ctx.args?.[0]?.toLowerCase();

    if (!jawaban) {
      return sendButtons(ctx, {
        title: 'RESET LINK GRUP',
        body: 'Link lama langsung tidak berlaku. Yang baru akan dikirim ke DM kamu.\n\nLanjutkan?',
        footer: config.botName,
        buttons: [
          { label: 'Ya', id: 'revokelink yes' },
          { label: 'Batal', id: 'revokelink no' },
        ],
      });
    }

    if (jawaban === 'no' || jawaban === 'batal' || jawaban === 'cancel') {
      return ctx.reply('Baik, dibatalkan.');
    }

    if (jawaban !== 'yes') {
      return ctx.reply(
        `Jawaban tidak valid. Ketik \`${config.mainPrefix}revoke\` buat mulai lagi.`,
      );
    }

    await react(ctx, '⏳');
    try {
      const hasil = await ctx.client.group.revokeInvite(ctx.chat);
      invalidateGroup(ctx.chat);
      const linkBaru = `https://chat.whatsapp.com/${hasil.code}`;
      const namaGrup = ctx.groupMetadata?.subject || '-';
      const waktu = new Date().toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      await ctx.client.message.send(ctx.sender, {
        type: 'text',
        text:
          `*Link baru sudah jadi*\n\n` +
          `Grup: ${namaGrup}\n` +
          `Admin: @${ctx.senderNumber}\n` +
          `Waktu: ${waktu}\n\n` +
          `${linkBaru}`,
        contextInfo: { mentionedJids: [ctx.sender] },
      });

      await ctx.reply({
        type: 'text',
        text:
          `*Link baru sudah dikirim ke DM kamu*\n\n` +
          `_Link sebelumnya sudah tidak berlaku._`,
        contextInfo: { mentionedJids: [ctx.sender] },
      });
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[REVOKE]', err);
      return ctx.reply(`❌ Gagal reset link: ${errMessage(err)}`);
    }
  },
};
