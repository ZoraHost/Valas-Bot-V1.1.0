import axios from 'axios';
import config from '../../settings.js';
import { makeSticker } from '../../lib/sticker.js';
import { argsText, react, safeFileName } from '../../lib/myfunct.js';

const MAKS_BYTE = 64 * 1024 * 1024;
const BATAS_TEKS_BALASAN = 4000;

function namaFileDariUrl(url, cadangan) {
  try {
    const nama = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
    return nama ? safeFileName(nama, cadangan) : cadangan;
  } catch {
    return cadangan;
  }
}

export default {
  name: 'get',
  aliases: [],
  category: 'Owner',
  description: 'Ambil & kirim isi URL sesuai jenisnya (owner/premium)',
  run: async (ctx) => {
    if (!ctx.isOwner && !ctx.isPremium) {
      return ctx.reply('❌ Fitur ini buat owner/premium. Premiumnya bisa dicek lewat .owner');
    }

    const url = argsText(ctx).trim();
    if (!url) return ctx.reply(`Awali URL dengan http:// atau https://`);
    if (!/^https?:\/\//i.test(url)) return ctx.reply('URL harus pakai http:// atau https://');

    await react(ctx, '⏳');

    try {
      const res = await axios.get(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          Referer: 'https://www.google.com/',
        },
        responseType: 'arraybuffer',
        timeout: 60000,
        maxContentLength: MAKS_BYTE,
        maxBodyLength: MAKS_BYTE,
      });

      const buffer = Buffer.from(res.data);
      const tipeKonten = String(res.headers['content-type'] || '').toLowerCase();
      const selesai = () => react(ctx, '✅');

      if (/json/i.test(tipeKonten)) {
        let teks = buffer.toString('utf8');
        try {
          teks = JSON.stringify(JSON.parse(teks), null, 2);
        } catch {}
        if (teks.length > BATAS_TEKS_BALASAN) {
          await ctx.reply({
            type: 'document',
            media: Buffer.from(teks, 'utf8'),
            mimetype: 'application/json',
            fileName: `result_${Date.now()}.json`,
            caption: 'JSON Result',
          });
        } else {
          await ctx.reply(teks);
        }
        return selesai();
      }

      if (/text\/|html|xml|javascript/i.test(tipeKonten)) {
        const teks = buffer.toString('utf8');
        if (teks.length > BATAS_TEKS_BALASAN) {
          await ctx.reply({
            type: 'document',
            media: buffer,
            mimetype: 'text/plain',
            fileName: `result_${Date.now()}.txt`,
            caption: 'Text Result',
          });
        } else {
          await ctx.reply(teks);
        }
        return selesai();
      }

      if (tipeKonten.includes('image/webp')) {
        const stiker = await makeSticker(buffer, 'image/webp', {
          packname: config.botName,
          author: config.botName,
        });
        await ctx.reply({ type: 'sticker', media: stiker });
        return selesai();
      }

      if (/^image\//i.test(tipeKonten)) {
        await ctx.reply({ type: 'image', media: buffer, mimetype: tipeKonten.split(';')[0] });
        return selesai();
      }

      if (/^video\//i.test(tipeKonten)) {
        await ctx.reply({
          type: 'video',
          media: buffer,
          mimetype: tipeKonten.split(';')[0] || 'video/mp4',
        });
        return selesai();
      }

      if (/^audio\//i.test(tipeKonten) || /\.mp3(\?|$)/i.test(url)) {
        await ctx.reply({ type: 'audio', media: buffer, mimetype: 'audio/mpeg', ptt: false });
        return selesai();
      }

      const isZip = /application\/zip|x-zip-compressed/i.test(tipeKonten);
      await ctx.reply({
        type: 'document',
        media: buffer,
        mimetype: isZip ? 'application/zip' : tipeKonten.split(';')[0].trim() || 'application/octet-stream',
        fileName: namaFileDariUrl(url, isZip ? `file_${Date.now()}.zip` : `file_${Date.now()}`),
        caption: isZip ? 'ZIP File' : /pdf/i.test(tipeKonten) ? 'PDF File' : `MIME: ${tipeKonten || 'unknown'}`,
      });
      return selesai();
    } catch (err) {
      await react(ctx, '❌');
      console.error('[GET]', err);
      return ctx.reply(`Error: ${err?.message ?? err}`);
    }
  },
};
