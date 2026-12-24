import config from '../../settings.js';
import { upVidey } from '../../scrape/uploader/videy.js';
import {
  downloadMedia,
  formatMB,
  getOwnMedia,
  getQuoted,
  react,
  sendNativeButtons,
} from '../../lib/myfunct.js';

const MAKS_BYTE = 100 * 1024 * 1024;
const MIME_BOLEH = new Set(['video/mp4', 'video/quicktime']);
const EXT_DARI_MIME = { 'video/mp4': 'mp4', 'video/quicktime': 'mov' };

export default {
  name: 'upvidey',
  aliases: ['videyup'],
  category: 'Tools',
  description: 'Upload video MP4/MOV ke Videy.co (reply/kirim video dengan caption)',
  run: async (ctx) => {
    const dikutip = getQuoted(ctx);
    const punyaSendiri = getOwnMedia(ctx);
    const mime = (dikutip.quotedMessage ? dikutip.mime : punyaSendiri.mime) || '';
    const tipe = dikutip.quotedMessage ? dikutip.type : punyaSendiri.type;
    const ukuranDideklarasikan = Number(
      (dikutip.quotedMessage ? dikutip.inner?.fileLength : punyaSendiri.inner?.fileLength) || 0,
    );

    if (!/video/.test(mime) && tipe !== 'videoMessage') {
      return ctx.reply(
        `Upload video ke Videy:\nKirim videonya dengan caption ${config.mainPrefix}upvidey, atau reply video lalu ketik ${config.mainPrefix}upvidey.\nFormat yang diterima: MP4/MOV, maks 100 MB.`,
      );
    }
    if (mime && !MIME_BOLEH.has(mime)) {
      return ctx.reply(`❌ Format ${mime} nggak diterima Videy. Videy cuma mau MP4/MOV, convert dulu ya.`);
    }
    if (ukuranDideklarasikan > MAKS_BYTE) {
      return ctx.reply(`❌ Videonya kegedean (${formatMB(ukuranDideklarasikan)} MB). Maksimal 100 MB.`);
    }

    await react(ctx, '⏳');
    await ctx.progress.update('lagi ngunggah ke videy…');

    let media;
    try {
      media = await downloadMedia(ctx, { maxBytes: MAKS_BYTE });
    } catch (err) {
      await react(ctx, '❌');
      console.error('[UPVIDEY]', err);
      const teks = `❌ Gagal ngambil video dari WhatsApp: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
      return;
    }

    try {
      if (!media?.buffer?.length) throw new Error('videonya kosong setelah diunduh');
      if (media.buffer.length > MAKS_BYTE) {
        throw new Error(`videonya kegedean (${formatMB(media.buffer.length)} MB, maksimal 100 MB)`);
      }

      const ext =
        EXT_DARI_MIME[media.mime] ||
        (String(media.mime || '').split('/')[1] || 'mp4').split(';')[0].replace(/[^a-z0-9]/g, '') ||
        'mp4';
      const hasil = await upVidey(media.buffer, `valas_${Date.now()}.${ext}`, media.mime || 'video/mp4');
      if (!hasil.status) throw new Error(hasil.msg || 'server Videy nolak upload-nya');

      await react(ctx, '✅');
      await ctx.progress.update('udah keunggah, linknya di tombol bawah ya');
      await sendNativeButtons(ctx, {
        title: 'VIDEY',
        body:
          `ID: ${hasil.id}\n` +
          `Ukuran: ${formatMB(media.buffer.length)} MB\n` +
          `Link: ${hasil.link}\n` +
          `CDN: ${hasil.cdn}`,
        buttons: [{ label: 'Copy Link', copyText: hasil.link }],
      });
    } catch (err) {
      await react(ctx, '❌');
      console.error('[UPVIDEY]', err);
      const teks = `❌ Gagal upload: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
