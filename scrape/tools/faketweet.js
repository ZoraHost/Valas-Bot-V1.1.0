import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import axios from 'axios';

const W = 1080;
const WARNA = {
  latar: '#000000',
  teks: '#e7e9ea',
  sekunder: '#71767b',
  aksen: '#1d9bf0',
};

let janjiFont = null;
function pastikanFont() {
  if (!janjiFont) {
    janjiFont = (async () => {
      const muat = async (berat) => {
        try {
          const url = `https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.8/files/inter-latin-${berat}-normal.woff`;
          const buf = Buffer.from((await axios.get(url, { responseType: 'arraybuffer', timeout: 20000, maxContentLength: 2 * 1024 * 1024 })).data);
          if (buf.length > 4000) GlobalFonts.register(buf, berat === 700 ? 'TweetInterBold' : 'TweetInter');
        } catch {}
      };
      await Promise.all([muat(400), muat(700)]);
    })();
  }
  return janjiFont;
}

const FONT = (berat, ukuran) => `${berat} ${ukuran}px "${berat >= 700 ? 'TweetInterBold' : 'TweetInter'}", sans-serif`;

function formatUnicode(n) {
  return Number(n).toLocaleString('id-ID');
}

function hashSederhana(teks) {
  let h = 7;
  for (let i = 0; i < teks.length; i++) h = (h * 31 + teks.charCodeAt(i)) >>> 0;
  return h;
}

