import axios from 'axios';
import { load } from 'cheerio';

const MIME_MAP = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp',
  mp4: 'video/mp4', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
  mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
  flac: 'audio/flac', aac: 'audio/aac', m4a: 'audio/x-m4a',
  pdf: 'application/pdf', zip: 'application/zip', rar: 'application/x-rar-compressed',
  '7z': 'application/x-7z-compressed', apk: 'application/vnd.android.package-archive',
  txt: 'text/plain', json: 'application/json',
};

export async function mediafire(url) {
  if (!url || !/mediafire\.com/i.test(String(url))) {
    throw new Error('Link MediaFire tidak valid');
  }

  const pageUrl = String(url).trim();
  const { data: html } = await axios.get(pageUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Referer: 'https://www.mediafire.com/',
    },
    timeout: 30000,
    responseType: 'text',
  });

  const $ = load(String(html));

  let downloadUrl = $('a#downloadButton').attr('href') || '';
  if (!downloadUrl) downloadUrl = $('a.input.popsok').attr('href') || '';
  if (!downloadUrl) {
    const match = String(html).match(/href="(https?:\/\/download[^"]+)"/i);
    if (match) downloadUrl = match[1];
  }
  if (!downloadUrl) throw new Error('Link download tidak ditemukan di halaman MediaFire');

  const fileName =
    $('.dl-btn-label').first().text().trim() ||
    $('.filename').first().text().trim() ||
    decodeURIComponent(downloadUrl.split('/').pop().split('?')[0] || 'unknown_file');

  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const mimeType = MIME_MAP[ext] || 'application/octet-stream';

  const { data } = await axios.get(downloadUrl, {
    responseType: 'arraybuffer',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Referer: 'https://www.mediafire.com/',
    },
    timeout: 180000,
    maxContentLength: 200 * 1024 * 1024,
  });

  const buffer = Buffer.from(data);

  return {
    status: true,
    fileName,
    ext,
    mimeType,
    downloadUrl,
    buffer,
    sizeMB: (buffer.length / (1024 * 1024)).toFixed(2),
  };
}

export default mediafire;
