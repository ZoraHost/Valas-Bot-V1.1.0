import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import axios from 'axios';
import sharp from 'sharp';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import config from '../../settings.js';
import { addExif, getStickerPack, MAX_STICKER_BYTES } from '../../lib/sticker.js';
import { argsText, fetchBuffer, react } from '../../lib/myfunct.js';

const repoRequire = createRequire(import.meta.url);
const FONT_URL =
  'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/Brat/Poppins.ttf';
const NAMA_FONT = 'Poppins';

const TEMPLATE = {
  bratanime: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772989415819.jpeg',
    areaX: 170, areaW: 460, areaCY: 530, areaMaxH: 210, fontSize: 72, minFontSize: 20,
  },
  bratbahlil: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772229450331.jpeg',
    centerX: 460, centerY: 840, maxWidth: 660, maxHeight: 140, fontSize: 110, minFontSize: 40,
  },
  bratpatrick: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772794292812.jpeg',
    centerX: 460, centerY: 599, maxWidth: 260, maxHeight: 160, fontSize: 70, minFontSize: 8,
  },
  bratsquidward: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772794955890.jpeg',
    centerX: 370, centerY: 370, maxWidth: 230, maxHeight: 110, fontSize: 50, minFontSize: 10,
  },
  bratwhite: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771727655279.jpeg',
    centerX: (w) => w / 2 + 10, centerY: (w, h) => h / 2 + 285, maxWidth: 480, maxHeight: 280,
    rotationAngle: (-7.5 * Math.PI) / 180, fontSize: 130, minFontSize: 10,
  },
  bratchika: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771527351581.jpeg',
    centerX: 500, centerY: 810, maxWidth: 450, maxHeight: 250, fontSize: 75, minFontSize: 15, lineHeightMultiplier: 1.2,
  },
  bratkobato: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771728510134.jpeg',
    centerX: (w) => w / 2 + 175, centerY: (w, h) => h / 2 + 75, maxWidth: 350, maxHeight: 250,
    fontSize: 120, minFontSize: 10, lineHeightMultiplier: 1.2,
  },
  bratmenhera: {
    url: 'https://c.termai.cc/i145/qJsN.jpg',
    centerX: (w) => w / 2 + 25, centerY: 260, maxWidth: 480, maxHeight: 310,
    fontSize: 400, minFontSize: 25, lineHeightMultiplier: 0.92,
  },
  bratnezuko: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772793912974.jpeg',
    centerX: (w) => w / 2, centerY: 1245, maxWidth: 820, maxHeight: 480,
    fontSize: 140, minFontSize: 20, lineHeightMultiplier: 1.25,
  },
  bratqiqi: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771532869746.jpeg',
    centerX: (w) => w / 2 + 5, centerY: (w, h) => h / 2 + 108, maxWidth: 210, maxHeight: 95,
    fontSize: 40, minFontSize: 5, rotationAngle: (-7.5 * Math.PI) / 180, lineHeightMultiplier: 1.1,
  },
  bratruromiya: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771827988894.jpeg',
    centerX: 810, centerY: 1310, maxWidth: 650, maxHeight: 450,
    fontSize: 120, minFontSize: 15, lineHeightMultiplier: 1.2,
  },
  bratumaru: {
    url: 'https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771524973616.jpeg',
    centerX: 375, centerY: 565, maxWidth: 450, maxHeight: 250,
    fontSize: 75, minFontSize: 15, lineHeightMultiplier: 1.2,
  },
};

const SEMUA_VARIAN = ['brathd', ...Object.keys(TEMPLATE)];

let janjiFont = null;
function pastikanFont() {
  if (!janjiFont) {
    janjiFont = (async () => {
      const buf = await fetchBuffer(FONT_URL, { timeoutMs: 30000, maxBytes: 8 * 1024 * 1024 });
      GlobalFonts.register(buf, NAMA_FONT);
    })().catch((err) => {
      janjiFont = null;
      throw err;
    });
  }
  return janjiFont;
}

function namaFileEmoji(emoji) {
  return Array.from(emoji)
    .map((karakter) => karakter.codePointAt(0).toString(16))
    .join('-')
    .toLowerCase();
}

