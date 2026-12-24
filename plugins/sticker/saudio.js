import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import config from '../../settings.js';
import { imageToWebp, MAX_STICKER_BYTES } from '../../lib/sticker.js';
import {
  animatedWebpFromVideo,
  applyStickerExif,
  extractIdentityPair,
  extractNestedStickerAudio,
  getOwnMedia,
  getQuoted,
  parseWebp,
  probeMedia,
  react,
  relayMessage,
  sendButtons,
  toOpus,
  toWaveform,
  uploadMedia,
} from '../../lib/myfunct.js';

const UMUR_SESI = 5 * 60 * 1000;
const MAKS_DETIK_ANIMASI = 30;
const MAKS_DETIK_STATIS = 30;
const sesiAudio = globalThis.__audioStickerSessions || (globalThis.__audioStickerSessions = new Map());

function kunciSesi(ctx) {
  const pasangan = extractIdentityPair({
    ...(ctx?.key || {}),
    participant: ctx?.key?.participant || ctx?.sender,
  });
  const idTerurut = [pasangan.lidJid, pasangan.pnJid].filter(Boolean).sort();
  const identitas = idTerurut.length ? idTerurut.join('|') : ctx?.sender || '';
  return `${ctx?.chat || ''}::${identitas}`;
}

function bacaMeta(args = []) {
  let crop = false;
  let videoOtomatis = false;
  const sisaKata = [];
  for (const kata of args) {
    const kecil = String(kata).toLowerCase();
    if (kecil === 'crop' || kecil === '1:1') crop = true;
    else if (kecil === 'auto' || kecil === '1') videoOtomatis = true;
    else sisaKata.push(kata);
  }
  const meta = {
    ...(crop ? { crop: true } : {}),
    ...(videoOtomatis ? { autoVideo: true } : {}),
  };
  const teksSisa = sisaKata.join(' ').trim();
  if (!teksSisa) return meta;
  const [packName, author] = teksSisa.split('|').map((s) => s.trim());
  return {
    ...meta,
    ...(packName ? { packName } : {}),
    ...(author ? { author } : {}),
  };
}

const bawaanMeta = (sesi) => (sesi?.meta ? { meta: sesi.meta } : {});

function simpanSesi(ctx, data) {
  const kunci = kunciSesi(ctx);
  const lama = sesiAudio.get(kunci);
  if (lama?.timer) clearTimeout(lama.timer);
  const sesi = {
    ...data,
    chat: ctx.chat,
    sender: ctx.sender,
    kedaluwarsa: Date.now() + UMUR_SESI,
    timer: setTimeout(() => {
      if (sesiAudio.get(kunci) === sesi) sesiAudio.delete(kunci);
    }, UMUR_SESI),
  };
  sesi.timer.unref?.();
  sesiAudio.set(kunci, sesi);
  return sesi;
}

function ambilSesi(ctx) {
  const kunci = kunciSesi(ctx);
  const sesi = sesiAudio.get(kunci);
  if (!sesi) return null;
  if (Date.now() > sesi.kedaluwarsa) {
    if (sesi.timer) clearTimeout(sesi.timer);
    sesiAudio.delete(kunci);
    return null;
  }
  return sesi;
}

function hapusSesi(ctx) {
  const kunci = kunciSesi(ctx);
  const sesi = sesiAudio.get(kunci);
  if (sesi?.timer) clearTimeout(sesi.timer);
  sesiAudio.delete(kunci);
}

function golongkan(sumber) {
  const tipe = String(sumber?.type || '').toLowerCase();
  const mime = String(sumber?.mime || '').toLowerCase();
  if (tipe === 'sticker' || tipe === 'stickerMessage' || mime.startsWith('image/')) return 'image';
  if (tipe === 'audio' || tipe === 'ptt' || tipe === 'audioMessage' || mime.startsWith('audio/')) return 'audio';
  if (tipe === 'video' || tipe === 'ptv' || tipe === 'videoMessage' || mime.startsWith('video/')) return 'video';
  return null;
}

