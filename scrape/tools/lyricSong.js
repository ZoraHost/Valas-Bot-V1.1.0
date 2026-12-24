import * as yt from './ytdlp.js';
import * as lrc from './lrclib.js';
import { sliceLines, isLatin } from './lrcodeScript.js';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function findSong({ title, start, end, offset }, minSec) {
    const tracks = await lrc.findSynced(title);
    if (tracks === null) return { error: '❌ Server lirik (lrclib) tidak bisa dihubungi. Coba lagi sebentar.' };
    if (!tracks.length) return { error: '❌ Lirik tersinkron tidak ditemukan. Coba tulis "judul - penyanyi".' };
    const first = tracks[0];

    const videos = await yt.search(`${first.artistName} ${first.trackName}`, 8);
    const video = lrc.pickVideo(videos, first, title);
    if (!video) return { error: '❌ Videonya tidak ditemukan.' };
    const maxMin = 15;
    if (video.duration > maxMin * 60) return { error: `❌ Video yang ketemu lebih dari ${maxMin} menit. Coba tulis judul yang lebih spesifik.` };
    if (video.duration) {
        if (start >= video.duration - minSec) return { error: `❌ Durasi awal melewati panjang lagu (${fmt(video.duration)}).` };
        end = Math.min(end, video.duration);
    }

    const track = lrc.bestForDuration(tracks, first, video.duration);
    const lines = sliceLines(track.syncedLyrics, start, end, offset);
    if (!lines.length) return { error: `❌ Tidak ada lirik di rentang ${fmt(start)}-${fmt(end)}.` };
    if (!isLatin(lines.map((l) => l.text).join(' '))) return { error: '❌ Untuk sekarang hanya lirik berhuruf Latin yang didukung.' };

    const gap = video.duration && track.duration ? Math.abs(video.duration - track.duration) : 0;
    const notice =
        `*${track.trackName}* - ${track.artistName}\nAudio: ${video.title}\nMengunduh dan merender ${fmt(start)}-${fmt(end)}, bisa beberapa menit...` +
        (gap > 4 ? `\nDurasi audio beda ${Math.round(gap)} detik dari liriknya. Kalau tidak pas, tambahkan geseran, mis. | +2.` : '');
    return { track, video, lines, start, end, notice };
}

export { findSong, fmt };
