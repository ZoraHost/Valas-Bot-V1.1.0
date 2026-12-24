import { getAntiCall, setAntiCall } from '../../lib/anticall.js';
import config from '../../settings.js';

export default {
  name: 'anticall',
  aliases: [],
  category: 'Owner',
  description: 'Atur penolakan panggilan masuk otomatis',
  ownerOnly: true,
  run: async (ctx) => {
    const p = config.mainPrefix;
    const sub = String(ctx.args?.[0] || '').toLowerCase();
    const pilihanAksi = String(ctx.args?.[1] || '').toLowerCase();
    const sekarang = getAntiCall();

    if (!sub) {
      return ctx.reply(
        `*ANTI-CALL*\n\n` +
          `Status : ${sekarang.enabled ? 'ON' : 'OFF'}\n` +
          `Aksi   : ${sekarang.action}\n\n` +
          `*Cara pakai:*\n` +
          `• ${p}anticall on\n` +
          `• ${p}anticall off\n` +
          `• ${p}anticall on reject-message\n\n` +
          `_Catatan: zapo-js inti tidak mendukung reject panggilan; bila aktif, bot tidak menjawab panggilan dan (mode reject-message) mengirim pesan penolakan._`,
      );
    }

    if (sub !== 'on' && sub !== 'off') {
      return ctx.reply(`❌ Pilihannya cuma on atau off. Aksi tambahannya: reject / reject-message.`);
    }

    const aksi = ['reject', 'reject-message'].includes(pilihanAksi) ? pilihanAksi : sekarang.action;
    setAntiCall(sub === 'on', aksi);
    return ctx.reply(`Anti-call sekarang *${sub.toUpperCase()}* (aksi: ${aksi}).`);
  },
};
