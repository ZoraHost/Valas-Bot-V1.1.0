import axios from 'axios';
import config from '../../settings.js';
import { videy } from '../../scrape/downloader/videy.js';
import {
  argsText,
  createCache,
  fetchBuffer,
  formatMB,
  newCacheId,
  pickVideoThumbnail,
  react,
  safeFileName,
  sendButtons,
  sniffImageMime,
} from '../../lib/myfunct.js';

const MB = 1024 * 1024;
const cacheVideo = createCache(10 * 60 * 1000);

function cariBox(buf, tipe) {
  for (let offset = 0; offset + 8 <= buf.length; offset++) {
    if (buf.toString('ascii', offset + 4, offset + 8) === tipe) {
      const ukuran = buf.readUInt32BE(offset);
      if (ukuran >= 8) return { offset, ukuran };
    }
  }
  return null;
}

async function ambilFrameVideo(url) {
  try {
    const KEPALA = 4 * 1024 * 1024;
    const EKOR = 2 * 1024 * 1024;
    const resKepala = await axios.get(url, {
      headers: { Range: `bytes=0-${KEPALA - 1}` },
      responseType: 'arraybuffer',
      timeout: 60000,
      validateStatus: () => true,
    });
    if (resKepala.status !== 200 && resKepala.status !== 206) return null;
    const kepala = Buffer.from(resKepala.data);
    if (resKepala.status === 200) {
      return pickVideoThumbnail(kepala);
    }
    const total = Number(
      (resKepala.headers['content-range'] || '').split('/')[1] ||
        resKepala.headers['content-length'] ||
        0,
    );
    if (!total) return null;
    const resEkor = await axios.get(url, {
      headers: { Range: `bytes=${total - EKOR}-${total - 1}` },
      responseType: 'arraybuffer',
      timeout: 60000,
      validateStatus: () => true,
    });
    if (resEkor.status !== 206) return null;
    const ekor = Buffer.from(resEkor.data);

    const ftyp = cariBox(kepala, 'ftyp');
    const mdatKepala = cariBox(kepala, 'mdat');
    const moovEkor = cariBox(ekor, 'moov');
    if (!ftyp || !mdatKepala || !moovEkor) return null;

    const isiMdatKepala = kepala.subarray(mdatKepala.offset + 8);
    const isiMdatEkor = ekor.subarray(0, moovEkor.offset);
    const headerMdat = Buffer.alloc(8);
    headerMdat.writeUInt32BE(8 + isiMdatKepala.length + isiMdatEkor.length, 0);
    headerMdat.write('mdat', 4);
    const gabungan = Buffer.concat([
      kepala.subarray(ftyp.offset, ftyp.offset + ftyp.ukuran),
      headerMdat,
      isiMdatKepala,
      isiMdatEkor,
      ekor.subarray(moovEkor.offset, moovEkor.offset + moovEkor.ukuran),
    ]);

    return pickVideoThumbnail(gabungan);
  } catch {
    return null;
  }
}

function ambilDariCache(ctx) {
  const id = argsText(ctx).split(/\s+/)[0];
  if (!id) return { error: '❌ Sesi tidak valid.' };
  const data = cacheVideo.get(id);
  if (!data) return { error: '❌ Sesi kadaluarsa.' };
  return { data };
}

