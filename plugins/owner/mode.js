import { setMode } from '../../lib/state.js';

export default {
  name: 'public',
  aliases: ['self'],
  category: 'Owner',
  description: 'Atur mode bot: .public untuk semua orang, .self khusus owner',
  ownerOnly: true,
  run: async (ctx) => {
    const perintah = String(ctx.command || 'public').toLowerCase();
    const tujuan = perintah === 'self' ? 'self' : 'public';

    setMode(tujuan);
    return ctx.reply(tujuan === 'public' ? 'Success To Public Mode' : 'Success To Self Mode');
  },
};
