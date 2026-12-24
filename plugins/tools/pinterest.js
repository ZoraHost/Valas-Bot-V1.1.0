import crypto from 'node:crypto';
import config from '../../settings.js';
import { searchImages, fetchImage } from '../../scrape/tools/pinterest.js';
import { argsText, createCache, react, sendCarousel, sendMediaAlbum, sniffImageMime } from '../../lib/myfunct.js';

const picks = createCache(30 * 60 * 1000);
const lastUse = new Map();

const clipText = (s, n) => String(s || '').slice(0, n);

function cooldown(key, sec) {
  const now = Date.now();
  const left = sec * 1000 - (now - (lastUse.get(key) || 0));
  if (left > 0) return Math.ceil(left / 1000);
  lastUse.set(key, now);
  if (lastUse.size > 500) for (const [k, t] of lastUse) if (now - t > 120000) lastUse.delete(k);
  return 0;
}
const release = (key) => lastUse.delete(key);

export default {
  name: 'pinterest',
  aliases: ['pin', 'gambar', 'img'],
  category: 'Tools',
  description: 'Cari gambar (Pinterest, cadangan Bing)',
  run: async (ctx) => {
    const prefix = ctx.prefix || config.mainPrefix;
    const input = argsText(ctx).trim();
    if (!input) {
      return ctx.reply(`*${prefix}pinterest* <kata kunci>\n\nContoh:\n${prefix}pinterest wallpaper anime`);
    }

    const send = input.match(/^kirim\s+([a-f0-9]{6})\s+(\d{1,2})$/i);
    if (send) {
      const entry = picks.get(send[1].toLowerCase());
      const url = entry ? entry[parseInt(send[2], 10) - 1] : null;
      if (!url) {
        return ctx.reply(`Hasilnya sudah kedaluwarsa. Cari lagi dengan *${prefix}pinterest <kata kunci>*.`);
      }
      await react(ctx, '⏳');
      try {
        const { buffer, mime } = await fetchImage(url);
        await ctx.reply({ type: 'image', media: buffer, mimetype: mime || sniffImageMime(buffer) });
        await react(ctx, '✅');
      } catch (err) {
        console.error('[PIN kirim]', err?.message ?? err);
        await react(ctx, '❌');
        return ctx.reply(`❌ Gambar tidak bisa dikirim: ${clipText(err?.message ?? err, 120)}`);
      }
      return;
    }

    const q = clipText(input, 100);
    const key = `${ctx.chat}:${ctx.sender}:pinterest`;
    const left = cooldown(key, 5);
    if (left) return ctx.reply(`Tunggu ${left} detik sebelum mencari lagi.`);

    await react(ctx, '⏳');
    let found;
    try {
      found = await searchImages(q, 8);
    } catch (err) {
      release(key);
      console.error('[PIN]', err?.message ?? err);
      await react(ctx, '❌');
      return ctx.reply('❌ Pencarian gambar gagal. Coba lagi sebentar.');
    }
    const pins = found.results;
    if (!pins.length) {
      release(key);
      await react(ctx, '❌');
      return ctx.reply(`Tidak ada gambar untuk "${q}".`);
    }
    const label = found.provider === 'pinterest' ? 'Pinterest' : 'Bing Images';
    const id = crypto.randomBytes(3).toString('hex');
    picks.set(id, pins.map((p) => p.image));

    if (pins.length >= 2) {
      const carouselTerkirim = await sendCarousel(ctx, {
        body: `Hasil pencarian gambar untuk *${q}* (${label})`,
        footer: 'Geser untuk melihat lainnya',
        cards: pins.map((p, i) => ({
          title: `Gambar ${i + 1}`,
          body: clipText(p.author ? `${p.title}\n${p.author}` : p.title, 300),
          footer: label,
          imageUrl: p.thumb,
          buttons: [
            { type: 'url', label: found.provider === 'pinterest' ? 'Buka Pinterest' : 'Buka sumber', value: p.source },
            { type: 'reply', label: 'Kirim gambar', value: `${prefix}pinterest kirim ${id} ${i + 1}` },
          ],
        })),
      });
      if (carouselTerkirim) {
        await react(ctx, '✅');
        return;
      }
      console.error('[PIN] carousel gagal, kirim album biasa');
    }

    let albumOk = false;
    try {
      const hasilAlbum = await sendMediaAlbum(
        ctx,
        pins.map((p) => ({ url: p.thumb, type: 'image' })),
        { logTag: '[PIN album]' },
      );
      albumOk = hasilAlbum.sent > 0;
    } catch (err) {
      console.error('[PIN album]', err?.message ?? err);
    }

    let sentCount = 0;
    if (!albumOk) {
      for (const p of pins) {
        if (sentCount >= 3) break;
        try {
          const { buffer, mime } = await fetchImage(p.image);
          await ctx.reply({ type: 'image', media: buffer, mimetype: mime || sniffImageMime(buffer), caption: clipText(p.title, 200) });
          sentCount++;
        } catch {}
      }
    }
    if (!albumOk && !sentCount) {
      release(key);
      await react(ctx, '❌');
      return ctx.reply('❌ Gambar ditemukan tapi tidak bisa dikirim. Coba kata kunci lain.');
    }

    const lines = pins.map((p, i) => {
      const judul = clipText(p.title || `Gambar ${i + 1}`, 80);
      return `${i + 1}. *${judul}*${p.author ? `\n   oleh ${p.author}` : ''}\n   ${p.source}\n   ${prefix}pin kirim ${id} ${i + 1}`;
    });
    await ctx.reply(
      `Hasil pencarian gambar untuk *${q}* (${label})\n\n${lines.join('\n\n')}\n\nKetik *${prefix}pin kirim ${id} <nomor>* buat gambar ukuran penuh.`,
    );
    await react(ctx, '✅');
  },
};
