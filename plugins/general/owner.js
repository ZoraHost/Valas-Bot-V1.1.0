import { proto } from 'zapo-js';
import config from '../../settings.js';
import { listOwners } from '../../lib/state.js';
import { digits, formatPhoneDisplay } from '../../lib/myfunct.js';

function escapeVcard(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
    .replace(/\r?\n/g, '\\n');
}

function kartuKontak(label, number) {
  const bersih = digits(number);
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVcard(label)}`,
    `ORG:${escapeVcard(config.botName)} Owner`,
    `TEL;type=CELL;type=VOICE;waid=${bersih}:${formatPhoneDisplay(bersih)}`,
    'END:VCARD',
  ].join('\n');
}

function semuaOwner() {
  const ada = new Map();
  for (const anggota of config.staff ?? []) {
    if (anggota.role !== 'owner') continue;
    const nomor = digits(anggota.number);
    if (nomor && !ada.has(nomor)) ada.set(nomor, { label: anggota.label || 'Owner', nomor });
  }
  for (const nomorMentah of listOwners()) {
    const nomor = digits(nomorMentah);
    if (nomor && !ada.has(nomor)) ada.set(nomor, { label: 'Owner', nomor });
  }
  return [...ada.values()];
}

export default {
  name: 'owner',
  aliases: ['ownerlist'],
  description: 'Kirim kartu kontak owner bot',
  run: async (ctx) => {
    const owners = semuaOwner();
    if (!owners.length) return ctx.reply('Owner belum diatur.');

    try {
      const isi = new proto.Message.ContactsArrayMessage({
        displayName: `Owner ${config.botName}`,
        contacts: owners.map(
          (o) =>
            new proto.Message.ContactMessage({
              displayName: o.label,
              vcard: kartuKontak(o.label, o.nomor),
              waid: o.nomor,
            }),
        ),
      });
      await ctx.reply(new proto.Message({ contactsArrayMessage: isi }));
    } catch (err) {
      console.error(`[OWNER] kartu kontak gagal dikirim: ${err?.message ?? err}`);
      await ctx.reply(`❌ Gagal mengirim kontak: ${err?.message ?? err}`).catch(() => {});
    }
  },
};
