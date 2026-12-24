import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import config from '../settings.js';
import { digits, getGroupMetadata } from './groups.js';
import { isBot } from './state.js';
import { isMuted } from './mute.js';
import { isBlacklisted } from './blacklist.js';
import { fetchBuffer } from './myfunct.js';

const ACTION_TO_KEY = {
  add: 'welcome',
  remove: 'left',
  promote: 'promote',
  demote: 'demote',
};

export function renderAnnounceText(template, vars = {}) {
  return String(template ?? '')
    .split('{user}').join(vars.user || '')
    .split('{group}').join(vars.group || '')
    .split('{actor}').join(vars.actor || '')
    .split('{count}').join(String(vars.count ?? ''))
    .split('{time}').join(vars.time || '');
}

function participantJid(participant) {
  return (
    participant?.jid ||
    participant?.phoneJid ||
    participant?.lidJid ||
    participant?.phoneNumber ||
    ''
  );
}

function participantIds(participant) {
  return [
    participant?.jid,
    participant?.phoneJid,
    participant?.lidJid,
    participant?.lid,
    participant?.phoneNumber,
  ].filter(Boolean);
}

function phoneNumberOf(participant) {
  const candidates = [
    participant?.phoneJid,
    participant?.phoneNumber,
    participant?.pnJid,
    participant?.phone_number,
    participant?.pn,
    participant?.jid,
  ];
  for (const candidate of candidates) {
    const teks = String(candidate ?? '').trim();
    if (!teks) continue;
    if (teks.includes('@lid') || teks.endsWith('@g.us')) continue;
    if (teks.includes('@') && !teks.includes('@s.whatsapp.net')) continue;
    const nomor = digits(teks);
    if (nomor.length >= 7) return nomor;
  }
  return '';
}

function participantIdDigits(participant) {
  return [
    participant?.jid,
    participant?.lidJid,
    participant?.lid,
    participant?.phoneJid,
    participant?.phoneNumber,
  ]
    .filter(Boolean)
    .map((nilai) => digits(nilai))
    .filter(Boolean);
}

function metadataParticipantOf(participant, metadataParticipants) {
  if (!Array.isArray(metadataParticipants) || !metadataParticipants.length) return null;
  const ids = new Set(participantIdDigits(participant));
  if (!ids.size) return null;
  return (
    metadataParticipants.find((meta) =>
      participantIdDigits(meta).some((id) => ids.has(id)),
    ) || null
  );
}

const KANVAS_W = 1280;
const KANVAS_H = 720;
const GAYA_AKSI = {
  welcome: { judul: 'Welcome', aksen: '#34d399' },
  left: { judul: 'Goodbye', aksen: '#fbbf24' },
  promote: { judul: 'Promote', aksen: '#60a5fa' },
  demote: { judul: 'Demote', aksen: '#f87171' },
};
const WARNA_AVATAR = ['#2563eb', '#7c3aed', '#db2777', '#059669', '#d97706', '#0891b2'];

let janjiFontCanvas = null;
function pastikanFontCanvas() {
  if (!janjiFontCanvas) {
    const FONT_URLS = [
      'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-400-normal.woff',
      'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-600-normal.woff',
      'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-800-normal.woff',
      'https://fastly.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-400-normal.woff',
      'https://fastly.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-600-normal.woff',
      'https://fastly.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-800-normal.woff',
    ];
    janjiFontCanvas = (async () => {
      for (const url of FONT_URLS) {
        try {
          const buf = await fetchBuffer(url, { timeoutMs: 12000, maxBytes: 2 * 1024 * 1024 });
          if (buf.length > 4000) {
            const berat = url.includes('-400-') ? '400' : url.includes('-600-') ? '600' : '800';
            GlobalFonts.register(buf, `AnnInter${berat}`);
          }
        } catch {}
      }
    })();
  }
  return janjiFontCanvas;
}

function fontCanvas(berat, ukuran) {
  return `${berat} ${ukuran}px "AnnInter${berat}", "Inter", "DejaVu Sans", Arial, sans-serif`;
}

function hashSederhana(teks) {
  let h = 0;
  for (let i = 0; i < String(teks).length; i++) h = (h * 31 + String(teks).charCodeAt(i)) >>> 0;
  return h;
}

