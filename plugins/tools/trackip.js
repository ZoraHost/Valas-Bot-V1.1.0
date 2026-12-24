import config from '../../settings.js';
import { cariInfoIp } from '../../scrape/tools/trackip.js';
import { argsText, react } from '../../lib/myfunct.js';

export default {
  name: 'trackip',
  aliases: ['cekip', 'ipinfo'],
  category: 'Tools',
  description: 'Cari lokasi dan info dari IP atau domain',
  run: async (ctx) => {
    const target = argsText(ctx).trim().split(/\s+/)[0] || '';
    if (!target) {
      return ctx.reply(`Ketik IP atau domainnya.\nContoh: ${config.mainPrefix}trackip 112.90.150.204`);
    }
    await react(ctx, '⏳');
    try {
      const d = await cariInfoIp(target);
      const tz = d.timezone;
      const baris = [
        `IP: ${d.ip || target}`,
        `Negara: ${d.country || '-'}${d.country_code ? ` (${d.country_code})` : ''}`,
        `Wilayah: ${d.region || '-'}`,
        `Kota: ${d.city || '-'}`,
        `ISP: ${d.connection?.isp || '-'}`,
        `Organisasi: ${d.connection?.org || '-'}`,
        `Zona waktu: ${tz?.id || '-'}${tz?.utc ? ` (${tz.utc})` : ''}`,
        `Koordinat: ${d.latitude ?? '-'}, ${d.longitude ?? '-'}`,
      ];
      await react(ctx, '✅');
      return ctx.reply(baris.join('\n'));
    } catch (err) {
      console.error('[TRACKIP]', err);
      await react(ctx, '❌');
      if (/tidak ditemukan/i.test(String(err?.message || ''))) {
        return ctx.reply('IP atau domain itu tidak ketemu. Coba yang lain.');
      }
      return ctx.reply(`❌ Gagal: ${err?.message ?? err}`);
    }
  },
};