async function jalankanAksi(ctx, aksi) {
  const { data, error } = ambilDariCache(ctx);
  if (error) return ctx.reply(error);

  await react(ctx, '⏳');
  try {
    if (aksi === 'video') {
      const buffer = await fetchBuffer(data.videoUrl, { maxBytes: 64 * MB });
      const sampulVideo = await pickVideoThumbnail(buffer).catch(() => null);
      await ctx.reply({
        type: 'video',
        media: buffer,
        mimetype: 'video/mp4',
        fileName: 'videy.mp4',
        caption: `*${data.title}*\n\n${data.originalUrl}`,
        ...(sampulVideo ? { jpegThumbnail: sampulVideo } : {}),
      });
    } else if (aksi === 'file') {
      const buffer = await fetchBuffer(data.videoUrl, { maxBytes: 200 * MB });
      await ctx.reply({
        type: 'document',
        media: buffer,
        mimetype: 'video/mp4',
        fileName: safeFileName(data.title, 'videy', 'mp4'),
        caption: `*${data.title}*\n\nUkuran: ${formatMB(buffer.length)} MB\n${data.originalUrl}`,
      });
    } else {
      await ctx.reply(
        `*Tautan Video*\n\nUnduh: ${data.videoUrl}\n\nAsal: ${data.originalUrl}\n\n_Klik tautannya buat membuka atau menyalin_`,
      );
    }
    await react(ctx, '✅');
  } catch (err) {
    if (aksi === 'video' && /terlalu besar/i.test(String(err?.message ?? err))) {
      await react(ctx, '⚠️');
      return ctx.reply('Video ini lebih dari 64 MB. Pakai tombol Kirim sebagai File.');
    }
    await react(ctx, '❌');
    console.error('[Videy aksi]', err);
    return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
  }
}

export default {
  name: 'videy',
  aliases: ['videydl', 'videyvideo', 'videyfile', 'videylink', 'videyopen'],
  category: 'Downloader',
  description: 'Download video Videy + pilihan Video/File/Link via tombol',
  run: async (ctx) => {
    const perintah = String(ctx.command || 'videy').toLowerCase();
    if (perintah === 'videyvideo') return jalankanAksi(ctx, 'video');
    if (perintah === 'videyfile') return jalankanAksi(ctx, 'file');
    if (perintah === 'videylink' || perintah === 'videyopen') return jalankanAksi(ctx, 'link');

    const link = argsText(ctx).trim();
    if (!link) {
      return ctx.reply(
        `*VIDEY DOWNLOADER*\n\n` +
          `Unduh video dari Videy.co.\n\n` +
          `*Cara pakai:*\n` +
          `${config.mainPrefix}videy <link>\n\n` +
          `*Contoh:*\n` +
          `${config.mainPrefix}videy https://videy.co/v?id=xxxxx\n\n` +
          `*Format yang didukung:*\n` +
          `• https://videy.co/v?id=xxx\n` +
          `• https://videy.co/xxx`,
      );
    }
    if (!/videy\.co/i.test(link)) {
      return ctx.reply('❌ Link Videy tidak valid.\n\n> Contoh: https://videy.co/v?id=xxxxx');
    }

    await react(ctx, '⏳');
    await ctx.progress.update('Sedang mengambil info dari Videy...');

    try {
      const data = await videy(link);
      if (!data.status) throw new Error(data.message || 'info videonya nggak keluar');

      const idCache = newCacheId('vdy');
      cacheVideo.set(idCache, data);

      const captionPilihan =
        `*${data.title}*\n\n` +
        (data.description ? `${data.description.slice(0, 200)}\n\n` : '') +
        `${data.originalUrl}\n\n` +
        `Pilih aksinya di bawah.`;

      let bufThumb = null;
      try {
        if (data.thumbnail) {
          bufThumb = await fetchBuffer(data.thumbnail, { timeoutMs: 20000, maxBytes: 16 * MB });
        } else if (data.videoUrl) {
          bufThumb = await ambilFrameVideo(data.videoUrl);
        }
      } catch (errThumb) {
        console.error('[Videy thumbnail]', errThumb?.message ?? errThumb);
      }

      if (bufThumb?.length) {
        await ctx.reply({
          type: 'image',
          media: bufThumb,
          mimetype: sniffImageMime(bufThumb),
          caption: captionPilihan,
        });
      }

      await react(ctx, '✅');
      await sendButtons(ctx, {
        title: 'VIDEY',
        body: bufThumb?.length ? 'Pilih aksinya di bawah.' : captionPilihan,
        footer: `${config.botName} Videy`,
        buttons: [
          { label: 'Download Video', id: `videyvideo ${idCache}` },
          { label: 'Kirim sebagai File', id: `videyfile ${idCache}` },
          { label: 'Link', id: `videylink ${idCache}` },
        ],
      });
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Videy]', err);
      const teks = `❌ Gagal: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
