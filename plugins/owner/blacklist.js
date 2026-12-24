import config from '../../settings.js';
import { addBlacklist, getBlacklist, removeBlacklist } from '../../lib/blacklist.js';
import { getBotJid, isOwner } from '../../lib/state.js';
import { argsText, digits, normalizeNumberId, resolveTargetJids, sendText } from '../../lib/myfunct.js';

function jidUserDariCtx(ctx) {
  const hasilResolve = resolveTargetJids(ctx)[0];
  if (hasilResolve) return hasilResolve;
  const nomor = normalizeNumberId(argsText(ctx));
  return nomor ? `${nomor}@s.whatsapp.net` : '';
}

export default {
  name: 'blacklist',
  aliases: ['bl'],
  category: 'Owner',
  description: 'Blokir user/grup dari bot: .bl add/del @user, addgroup/delgroup, list',
  ownerOnly: true,
  run: async (ctx) => {
    const p = ctx.prefix || config.mainPrefix;
    const sub = String(ctx.args?.[0] || '').toLowerCase();

    if (!sub || sub === 'list') {
      const data = getBlacklist();
      const baris = [
        `🚫 *BLACKLIST*`,
        '',
        `👤 User (${data.users.length}):`,
        ...(data.users.length ? data.users.map((u) => `- @${digits(u)}`) : ['  (kosong)']),
        '',
        `👥 Grup (${data.groups.length}):`,
        ...(data.groups.length ? data.groups.map((g) => `- ${g}`) : ['  (kosong)']),
      ];
      return sendText(ctx, baris.join('\n'), data.users);
    }

    if (sub === 'add') {
      const target = jidUserDariCtx(ctx);
      if (!target) return ctx.reply('❌ Tag atau reply user.');
      if (isOwner([target])) return ctx.reply('❌ Owner bot nggak bisa di-blacklist.');
      if (digits(target) === digits(getBotJid())) return ctx.reply('❌ Botnya sendiri nggak bisa di-blacklist.');
      const hasil = addBlacklist(target, 'user');
      if (!hasil.ok) return ctx.reply(`❌ @${digits(target)} sudah ada di blacklist.`);
      return sendText(ctx, `✅ @${digits(target)} ditambahkan ke blacklist.`, [target]);
    }

    if (sub === 'del') {
      const target = jidUserDariCtx(ctx);
      if (!target) return ctx.reply('❌ Tag atau reply user.');
      const hasil = removeBlacklist(target, 'user');
      if (!hasil.ok) return ctx.reply(`❌ @${digits(target)} memang nggak ada di blacklist.`);
      return sendText(ctx, `✅ @${digits(target)} dihapus dari blacklist.`, [target]);
    }

    if (sub === 'addgroup') {
      const argumen = String(ctx.args?.[1] || '').trim();
      if (!argumen) {
        return ctx.reply(`❌ Kasih JID grup atau link undangannya. Contoh: ${p}bl addgroup https://chat.whatsapp.com/xxxxx`);
      }

      let jidGrup = '';
      if (argumen.endsWith('@g.us')) {
        jidGrup = argumen;
      } else {
        const kode = argumen.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
        if (!kode) return ctx.reply('❌ Itu bukan link undangan WhatsApp yang bener.');
        try {
          const info = await ctx.client.group.queryGroupInviteInfo(kode[1]);
          jidGrup = info?.jid || '';
        } catch (err) {
          return ctx.reply(`❌ Link grupnya gagal dibaca: ${err?.message ?? err}`);
        }
        if (!jidGrup) return ctx.reply('❌ Link grupnya nggak bisa ketahuan grup mana.');
      }

      const hasil = addBlacklist(jidGrup, 'group');
      if (!hasil.ok) return ctx.reply(`❌ Grup itu memang sudah ada di blacklist.`);
      return ctx.reply(`✅ Grup (${jidGrup}) ditambahkan ke blacklist.`);
    }

    if (sub === 'delgroup') {
      const argumen = String(ctx.args?.[1] || '').trim();
      if (!digits(argumen)) return ctx.reply(`❌ Formatnya: ${p}bl delgroup <jid@g.us>`);
      const jidGrup = argumen.endsWith('@g.us') ? argumen : `${digits(argumen)}@g.us`;
      const hasil = removeBlacklist(jidGrup, 'group');
      if (!hasil.ok) return ctx.reply(`❌ Grup itu memang nggak ada di blacklist.`);
      return ctx.reply('✅ Grup dihapus dari blacklist.');
    }

    return ctx.reply('❌ Subcommand tidak dikenal. Ketik .bl list');
  },
};
