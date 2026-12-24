import { logger } from './logger.js';
import { colors } from './colors.js';
import { printSeparator } from './ui.js';

const CROCKFORD_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTVWXYZ';

function validateCode(raw) {
  const code = String(raw ?? '').replace(/-/g, '').trim().toUpperCase();
  if (!code) return undefined;

  if (code.length !== 8) {
    logger.warn(`customCode "${raw}" tidak valid, harus 8 karakter`);
    return undefined;
  }

  for (const char of code) {
    if (!CROCKFORD_ALPHABET.includes(char)) {
      logger.warn(
        `customCode "${raw}" mengandung karakter tidak valid "${char}" ` +
          '(pakai 1-9, A-Z tanpa I/O/U)',
      );
      return undefined;
    }
  }

  return code;
}

export function setupPairing(client, options) {
  let requested = false;

  async function requestCode(force = false) {
    if (requested && !force) return false;
    requested = true;

    const customCode = validateCode(options.customCode);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      try {
        const state = client.auth.getState();
        if (state?.registered) return true;

        const issued = await client.auth.requestPairingCode(
          options.phoneNumber,
          true,
          customCode,
        );

        const pretty = issued.match(/.{1,4}/g)?.join('-') ?? issued;
        printSeparator('KODE PAIRING KAMU');
        console.log(colors.bgGreen(colors.white(colors.bold(`        ${pretty}        `))));
        console.log('');
        console.log(`${colors.gray('  Nomor :')} ${colors.white(options.phoneNumber)}`);
        console.log(colors.yellow('  Cara pakai:'));
        console.log(colors.white('  1. Buka WhatsApp'));
        console.log(colors.white('  2. Settings -> Perangkat Tertaut'));
        console.log(colors.white('  3. Tautkan Perangkat'));
        console.log(colors.white('  4. Pilih "Tautkan dengan nomor telepon"'));
        console.log(colors.white('  5. Masukkan kode di atas'));
        console.log('');

        return true;
      } catch (error) {
        const message = error?.message ?? String(error);

        if (message.includes('not connected') && attempt < 5) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }

        logger.error(`Gagal meminta pairing code: ${message}`);
        requested = false;
        return false;
      }
    }

    requested = false;
    return false;
  }

  client.on('auth_passkey_required', ({ hasSigner }) => {
    if (!hasSigner) logger.warn('Akun ini membutuhkan passkey, pairing tidak bisa dilanjutkan');
  });

  return () => requestCode(false);
}
