import { mentionOf, sendText } from '../../lib/myfunct.js';

export default {
  name: 'listadmin',
  aliases: ['adminlist', 'admins', 'daftaradmin'],
  category: 'Group',
  description: 'Daftar admin grup',
  groupOnly: true,
  run: async (ctx) => {
    const semua = ctx.participants ?? [];
    const superadmin = semua.filter((p) => p.isSuperAdmin);
    const adminBiasa = semua.filter((p) => p.isAdmin && !p.isSuperAdmin);
    const daftar = [...superadmin, ...adminBiasa];

    if (!daftar.length) return ctx.reply('Grup ini nggak punya admin sama sekali.');

    const tulisGrup = (judul, orang) => {
      if (!orang.length) return [];
      const baris = [`${judul} (${orang.length}):`];
      for (const p of orang) {
        const nama = p.displayName || p.username;
        baris.push(`- ${mentionOf(p)}${nama ? ` (${nama})` : ''}`);
      }
      return baris;
    };

    const teks = [
      `Admin di ${ctx.groupMetadata?.subject ?? 'grup ini'}:`,
      '',
      ...tulisGrup('Superadmin', superadmin),
      ...(superadmin.length && adminBiasa.length ? [''] : []),
      ...tulisGrup('Admin', adminBiasa),
      '',
      `Total ${daftar.length} admin.`,
    ].join('\n');

    await sendText(ctx, teks, daftar.map((p) => p.jid));
  },
};
