import config from '../../settings.js';
import { buatTweet, unduhAvatar } from '../../scrape/tools/faketweet.js';
import { argsText, react } from '../../lib/myfunct.js';

export default {
  name: 'faketweet',
  aliases: ['tweet'],
  category: 'Tools',
  description: 'Buat gambar tweet palsu dari teks',
  run: async (ctx) => {
    const p = config.mainPrefix;
    const bagian = argsText(ctx).split('|').map((s) => s.trim());
    const displayName = bagian[0] || '';
    const comment = bagian.slice(2).join(' | ').trim();
    if (bagian.length < 3 || !displayName || !comment) {
      return ctx.reply(
        `Formatnya begini:\n${p}faketweet Nama Tampilan | username | isi tweetnya\n\nContoh: ${p}faketweet Zora | zora | Halo semua`,
      );
    }
    const username = bagian[1] || displayName.toLowerCase().replace(/[^a-z0-9]/g, '');

    await react(ctx, '⏳');
    try {
      let avatarBuffer = null;
      try {
        const pp = await ctx.client.profile?.getProfilePicture?.(ctx.sender, 'preview');
        if (pp?.url) avatarBuffer = await unduhAvatar(pp.url);
      } catch {}
      const gambar = await buatTweet({ displayName, username, comment, avatarBuffer });
      await ctx.reply({ type: 'image', media: gambar, mimetype: 'image/jpeg' });
      await react(ctx, '✅');
    } catch (err) {
      console.error('[FAKETWEET]', err);
      await react(ctx, '❌');
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
