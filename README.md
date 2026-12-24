# Valas Bot

Valas Bot adalah bot WhatsApp berbasis zapo-js (Node.js). Fiturnya mencakup menu, downloader, pengelolaan grup, stiker, tools, dan fitur owner. Setiap command diimplementasikan dalam satu file plugin tersendiri, sehingga fitur dapat ditambahkan atau dihapus tanpa memengaruhi fitur lain.

## Instalasi

Persyaratan umum adalah Node.js versi 20.9 atau lebih baru dan Git (opsional apabila berkas diunduh sebagai ZIP dari GitHub). Bot tidak membuka port layanan apa pun, sehingga tidak diperlukan pengaturan firewall atau alokasi port khusus di lingkungan mana pun. Pada saat dijalankan pertama kali, terminal akan menampilkan QR pairing; tautkan perangkat melalui WhatsApp di ponsel (menu Perangkat Tertaut).

### VPS (Linux)

Langkah-langkah berikut menggunakan Ubuntu atau Debian:

```bash
sudo apt update && sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
git clone https://github.com/ZoraHost/Noxa-Base.git
cd Noxa-Base
npm install
pm2 start index.js --name valas-bot
pm2 save && pm2 startup
pm2 logs valas-bot
```

Perintah terakhir menampilkan QR pairing pada terminal. Setelah pairing berhasil, bot tetap berjalan di latar belakang melalui PM2 meskipun terminal ditutup. Jalankan `pm2 save` secara berkala setelah perubahan konfigurasi agar daftar proses tersimpan untuk booting berikutnya.
 
 ---

### Windows

1. Pasang Node.js versi LTS dari nodejs.org. Biarkan opsi penambahan ke PATH tetap aktif. Git for Windows bersifat opsional; apabila tidak dipasang, unduh proyek sebagai ZIP dari GitHub lalu ekstrak.
2. Buka PowerShell atau CMD, lalu jalankan perintah berikut:

```powershell
git clone https://github.com/ZoraHost/Noxa-Base.git
cd Noxa-Base
npm install
node index.js
```

3. Pindai QR pairing yang tampil. Untuk menjalankannya secara terus-menerus beserta restart otomatis, gunakan PM2:

```powershell
npm install -g pm2
pm2 start index.js --name valas-bot
pm2 logs valas-bot
```

PM2 di Windows tidak berjalan otomatis saat sistem dinyalakan. Apabila start otomatis saat boot diperlukan, gunakan Task Scheduler untuk menjalankan `pm2 resurrect`.

---

### Termux (Android)

```bash
pkg update && pkg upgrade -y
pkg install -y nodejs git ffmpeg
git clone https://github.com/ZoraHost/Noxa-Base.git
cd Noxa-Base
echo 'export FFMPEG_PATH=$(which ffmpeg)' >> ~/.bashrc
npm install
termux-wake-lock
node index.js
```

Binary ffmpeg bawaan package `@ffmpeg-installer/ffmpeg` tidak tersedia untuk Android, sehingga ffmpeg dari Termux dipakai melalui variabel `FFMPEG_PATH` yang sudah ditulis secara permanen ke `.bashrc` pada langkah di atas. Perintah `termux-wake-lock` bersifat opsional dan mencegah CPU tertidur selama bot berjalan. QR pairing tampil di terminal Termux.

Catatan: beberapa package native (sharp dan better-sqlite3) menyediakan prebuild untuk glibc. Apabila salah satunya gagal dimuat di Termux native, jalankan bot di dalam lingkungan Ubuntu melalui `proot-distro login ubuntu`, lalu ikuti langkah-langkah VPS di dalamnya.

---

### Panel (Pterodactyl)

1. Buat server dengan egg Node.js versi 20 atau lebih baru. Sumber daya yang disarankan adalah RAM minimal 1 GB (2 GB lebih aman karena sharp, ffmpeg, dan Tesseract memakai memori) dan disk minimal 2 GB.
2. Unggah seluruh berkas proyek ke `/home/container` melalui SFTP bawaan panel, atau clone repositori melalui terminal panel.
3. Pasang dependensi satu kali melalui terminal panel, kemudian atur startup command server menjadi `node index.js`:

```bash
npm install
```

