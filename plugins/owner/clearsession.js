import { existsSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markShutdown } from '../../lib/connectionManager.js';
import config from '../../settings.js';
import { sendButtons } from '../../lib/myfunct.js';

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FOLDER_SESI = join(ROOT_DIR, 'session');

function bedahFolderSesi() {
  if (!existsSync(FOLDER_SESI)) return { jumlah: 0, ukuran: 0, ukuranMB: '0.00', daftar: [] };
  const daftar = [];
  let ukuran = 0;
  const jalan = (folder) => {
    for (const entri of readdirSync(folder, { withFileTypes: true })) {
      const penuh = join(folder, entri.name);
      if (entri.isDirectory()) {
        jalan(penuh);
      } else if (entri.isFile()) {
        const st = statSync(penuh);
        ukuran += st.size;
        daftar.push({ nama: relative(ROOT_DIR, penuh), ukuran: st.size, berubah: st.mtimeMs });
      }
    }
  };
  jalan(FOLDER_SESI);
  return { jumlah: daftar.length, ukuran, ukuranMB: (ukuran / 1024 / 1024).toFixed(2), daftar };
}

function daftarTerbesar(info) {
  return [...info.daftar]
    .sort((a, b) => b.ukuran - a.ukuran)
    .slice(0, 10)
    .map((f, i) => `┃ ${i + 1}. ${f.nama} (${(f.ukuran / 1024).toFixed(1)} KB)`)
    .join('\n');
}

function teksInfo(info) {
  return (
    `*Info sesi*\n\n` +
    `Total file: ${info.jumlah}\n` +
    `Ukuran total: ${info.ukuranMB} MB`
  );
}

export default {
  name: 'clearsession',
  aliases: ['cs', 'clearsesi'],
  category: 'Owner',
  description: 'Info sesi bot; .clearsession all untuk reset sesi (pairing ulang)',
  ownerOnly: true,
  run: async (ctx) => {
    const p = ctx.prefix || '.';
    const mode = (ctx.args?.[0] || '').toLowerCase();
    const sub = (ctx.args?.[1] || '').toLowerCase();

    if (!mode) {
      const info = bedahFolderSesi();
      return sendButtons(ctx, {
        title: 'CLEAR SESSION',
        body:
          `*Info sesi saat ini*\n\n` +
          `Total file: ${info.jumlah}\n` +
          `Ukuran total: ${info.ukuranMB} MB\n\n` +
          `*10 file terbesar:*\n${daftarTerbesar(info) || '┃ (kosong)'}\n\n` +
          `_Pilih aksinya di bawah._`,
        footer: config.botName,
        buttons: [
          { label: 'Info saja', id: 'clearsession info' },
          { label: 'Reset', id: 'clearsession all' },
        ],
      });
    }

    if (mode === 'info') {
      return ctx.reply(teksInfo(bedahFolderSesi()));
    }

    if (mode === 'old' || mode === 'auto') {
      return ctx.reply(
        `Mode ${mode} nggak berlaku di Valas.\n\n` +
          `Sesi di sini berupa satu file SQLite, bukan ratusan file kecil seperti di Baileys. Jadi tidak bisa dibersihkan pelan-pelan tanpa merusak sesi.\n` +
          `Kalau ada masalah, sekalian reset saja pakai ${p}clearsession all (nanti pairing ulang).`,
      );
    }

    if (mode === 'all' || mode === 'reset') {
      if (sub === 'no') return ctx.reply('Baik, dibatalkan.');
      if (sub !== 'yes') {
        return sendButtons(ctx, {
          title: 'RESET SESI',
          body: '*Hapus semuanya sekarang?*\n\nIsi foldernya tidak bisa dikembalikan lagi setelah terhapus.',
          footer: config.botName,
          buttons: [
            { label: 'Ya', id: 'clearsession all yes' },
            { label: 'Batal', id: 'clearsession all no' },
          ],
        });
      }

      await ctx.progress.update('Sedang menghapus file sesi...');

      let terhapus = 0;
      let hematByte = 0;
      try {
        if (existsSync(FOLDER_SESI)) {
          for (const nama of readdirSync(FOLDER_SESI)) {
            if (nama.startsWith('state.sqlite')) {
              const target = join(FOLDER_SESI, nama);
              try {
                hematByte += statSync(target).size;
                unlinkSync(target);
                terhapus += 1;
              } catch {}
            }
          }
        }
      } catch {}
      const sesudah = bedahFolderSesi();

      await ctx.progress.update(
        `*Selesai dibersihkan*\n\n` +
          `Terhapus: ${terhapus} file\n` +
          `Hemat: ${(hematByte / 1024 / 1024).toFixed(2)} MB\n` +
          `Tersisa: ${sesudah.jumlah} file`,
      );
      setTimeout(async () => {
        try {
          markShutdown();
          await Promise.race([
            ctx.client.disconnect().catch(() => {}),
            new Promise((selesai) => setTimeout(selesai, 5000)),
          ]);
        } catch {}
        process.exit(0);
      }, 1500);
      return;
    }

    return ctx.reply('Modenya tidak valid. Ketik `' + p + 'clearsession` buat bantuan.');
  },
};
