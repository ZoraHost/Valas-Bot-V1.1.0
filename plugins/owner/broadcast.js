import {
  argsText,
  downloadMedia,
  getQuoted,
  react,
  sleep,
  sniffImageMime,
} from '../../lib/myfunct.js';

export default {
  name: 'broadcast',
  aliases: ['bc'],
  category: 'Owner',
  description: 'Broadcast teks/media ke semua grup bot',
  ownerOnly: true,
  run: async (ctx) => {
    const p = ctx.prefix || '.';
    const teks = argsText(ctx);
    const kutipan = getQuoted(ctx);
    const mediaDikutip = kutipan.quotedMessage && /image|video|audio/.test(kutipan.type);

    let kiriman;
    let jenisLabel = 'TEKS';

    if (mediaDikutip) {
      try {
        const media = await downloadMedia(ctx);
        if (!media?.buffer?.length) throw new Error('media yang di-reply itu kosong');
        jenisLabel = media.type.replace(/Message$/, '').toUpperCase();
        if (media.type === 'imageMessage') {
          kiriman = {
            type: 'image',
            media: media.buffer,
            mimetype: media.mime || sniffImageMime(media.buffer),
            ...(teks ? { caption: teks } : {}),
          };
        } else if (media.type === 'videoMessage') {
          kiriman = {
            type: 'video',
            media: media.buffer,
            mimetype: media.mime || 'video/mp4',
            ...(teks ? { caption: teks } : {}),
          };
        } else {
          kiriman = {
            type: 'audio',
            media: media.buffer,
            mimetype: media.mime || 'audio/mpeg',
            ptt: false,
          };
        }
      } catch (err) {
        return ctx.reply(`❌ Gagal download media: ${err?.message ?? err}`);
      }
    } else if (teks) {
      kiriman = teks;
    } else {
      return ctx.reply(
        '📢 *BROADCAST*\n\n' +
          '*Cara pakai:*\n' +
          `• ${p}bc <teks> — broadcast teks\n` +
          `• ${p}bc (reply gambar/video/audio) <caption> — broadcast media\n\n` +
          '*Contoh:*\n' +
          `• ${p}bc Info: bot maintenance jam 12 malam\n` +
          `• Reply gambar → ${p}bc Promo spesial hari ini`,
      );
    }

    await ctx.progress.update('⏳ Mengambil daftar grup...');
    let daftarGrup;
    try {
      daftarGrup = await ctx.client.group.queryAllGroups();
    } catch (err) {
      const teksGagal = `❌ Gagal ambil grup: ${err?.message ?? err}`;
      if (!(await ctx.progress.update(teksGagal))) return ctx.reply(teksGagal);
      return;
    }

    const grupTujuan = (daftarGrup || []).filter((g) => g?.jid?.endsWith('@g.us'));
    if (!grupTujuan.length) return ctx.reply('❌ Bot tidak ada di grup manapun.');

    await react(ctx, '📢');
    await ctx.progress.update(
      `📢 *Broadcast ${jenisLabel} dimulai*\n\nTarget: ${grupTujuan.length} grup\nProgress: 0/${grupTujuan.length}`,
    );

    let sukses = 0;
    let gagal = 0;
    const grupGagal = [];
    for (let i = 0; i < grupTujuan.length; i++) {
      const grup = grupTujuan[i];
      try {
        await ctx.client.message.send(grup.jid, kiriman);
        sukses += 1;
      } catch (err) {
        gagal += 1;
        grupGagal.push(grup.subject || grup.jid);
        console.error(`[BC] Gagal ${grup.subject || grup.jid}:`, err?.message ?? err);
      }

      if ((i + 1) % 5 === 0 || i === grupTujuan.length - 1) {
        await ctx.progress.update(
          `*Broadcast*\n\nJenis: ${jenisLabel}\nTujuan: ${grupTujuan.length} grup\nTerkirim: ${i + 1}/${grupTujuan.length}\nBerhasil: ${sukses}\nGagal: ${gagal}`,
        );
      }
      if (i < grupTujuan.length - 1) await sleep(1200);
    }

    let laporan =
      `*Broadcast ${jenisLabel} selesai*\n\n` +
      `Total: ${grupTujuan.length} grup\n` +
      `Berhasil: ${sukses}\n` +
      `Gagal: ${gagal}\n`;
    if (grupGagal.length) {
      laporan += `\n*Gagal di:*\n${grupGagal.slice(0, 10).map((n) => `• ${n}`).join('\n')}`;
      if (grupGagal.length > 10) laporan += `\n... dan ${grupGagal.length - 10} lainnya`;
    }

    await react(ctx, '✅');
    if (!(await ctx.progress.update(laporan))) return ctx.reply(laporan);
  },
};