4. Pairing dilakukan dari console panel: QR akan tampil pada log console dan dapat dipindai dari ponsel. Folder `session/` pada `/home/container/session` bersifat persisten selama server tidak diinstal ulang.
5. Jangan menjalankan PM2 di dalam panel. Panel sudah mengelola satu proses utama per server; apabila proses tersebut berhenti, jalankan ulang server dari console panel.

Satu hal yang penting: bot hanya boleh berjalan dalam **satu instance**. Terkait hal ini tersedia lock berkas di `session/.bot.lock`; apabila bot dijalankan dua kali (misalnya secara manual dan melalui PM2), proses kedua akan berhenti dengan pesan yang jelas. Ketentuan ini disengaja, karena dua proses yang memakai sesi yang sama akan saling menendang koneksinya secara terus-menerus.
 
 ---

## Konfigurasi

Seluruh pengaturan dikelola melalui `settings.js`. Pengaturan yang paling sering diubah adalah sebagai berikut.

| Setting | Keterangan |
| --- | --- |
| `botName` | Nama yang ditampilkan pada menu dan pesan bot. |
| `prefixes` / `mainPrefix` | Prefix command. Nilai defaultnya adalah `.`; pilihan lainnya adalah `!`, `/`, dan `#`. |
| `staff` | Daftar owner dengan format `{ number: '628xxx', role: 'owner', label: 'Nama' }`. Nomor yang terdaftar di sini memiliki akses ke fitur owner. |
| `sticker.packName` / `sticker.author` | Watermark bawaan stiker. |
| `menuThumbnail` | Tautan gambar untuk thumbnail menu. |
| `groupAnnounce` | Pesan otomatis grup untuk peristiwa welcome, left, promote, dan demote. Setiap jenisnya dapat diaktifkan atau dinonaktifkan secara terpisah. Placeholder yang didukung adalah `{user}`, `{group}`, `{actor}`, `{count}`, dan `{time}`. |
| `mode` | `public` untuk semua pengguna, atau `self` khusus owner. |

Dua folder berikut tidak boleh dihapus sembarangan. Folder `session/` berisi sesi WhatsApp dan hanya boleh dihapus apabila pengguna ingin melakukan pairing ulang dari awal. Folder `data/` berisi basis data bot, yang meliputi owner dinamis, premium, blacklist, mute, dan statistik.

Berkaitan dengan reload, perubahan pada plugin, `settings.js`, dan `handler.js` langsung berlaku tanpa restart. Apabila file di `lib/`, `scrape/`, atau `index.js` diubah, bot akan restart dengan sendirinya. Restart manual tetap diperlukan hanya setelah memasang package baru melalui `npm install`.

---

## Command

Command diketikkan di chat bot, baik melalui DM maupun grup, dengan menggunakan prefix. Command `.menu` selalu menampilkan daftar yang aktif pada saat itu, sehingga apabila nama command kurang yakin, menu tersebut dapat dijadikan acuan.

Tingkat izin terdiri atas **member** (semua pengguna), **admin** (admin grup atau owner bot), dan **owner** (owner bot saja). Fitur pengelolaan grup juga mensyaratkan bot berstatus admin grup.

---

### Umum

| Command | Alias | Keterangan |
| --- | --- | --- |
| `.menu` | `help` | Menu utama. |
| `.ping` | `p` | Memeriksa apakah bot hidup, sekaligus menampilkan informasi performa dan server. |
| `.owner` | `ownerlist` | Kartu kontak owner. |

---

### Downloader

