import config from '../../settings.js';
import { addOwner, listOwners, removeOwner } from '../../lib/state.js';
import { argsText, digits, normalizeNumberId, resolveTargetJids, sendText } from '../../lib/myfunct.js';

function nomorDariCtx(ctx) {
  const dariTeks = normalizeNumberId(argsText(ctx));
  if (dariTeks.length >= 9) return dariTeks;
  const jid = resolveTargetJids(ctx)[0];
  return jid ? normalizeNumberId(jid) : '';
}

function ownerDariSettings() {
  return (config.staff ?? [])
    .filter((m) => m.role === 'owner')
    .map((m) => digits(m.number))
    .filter(Boolean);
}

export default {
  name: 'addowner',
  aliases: ['addown', 'delowner', 'delown', 'listowner', 'owners'],
  category: 'Owner',
  description: 'Kelola owner bot: addowner/delowner/listowner <nomor>',
  ownerOnly: true,
  run: async (ctx) => {
    const p = ctx.prefix || config.mainPrefix;
    const perintah = String(ctx.command || 'addowner').toLowerCase();

    if (perintah === 'listowner' || perintah === 'owners') {
      const dariDb = listOwners();
      const dariSettings = (config.staff ?? []).filter((m) => m.role === 'owner');
      const baris = [
        `Owner bot — dari database (${dariDb.length}), dari settings.js (${dariSettings.length}):`,
        '',
        'Database:',
        ...(dariDb.length ? dariDb.map((n) => `- @${n}`) : ['  (kosong)']),
        '',
        'settings.js:',
        ...(dariSettings.length
          ? dariSettings.map((m) => `- ${m.label ?? 'Owner'}: ${digits(m.number)}`)
          : ['  (kosong)']),
      ];
      return sendText(ctx, baris.join('\n'), dariDb.map((n) => `${n}@s.whatsapp.net`));
    }

    const nomor = nomorDariCtx(ctx);
    const mauHapus = perintah === 'delowner' || perintah === 'delown';
    if (!nomor || nomor.length < 9 || nomor.length > 15) {
      return ctx.reply(
        mauHapus ? `*example: ${p}delowner 628xxx*` : `*example: ${p}addowner 628xxx*`,
      );
    }
    const jidTarget = `${nomor}@s.whatsapp.net`;

    if (mauHapus) {
      if (ownerDariSettings().includes(nomor)) {
        return ctx.reply(
          `❌ @${nomor} itu owner bawaan settings.js, hapusnya lewat command ini nggak bisa.\nUbah/hapus entri staff di settings.js kalau memang mau dicabut.`,
        );
      }
      const semuaOwner = new Set([...listOwners(), ...ownerDariSettings()]);
      if (semuaOwner.has(nomor) && semuaOwner.size <= 1) {
        return ctx.reply('❌ Ini owner terakhir. Cabut owner lain dulu baru yang ini bisa dicabut.');
      }
      const hasil = removeOwner(nomor);
      if (!hasil.ok) return ctx.reply(`*${nomor} BUKAN OWNER*`);
      return sendText(ctx, `*✅ ${nomor} SUDAH BUKAN OWNER*`, [jidTarget]);
    }

    const hasil = addOwner(nomor);
    if (!hasil.ok) {
      return ctx.reply(hasil.reason === 'exists' ? `*${nomor} sudah jadi owner*` : '*Masukkan Nomor Yang Valid Dan Terdaftar Di WhatsApp!!!*');
    }
    return sendText(ctx, `*✅ ${nomor} TELAH MENJADI OWNER*`, [jidTarget]);
  },
};
