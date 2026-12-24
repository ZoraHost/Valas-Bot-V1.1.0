import config from '../../settings.js';
import { addPremium, listPremium, removePremium } from '../../lib/premium.js';
import { argsText, normalizeNumberId, resolveTargetJids, sendText } from '../../lib/myfunct.js';

function nomorDariCtx(ctx) {
  const dariTeks = normalizeNumberId(argsText(ctx));
  if (dariTeks.length >= 9) return dariTeks;
  const jid = resolveTargetJids(ctx)[0];
  return jid ? normalizeNumberId(jid) : '';
}

export default {
  name: 'addprem',
  aliases: ['addpremium', 'delprem', 'delpremium', 'listprem', 'listpremium'],
  category: 'Owner',
  description: 'Kelola premium: addprem/delprem/listprem <nomor>',
  ownerOnly: true,
  run: async (ctx) => {
    const p = ctx.prefix || config.mainPrefix;
    const perintah = String(ctx.command || 'addprem').toLowerCase();

    if (perintah === 'listprem' || perintah === 'listpremium') {
      const daftar = listPremium();
      const baris = [
        `User premium (${daftar.length}):`,
        '',
        ...(daftar.length ? daftar.map((n) => `- @${n}`) : ['(belum ada yang premium)']),
      ];
      return sendText(ctx, baris.join('\n'), daftar.map((n) => `${n}@s.whatsapp.net`));
    }

    const nomor = nomorDariCtx(ctx);
    const mauHapus = perintah === 'delprem' || perintah === 'delpremium';
    if (!nomor || nomor.length < 9 || nomor.length > 15) {
      return ctx.reply(
        mauHapus
          ? `Formatnya begini:\n*${p}delprem 628xxx*`
          : `Formatnya begini:\n*${p}addprem 628xxx*`,
      );
    }
    const jidTarget = `${nomor}@s.whatsapp.net`;

    if (mauHapus) {
      const hasil = removePremium(nomor);
      if (!hasil.ok) return ctx.reply(`*${nomor} belum premium*`);
      return sendText(ctx, `*${nomor} sudah bukan premium*`, [jidTarget]);
    }

    const hasil = addPremium(nomor);
    if (!hasil.ok) {
      return ctx.reply(hasil.reason === 'exists' ? `*${nomor} sudah premium*` : '*Masukkan nomor yang valid dan terdaftar di WhatsApp.*');
    }
    return sendText(ctx, `*${nomor} sekarang premium*`, [jidTarget]);
  },
};