async function ambilFotoProfil(client, jid) {
  if (!jid || typeof client?.profile?.getProfilePicture !== 'function') return null;
  try {
    const hasil = await client.profile.getProfilePicture(jid, 'preview');
    const url = hasil?.url;
    if (!url) return null;
    const buffer = await fetchBuffer(url, { timeoutMs: 6000, maxBytes: 8 * 1024 * 1024 });
    return await loadImage(buffer);
  } catch {
    return null;
  }
}

function gambarCover(ctx, img, x, y, w, h) {
  const skala = Math.max(w / img.width, h / img.height);
  const lebarGambar = img.width * skala;
  const tinggiGambar = img.height * skala;
  ctx.drawImage(img, x + (w - lebarGambar) / 2, y + (h - tinggiGambar) / 2, lebarGambar, tinggiGambar);
}

function teksFit(ctx, teks, maksLebar, ukuranMulai, berat) {
  let ukuran = ukuranMulai;
  ctx.font = fontCanvas(berat, ukuran);
  while (ctx.measureText(teks).width > maksLebar && ukuran > 12) {
    ukuran -= 2;
    ctx.font = fontCanvas(berat, ukuran);
  }
  return ukuran;
}

function lingkaranAvatar(ctx, foto, cx, cy, r, label, warna) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (foto) {
    const sisiSumber = Math.min(foto.width, foto.height);
    ctx.drawImage(
      foto,
      (foto.width - sisiSumber) / 2,
      (foto.height - sisiSumber) / 2,
      sisiSumber,
      sisiSumber,
      cx - r,
      cy - r,
      r * 2,
      r * 2,
    );
  } else {
    ctx.fillStyle = warna;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = fontCanvas(800, Math.round(r * 0.85));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + r * 0.05);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 6;
  ctx.stroke();
}

