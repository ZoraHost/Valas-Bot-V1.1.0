import { exec } from 'node:child_process';
import { inspect, promisify } from 'node:util';
import config from '../../settings.js';
import { argsText, react, sendQuickButtons } from '../../lib/myfunct.js';

const execShell = promisify(exec);

function rapikanHasil(nilai) {
  const teks = typeof nilai === 'string' ? nilai : inspect(nilai, { depth: null, breakLength: 100 });
  return teks || '(nggak ada keluarannya)';
}

async function kirimMenuEval(ctx) {
  const p = ctx.prefix || config.mainPrefix;
  const body =
    `Jalankan kode langsung dari chat ini.\n\n` +
    `- Awali > buat pernyataan, contohnya > console.log("halo")\n` +
    `- Awali => buat ekspresi singkat, contohnya => 1 + 1\n` +
    `- Awali $ buat perintah shell\n` +
    `- Atau pakai ${p}eval <kode>\n\n` +
    `Tombol di bawah buat langsung mencoba shell, atau ketik sendiri.`;
  const terkirim = await sendQuickButtons(ctx, {
    title: 'EVAL',
    body,
    buttons: [
      { label: 'Coba shell', id: '$ echo halo' },
    ],
  });
  if (!terkirim) {
    await ctx.reply(`${body}\n\nContoh:\n=> 1 + 1\n> console.log("halo dari eval")\n$ echo halo`);
  }
  return true;
}

async function jalankanJs(ctx, kode, mode) {
  const { client, sock, conn, reply, chat, sender, args } = ctx;
  const m = ctx;
  const text = argsText(ctx);

  if (mode === 'expr') return rapikanHasil(await eval(kode));

  let hasil = await eval(`(async () => { ${kode} })()`);
  if (hasil === undefined) {
    try {
      hasil = await eval(kode);
    } catch {}
  }
  return rapikanHasil(hasil);
}

async function jalankanShell(perintah) {
  const { stdout, stderr } = await execShell(perintah, { timeout: 30000, maxBuffer: 1024 * 1024 });
  if (stderr) return String(stderr);
  if (stdout) return String(stdout);
  return '(perintahnya diam aja, nggak ada output)';
}

export default {
  name: 'eval',
  aliases: ['ev', 'js', 'shell', 'exec', 'sh'],
  category: 'Owner',
  description: 'Jalankan kode JavaScript/shell (owner) — trigger: > kode, => ekspresi, $ perintah',
  customPrefix: true,
  ownerOnly: true,
  run: async (ctx) => {
    if (!ctx.isOwner) return false;

    const mentah = String(ctx.text || '').trim();
    const perintah = String(ctx.command || '').toLowerCase();

    let mode = null;
    let kode = '';
    if (mentah.startsWith('=>')) {
      mode = 'expr';
      kode = mentah.slice(2).trim();
    } else if (mentah.startsWith('>')) {
      mode = 'stmt';
      kode = mentah.slice(1).trim();
    } else if (mentah.startsWith('$')) {
      mode = 'shell';
      kode = mentah.slice(1).trim();
    } else if (['eval', 'ev', 'js'].includes(perintah)) {
      mode = 'stmt';
      kode = argsText(ctx);
    } else if (['shell', 'exec', 'sh'].includes(perintah)) {
      mode = 'shell';
      kode = argsText(ctx);
    } else {
      return false;
    }

    if (!kode) {
      return kirimMenuEval(ctx);
    }

    await react(ctx, '⏳');
    try {
      const hasil = mode === 'shell' ? await jalankanShell(kode) : await jalankanJs(ctx, kode, mode);
      await react(ctx, '✅');
      await ctx.reply(hasil);
      return true;
    } catch (err) {
      await react(ctx, '❌');
      console.error('[EVAL]', err?.stack || err?.message || err);
      await ctx.reply(`❌ Error: ${err?.message ?? err}`);
      return true;
    }
  },
};
