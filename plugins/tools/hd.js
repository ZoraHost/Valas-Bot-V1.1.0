import { proto } from 'zapo-js';
import config from '../../settings.js';
import { tajamkanGambar } from '../../scrape/tools/remini.js';
import { downloadMedia, react } from '../../lib/myfunct.js';

async function gambarTerakhirDiStore(ctx) {
  try {
    const store = ctx.client?.stores?.messages;
    if (typeof store?.listByThread !== 'function') return null;
    const daftar = await store.listByThread(ctx.chat, 25);
    for (const record of daftar || []) {
      if (record.timestampMs && Date.now() - record.timestampMs > 10 * 60 * 1000) continue;
      if (!record.messageBytes?.length) continue;
      let decoded;
      try {
        decoded = proto.Message.decode(record.messageBytes);
      } catch {
        continue;
      }
      let current = decoded;
      for (let i = 0; i < 5 && current; i++) {
        const kunci = Object.keys(current).find((k) => current[k] && typeof current[k] === 'object');
        if (kunci === 'ephemeralMessage' && current[kunci]?.message) {
          current = current[kunci].message;
          continue;
        }
        break;
      }
      if (current?.imageMessage) {
        try {
          const buf = Buffer.from(await ctx.client.message.downloadBytes(current));
          if (buf.length) return buf;
        } catch {}
      }
    }
  } catch {}
  return null;
}

export default {
  name: 'hd',
  aliases: ['remini', 'enhance', 'upscale'],
  category: 'Tools',
  description: 'Tajamkan gambar yang blur',
  run: async (ctx) => {
    const media = await downloadMedia(ctx).catch(() => null);
    let buffer = media?.type === 'imageMessage' ? media.buffer : null;
    if (!buffer?.length) {
      buffer = await gambarTerakhirDiStore(ctx);
    }
    if (!buffer?.length) {
      return ctx.reply(`Balas fotonya dulu, atau kirim dengan caption ${config.mainPrefix}hd. Ketik ${config.mainPrefix}hd sesudah mengirim foto di chat ini juga bisa.`);
    }
    await react(ctx, '⏳');
    await ctx.progress.update('Sedang menajamkan gambar...');
    try {
      const hasil = await tajamkanGambar(buffer);
      await ctx.reply({ type: 'image', media: hasil, mimetype: 'image/jpeg' });
      await ctx.progress.update('Sudah ditajamkan, ini hasilnya.');
      await react(ctx, '✅');
    } catch (err) {
      console.error('[HD]', err);
      await react(ctx, '❌');
      const teks = `❌ Gagal: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