async function renderKartuPengumuman({ aksi, namaGrup, jumlahMember, waktu, daftarMember, fotoGrup }) {
  await pastikanFontCanvas();
  const gaya = GAYA_AKSI[aksi] || GAYA_AKSI.welcome;
  const kanvas = createCanvas(KANVAS_W, KANVAS_H);
  const ctx = kanvas.getContext('2d');

  const gradienLatar = ctx.createLinearGradient(0, 0, KANVAS_W, KANVAS_H);
  gradienLatar.addColorStop(0, '#0d1533');
  gradienLatar.addColorStop(0.55, '#141b3d');
  gradienLatar.addColorStop(1, '#1d1145');
  ctx.fillStyle = gradienLatar;
  ctx.fillRect(0, 0, KANVAS_W, KANVAS_H);

  if (fotoGrup) {
    ctx.save();
    try {
      ctx.filter = 'blur(16px)';
    } catch {}
    gambarCover(ctx, fotoGrup, -30, -30, KANVAS_W + 60, KANVAS_H + 60);
    ctx.restore();
    const gelap = ctx.createLinearGradient(0, 0, KANVAS_W, KANVAS_H);
    gelap.addColorStop(0, 'rgba(5,8,20,0.82)');
    gelap.addColorStop(0.55, 'rgba(5,8,20,0.70)');
    gelap.addColorStop(1, 'rgba(5,8,20,0.90)');
    ctx.fillStyle = gelap;
    ctx.fillRect(0, 0, KANVAS_W, KANVAS_H);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const [bx, by, br] of [[120, 90, 170], [1180, 620, 150], [1090, 110, 110]]) {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 28, KANVAS_W - 56, KANVAS_H - 56, 32);
  ctx.stroke();

  const satuMember = daftarMember.length === 1;
  const memberUtama = daftarMember[0];
  const warnaUtama = WARNA_AVATAR[hashSederhana(memberUtama?.nomor || memberUtama?.label || '') % WARNA_AVATAR.length];

  const gambarPil = (teks, x, y, ukuran, berat, rataTengah) => {
    ctx.font = fontCanvas(berat, ukuran);
    const lebar = ctx.measureText(teks).width + 44;
    const mulaiX = rataTengah ? x - lebar / 2 : x;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(mulaiX, y, lebar, ukuran + 26, (ukuran + 26) / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = rataTengah ? 'center' : 'left';
    ctx.fillText(teks, rataTengah ? x : mulaiX + 22, y + ukuran + 10);
    ctx.textAlign = 'left';
    return lebar;
  };

  if (satuMember) {
    lingkaranAvatar(ctx, memberUtama.foto, 350, 360, 175, memberUtama.inisial, warnaUtama);
    ctx.beginPath();
    ctx.arc(350, 360, 188, 0, Math.PI * 2);
    ctx.strokeStyle = gaya.aksen;
    ctx.lineWidth = 4;
    ctx.stroke();

    gambarPil(String(namaGrup || 'Grup').slice(0, 60), 600, 92, 30, 600, false);

    ctx.textAlign = 'left';
    teksFit(ctx, gaya.judul.toUpperCase(), 640, 86, 800);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(gaya.judul.toUpperCase(), 600, 268);
    ctx.fillStyle = gaya.aksen;
    ctx.beginPath();
    ctx.roundRect(600, 288, 110, 8, 4);
    ctx.fill();

    teksFit(ctx, memberUtama.label, 640, 54, 700);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(memberUtama.label, 600, 392);
    if (memberUtama.nomorTampil) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = fontCanvas(400, 34);
      ctx.fillText(memberUtama.nomorTampil, 600, 442);
    }

    let chipX = 600;
    const chipTeks = [];
    if (jumlahMember) chipTeks.push(`${jumlahMember} member`);
    chipTeks.push(waktu);
    for (const teks of chipTeks) {
      chipX += gambarPil(teks, chipX, 540, 27, 600, false) + 16;
    }
  } else {
    gambarPil(String(namaGrup || 'Grup').slice(0, 60), KANVAS_W / 2, 52, 30, 600, true);

    teksFit(ctx, gaya.judul.toUpperCase(), KANVAS_W - 200, 80, 800);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(gaya.judul.toUpperCase(), KANVAS_W / 2, 190);
    ctx.fillStyle = gaya.aksen;
    ctx.beginPath();
    ctx.roundRect(KANVAS_W / 2 - 55, 210, 110, 8, 4);
    ctx.fill();

    const ditampilkan = daftarMember.slice(0, 4);
    const sisa = daftarMember.length - ditampilkan.length;
    const radius = 84;
    const jarak = 216;
    const totalLebar = jarak * (ditampilkan.length - 1);
    const xAwal = KANVAS_W / 2 - totalLebar / 2;
    const yAvatar = 392;
    ditampilkan.forEach((member, i) => {
      const cx = xAwal + i * jarak;
      const warna = WARNA_AVATAR[hashSederhana(member.nomor || member.label) % WARNA_AVATAR.length];
      lingkaranAvatar(ctx, member.foto, cx, yAvatar, radius, member.inisial, warna);
      ctx.fillStyle = '#ffffff';
      teksFit(ctx, member.label, 200, 30, 700);
      ctx.fillText(member.label, cx, yAvatar + radius + 44);
      if (member.nomorTampil) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        teksFit(ctx, member.nomorTampil, 200, 25, 400);
        ctx.fillText(member.nomorTampil, cx, yAvatar + radius + 80);
        ctx.fillStyle = '#ffffff';
      }
    });

    let chipY = yAvatar + radius + 104;
    if (sisa > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      teksFit(ctx, `+${sisa} lainnya`, 400, 30, 600);
      ctx.fillText(`+${sisa} lainnya`, KANVAS_W / 2, chipY);
      chipY += 26;
    }

    const chipTeks = [];
    if (jumlahMember) chipTeks.push(`${jumlahMember} member`);
    chipTeks.push(waktu);
    const lebarChip = chipTeks.map((teks) => {
      ctx.font = fontCanvas(600, 27);
      return ctx.measureText(teks).width + 44;
    });
    const totalChip = lebarChip.reduce((a, b) => a + b, 0) + (chipTeks.length - 1) * 16;
    let chipX = (KANVAS_W - totalChip) / 2;
    chipTeks.forEach((teks, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.roundRect(chipX, chipY, lebarChip[i], 52, 26);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = fontCanvas(600, 27);
      ctx.fillText(teks, chipX + lebarChip[i] / 2, chipY + 36);
      chipX += lebarChip[i] + 16;
    });
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = fontCanvas(400, 24);
  ctx.textAlign = 'right';
  ctx.fillText(config.botName, KANVAS_W - 56, KANVAS_H - 44);
  ctx.textAlign = 'left';

  return kanvas.encode('png');
}