| Command | Alias | Keterangan |
| --- | --- | --- |
| `.play <judul/link>` | `yt`, `youtube`, `ytplay` | YouTube ke MP3. Apabila berupa judul, pencarian dilakukan terlebih dahulu; hasilnya disertai tombol versi MP4. |
| `.ytmp3 <judul/link>` | — | Langsung mengunduh YouTube ke MP3. |
| `.ytmp4 <judul/link>` | — | Mengunduh YouTube ke MP4 dengan kualitas terbaik yang diberikan scraper (biasanya 360p/720p). |
| `.tiktok <link>` | `tt`, `ttdl` | TikTok tanpa watermark. Alurnya sama seperti Nova-Bot: video dikirim langsung, sedangkan post foto mengirim cover, seluruh gambar, lalu musik MP3-nya. |
| `.facebook <link>` | `fb`, `fbdl` | Video Facebook kualitas pertama, hingga 64 MB. |
| `.mediafire <link>` | `mf` | File MediaFire, dikirim sesuai jenisnya (gambar, video, audio, atau dokumen). |
| `.github <link>` | `git`, `gh`, `gitclone` | Repositori atau file GitHub sebagai ZIP/file, dikirim ke DM pengirim. |
| `.videy <link>` | `videydl` | Video Videy, dengan pilihan pengiriman sebagai video, file, atau tautan. |
| `.lirik <judul>` | `lyrics`, `lyric` | Mencari lirik; hasilnya dilengkapi tombol audio, video, dan berkas lirik lengkap (.txt). |

Batas unduhan kira-kira adalah sebagai berikut: audio 64 MB, video 100 MB, dan gambar 16 MB. Scraper pihak ketiga (tikwm, Facebook, Videy, dan API publik) dapat berubah sewaktu-waktu. Apabila salah satu layanan tersebut tidak tersedia, bot akan membalas dengan pesan kesalahan yang jelas, bukan diam tanpa respons.

---
### Grup

#### Info dan Penyebutan

| Command | Alias | Keterangan |
| --- | --- | --- |
| `.groupinfo` | `gcinfo`, `ginfo` | Informasi grup: pembuat, jumlah member, admin, deskripsi, dan mode chat. |
| `.listadmin` | `adminlist`, `admins` | Daftar admin sambil menandai mereka. |
| `.tagall [pesan]` | `semua`, `mentionall` | Menandai semua member. Gunakan `.tagall admin [pesan]` untuk khusus admin. |
| `.hidetag [pesan]` | `htag` | Menandai semua member tanpa terlihat (khusus admin). |
| `.group` | `groupmenu` | Menu bantuan grup. Dapat digunakan dari luar grup juga. |

#### Pengelolaan Anggota

Sasarannya dapat berupa mention, pesan yang dibalas, atau nomor yang dituliskan. Bagian ini khusus admin grup atau owner bot, dan bot harus berstatus admin grup.

| Command | Keterangan |
| --- | --- |
| `.add 628xxx [628yyy ...]` | Menambahkan member, dapat beberapa sekaligus. |
| `.kick @user` / nomor / balasan | Mengeluarkan member. Bot, pembuat grup, owner bot, dan sesama admin dilindungi; admin biasa tidak dapat mengeluarkan admin lain. |
| `.promote @user` / balasan | Menjadikan member sebagai admin. |
| `.demote @user` / balasan | Menurunkan admin menjadi member biasa. |

#### Pengaturan dan Moderasi

Izin pada bagian ini sama seperti pengelolaan anggota di atas.

| Command | Keterangan |
| --- | --- |
| `.open` / `.close` | Membuka grup untuk semua member, atau membatasi chat hanya untuk admin. |
| `.setname <nama baru>` | Mengganti nama grup. |
| `.setdesc <isi>` atau `.setdesc hapus` | Mengatur atau mengosongkan deskripsi grup. |
| `.setephemeral off\|24jam\|7hari\|90hari\|<detik>` | Mengatur pesan sementara grup. |
| `.groupsetting addmode\|linkmode\|historymode admin\|all` | Mengatur siapa yang boleh menambahkan member, membagikan link undangan, dan membagikan histori chat kepada member baru. |
| `.groupsetting restrict\|approval on\|off` | Membatasi perubahan info grup khusus admin, atau mewajibkan persetujuan untuk member baru. |
| `.linkgc` | Melihat link undangan saat ini. |
| `.revokelink` | Membuat link undangan baru; link lama langsung tidak berlaku. |
| `.del` sambil membalas pesan | Menghapus pesan yang dibalas. |

Apabila persetujuan member baru aktif, permintaan masuk melalui `.requestlist`, kemudian disetujui dengan `.acc @user|nomor|all` atau ditolak dengan `.reject ...`.

