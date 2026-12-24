import axios from 'axios';
import config from '../../settings.js';
import { argsText, formatMB, react, safeFileName } from '../../lib/myfunct.js';

const MAKS_BYTE = 200 * 1024 * 1024;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function namaFileDariRespons(urlFinal, headers) {
  const disposition = headers['content-disposition'] || '';
  const cocok = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)/i);
  if (cocok) {
    try {
      return decodeURIComponent(cocok[1].trim());
    } catch {}
  }
  const dariUrl = String(urlFinal).split('?')[0].split('/').pop() || '';
  if (dariUrl.includes('.')) {
    try {
      return decodeURIComponent(dariUrl);
    } catch {}
  }
  return `file_${Date.now()}`;
}

async function mintaStream(url) {
  return axios.get(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    responseType: 'stream',
    maxRedirects: 10,
    timeout: 60000,
    validateStatus: () => true,
  });
}

function urlFinalDariRespons(res, urlAwal) {
  return (
    res.request?.res?.responseUrl ||
    res.request?._redirectable?._currentUrl ||
    res.config?.url ||
    urlAwal
  );
}

async function unduhStream(stream) {
  const potongan = [];
  let total = 0;
  for await (const potong of stream) {
    total += potong.length;
    if (total > MAKS_BYTE) {
      stream.destroy(new Error('file kegedean pas lagi diunduh'));
      throw new Error(`File terlalu besar (${formatMB(total)} MB). Max 200 MB.`);
    }
    potongan.push(potong);
  }
  return Buffer.concat(potongan);
}

export default {
  name: 'skiplink',
  aliases: ['bypass', 'unshort', 'expand'],
  category: 'Tools',
  description: 'Lewati shortlink lalu kirim filenya ke DM (maks 200 MB)',
  run: async (ctx) => {
    const p = config.mainPrefix;
    let url = argsText(ctx).trim();

    if (!url) {
      return ctx.reply(
        `*SKIP LINK + DOWNLOAD FILE*\n\n` +
          `Lewati shortlink, lalu file hasil unduhannya dikirim ke DM.\n\n` +
          `*Cara pakai:*\n` +
          `${p}skiplink <url>\n\n` +
          `*Contoh:*\n` +
          `${p}skiplink https://bit.ly/xxxxx\n` +
          `${p}skiplink https://adf.ly/xxxxx`,
      );
    }
    if (!/^https?:\/\//i.test(url)) {
      if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(url)) url = `https://${url}`;
      else return ctx.reply('❌ URL tidak valid.');
    }

    await react(ctx, '🔍');
    await ctx.progress.update('🔍 *Sedang skip link...*');

    let streamRes;
    try {
      streamRes = await mintaStream(url);
    } catch (err) {
      await react(ctx, '❌');
      console.error('[SKIPLINK]', err);
      const teks = `❌ Gagal: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
      return;
    }

    const urlFinal = urlFinalDariRespons(streamRes, url);
    const tipeKonten = String(streamRes.headers['content-type'] || '').toLowerCase();
    const panjangKonten = Number(streamRes.headers['content-length'] || 0);
    const berubah = urlFinal !== url;

    await ctx.progress.update(
      `*HASIL SKIP LINK*\n\n` +
        `Asli:\n${url}\n\n` +
        `Akhir:\n${urlFinal}\n\n` +
        `Status: ${streamRes.status}` +
        (berubah ? `\n\n_Berhasil di-skip_` : `\n\n_Bukan shortlink, jadi tidak berubah_`),
    );

    const gagalDiTengah = async (reaksi, teks) => {
      try {
        streamRes.data.destroy();
      } catch {}
      await react(ctx, reaksi);
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    };

    if (streamRes.status !== 200) {
      return gagalDiTengah('❌', `❌ Gagal download file (status ${streamRes.status}).`);
    }
    if (panjangKonten > MAKS_BYTE) {
      return gagalDiTengah('⚠️', `File terlalu besar (${formatMB(panjangKonten)} MB). Maksimal 200 MB.`);
    }
    if (/text\/html/i.test(tipeKonten) && !streamRes.headers['content-disposition']) {
      return gagalDiTengah(
        '⚠️',
        `Link akhirnya halaman HTML, bukan file.\n\n${urlFinal}\n\n_Buka di browser buat lanjut download._`,
      );
    }

    await ctx.progress.update('Mengunduh file...');

    let buffer;
    try {
      buffer = await unduhStream(streamRes.data);
    } catch (err) {
      const pesan = String(err?.message ?? err);
      await react(ctx, '❌');
      console.error('[SKIPLINK]', err);
      const teks = /terlalu besar/i.test(pesan) ? pesan : `❌ Gagal: ${pesan}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
      return;
    }

    const namaFile = safeFileName(namaFileDariRespons(urlFinal, streamRes.headers), `file_${Date.now()}`);
    const ukuranMB = formatMB(buffer.length);
    const dokumen = {
      type: 'document',
      media: buffer,
      mimetype: tipeKonten.split(';')[0].trim() || 'application/octet-stream',
      fileName: namaFile,
      caption:
        `*File dari Skip Link*\n\n` +
        `Nama: ${namaFile}\n` +
        `Ukuran: ${ukuranMB} MB\n` +
        `Sumber: ${urlFinal}\n\n` +
        `via ${config.botName}`,
    };

    let masukDm = false;
    try {
      await ctx.client.message.send(ctx.sender, dokumen);
      masukDm = true;
    } catch (errDm) {
      console.error('[SKIPLINK DM]', errDm?.message ?? errDm);
    }

    await react(ctx, '✅');
    if (masukDm) {
      await ctx.progress.update(
        `*File sudah terkirim ke DM*\n\n${namaFile}\n${ukuranMB} MB`,
      );
    } else {
      await ctx.progress.update('DM tidak bisa dibuka, jadi file dikirim langsung di sini.');
      await ctx.reply(dokumen);
    }
  },
};