function pecahToken(teks) {
  const polaEmoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu;
  const mentah = [];
  let terakhir = 0;
  let cocok;
  while ((cocok = polaEmoji.exec(teks)) !== null) {
    if (cocok.index > terakhir) mentah.push({ jenis: 'teks', isi: teks.slice(terakhir, cocok.index) });
    mentah.push({ jenis: 'emoji', isi: cocok[0] });
    terakhir = cocok.index + cocok[0].length;
  }
  if (terakhir < teks.length) mentah.push({ jenis: 'teks', isi: teks.slice(terakhir) });

  const token = [];
  for (const seg of mentah) {
    if (seg.jenis === 'emoji') {
      token.push(seg);
    } else {
      for (const kata of seg.isi.split(/\s+/).filter(Boolean)) {
        if (token.length) token.push({ jenis: 'spasi' });
        token.push({ jenis: 'teks', isi: kata });
      }
    }
  }
  return token;
}

const cacheEmoji = new Map();
async function gambarEmoji(emoji) {
  const nama = namaFileEmoji(emoji);
  if (cacheEmoji.has(nama)) return cacheEmoji.get(nama);
  let gambar = null;
  try {
    const pathPaket = repoRequire.resolve('emoji-datasource-apple/package.json');
    const pathFile = join(dirname(pathPaket), 'img', 'apple', '64', `${nama}.png`);
    if (existsSync(pathFile)) gambar = await loadImage(readFileSync(pathFile));
  } catch {
    gambar = null;
  }
  cacheEmoji.set(nama, gambar);
  return gambar;
}

function lebarToken(ctx, token) {
  if (token.jenis === 'spasi') return ctx.measureText(' ').width;
  if (token.jenis === 'emoji') return token.ukuranFont * 1.15;
  return ctx.measureText(token.isi).width;
}

function susunBaris(ctx, tokenList, ukuranFont, lebarMaks) {
  ctx.font = `bold ${ukuranFont}px ${NAMA_FONT}, sans-serif`;
  const baris = [];
  let sekarang = [];
  let lebar = 0;

  const buangSpasiAkhir = () => {
    while (sekarang.length && sekarang[sekarang.length - 1].jenis === 'spasi') {
      lebar -= sekarang[sekarang.length - 1].lebar;
      sekarang.pop();
    }
  };

  for (const token of tokenList) {
    const bertanda = { ...token, ukuranFont };
    const w = lebarToken(ctx, bertanda);

    if (token.jenis === 'spasi') {
      if (sekarang.length) {
        sekarang.push({ ...bertanda, lebar: w });
        lebar += w;
      }
      continue;
    }

    if (sekarang.length && lebar + w > lebarMaks) {
      buangSpasiAkhir();
      baris.push({ item: sekarang, lebar });
      sekarang = [{ ...bertanda, lebar: w }];
      lebar = w;
    } else {
      sekarang.push({ ...bertanda, lebar: w });
      lebar += w;
    }
  }

  if (sekarang.length) {
    buangSpasiAkhir();
    if (sekarang.length) baris.push({ item: sekarang, lebar });
  }
  return baris;
}