function mentionOf(participant) {
  const number = digits(participantJid(participant) || participant?.phoneNumber || '');
  return number ? `@${number}` : '';
}

export async function handleGroupEvent(client, event) {
  try {
    const key = ACTION_TO_KEY[event?.action];
    if (!key) return false;
    if (event.offline) return false;

    const groupJid = event.groupJid || event.chatJid || '';
    if (!groupJid.endsWith('@g.us')) return false;

    const cfg = config.groupAnnounce?.[key];
    if (cfg && cfg.enabled === false) return false;
    const template = typeof cfg === 'string' ? cfg : cfg?.text || '';
    if (!template) return false;

    if (isMuted(groupJid)) return false;
    if (isBlacklisted([groupJid])) return false;

    const allParticipants = Array.isArray(event.participants) ? event.participants : [];
    const targets = allParticipants.filter((p) => !isBot(participantIds(p)));
    if (!targets.length) return false;

    let groupName = '';
    let count = '';
    let daftarMetadata = [];
    try {
      const metadata = await getGroupMetadata(client, groupJid);
      groupName = metadata?.subject || '';
      if (Array.isArray(metadata?.participants)) {
        count = String(metadata.participants.length);
        daftarMetadata = metadata.participants;
      }
    } catch {}

    const userText = targets.map(mentionOf).filter(Boolean).join(' ');
    const actorJid = event.authorJid || '';
    const actorIsKnown = Boolean(actorJid) && !isBot([actorJid]);

    const mentionedJids = targets.map(participantJid).filter(Boolean);
    if (actorIsKnown && !mentionedJids.includes(actorJid)) mentionedJids.push(actorJid);

    const templateSiap = actorIsKnown
      ? template
      : template
          .split('\n')
          .filter((baris) => !baris.includes('{actor}'))
          .join('\n');
    const waktu = new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const text = renderAnnounceText(templateSiap, {
      user: userText,
      group: groupName,
      actor: actorIsKnown ? mentionOf({ jid: actorJid }) : '',
      count,
      time: waktu,
    });

    if (config.groupAnnounce?.canvas !== false) {
      try {
        const ditampilkan = targets.slice(0, 4);
        const [fotoGrup, daftarFoto] = await Promise.all([
          ambilFotoProfil(client, groupJid),
          Promise.all(ditampilkan.map((t) => ambilFotoProfil(client, participantJid(t)))),
        ]);
        const daftarMember = ditampilkan.map((t, i) => {
          const metaCocok = metadataParticipantOf(t, daftarMetadata);
          const nomorHP = phoneNumberOf(t) || (metaCocok ? phoneNumberOf(metaCocok) : '');
          const labelMentah =
            t.displayName ||
            metaCocok?.displayName ||
            (nomorHP ? `@${nomorHP}` : '') ||
            t.username ||
            metaCocok?.username ||
            'Member';
          const inisial =
            labelMentah
              .replace(/^@/, '')
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((kata) => kata[0].toUpperCase())
              .join('') || '?';
          return {
            foto: daftarFoto[i] || null,
            label: labelMentah,
            nomorTampil: nomorHP && labelMentah !== `@${nomorHP}` ? `@${nomorHP}` : '',
            nomor: nomorHP,
            inisial,
          };
        });
        const waktuChip = new Date().toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
        });
        const bufferPng = await renderKartuPengumuman({
          aksi: key,
          namaGrup: groupName,
          jumlahMember: count,
          waktu: waktuChip,
          daftarMember,
          fotoGrup,
        });
        await client.message.send(groupJid, {
          type: 'image',
          media: bufferPng,
          mimetype: 'image/png',
          caption: text,
          contextInfo: { mentionedJids },
        });
        return true;
      } catch (canvasErr) {
        console.error('[GROUP EVENT canvas]', canvasErr?.message ?? canvasErr);
      }
    }

    await client.message.send(groupJid, {
      type: 'text',
      text,
      contextInfo: { mentionedJids },
    });
    return true;
  } catch (error) {
    console.error('[GROUP EVENT]', error?.message ?? error);
    return false;
  }
}
