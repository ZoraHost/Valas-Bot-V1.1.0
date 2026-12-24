import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../../settings.js';
import { createBackupZip } from '../../lib/backup.js';
import { argsText, formatDateTime, formatMB, react, sendText } from '../../lib/myfunct.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function tujuanBackup(ctx) {
  const mention = ctx.mentionedJids?.[0];
  if (mention) return { jid: mention, label: `@${mention.split('@')[0].replace(/\D/g, '')}` };
  if (ctx.quotedSender) {
    return { jid: ctx.quotedSender, label: `@${ctx.quotedSender.split('@')[0].replace(/\D/g, '')}` };
  }
  const nomor = argsText(ctx).replace(/\D/g, '');
  if (nomor) {
    if (nomor.length < 9) return null;
    return { jid: `${nomor}@s.whatsapp.net`, label: `@${nomor}` };
  }
  return { jid: ctx.sender, label: 'kamu' };
}

export default {
  name: 'backup',
  aliases: [],
  category: 'Owner',
  description: 'Backup script sebagai ZIP ke DM (opsional: .backup @user / nomor)',
  ownerOnly: true,
  run: async (ctx) => {
    const tujuan = tujuanBackup(ctx);
    if (!tujuan) return ctx.reply('❌ Nomor tujuannya nggak valid (minimal 9 digit).');

    await react(ctx, '📦');

    try {
      const { buffer, fileCount } = await createBackupZip(ROOT);
      const ukuranMB = formatMB(buffer.length);

      const dokumen = {
        type: 'document',
        media: buffer,
        mimetype: 'application/zip',
        fileName: `Backup_${config.botName.replace(/\s+/g, '')}_${Date.now()}.zip`,
        caption:
          `📦 *BACKUP SCRIPT*\n\n` +
          `🤖 Bot     : ${config.botName}\n` +
          `👤 Owner   : ${ctx.pushName}\n` +
          `📅 Tanggal : ${formatDateTime(Date.now())}\n` +
          `📊 Ukuran  : ${ukuranMB} MB\n` +
          `📁 Jumlah  : ${fileCount} file`,
      };

      let terkirimKeDm = false;
      try {
        await ctx.client.message.send(tujuan.jid, dokumen);
        terkirimKeDm = true;
      } catch (errDm) {
        console.error('[BACKUP DM]', errDm?.message ?? errDm);
      }

      await react(ctx, '✅');

      if (terkirimKeDm) {
        if (tujuan.jid !== ctx.chat) {
          return sendText(ctx, `*Backup sudah terkirim ke ${tujuan.label}.*\n\nUkuran: ${ukuranMB} MB`, [
            tujuan.jid,
          ]);
        }
        return;
      }

      await ctx.reply(dokumen);
      return ctx.reply(`backupnya jadi (${ukuranMB} MB, ${fileCount} file), tapi dm ke ${tujuan.label} nggak bisa dibuka. filenya dikirim di sini aja ya.`);
    } catch (err) {
      await react(ctx, '❌');
      console.error('[BACKUP]', err);
      return ctx.reply(`❌ Gagal membuat backup: ${err?.message ?? err}`);
    }
  },
};
