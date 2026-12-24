import qrcode from 'qrcode-terminal';
import { logger } from './logger.js';
import { colors } from './colors.js';
import { printSeparator } from './ui.js';

export function setupQR(client) {
  client.on('auth_qr', ({ qr, ttlMs }) => {
    printSeparator('SCAN QR');
    qrcode.generate(qr, { small: true });
    console.log('');
    console.log(`${colors.yellow('  QR berlaku')} ${colors.bold(colors.white(`${Math.round(ttlMs / 1000)} detik`))}`);
    console.log(colors.white('  WhatsApp -> Perangkat tertaut -> Tautkan perangkat'));
    console.log('');
  });

  client.on('auth_paired', ({ credentials }) => {
    logger.success(`QR berhasil sebagai ${credentials?.meJid ?? 'unknown'}`);
  });
}
