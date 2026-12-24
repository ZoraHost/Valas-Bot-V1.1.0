import config from '../../settings.js';
import { uploadFile } from '../../scrape/uploader/tourl.js';
import {
  argsText,
  formatMB,
  getOwnMedia,
  getQuoted,
  hasOwnMedia,
  hasQuotedMedia,
  react,
  sendNativeButtons,
} from '../../lib/myfunct.js';

const BATAS = 200 * 1024 * 1024;

function ekstensiDariMime(mime, cadangan = 'bin') {
  const sub = String(mime || '').split('/')[1]?.split(';')[0]?.trim().toLowerCase() || '';
  const bersih = sub.replace(/[^a-z0-9]/g, '');
  return bersih || cadangan;
}

export default {
  name: 'tourl',
  aliases: ['upload', 'url'],
  category: 'Tools',
  description: 'Upload media/teks ke URL publik (reply media atau kirim dengan caption)',
  run: async (ctx) => {
    const teksUser = argsText(ctx);
    const adaKutipan = hasQuotedMedia(ctx);
    const adaMediaSendiri = hasOwnMedia(ctx);

    if (!adaKutipan && !adaMediaSendiri && !teksUser) {
      return ctx.reply(
        `📤 *Upload to URL*\n\n` +
          `> Upload gambar/video/audio/file/teks ke URL publik`,
      );
    }

    await react(ctx, '⏳');

    const mediaSendiri = getOwnMedia(ctx);
    const mediaKutipan = getQuoted(ctx);
    const ukuranDideklarasikan = Number(
      (adaMediaSendiri ? mediaSendiri.inner?.fileLength : mediaKutipan.inner?.fileLength) || 0,
    );
    if ((adaMediaSendiri || adaKutipan) && ukuranDideklarasikan > BATAS) {
      await react(ctx, '❌');
      return ctx.reply('❌ File terlalu besar (max 200 MB).');
    }

    let buffer = null;
    let namaFile = null;
    let mime = null;
    try {
      if (adaMediaSendiri) {
        buffer = Buffer.from(await ctx.client.message.downloadBytes(mediaSendiri.message, { maxBytes: BATAS }));
        mime = mediaSendiri.mime || 'application/octet-stream';
        namaFile = mediaSendiri.inner?.fileName || `valas_${Date.now()}.${ekstensiDariMime(mime)}`;
      } else if (adaKutipan) {
        buffer = Buffer.from(await ctx.client.message.downloadBytes(mediaKutipan.quotedMessage, { maxBytes: BATAS }));
        mime = mediaKutipan.mime || 'application/octet-stream';
        namaFile = mediaKutipan.inner?.fileName || `valas_${Date.now()}.${ekstensiDariMime(mime)}`;
      } else {
        buffer = Buffer.from(teksUser, 'utf-8');
        namaFile = `valas_${Date.now()}.txt`;
        mime = 'text/plain';
      }
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Tourl unduh]', err);
      return ctx.reply('❌ Gagal download media.');
    }

    if (!buffer?.length) {
      await react(ctx, '❌');
      return ctx.reply('❌ Gagal download media.');
    }
    if (buffer.length > BATAS) {
      await react(ctx, '❌');
      return ctx.reply('❌ File terlalu besar (max 200 MB).');
    }

    try {
      const { url, service } = await uploadFile(buffer, namaFile, mime);
      await react(ctx, '✅');
      await sendNativeButtons(ctx, {
        title: 'TOURL',
        body:
          `✅ *Upload Berhasil*\n\n` +
          `┃ Service : ${service}\n` +
          `┃ Size    : ${formatMB(buffer.length)} MB\n` +
          `┃ URL     : ${url}`,
        footer: '© Nova Bot',
        buttons: [
          { label: '📋 Copy Link', copyText: url },
          { label: '🔗 Buka Link', url },
        ],
      });
    } catch (err) {
      await react(ctx, '❌');
      console.error('[TOURL]', err?.message ?? err);
      return ctx.reply(`❌ Gagal upload: ${err?.message ?? err}`);
    }
  },
};