async function kumpulkanSumber(ctx) {
  const hasil = [];
  let gagalUnduh = null;

  const unduhSatu = async (pesan, tipe, mime, asal) => {
    const golongan = golongkan({ type: tipe, mime });
    if (!golongan) return;
    try {
      const buffer = Buffer.from(await ctx.client.message.downloadBytes(pesan));
      if (buffer.length) hasil.push({ buffer, mime, type: tipe, kind: golongan, origin: asal });
    } catch (err) {
      console.error('[SAUDIO] gagal ngunduh media:', err?.message || err);
      if (!gagalUnduh && (golongan === 'video' || golongan === 'audio')) gagalUnduh = golongan;
    }
  };

  const kutipan = getQuoted(ctx);
  if (kutipan.quotedMessage) await unduhSatu(kutipan.quotedMessage, kutipan.type, kutipan.mime, 'quoted');

  const punyaSendiri = getOwnMedia(ctx);
  if (punyaSendiri.message) await unduhSatu(punyaSendiri.message, punyaSendiri.type, punyaSendiri.mime, 'current');

  hasil.gagalUnduh = gagalUnduh;
  const sudahAdaSuara = hasil.some((s) => s.kind === 'audio' || s.kind === 'video');
  if (!sudahAdaSuara) {
    const audioDiStiker = await extractNestedStickerAudio(ctx).catch(() => null);
    if (audioDiStiker?.buffer?.length) {
      hasil.push({
        buffer: audioDiStiker.buffer,
        mime: audioDiStiker.mime,
        type: 'audioMessage',
        kind: 'audio',
        origin: 'quoted-sticker-audio',
      });
    }
  }

  return hasil;
}

const iniWebp = (b) =>
  Buffer.isBuffer(b) &&
  b.length > 12 &&
  b.toString('ascii', 0, 4) === 'RIFF' &&
  b.toString('ascii', 8, 12) === 'WEBP';

