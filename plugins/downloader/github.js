import config from '../../settings.js';
import { ghDownload } from '../../scrape/downloader/github.js';
import { argsText, react } from '../../lib/myfunct.js';

export default {
  name: 'github',
  aliases: ['git', 'gh', 'gitclone', 'ghdl', 'githubdl'],
  category: 'Downloader',
  description: 'Download repo/file GitHub sebagai ZIP/file (dikirim ke DM)',
  run: async (ctx) => {
    const link = argsText(ctx).trim();
    if (!link) {
      const p = config.mainPrefix;
      return ctx.reply(
        `🐙 *GITHUB DOWNLOADER*\n\n` +
          `> Download repo / file dari GitHub\n` +
          `> Hasil dikirim ke DM kamu\n\n` +
          `*Cara pakai:*\n` +
          `> ${p}github <link>\n\n` +
          `*Contoh:*\n` +
          `> ${p}github https://github.com/user/repo\n` +
          `> ${p}github https://github.com/user/repo/tree/main\n` +
          `> ${p}github https://github.com/user/repo/blob/main/file.js`,
      );
    }
    if (!/github\.com/i.test(link)) {
      return ctx.reply('❌ Link GitHub tidak valid.');
    }

    await react(ctx, '⏳');
    await ctx.progress.update('⏳ *Sedang download dari GitHub...*\n\n_File akan dikirim ke DM kamu._');

    try {
      const hasil = await ghDownload(link);
      if (!hasil.status) throw new Error(hasil.message || 'download dari GitHub gagal');

      const info = hasil.info;
      const repo = hasil.type === 'repo';
      const keterangan = repo
        ? `🐙 *${info.fullName}*\n\n` +
          `📝 ${info.description}\n\n` +
          `┃ ⭐ Stars    : ${info.stars}\n` +
          `┃ 🍴 Forks    : ${info.forks}\n` +
          `┃ 💻 Language : ${info.language}\n` +
          `┃ 📦 Size     : ${hasil.size} MB\n` +
          `┃ 🌿 Branch   : ${info.branch}\n\n` +
          `🔗 ${info.htmlUrl}\n` +
          `📋 Clone : \`${info.cloneUrl}\`\n\n` +
          `_Downloaded by ${config.botName}_`
        : `📄 *${hasil.fileName}*\n\n` +
          `🐙 ${info.fullName}\n` +
          `📊 Size : ${hasil.size} KB\n` +
          `🌿 Branch : ${info.branch}\n` +
          `🔗 ${info.htmlUrl}\n\n` +
          `_Downloaded by ${config.botName}_`;

      const dokumen = {
        type: 'document',
        media: hasil.buffer,
        mimetype: repo ? 'application/zip' : 'application/octet-stream',
        fileName: hasil.fileName,
        caption: keterangan,
      };

      let masukDm = false;
      try {
        await ctx.client.message.send(ctx.sender, dokumen);
        masukDm = true;
      } catch (errDm) {
        console.error('[GitHub DM]', errDm?.message ?? errDm);
      }

      await react(ctx, '✅');
      await ctx.progress.update(
        masukDm
          ? repo
            ? `*Repo terkirim*\n\n${info.fullName}\nUkuran: ${hasil.size} MB\nBranch: ${info.branch}`
            : `*File terkirim*\n\n${hasil.fileName}\nUkuran: ${hasil.size} KB`
          : 'DM tidak bisa dibuka, jadi file dikirim langsung di sini.',
      );

      if (!masukDm) await ctx.reply(dokumen);
    } catch (err) {
      await react(ctx, '❌');
      console.error('[GitHub]', err);
      const teks = `❌ Gagal: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teks))) return ctx.reply(teks);
    }
  },
};