Member yang bergabung, keluar, dipromosikan, atau diturunkan jabatannya secara otomatis diumumkan oleh bot beserta penyebutannya. Bentuknya berupa kartu gambar mendatar yang memuat foto grup sebagai latar buram, avatar member, nama grup, nomor HP member, jumlah anggota, dan waktu kejadian; captionnya merupakan teks yang sama dan dibuat secara real-time saat peristiwa terjadi. Apabila gambar gagal dibuat, bot akan mengirim teks biasa sebagai gantinya. Teks dan status aktif atau nonaktif untuk setiap jenisnya diatur melalui `groupAnnounce` dalam `settings.js`, sedangkan gambarnya dapat dimatikan dengan `groupAnnounce.canvas: false`. Mekanisme ini dilewati untuk grup yang dibisukan atau diblacklist, peristiwa lama dari backlog (offline), dan bot itu sendiri.

#### Keanggotaan Bot

| Command | Keterangan |
| --- | --- |
| `.creategc <nama> \| <nomor,...>` | Membuat grup baru sekaligus memasukkan member awal (khusus owner). |
| `.join <link/kode undangan>` | Bot bergabung ke grup melalui tautan undangan. |
| `.leave` | Bot keluar dari grup ini (khusus owner). |

---

### Sticker dan Tools

| Command | Alias | Keterangan |
| --- | --- | --- |
| `.sticker` | `s`, `stiker` | Membuat stiker 512×512 dari gambar, video, atau GIF melalui balasan atau caption. Watermark dapat diganti sekalian dengan `.sticker packname\|author`. |
| `.swm packname\|author` | `setwm` | Mengganti watermark stiker yang dibalas. |
| `.toimg` | `toimage`, `unsticker` | Mengubah stiker yang dibalas menjadi gambar PNG. |
| `.saudio` | `saud`, `audiosticker` | Stiker bersuara. Kirim gambar atau video dengan caption `.saudio`, atau balas satu audio. Durasinya maksimal 30 detik: video yang lebih panjang ditolak, sedangkan audio yang panjang dipotong menjadi 30 detik. |
| `.brat <teks>` | `bratanime`, `bratbahlil`, `bratpatrick`, `bratsquidward`, `bratwhite`, `bratchika`, `bratkobato`, `bratmenhera`, `bratnezuko`, `bratqiqi`, `bratruromiya`, `bratumaru`, `brathd` | Stiker brat teks sesuai template yang dipilih. |
| `.bratvid` | `bvid` | Stiker brat versi animasi. |
| `.afk [alasan]` | — | Mengatur status AFK, yang otomatis hilang begitu pengguna kembali chat; pengguna yang menyebutnya akan diberi tahu alasannya. |
| `.tourl` | `upload`, `url` | Mengunggah media yang dibalas atau disertai caption menjadi tautan publik. Pengetikan `.tourl <teks>` mengunggah teks. |
| `.upvidey` | `videyup` | Mengunggah video MP4/MOV ke Videy.co dan mengembalikan tautannya. |
| `.ssweb <url>` | `screenshot`, `ss` | Mengambil screenshot website. |
| `.skiplink <url>` | `bypass`, `expand` | Melewati shortlink; hasilnya dikirim ke DM karena ukurannya dapat besar (maksimal 200 MB). |
| `.rvo` | `readviewonce`, `lihatsekali` | Membalas pesan sekali lihat (view-once) untuk membuka isinya; gambar, video, atau audio di dalamnya dikirim ulang sebagai pesan biasa lengkap dengan caption aslinya. |
| `.tovn` | `toptt`, `tovoice` | Mengubah audio atau video yang dibalas menjadi pesan suara. |
| `.toaud` | `toaudio` | Mengubah audio atau video yang dibalas menjadi berkas audio. |
| `.tomp3` | — | Mengubah audio atau video yang dibalas menjadi MP3 dokumen. |
| `.ocr` | `bacateks` | Kirim foto dengan caption atau balas foto; teks di dalamnya dibaca secara lokal dengan Tesseract (npm) dan dikirim sebagai chat, tanpa API eksternal. |
| `.hd` | `remini`, `enhance`, `upscale` | Menajamkan foto yang blur. Apabila layanan enhance tidak terjangkau, hasilnya ditajamkan secara lokal dengan sharp. |
| `.faketweet <nama> \| <username> \| <isi>` | `tweet` | Membuat gambar tweet palsu bergaya X terkini lengkap dengan centang terverifikasi; foto profil pengirim dipakai sebagai avatar apabila tersedia. |
| `.tr <kode bahasa> <teks>` | `translate`, `terjemah` | Menerjemahkan teks yang diketik atau yang dibalas. Tanpa kode bahasa, hasilnya adalah Bahasa Indonesia. |
| `.trackip <ip/domain>` | `cekip`, `ipinfo` | Melihat negara, kota, ISP, zona waktu, dan koordinat dari sebuah IP atau domain. |
| `.idch` | `cekidch` | Melihat ID channel WhatsApp dari tautan channel, JID langsung, atau balasan pesan dari channel. |
| `.idgc` | `cekidgc`, `groupid` | Melihat ID grup: jalankan di dalam grup, atau kirim tautan undangan grupnya. |
| `.lrcode <judul lagu> \| <awal>-<akhir> [\| bahasa] [\| tema]` | `lyriccode`, `lirikcode` | Video lirik 9:16 yang diketik menjadi kode di editor dengan file explorer, terminal, dan status bar. Bahasa pemrograman dapat dipilih (`ts`, `python`, `go`, `rust`, dan belasan lainnya). Temanya hanya dua: gelap dan terang; apabila tema tidak ditulis, bot memberikan dua tombol pilihan gelap dan terang. Lirik tersinkron berasal dari LRCLib, sedangkan audio dicari otomatis dengan yt-dlp. Lirik juga dapat digeser (`\| +1.5`) atau kecepatan ketiknya diatur (`\| 0.8x`). Durasinya 5 sampai 90 detik. |
| `.lraesthetic <judul lagu> \| <awal>-<akhir> [\| font] [\| rasio]` | `lyricaesthetic`, `lirikaesthetic` | Video lirik aesthetic dari gambar pengguna sendiri: kirim gambar dengan caption command ini atau balas gambar. Latar fotonya bergeser secara perlahan mengikuti fokus tanpa zoom in/out, dan lirik muncul kata per kata. Setelah itu, pengguna memilih font (10 gaya tulisan, pratinjaunya dikirim sebagai gambar) lalu rasio (9:16, 4:5, 1:1, 16:9, atau asli). Font dan rasio juga dapat langsung dituliskan pada perintah. Durasinya 5 sampai 90 detik. |
| `.pinterest <kata>` | `pin`, `gambar`, `img` | Mencari gambar dari Pinterest; apabila tidak ditemukan, pencarian dilanjutkan ke Bing Images. Hasilnya dikirim sebagai carousel kartu yang dapat digeser; setiap kartu memuat gambar, judul, tombol untuk membuka sumber, dan tombol untuk mengirim gambar penuhnya. |