async function kirimJadiStiker(ctx, gambarPng) {
  let webp = null;
  for (const kualitas of [95, 80, 60, 40]) {
    webp = await sharp(gambarPng)
      .resize(512, 512, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .webp({ quality: kualitas })
      .toBuffer();
    if (webp.length <= MAX_STICKER_BYTES) break;
  }
  const pack = getStickerPack();
  const jadi = await addExif(webp, pack.packname, pack.author, ['🖼️']);
  await ctx.reply({ type: 'sticker', media: jadi });
}

function teksBantuan(ctx) {
  const p = config.mainPrefix;
  const cmd = String(ctx.command || 'brat').toLowerCase();
  return `Teksnya belum ada.\nContoh: ${p}${cmd} halo semuanya`;
}

export default {
  name: 'brat',
  aliases: [...SEMUA_VARIAN],
  category: 'Sticker',
  description: 'Stiker brat dari teks (12 template + brathd via API)',
  run: async (ctx) => {
    const perintah = String(ctx.command || 'brat').toLowerCase();
    const teks = argsText(ctx);

    if (!teks) return ctx.reply(teksBantuan(ctx));
    if (teks.length > 300) return ctx.reply('❌ Teksnya kepanjangan, maksimal 300 karakter.');

    await react(ctx, '⏳');

    try {
      if (perintah === 'brathd') {
        const respon = await axios.get(`https://aqul-brat.hf.space/?text=${encodeURIComponent(teks)}`, {
          responseType: 'arraybuffer',
          timeout: 60000,
          maxContentLength: 16 * 1024 * 1024,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Accept: 'image/png,image/*,*/*;q=0.8',
            Referer: 'https://aqul-brat.hf.space/',
          },
        });
        const buffer = Buffer.from(respon.data);
        try {
          await sharp(buffer).metadata();
        } catch {
          throw new Error('API brathd lagi nggak ngasih gambar yang valid (mungkin sedang mati)');
        }
        await kirimJadiStiker(ctx, buffer);
        await react(ctx, '✅');
        return;
      }

      const templateKey = TEMPLATE[perintah] ? perintah : 'bratanime';
      const template = TEMPLATE[templateKey];
      if (!template) throw new Error('template brat-nya nggak ada');

      await pastikanFont();
      const latar = await loadImage(await fetchBuffer(template.url, { timeoutMs: 30000, maxBytes: 16 * 1024 * 1024 }));

      const kanvas = createCanvas(latar.width, latar.height);
      const gambar = kanvas.getContext('2d');
      gambar.drawImage(latar, 0, 0, kanvas.width, kanvas.height);

      const tokenList = pecahToken(teks);
      const lebarArea = template.areaW || template.maxWidth;
      const tinggiMaksArea = template.areaMaxH || template.maxHeight;
      const pengaliJarak = template.lineHeightMultiplier || 1.45;

      let ukuranFont = template.fontSize;
      let baris = susunBaris(gambar, tokenList, ukuranFont, lebarArea);
      while (ukuranFont > template.minFontSize) {
        baris = susunBaris(gambar, tokenList, ukuranFont, lebarArea);
        if (baris.length * ukuranFont * pengaliJarak <= tinggiMaksArea) break;
        ukuranFont -= 2;
      }

      const jarakBaris = ukuranFont * pengaliJarak;
      const tinggiTotal = baris.length * jarakBaris;
      gambar.fillStyle = '#000000';
      gambar.textBaseline = 'middle';

      const gambarSatuBaris = async (barisIni, xAwal, y) => {
        gambar.font = `bold ${ukuranFont}px ${NAMA_FONT}, sans-serif`;
        let x = xAwal;
        for (const token of barisIni.item) {
          if (token.jenis === 'teks') {
            gambar.fillText(token.isi, x, y);
            x += token.lebar;
          } else if (token.jenis === 'spasi') {
            x += token.lebar;
          } else if (token.jenis === 'emoji') {
            const img = await gambarEmoji(token.isi);
            const ukuran = ukuranFont * 1.15;
            if (img) gambar.drawImage(img, x, y - ukuran * 0.85, ukuran, ukuran);
            x += token.lebar;
          }
        }
      };

      if (templateKey === 'bratanime') {
        gambar.textBaseline = 'alphabetic';
        let y = template.areaCY - tinggiTotal / 2 + ukuranFont * 0.85;
        for (const barisIni of baris) {
          await gambarSatuBaris(barisIni, template.areaX + (template.areaW - barisIni.lebar) / 2, y);
          y += jarakBaris;
        }
      } else {
        const tengahX =
          typeof template.centerX === 'function' ? template.centerX(kanvas.width) : template.centerX;
        const tengahY =
          typeof template.centerY === 'function'
            ? template.centerY(kanvas.width, kanvas.height)
            : template.centerY;

        if (template.rotationAngle) {
          gambar.save();
          gambar.translate(tengahX, tengahY);
          gambar.rotate(template.rotationAngle);
          const yAwal = -(tinggiTotal / 2) + jarakBaris / 2;
          for (let i = 0; i < baris.length; i++) {
            await gambarSatuBaris(baris[i], -baris[i].lebar / 2, yAwal + i * jarakBaris);
          }
          gambar.restore();
        } else {
          const yAwal = tengahY - tinggiTotal / 2 + jarakBaris / 2;
          for (let i = 0; i < baris.length; i++) {
            await gambarSatuBaris(baris[i], tengahX - baris[i].lebar / 2, yAwal + i * jarakBaris);
          }
        }
      }

      await kirimJadiStiker(ctx, await kanvas.encode('png'));
      await react(ctx, '✅');
    } catch (err) {
      await react(ctx, '❌');
      console.error('[Brat]', err);
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
