import config from '../../settings.js';
import tiktok from '../../scrape/downloader/tiktok.js';
import {
  argsText,
  fetchBuffer,
  react,
  safeFileName,
  sniffImageMime,
  sniffVideoMime,
} from '../../lib/myfunct.js';

const MB = 1024 * 1024;
const UA_MOBILE =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';

function pesanError(err) {
  const dariAnak = err?.errors?.[0]?.message;
  const teks = String(dariAnak || err?.message || err?.code || err || '').trim();
  return teks || 'tidak diketahui';
}

async function unduhDenganRetry(url, opsi) {
  try {
    return await fetchBuffer(url, opsi);
  } catch (errPertama) {
    return fetchBuffer(url, opsi).catch(() => {
      throw errPertama;
    });
  }
}

async function kirimMusik(ctx, urlMusik, judul) {
  const buffer = await unduhDenganRetry(urlMusik, { maxBytes: 32 * MB, timeoutMs: 180000, headers: { 'User-Agent': UA_MOBILE } });
  await ctx.reply({
    type: 'audio',
    media: buffer,
    mimetype: 'audio/mpeg',
    fileName: safeFileName(judul || 'tiktok', 'tiktok', 'mp3'),
    ptt: false,
  });
}

export default {
  name: 'tiktok',
  aliases: ['tt', 'ttdl', 'ttaudio', 'ttmp3'],
  category: 'Downloader',
  description: 'Download video/gambar TikTok tanpa watermark + musiknya',
  run: async (ctx) => {
    const perintah = String(ctx.command || 'tiktok').toLowerCase();
    const ketikan = argsText(ctx);
    const link = (ketikan.match(/https?:\/\/\S+/i) || [ketikan])[0].replace(/[<>"']/g, '');

    if (perintah === 'ttaudio' || perintah === 'ttmp3') {
      if (!link) return ctx.reply(`❌ link musiknya mana? jalanin ${config.mainPrefix}tiktok dulu biar dapet linknya`);
      await react(ctx, '⏳');
      try {
        await kirimMusik(ctx, link);
        await react(ctx, '✅');
      } catch (err) {
        await react(ctx, '❌');
        console.error('[TikTok musik]', err);
        return ctx.reply(`❌ Gagal ngunduh musiknya: ${pesanError(err)}`);
      }
      return;
    }

    if (!link) {
      return ctx.reply(`🎬 *TikTok Downloader*\n\n> ${config.mainPrefix}tiktok <link>`);
    }
    if (!/tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(link)) {
      return ctx.reply('❌ Link TikTok tidak valid.');
    }

    await react(ctx, '⏳');

    try {
      const data = await tiktok(link);
      const fotoFoto = Array.isArray(data.images) ? data.images.filter(Boolean) : [];
      const musik = data.music?.play || (typeof data.music === 'string' ? data.music : null);

      if (!data || (!data.no_watermark && !fotoFoto.length)) {
        await react(ctx, '❌');
        return ctx.reply('❌ Gagal mengambil data TikTok.');
      }

      if (!fotoFoto.length && data.no_watermark) {
        const buffer = await unduhDenganRetry(data.no_watermark, { maxBytes: 100 * MB, timeoutMs: 300000, headers: { 'User-Agent': UA_MOBILE } });
        await ctx.reply({
          type: 'video',
          media: buffer,
          mimetype: sniffVideoMime(buffer),
          fileName: `tiktok_${Date.now()}.mp4`,
          caption: `${data.title || 'TikTok'}\nMusik: ${data.music?.title || '-'}`,
        });
        if (musik) {
          try {
            await kirimMusik(ctx, musik, data.music?.title);
          } catch (err) {
            console.error('[TikTok] Audio:', err?.message ?? err);
          }
        }
        await react(ctx, '✅');
        return;
      }

      if (data.cover) {
        try {
          const sampul = await fetchBuffer(data.cover, { timeoutMs: 60000, maxBytes: 16 * MB });
          await ctx.reply({
            type: 'image',
            media: sampul,
            mimetype: sniffImageMime(sampul),
            caption: `${data.title || 'TikTok'}\n${fotoFoto.length} gambar`,
          });
        } catch {}
      }

      for (let i = 0; i < fotoFoto.length; i++) {
        try {
          const gambar = await fetchBuffer(fotoFoto[i], { timeoutMs: 60000, maxBytes: 16 * MB });
          await ctx.reply(
            { type: 'image', media: gambar, mimetype: sniffImageMime(gambar) },
            { quote: undefined },
          );
        } catch (err) {
          console.error(`[TikTok] Gambar ${i + 1}:`, err?.message ?? err);
        }
      }

      if (musik) {
        try {
          await kirimMusik(ctx, musik, data.music?.title);
        } catch (err) {
          console.error('[TikTok] Audio:', err?.message ?? err);
        }
      }

      await react(ctx, '✅');
    } catch (err) {
      console.error('[TikTok] Error:', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${pesanError(err)}`);
    }
  },
};