Watermark bawaan stiker mengikuti `sticker.packName` dan `sticker.author` dalam `settings.js`. Ukuran hasil stiker selalu dijaga di bawah sekitar 1 MB dengan penurunan kualitas otomatis, agar tidak terkena error 413 dari WhatsApp.

---

### Owner

Seluruh command pada bagian ini khusus owner bot, kecuali `.stats` yang dapat dilihat oleh siapa saja dan `.get` yang juga dapat digunakan oleh pengguna premium. Command `.upvidey` ditempatkan pada bagian Tools karena memang ditujukan untuk semua pengguna.

| Command | Alias | Keterangan |
| --- | --- | --- |
| `.restart` | — | Memulai ulang bot, dengan tombol konfirmasi Ya/Batal. |
| `.public` / `.self` | — | Mengatur mode bot untuk semua pengguna atau khusus owner. Tersimpan secara permanen. |
| `.broadcast <teks>` | `bc` | Mengirim teks (atau media yang dibalas) ke semua grup yang diikuti bot. |
| `.stats` | — | Statistik bot: total command, pesan, grup, pengguna, dan yang paling sering digunakan. |
| `.resetstats` | — | Mengatur ulang statistik bot (khusus owner, dengan tombol konfirmasi). |
| `.get <url>` | — | Mengambil isi URL lalu mengirimkannya sesuai jenisnya (khusus owner/premium). |
| `.backup` | — | Mencadangkan script sebagai ZIP ke DM. Opsional: `.backup <nomor>` untuk mengirimkannya ke nomor lain. |
| `.anticall on\|off [reject\|reject-message]` | — | Mengatur penolakan panggilan masuk. |
| `.blacklist` | `bl` | Memblokir pengguna atau grup melalui `.bl add/del @user`, `.bl addgroup <link/JID>`, `.bl delgroup <jid>`, dan `.bl list`. |
| `.mute` / `.unmute` / `.listmute` | — | Membisukan bot di grup ini, memulihkannya, atau melihat daftarnya. Owner tetap dilayani meskipun grup dibisukan, sehingga `.unmute` tetap dapat dijalankan. |
| `.addowner <nomor>` / `.delowner <nomor>` / `.listowner` | — | Mengelola owner dinamis di luar `settings.js`. |
| `.addprem <nomor>` / `.delprem <nomor>` / `.listprem` | — | Mengelola pengguna premium. |
| `.clearsession` | `cs`, `clearsesi` | Menampilkan info sesi, atau mengatur ulang sesi untuk pairing ulang. |
| `.eval <kode>` | `ev`, `js` | Menjalankan JavaScript dari chat. Tanpa kode, bot menampilkan menu contoh dengan tombol shell. Hasilnya ditampilkan secara penuh dan tidak dipotong. |
| `.shell <perintah>` | `exec`, `sh` | Menjalankan perintah shell. |

