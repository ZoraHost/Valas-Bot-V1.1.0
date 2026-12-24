import config from '../../settings.js';
import { listMuted, muteChat, unmuteChat } from '../../lib/mute.js';
import { digits, sendText } from '../../lib/myfunct.js';

export default {
  name: 'mute',
  aliases: ['unmute', 'listmute'],
  category: 'Owner',
  description: 'Bisukan bot di grup ini / pulihkan / lihat daftarnya',
  ownerOnly: true,
  run: async (ctx) => {
    const perintah = String(ctx.command || 'mute').toLowerCase();

    if (perintah === 'listmute') {
      const daftar = listMuted();
      if (!daftar.length) return ctx.reply('*Tidak ada grup yang di-mute.*');

      const baris = [`*LIST MUTE*`, '', `Total: ${daftar.length} grup`, ''];
      daftar.forEach((entri, i) => {
        baris.push(
          `${i + 1}. ${entri.groupName || entri.jid}`,
          `   ${entri.jid}`,
          `   oleh @${digits(entri.by) || '-'}`,
          `   ${new Date(entri.at).toLocaleString('id-ID')}`,
          '',
        );
      });
      const sebutan = daftar.map((e) => e.by).filter((v) => typeof v === 'string' && v.includes('@'));
      return sendText(ctx, baris.join('\n').trim(), sebutan);
    }

    if (!ctx.isGroup) return ctx.reply(config.messages.groupOnly);

    if (perintah === 'mute') {
      const hasil = muteChat(ctx.chat, {
        by: ctx.sender,
        groupName: ctx.groupMetadata?.subject || '-',
      });
      if (!hasil.ok) return ctx.reply('🔇 Bot sudah di-mute di grup ini.');
      return ctx.reply('🔇 *Bot di-mute di grup ini.*\n\n_Bot tidak akan merespon command di grup ini._');
    }

    const hasil = unmuteChat(ctx.chat);
    if (!hasil.ok) return ctx.reply('🔊 Bot tidak dalam mode mute di grup ini.');
    return ctx.reply('🔊 *Bot di-unmute di grup ini.*\n\n_Bot akan merespon command lagi._');
  },
};
