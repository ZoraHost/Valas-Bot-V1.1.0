import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Crypto from 'node:crypto';
import sharp from 'sharp';
import webp from 'node-webpmux';
import ff from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import config from '../settings.js';

ff.setFfmpegPath(ffmpegInstaller.path);

const STICKER_SIZE = 512;
export const MAX_STICKER_BYTES = 900_000;

export async function imageToWebp(media) {
  let smallest = null;
  for (const quality of [80, 60, 40, 25]) {
    const buf = await sharp(media, { animated: true })
      .resize(STICKER_SIZE, STICKER_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality, effort: 4 })
      .toBuffer();
    if (buf.length <= MAX_STICKER_BYTES) return buf;
    if (!smallest || buf.length < smallest.length) smallest = buf;
  }
  return smallest;
}

const VIDEO_ATTEMPTS = [
  { size: 512, fps: 15, q: 45 },
  { size: 512, fps: 10, q: 35 },
  { size: 448, fps: 8, q: 28 },
  { size: 384, fps: 8, q: 22 },
  { size: 320, fps: 6, q: 18 },
];

function videoFilter(size, fps) {
  return (
    `fps=${fps},` +
    `scale=${size}:${size}:force_original_aspect_ratio=decrease,` +
    `pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=white@0.0,` +
    'split[a][b];[a]palettegen=reserve_transparent=on:transparency_color=ffffff[p];[b][p]paletteuse'
  );
}

export async function videoToWebp(media) {
  const id = Crypto.randomUUID();
  const tmpIn = path.join(tmpdir(), `valas-${id}.mp4`);
  const tmpOut = path.join(tmpdir(), `valas-${id}.webp`);
  await fs.writeFile(tmpIn, media);
  try {
    let smallest = null;
    for (const { size, fps, q } of VIDEO_ATTEMPTS) {
      await new Promise((resolve, reject) => {
        ff()
          .setFfmpegPath(ffmpegInstaller.path)
          .input(tmpIn)
          .inputOptions(['-ss', '00:00:00', '-t', '00:00:05'])
          .outputOptions([
            '-vcodec', 'libwebp',
            '-vf', videoFilter(size, fps),
            '-loop', '0',
            '-an',
            '-vsync', '0',
            '-q:v', String(q),
            '-f', 'webp',
          ])
          .on('error', reject)
          .on('end', () => resolve(true))
          .save(tmpOut);
      });
      const buf = await fs.readFile(tmpOut);
      if (buf.length <= MAX_STICKER_BYTES) return buf;
      if (!smallest || buf.length < smallest.length) smallest = buf;
    }
    throw new Error(
      `Hasil sticker terlalu besar (${(smallest.length / 1024 / 1024).toFixed(2)} MB, batas WhatsApp ~1 MB). ` +
        'Coba video yang lebih pendek.',
    );
  } finally {
    await fs.rm(tmpIn, { force: true }).catch(() => {});
    await fs.rm(tmpOut, { force: true }).catch(() => {});
  }
}

export function getStickerPack() {
  const stickerCfg = (config && config.sticker) || {};
  return {
    packname: String(stickerCfg.packName || config.botName || 'Valas Bot'),
    author: String(stickerCfg.author || config.botName || 'Valas Bot'),
  };
}

export async function addExif(webpSticker, packname, author, categories = [''], extra = {}) {
  const defaults = getStickerPack();
  const img = new webp.Image();
  const json = {
    'sticker-pack-id': Crypto.randomBytes(32).toString('hex'),
    'sticker-pack-name': packname ?? defaults.packname,
    'sticker-pack-publisher': author ?? defaults.author,
    emojis: categories,
    ...extra,
  };
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
  const exif = Buffer.concat([exifAttr, jsonBuffer]);
  exif.writeUIntLE(jsonBuffer.length, 14, 4);
  await img.load(webpSticker);
  img.exif = exif;
  return await img.save(null);
}

export async function makeSticker(buffer, mime, { packname, author } = {}) {
  const type = String(mime || '');
  let webpBuf;
  if (/webp/.test(type)) webpBuf = buffer;
  else if (/image/.test(type)) webpBuf = await imageToWebp(buffer);
  else if (/video/.test(type)) webpBuf = await videoToWebp(buffer);
  else throw new Error('Media harus berupa gambar, video, atau sticker');
  const sticker = await addExif(webpBuf, packname, author);
  if (sticker.length > MAX_STICKER_BYTES) {
    throw new Error(
      `Sticker hasil terlalu besar (${(sticker.length / 1024 / 1024).toFixed(2)} MB, batas WhatsApp ~1 MB).`,
    );
  }
  return sticker;
}

export async function webpToPng(buffer) {
  return sharp(buffer).png().toBuffer();
}