Eval juga dapat dijalankan tanpa prefix: `> kode` untuk statement, `=> ekspresi`, dan `$ perintah` untuk shell. Fitur ini khusus owner; dari non-owner tidak dijalankan sama sekali. Perlu diperhatikan bahwa eval memberikan akses penuh terhadap kode bot dan server, sehingga nomor tidak boleh sembarangan dimasukkan ke daftar owner.

## Struktur Folder

| Folder/Berkas | Fungsi |
| --- | --- |
| `index.js` | Entry point, pairing, dan auto-reload. |
| `handler.js` | Routing command, perizinan, serta hook sesi, AFK, dan eval. |
| `settings.js` | Seluruh konfigurasi. |
| `plugins/` | Fitur per kategori (general, downloader, group, sticker, tools, owner). |
| `scrape/` | Scraper downloader/tool dan uploader — bukan plugin, jangan diberi command. |
| `lib/` | Helper bersama, seperti myfunct, sticker, loader, state, dan groups. |
| `data/` | Basis data bot (owner, premium, blacklist, mute, statistik). |
| `session/` | Sesi WhatsApp (SQLite). |

Fitur baru cukup ditambahkan sebagai satu berkas plugin di folder kategorinya. Polanya selalu sebagai berikut:

```js
export default {
  name: 'namacommand',
  aliases: ['alias'],
  category: 'Tools',
  description: 'Satu kalimat penjelasan',
  run: async (ctx) => {
    await ctx.reply('halo')
  },
}
```

Berkas plugin baru langsung termuat tanpa restart. Helper yang digunakan oleh banyak fitur — pengiriman media, pengunduhan buffer, reaction, tombol, dan metadata grup — dikumpulkan di `lib/myfunct.js`; apabila suatu helper digunakan lebih dari sekali, tempatkanlah di sana daripada menyalin-tempel antarplugin. Scraper yang mengambil data dari situs atau API ditempatkan di `scrape/`.

---

## Kredit

Valas Base adalah script base karya Zora. Script ini gratis digunakan dan bukan untuk diperjualbelikan. Apabila dilakukan recode atau reupload, sertakan kredit berikut: `@ZoraHost`.

Fitur `.pinterest`, `.lraesthetic`, dan `.lrcode` diadaptasi dari Zackira-AI karya ZACK ([zackdev17/Zackira-AI](https://github.com/zackdev17/Zackira-AI)). Kredit penulis asli tetap diberikan kepada ZACK sebagai pengembang orisinal fitur-fitur tersebut.

Fitur tools dari OzoraBot (`rvo`, `tovn`, `toaud`, `tomp3`, `ocr`, `hd`, `faketweet`, `tr`, `trackip`, `idch`, dan `idgc`) diadaptasi dari OzoraBot V1.3 karya ZoraHost ([ZoraHost/OzoraBotV1.3-Fixed-](https://github.com/ZoraHost/OzoraBotV1.3-Fixed-)).
