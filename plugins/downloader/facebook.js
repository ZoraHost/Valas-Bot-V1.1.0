import config from '../../settings.js';
import { fbDownload } from '../../scrape/downloader/facebook.js';
import { argsText, fetchBuffer, formatMB, react } from '../../lib/myfunct.js';

export default {
  name: 'facebook',
  aliases: ['fb', 'fbdl', 'facebookdl'],
  category: 'Downloader',
  description: 'Download video Facebook dari link',
  run: async (ctx) => {
    const link = argsText(ctx).trim();

    if (!link) {
      return ctx.reply(
        `📘 *FACEBOOK DOWNLOADER*\n\n` +
          `> Download video Facebook\n\n` +
          `*Cara pakai:*\n` +
          `> ${config.mainPrefix}fb <link>\n\n` +
          `*Support:*\n` +
          `• facebook.com/watch?v=xxx\n` +
          `• fb.watch/xxx`,
      );
    }
    if (!/facebook\.com|fb\.watch|fb\.me/i.test(link)) {
      return ctx.reply('❌ Link Facebook tidak valid.');
    }

    await react(ctx, '⏳');
    await ctx.progress.update('⏳ *Sedang download dari Facebook...*');

    try {
      const data = await fbDownload(link);
      if (!data.status) throw new Error(data.message || 'videonya nggak ketemu');
      const video = data.results?.[0];
      if (!video?.url) throw new Error('nggak ada video di link itu');

      const buffer = await fetchBuffer(video.url, { maxBytes: 64 * 1024 * 1024 });
      await ctx.reply({
        type: 'video',
        media: buffer,
        mimetype: 'video/mp4',
        fileName: 'facebook.mp4',
        caption: `*Facebook Video*\n\nKualitas: ${video.quality}\nUkuran: ${formatMB(buffer.length)} MB`,
      });
      await react(ctx, '✅');
    } catch (err) {
      const pesan = String(err?.message ?? err);
      if (/terlalu besar/i.test(pesan)) {
        await react(ctx, '⚠️');
        const ukuran = (pesan.match(/\(([\d.]+) MB\)/) || [])[1] || '?';
        const teks = `⚠️ Video terlalu besar (${ukuran} MB). Max 64 MB.`;
        if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
        return;
      }
      await react(ctx, '❌');
      console.error('[FB] Error:', err);
      const teks = `❌ Gagal: ${pesan}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
