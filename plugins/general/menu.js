//<================================================>//
/*
                 [ VALAS BASE ]

            < SCRIPT BASE BY ZORA >

         ┏⊱┈┈┈┈┈┈┈┈┈┈WARNING┈┈┈┈┈┈┈┈┈┈┈┈
         ╎☞ Script Ini Gratis! Bukan Untuk Di Jual
         ╎☞ Recode/Reupload?
         ╎☞ Tag Me @ZoraHost
         ╚┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
*/
//<================================================>//

import sharp from 'sharp';
import config from '../../settings.js';
import { listByCategory } from '../../lib/loader.js';
import { proto } from 'zapo-js';
import { fetchBuffer } from '../../lib/myfunct.js';

function formatRuntime(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hari = Math.floor(sec / 86400);
  const jam = Math.floor((sec % 86400) / 3600);
  const menit = Math.floor((sec % 3600) / 60);
  const detik = sec % 60;
  const parts = [];
  if (hari) parts.push(`${hari} hari`);
  if (jam) parts.push(`${jam} jam`);
  if (menit) parts.push(`${menit} menit`);
  parts.push(`${detik} detik`);
  return parts.join(' ');
}

function greetingByWib() {
  const hour = Number(
    new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }),
  );
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function buildText(ctx) {
  const firstStaff = (config.staff ?? []).find((m) => m.role === 'owner');
  const statusUser = ctx?.isOwner ? 'Owner' : ctx?.isPremium ? 'Premium' : 'Free';
  const modeBot = config.mode === 'self' ? 'Self' : 'Public';
  const wib = new Date().toLocaleTimeString('en-GB', {
    timeZone: config.timeZone ?? 'Asia/Jakarta',
    hour12: false,
  });
  const readmore = String.fromCharCode(8206).repeat(4001);

  const info = `
Halo ${ctx?.pushName || 'kak'}, ${greetingByWib()} 👋

> INFORMASI BOT

- Bot      : ${config.botName}
- Creator  : ${firstStaff?.label || 'Owner'}
- Time     : ${wib}
- Status   : ${statusUser}
- Mode     : ${modeBot}
- Runtime  : ${formatRuntime(process.uptime())}

${readmore}`;

  const lines = [info];

  for (const { category, features } of listByCategory()) {
    lines.push('', `> ${category}`);
    for (const { name } of features) lines.push(`${config.mainPrefix}${name}`);
  }

  return lines.join('\n');
}

async function ambilThumbBuffer() {
  const url = String(config.menuThumbnail || '').trim();
  if (!url) return null;

  try {
    const raw = await fetchBuffer(url, { timeoutMs: 15000, maxBytes: 4 * 1024 * 1024 });
    return await sharp(raw)
      .resize(300, 300, { fit: 'cover' })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch (error) {
    console.error(`[MENU] gagal ambil thumbnail: ${error?.message ?? error}`);
    return null;
  }
}

async function buildHeaderImage(client, jpeg) {
  try {
    const up = await client.message.upload(jpeg, { type: 'image', mimetype: 'image/jpeg' });
    let sampulMenu = up.jpegThumbnail || null;
    if (!sampulMenu) {
      try {
        sampulMenu = await sharp(jpeg)
          .resize(100, 100, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 60 })
          .toBuffer();
      } catch {}
    }
    return {
      url: up.url,
      directPath: up.directPath,
      mediaKey: up.mediaKey,
      mimetype: 'image/jpeg',
      fileSha256: up.fileSha256,
      fileEncSha256: up.fileEncSha256,
      fileLength: up.fileLength,
      mediaKeyTimestamp: up.mediaKeyTimestamp ?? Math.floor(Date.now() / 1000),
      ...(sampulMenu ? { jpegThumbnail: sampulMenu } : {}),
      width: 300,
      height: 300,
    };
  } catch (error) {
    console.error(`[MENU] gagal upload thumbnail: ${error?.message ?? error}`);
    return null;
  }
}

export default {
  name: 'menu',
  aliases: ['help'],
  description: 'Daftar command',
  run: async (ctx) => {
    const text = buildText(ctx);
    const tombolMenu = [
      {
        buttonId: 'ping',
        buttonText: { displayText: 'Ping' },
        type: proto.Message.ButtonsMessage.Button.Type.RESPONSE,
      },
      {
        buttonId: 'owner',
        buttonText: { displayText: 'Owner' },
        type: proto.Message.ButtonsMessage.Button.Type.RESPONSE,
      },
    ];

    const thumb = await ambilThumbBuffer();
    if (thumb?.length) {
      try {
        await ctx.reply({
          buttonsMessage: {
            contentText: text,
            footerText: `${config.botName} • mode ${config.mode}`,
            headerType: proto.Message.ButtonsMessage.HeaderType.LOCATION,
            locationMessage: {
              degreesLatitude: 0,
              degreesLongitude: 0,
              name: config.botName,
              address: `Menampilkan Menu ${config.botName}`,
              jpegThumbnail: thumb,
            },
            buttons: tombolMenu,
            contextInfo: {
              mentionedJid: [ctx.sender].filter(Boolean),
              forwardingScore: 999,
              isForwarded: true,
            },
          },
        });
        return;
      } catch {}
    }

    const headerImage = thumb?.length ? await buildHeaderImage(ctx.client, thumb) : null;

    const buttonsContent = {
      buttonsMessage: {
        contentText: text,
        footerText: `${config.botName} • mode ${config.mode}`,
        headerType: headerImage
          ? proto.Message.ButtonsMessage.HeaderType.IMAGE
          : proto.Message.ButtonsMessage.HeaderType.TEXT,
        text: 'MENU',
        ...(headerImage ? { imageMessage: headerImage } : {}),
        buttons: tombolMenu,
      },
    };

    try {
      await ctx.reply(buttonsContent);
    } catch {
      await ctx.reply(text);
    }
  },
};