function gambarAvatar(ctx, avatar, displayName) {
  const cx = 64;
  const cy = 66;
  const r = 32;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) {
    const sisi = Math.min(avatar.width, avatar.height);
    ctx.drawImage(avatar, (avatar.width - sisi) / 2, (avatar.height - sisi) / 2, sisi, sisi, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#1d9bf0';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(700, 28);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const inisial = String(displayName || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
    ctx.fillText(inisial, cx, cy + 2);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function kotakBulat(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function ikonKomentar(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = WARNA.sekunder;
  ctx.lineWidth = 2;
  kotakBulat(ctx, x - 11, y - 9, 22, 18, 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 8);
  ctx.lineTo(x - 8, y + 14);
  ctx.lineTo(x + 1, y + 9);
  ctx.stroke();
  ctx.restore();
}

function ikonBagikanUlang(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = WARNA.sekunder;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, 10, Math.PI * 0.85, Math.PI * 1.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 10, Math.PI * 1.85, Math.PI * 0.95, true);
  ctx.stroke();
  ctx.fillStyle = WARNA.sekunder;
  ctx.beginPath();
  ctx.moveTo(x + 9, y - 9);
  ctx.lineTo(x + 15, y - 4);
  ctx.lineTo(x + 8, y - 1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 9);
  ctx.lineTo(x - 15, y + 4);
  ctx.lineTo(x - 8, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function ikonSuka(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = WARNA.sekunder;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 9);
  ctx.bezierCurveTo(x - 14, y - 1, x - 8, y - 11, x, y - 5);
  ctx.bezierCurveTo(x + 8, y - 11, x + 14, y - 1, x, y + 9);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function ikonDilihat(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = WARNA.sekunder;
  const tinggi = [9, 15, 11];
  tinggi.forEach((h, i) => {
    ctx.fillRect(x - 9 + i * 7, y + 8 - h, 4, h);
  });
  ctx.restore();
}

function ikonSimpan(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = WARNA.sekunder;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 10);
  ctx.lineTo(x + 7, y - 10);
  ctx.lineTo(x + 7, y + 10);
  ctx.lineTo(x, y + 4);
  ctx.lineTo(x - 7, y + 10);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function ikonBagikan(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = WARNA.sekunder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 2);
  ctx.lineTo(x, y - 6);
  ctx.lineTo(x + 6, y + 2);
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x, y + 9);
  ctx.stroke();
  ctx.restore();
}

function bungkusTeks(ctx, teks, maksLebar, maksBaris) {
  const kata = String(teks || '').split(/\s+/).filter(Boolean);
  const baris = [];
  let sekarang = '';
  for (const kataSatu of kata) {
    const coba = sekarang ? `${sekarang} ${kataSatu}` : kataSatu;
    if (ctx.measureText(coba).width > maksLebar && sekarang) {
      baris.push(sekarang);
      sekarang = kataSatu;
    } else {
      sekarang = coba;
    }
    if (baris.length >= maksBaris) break;
  }
  if (sekarang && baris.length < maksBaris) baris.push(sekarang);
  if (baris.length === maksBaris && sekarang && kata.length) {
    baris[maksBaris - 1] = `${baris[maksBaris - 1].slice(0, 70).trimEnd()}…`;
  }
  return baris;
}

export async function buatTweet({ displayName, username, comment, avatarBuffer = null }) {
  await pastikanFont();
  const pengukur = createCanvas(W, 100).getContext('2d');
  pengukur.font = FONT(400, 28);
  const baris = bungkusTeks(pengukur, String(comment || '').trim().slice(0, 280), W - 112 - 36, 7);
  const kanvasH = Math.max(300, 150 + baris.length * 40 + 86);
  const canvas = createCanvas(W, kanvasH);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = WARNA.latar;
  ctx.fillRect(0, 0, W, kanvasH);

  let avatar = null;
  if (avatarBuffer?.length) {
    try {
      avatar = await loadImage(avatarBuffer);
    } catch {}
  }
  gambarAvatar(ctx, avatar, displayName);

  const nama = String(displayName || 'Pengguna').trim().slice(0, 50);
  const uname = String(username || 'pengguna').trim().replace(/^@/, '').slice(0, 30);
  const xTeks = 112;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = WARNA.teks;
  ctx.font = FONT(700, 27);
  ctx.fillText(nama, xTeks, 62);
  const lebarNama = ctx.measureText(nama).width;

  const bx = xTeks + lebarNama + 12;
  const by = 50;
  ctx.fillStyle = WARNA.aksen;
  ctx.beginPath();
  ctx.arc(bx + 10, by, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + 5, by + 1);
  ctx.lineTo(bx + 9, by + 5);
  ctx.lineTo(bx + 16, by - 4);
  ctx.stroke();

  const jam = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.');
  ctx.fillStyle = WARNA.sekunder;
  ctx.font = FONT(400, 22);
  ctx.fillText(`@${uname} · ${jam}`, xTeks, 94);

  ctx.fillStyle = WARNA.sekunder;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.arc(W - 66 + i * 16, 48, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = WARNA.teks;
  ctx.font = FONT(400, 28);
  baris.forEach((barisSatu, i) => {
    ctx.fillText(barisSatu, xTeks, 150 + i * 40);
  });

  const hash = hashSederhana(`${nama}|${uname}|${comment}`);
  const aksi = [
    { ikon: ikonKomentar, nilai: (hash % 48) + 3 },
    { ikon: ikonBagikanUlang, nilai: (hash % 180) + 12 },
    { ikon: ikonSuka, nilai: (hash % 900) + 45 },
    { ikon: ikonDilihat, nilai: (hash % 9000) + 300 },
  ];
  const yAksi = kanvasH - 44;
  const posisiX = [xTeks + 12, 360, 580, 800];
  ctx.font = FONT(400, 21);
  aksi.forEach((item, i) => {
    const x = posisiX[i];
    item.ikon(ctx, x, yAksi);
    ctx.fillStyle = WARNA.sekunder;
    ctx.fillText(formatUnicode(item.nilai), x + 24, yAksi + 7);
  });
  ikonSimpan(ctx, W - 92, yAksi);
  ikonBagikan(ctx, W - 44, yAksi);

  return canvas.toBuffer('image/jpeg', 92);
}

export async function unduhAvatar(url) {
  if (!url) return null;
  try {
    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000, maxContentLength: 8 * 1024 * 1024 });
    const buf = Buffer.from(res.data || []);
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}
