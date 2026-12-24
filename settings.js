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

export default {

  // Setting Bot
  botName: 'Valas Bot',

  mode: 'public',
  autoRead: false,

  prefixes: ['.', '!', '/', '#'],
  mainPrefix: '.',
  noPrefix: false,

  // Setting Sticker
  sticker: {
    packName: 'Made With',
    author: 'Valas Bot',
  },

  // Setting Thumbnail
  menuThumbnail: 'https://raw.githubusercontent.com/ZoraHost/Thumbnail-Bot/refs/heads/main/thumbnail.jpg',

  // Setting  Grup Teks
  groupAnnounce: {
    canvas: true,
    welcome: {
      enabled: true,
      text: '*Welcome*\n\nHalo {user}, selamat datang di *{group}*.\n\nMember ke-{count}\n{time}\n\n_Semoga betah ya.',
    },
    left: {
      enabled: true,
      text: '*Goodbye*\n\n{user} telah keluar dari *{group}*.\n\nSisa {count} member\n{time}\n\n_Semoga sukses di tempat baru.',
    },
    promote: {
      enabled: true,
      text: '*Promote*\n\n{user} sekarang jadi admin di *{group}*.\n\nOleh: {actor}\n{time}',
    },
    demote: {
      enabled: true,
      text: '*Demote*\n\n{user} bukan admin lagi di *{group}*.\n\nOleh: {actor}\n{time}'
    },
  },

  // Setting Owner
  staff: [
    { number: '6282124186488', role: 'owner', label: 'Zora' },
  ],


  // Setting Koneksi
  reconnect: {
    maxAttempts: 10,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
  },

  // Setting Pesan
  messages: {
    error: 'Terjadi kesalahan, coba lagi nanti.',
    ownerOnly: 'Fitur ini khusus owner.',
    groupOnly: 'Fitur ini khusus grup.',
    adminOnly: 'Fitur ini khusus admin grup.',
    botAdmin: 'Jadikan bot sebagai admin grup terlebih dahulu.',
    notFound: 'Command tidak ditemukan.',
  },

  // Setting Log
  logLevel: 'info',
  libraryLogLevel: 'error',
};
