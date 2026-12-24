import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markShutdown } from '../../lib/connectionManager.js';
import { argsText, sendButtons } from '../../lib/myfunct.js';

const BERKAS_TUNDA = join(
  dirname(fileURLToPath(import.meta.url)),
  '..', '..', 'data', 'pending_restart.json',
);

function catatPending(ctx) {
  try {
    mkdirSync(dirname(BERKAS_TUNDA), { recursive: true });
    writeFileSync(
      BERKAS_TUNDA,
      JSON.stringify({ chat: ctx.chat, pushName: ctx.pushName || 'Owner', at: Date.now() }, null, 2),
    );
  } catch {}
}

async function eksekusiRestart(ctx) {
  catatPending(ctx);
  await ctx.reply('Baik, saya matikan dulu. Nanti saya kabari kalau sudah tersambung lagi.');

  setTimeout(async () => {
    try {
      markShutdown();
      await Promise.race([
        ctx.client.disconnect().catch(() => {}),
        new Promise((selesai) => setTimeout(selesai, 5000)),
      ]);
    } catch {}

    const diBawahPm2 = Boolean(
      process.env.PM2_HOME ||
        process.env.pm_id !== undefined ||
        process.env.NODE_APP_INSTANCE !== undefined,
    );
    if (!diBawahPm2) {
      try {
        spawn(process.argv[0], process.argv.slice(1), { detached: true, stdio: 'inherit' }).unref();
      } catch {}
    }
    process.exit(0);
  }, 2000);
}

export default {
  name: 'restart',
  aliases: [],
  category: 'Owner',
  description: 'Mulai ulang bot (pakai konfirmasi tombol)',
  ownerOnly: true,
  run: async (ctx) => {
    const sub = argsText(ctx).toLowerCase();
    if (sub === 'yes') return eksekusiRestart(ctx);
    if (sub === 'no') return ctx.reply('Baik, dibatalkan.');

    return sendButtons(ctx, {
      title: 'RESTART BOT',
      body: 'Sesi tetap tersimpan, jadi tidak perlu pairing lagi. Lanjutkan?',
      buttons: [
        { label: 'Ya', id: 'restart yes' },
        { label: 'Batal', id: 'restart no' },
      ],
    });
  },
};