async function potongKotakWebp(webpBuf) {
  const { data, info } = await sharp(webpBuf, { page: 0 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const pixelBatas = (x, y) => {
    const i = (y * w + x) * 4;
    if (data[i + 3] <= 10) return true;
    return data[i] <= 18 && data[i + 1] <= 18 && data[i + 2] <= 18;
  };
  const barisSemuaBatas = (y) => {
    for (let x = 0; x < w; x++) if (!pixelBatas(x, y)) return false;
    return true;
  };
  const kolomSemuaBatas = (x, y0, y1) => {
    for (let y = y0; y <= y1; y++) if (!pixelBatas(x, y)) return false;
    return true;
  };

  let atas = 0;
  let bawah = h - 1;
  let kiri = 0;
  let kanan = w - 1;
  while (atas < bawah && barisSemuaBatas(atas)) atas++;
  while (bawah > atas && barisSemuaBatas(bawah)) bawah--;
  while (kiri < kanan && kolomSemuaBatas(kiri, atas, bawah)) kiri++;
  while (kanan > kiri && kolomSemuaBatas(kanan, atas, bawah)) kanan--;

  const lebarIsi = kanan - kiri + 1;
  const tinggiIsi = bawah - atas + 1;
  const trimBoleh = lebarIsi >= 32 && tinggiIsi >= 32 && (lebarIsi < w || tinggiIsi < h);

  for (const kualitas of [75, 60, 45]) {
    let pipa = sharp(webpBuf, { animated: true });
    if (trimBoleh) pipa = pipa.extract({ left: kiri, top: atas, width: lebarIsi, height: tinggiIsi });
    const keluar = await pipa
      .resize(320, 320, { fit: 'cover', position: 'centre', kernel: 'lanczos3' })
      .webp({ quality: kualitas, effort: 4, loop: 0 })
      .toBuffer();
    if (keluar.length <= MAX_STICKER_BYTES || kualitas === 45) return keluar;
  }
  return webpBuf;
}

async function jadikanWebp(sumber, { crop = false } = {}) {
  if (sumber.kind === 'video') {
    return animatedWebpFromVideo(sumber.buffer, { maxSeconds: MAKS_DETIK_ANIMASI });
  }
  if (iniWebp(sumber.buffer)) {
    return crop ? potongKotakWebp(sumber.buffer) : sumber.buffer;
  }
  const hasil = await imageToWebp(sumber.buffer);
  return crop ? potongKotakWebp(hasil) : hasil;
}

function panjangFramePertama(buf) {
  if (!iniWebp(buf)) return null;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const ukuran = buf.readUInt32LE(offset + 4);
    const ujung = offset + 8 + ukuran + (ukuran % 2);
    if (ujung > buf.length) return null;
    if (id === 'ANMF') return ujung;
    offset = ujung;
  }
  return null;
}

async function kirimAudioStiker(ctx, sumberStiker, sumberAudio, meta = {}) {
  const webpMentah = await jadikanWebp(sumberStiker, { crop: !!meta?.crop });
  const infoWebp = parseWebp(webpMentah);
  if (!infoWebp) throw new Error('Gambar tidak valid.');

  let bufferWebp = webpMentah;
  try {
    bufferWebp = await applyStickerExif(webpMentah, meta);
  } catch (err) {
    console.warn('[SAUDIO] EXIF gagal ditempel, pakai stiker polos:', err?.message ?? err);
  }

  const batasDetik = infoWebp.isAnimated ? MAKS_DETIK_ANIMASI : MAKS_DETIK_STATIS;
  const audioOgg = sumberAudio.buffer.subarray(0, 4).toString('ascii') === 'OggS';
  const probeAsli = audioOgg ? await probeMedia(sumberAudio.buffer).catch(() => null) : null;

  let opus;
  if (audioOgg && probeAsli?.durationSec != null && probeAsli.durationSec <= batasDetik + 0.1) {
    opus = {
      buf: sumberAudio.buffer,
      mimetype: 'audio/ogg; codecs=opus',
      seconds: Math.ceil(probeAsli.durationSec),
    };
  } else {
    opus = await toOpus(sumberAudio.buffer, batasDetik);
    if (opus.seconds == null) {
      const probeHasil = await probeMedia(opus.buf).catch(() => null);
      if (probeHasil?.durationSec != null) opus.seconds = Math.ceil(probeHasil.durationSec);
    }
  }

  const janjiWaveform = toWaveform(opus.buf).catch(() => null);
  const panjangFrame = infoWebp.isAnimated ? panjangFramePertama(bufferWebp) : null;
  const janjiThumbnail = sharp(bufferWebp)
    .resize(100, 100, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer()
    .catch(() => null);

  const [audioUnggah, stikerUnggah, waveform, thumbnailPng] = await Promise.all([
    uploadMedia(ctx, opus.buf, 'ptt', opus.mimetype),
    uploadMedia(
      ctx,
      bufferWebp,
      'sticker',
      'image/webp',
      panjangFrame != null ? { firstFrameLength: panjangFrame } : {},
    ),
    janjiWaveform,
    janjiThumbnail,
  ]);
  if (!audioUnggah?.directPath || !stikerUnggah?.directPath) {
    throw new Error('upload medianya gagal (directPath tidak ada)');
  }

  const infoDomain = (kunciMedia) => ({ mediaKeyDomain: 1, e2EeMediaKey: kunciMedia });

  const audioMessage = {
    url: audioUnggah.url,
    mimetype: opus.mimetype,
    fileSha256: audioUnggah.fileSha256,
    fileEncSha256: audioUnggah.fileEncSha256,
    fileLength: audioUnggah.fileLength,
    mediaKey: audioUnggah.mediaKey,
    directPath: audioUnggah.directPath,
    mediaKeyTimestamp: audioUnggah.mediaKeyTimestamp || Math.floor(Date.now() / 1000),
    ptt: true,
    ...(opus.seconds != null ? { seconds: opus.seconds } : {}),
    ...(audioUnggah.streamingSidecar ? { streamingSidecar: audioUnggah.streamingSidecar } : {}),
    ...((audioUnggah.waveform || waveform) ? { waveform: audioUnggah.waveform || waveform } : {}),
    contextInfo: { mediaDomainInfo: infoDomain(audioUnggah.mediaKey) },
  };

  const stickerMessage = {
    url: stikerUnggah.url,
    fileSha256: stikerUnggah.fileSha256,
    fileEncSha256: stikerUnggah.fileEncSha256,
    mediaKey: stikerUnggah.mediaKey,
    mimetype: 'image/webp',
    height: infoWebp.height,
    width: infoWebp.width,
    directPath: stikerUnggah.directPath,
    fileLength: stikerUnggah.fileLength,
    mediaKeyTimestamp: stikerUnggah.mediaKeyTimestamp || Math.floor(Date.now() / 1000),
    isAnimated: infoWebp.isAnimated || stikerUnggah.firstFrameLength != null,
    ...(stikerUnggah.firstFrameLength != null ? { firstFrameLength: stikerUnggah.firstFrameLength } : {}),
    ...(stikerUnggah.firstFrameSidecar ? { firstFrameSidecar: stikerUnggah.firstFrameSidecar } : {}),
    ...(thumbnailPng ? { pngThumbnail: thumbnailPng } : {}),
    stickerSentTs: Date.now(),
    audioMessage,
    contextInfo: {
      mediaDomainInfo: infoDomain(stikerUnggah.mediaKey),
      experienceIds: [13001],
    },
  };

  await relayMessage(
    ctx.client,
    ctx.chat,
    { stickerMessage, messageContextInfo: { messageSecret: randomBytes(32) } },
    {
      disableGroupEphemeralAutoInject: true,
      disableDirectEphemeralAutoInject: true,
    },
  );

  return { size: opus.buf.length, seconds: opus.seconds ?? null };
}

async function buatDanKirim(ctx, gambar, audio, meta, konteksLog) {
  await react(ctx, '⏳');
  try {
    await kirimAudioStiker(ctx, gambar, audio, meta);
    hapusSesi(ctx);
    await react(ctx, '✅');
    return true;
  } catch (err) {
    hapusSesi(ctx);
    await react(ctx, '❌');
    console.error(`[SAUDIO] gagal kirim (${konteksLog}):`, err?.stack || err?.message || err);
    const pesan = String(err?.message || err);
    const teks = /Gambar tidak valid/.test(pesan)
      ? '❌ Gambar tidak valid.'
      : /upload|directPath/i.test(pesan)
        ? '❌ Gagal mengunggah audio atau stiker.'
        : /trek audio|opus|convert|ffmpeg/i.test(pesan)
          ? '❌ Gagal memproses audio.'
          : `❌ Gagal membuat audio sticker: ${pesan}`;
    await ctx.reply(teks);
    return true;
  }
}

const teksBantuan = (prefix, command = 'saudio') =>
  `*${prefix + command}* punya 3 cara:\n` +
  `• Kirim/reply video dengan caption *${prefix + command}* (suara diambil dari video)\n` +
  `• Kirim GIF dengan caption *${prefix + command}* sambil reply audio\n` +
  `• Kirim gambar dengan caption *${prefix + command}* sambil reply audio\n\n` +
  `Kustom pack: ${prefix}saudio PackName | Author\n` +
  `Suaranya dipotong otomatis, maksimal 30 detik.`;

const pilihanYa = (teks) => teks === '1' || /^(ya|yes|iy(a|e))$/.test(teks);
const pilihanTidak = (teks) => teks === '0' || /^(no|tidak|nggak|gak)$/.test(teks);

function kataPertama(teksMentah) {
  let t = String(teksMentah || '').trim().toLowerCase();
  for (const prefix of config.prefixes) {
    if (t.startsWith(prefix)) {
      t = t.slice(prefix.length);
      break;
    }
  }
  return t.trim().split(/\s+/)[0] || '';
}

async function tanyaPilihanVideo(ctx, badan) {
  await sendButtons(ctx, {
    title: 'PILIH AUDIO',
    body: badan,
    buttons: [
      { label: 'Pakai Audio Video', id: '1' },
      { label: 'Audio Custom', id: '0' },
    ],
  });
}

const badanPilihanVideo = (detail = false) =>
  detail
    ? 'Suaranya mau diambil dari video ini langsung, atau mau pakai audio custom?\n\n' +
      '- Pakai Audio Video: video jadi stiker animasi, suaranya ikut video\n' +
      '- Audio Custom: video tetap jadi stiker animasi, suaranya kirim sendiri\n\n' +
      'Maksimal 30 detik ya.'
    : 'Sumber audionya video. Pilih lewat tombol di bawah:\nMaksimal 30 detik.';

async function tanganiPilihanVideo(ctx, sesi, jawaban) {
  const buatFrame = async () => ({
    buffer: await animatedWebpFromVideo(sesi.video.buffer, { maxSeconds: MAKS_DETIK_ANIMASI }),
    kind: 'image',
    mime: 'image/webp',
    type: 'stickerMessage',
  });

  if (pilihanYa(jawaban)) {
    const gambar = sesi.image || (await buatFrame().catch(() => null));
    if (!gambar) {
      hapusSesi(ctx);
      await react(ctx, '❌');
      return ctx.reply('❌ Gagal ngambil animasi video itu.');
    }
    return buatDanKirim(ctx, gambar, sesi.video, sesi.meta, 'video');
  }

  if (pilihanTidak(jawaban)) {
    await react(ctx, '⏳');
    try {
      const gambar = sesi.image || (await buatFrame());
      simpanSesi(ctx, { stage: 'audio', image: gambar, ...bawaanMeta(sesi) });
      await react(ctx, '✅');
      await ctx.reply('Oke, sekarang kirim audio/voice note custom-nya.');
      return true;
    } catch (err) {
      hapusSesi(ctx);
      await react(ctx, '❌');
      console.error('[SAUDIO] gagal ambil animasi video:', err?.stack || err?.message || err);
      await ctx.reply(`❌ Gagal ngambil animasi video: ${err?.message || err}`);
      return true;
    }
  }

  await tanyaPilihanVideo(ctx, badanPilihanVideo(false));
  return true;
}

async function tanganiSetAudio(ctx) {
  const sumber = await kumpulkanSumber(ctx);
  const audioManual = sumber.find((s) => s.kind === 'audio');

  if (!audioManual && sumber.gagalUnduh === 'audio') {
    return ctx.reply('❌ Gagal download audio.');
  }
  if (!audioManual) {
    await ctx.reply(
      `Buat nyimpan audio manual: reply audio/voice note-nya pakai ${config.mainPrefix}setaudio, ` +
        `terus kirim gambar/stiker dengan caption ${config.mainPrefix}saudio.`,
    );
    return;
  }

  const sesiLama = ambilSesi(ctx);
  const gambar = sesiLama?.image;
  const meta = sesiLama?.meta || bacaMeta(ctx.args || []);

  if (gambar) {
    return buatDanKirim(ctx, gambar, audioManual, meta, 'setaudio');
  }

  simpanSesi(ctx, {
    stage: 'image',
    audio: audioManual,
    ...(sesiLama?.video ? { video: sesiLama.video } : {}),
    ...(meta ? { meta } : {}),
  });
  await ctx.reply('Audio manualnya sudah disimpan. Tinggal kirim gambar/stiker dengan caption .saudio. Maksimal 30 detik.');
}

function adaSesi(ctx) {
  return Boolean(ambilSesi(ctx));
}

async function run(ctx) {
  const perintah = String(ctx.command || '').toLowerCase();
  if (perintah === 'setaudio') {
    return tanganiSetAudio(ctx);
  }

  const jawaban = kataPertama(ctx.text);
  if (pilihanYa(jawaban) || pilihanTidak(jawaban)) {
    const sesi = ambilSesi(ctx);
    if (sesi?.stage === 'videoChoice') {
      return tanganiPilihanVideo(ctx, sesi, jawaban);
    }
  }

  const sesiLama = ambilSesi(ctx);
  const sumber = await kumpulkanSumber(ctx);
  const metaBaru = bacaMeta(ctx.args || []);
  const meta = Object.keys(metaBaru).length ? metaBaru : sesiLama?.meta;

  if (!sumber.length && !sesiLama?.audio && !sesiLama?.image && !sesiLama?.video) {
    hapusSesi(ctx);
    if (sumber.gagalUnduh === 'video') return ctx.reply('❌ Gagal download video.');
    if (sumber.gagalUnduh === 'audio') return ctx.reply('❌ Gagal download audio.');
    return ctx.reply(teksBantuan(config.mainPrefix, ctx.command || 'saudio'));
  }

  const gambar = sumber.find((s) => s.kind === 'image') || sesiLama?.image;
  const audio = sumber.find((s) => s.kind === 'audio') || sesiLama?.audio;
  const video = sumber.find((s) => s.kind === 'video') || sesiLama?.video;

  if (gambar && audio) {
    return buatDanKirim(ctx, gambar, audio, meta, 'langsung');
  }

  if (video) {
    if ((meta?.crop || meta?.autoVideo) && !gambar && !audio) {
      return buatDanKirim(ctx, video, video, meta, 'video auto');
    }
    simpanSesi(ctx, { stage: 'videoChoice', image: gambar, video, meta });
    return tanyaPilihanVideo(ctx, badanPilihanVideo(true));
  }

  if (gambar && !audio) {
    simpanSesi(ctx, { stage: 'audio', image: gambar, meta });
    return ctx.reply('Gambarnya sudah disimpan. Sekarang kirim audio/voice note yang mau ditempel. Maksimal 30 detik.');
  }

  if (audio && !gambar) {
    simpanSesi(ctx, { stage: 'image', audio, meta });
    return ctx.reply('Audionya sudah disimpan. Sekarang kirim gambar/stiker yang mau dipakai.');
  }

  return ctx.reply(teksBantuan(config.mainPrefix, ctx.command || 'saudio'));
}

async function onMessage(ctx) {
  if (!ctx) return false;

  const sesi = ambilSesi(ctx);
  if (!sesi) return false;

  const jawaban = kataPertama(ctx.text);
  if (sesi.stage === 'videoChoice') {
    return tanganiPilihanVideo(ctx, sesi, jawaban);
  }

  const sumber = await kumpulkanSumber(ctx);
  if (!sumber.length && sumber.gagalUnduh) {
    hapusSesi(ctx);
    await react(ctx, '❌');
    return ctx.reply(sumber.gagalUnduh === 'video' ? '❌ Gagal download video.' : '❌ Gagal download audio.');
  }
  if (!sumber.length) {
    if (sesi.stage === 'audio' || sesi.stage === 'image') {
      await ctx.reply(
        sesi.stage === 'audio'
          ? 'Kirim audio/voice note-nya ya, yang mau ditempel ke stikernya.'
          : 'Kirim gambar/stikernya ya, yang mau ditempeli suara.',
      );
      return true;
    }
    return false;
  }

  const gambar = sesi.image || sumber.find((s) => s.kind === 'image');
  const audio = sesi.audio || sumber.find((s) => s.kind === 'audio');
  const video = sesi.video || sumber.find((s) => s.kind === 'video');

  if (video && !audio && !gambar) {
    simpanSesi(ctx, { stage: 'videoChoice', video, ...bawaanMeta(sesi) });
    await tanyaPilihanVideo(ctx, badanPilihanVideo(false));
    return true;
  }

  if (!gambar) {
    simpanSesi(ctx, {
      stage: 'image',
      ...(audio ? { audio } : {}),
      ...(video ? { video } : {}),
      ...bawaanMeta(sesi),
    });
    await ctx.reply('Kirim gambar/stikernya dulu ya.');
    return true;
  }

  if (!audio && !video) {
    simpanSesi(ctx, { stage: 'audio', image: gambar, ...bawaanMeta(sesi) });
    await ctx.reply('Kirim audio/voice note-nya ya.');
    return true;
  }

  if (video && !audio) {
    simpanSesi(ctx, { stage: 'videoChoice', image: gambar, video, ...bawaanMeta(sesi) });
    await tanyaPilihanVideo(ctx, badanPilihanVideo(false));
    return true;
  }

  return buatDanKirim(ctx, gambar, audio || video, sesi.meta, 'follow-up');
}

export default {
  name: 'saudio',
  aliases: ['as', 'saud', 'audiosticker', 'asticker', 'audsticker', 'stikaudio', 'stickeraudio', 'stikeraudio', 'asw', 'setaudio'],
  category: 'Sticker',
  description: 'Buat audio sticker dari gambar/stiker + audio (atau audio video).',
  hasSession: adaSesi,
  run,
  onMessage,
};
