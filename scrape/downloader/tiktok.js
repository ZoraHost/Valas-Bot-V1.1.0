import axios from 'axios';
import * as yt from '../tools/ytdlp.js';

const UA_MOBILE =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';

function absolut(url) {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('//')) return 'https:' + url;
  if (url.startsWith('/')) return 'https://www.tikwm.com' + url;
  return url;
}

export async function canonicalTikTokUrl(urlAwal) {
  let current = String(urlAwal || '');
  for (let i = 0; i < 5; i++) {
    let res;
    try {
      res = await axios.get(current, {
        method: 'HEAD',
        maxRedirects: 0,
        timeout: 20000,
        validateStatus: () => true,
        headers: { 'User-Agent': UA_MOBILE },
      });
    } catch {
      return current;
    }
    const lokasi = res.headers?.location;
    if (res.status >= 300 && res.status < 400 && lokasi) {
      current = new URL(lokasi, current).href;
      continue;
    }
    return current;
  }
  return current;
}

async function fetchTikwmSekali(url, hd) {
  const encodedParams = new URLSearchParams();
  encodedParams.set('url', url);
  encodedParams.set('hd', hd);

  const response = await axios({
    method: 'POST',
    url: 'https://tikwm.com/api/',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Cookie: 'current_language=en',
      'User-Agent': UA_MOBILE,
    },
    data: encodedParams,
    timeout: 45000,
    validateStatus: () => true,
  });
  return response.data;
}

async function fetchTikwm(url, hd) {
  let errorTerakhir = null;
  for (let percobaan = 0; percobaan < 2; percobaan++) {
    try {
      return await fetchTikwmSekali(url, hd);
    } catch (err) {
      errorTerakhir = err;
      if (percobaan === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw errorTerakhir;
}

function hasMediaData(data) {
  return Boolean(data && (data.hdplay || data.play || data.wmplay || data.images?.length));
}

async function dariYtDlp(url) {
  const bin = await yt.ensureYtDlp();
  const out = await yt.exec(bin, [...yt.commonArgs(), '--dump-single-json', '--skip-download', '--no-warnings', url], 90000);
  const d = JSON.parse(out);
  const formats = (Array.isArray(d.formats) ? d.formats : []).filter((f) => f?.url);
  const gabungan = formats
    .filter((f) => f.vcodec && f.vcodec !== 'none' && f.acodec && f.acodec !== 'none')
    .sort((a, b) => {
      const skor = (f) => {
        let s = 0;
        if (f.ext === 'mp4') s += 20;
        if (/watermark/i.test(`${f.format_id || ''} ${f.format_note || ''}`)) s -= 100;
        s += (f.height || 0) / 100;
        return s;
      };
      return skor(b) - skor(a);
    });
  const video = gabungan[0];
  if (!video?.url) return null;
  const audioFmt = formats
    .filter((f) => f.vcodec === 'none' && f.acodec && f.acodec !== 'none')
    .sort((a, b) => (b.abr || 0) - (a.abr || 0))[0];
  return {
    title: d.title,
    cover: d.thumbnail || null,
    origin_cover: d.thumbnail || null,
    no_watermark: video.url,
    watermark: null,
    music: {
      title: d.track || d.title || 'Unknown',
      author: d.artist || d.uploader || 'Unknown',
      play: audioFmt?.url || null,
      cover: d.thumbnail || null,
    },
    images: [],
    duration: d.duration,
    play_count: d.play_count,
    digg_count: d.like_count,
    comment_count: d.comment_count,
    share_count: d.repost_count,
  };
}

export default async function tiktok(query) {
  let url = (String(query || '').match(/https?:\/\/\S+/i) || [String(query || '')])[0].replace(
    /[<>"']/g,
    '',
  );
  if (!url) throw new Error('URL TikTok kosong');

  if (!/tiktok\.com\/@[^/]+\/(video|photo)\//i.test(url)) {
    url = await canonicalTikTokUrl(url).catch(() => url);
  }

  let body = await fetchTikwm(url, '1').catch(() => null);
  let videos = body?.data;

  if (body?.code !== 0 || !hasMediaData(videos)) {
    const retry = await fetchTikwm(url, '0').catch(() => null);
    if (retry?.code === 0 && hasMediaData(retry.data)) {
      body = retry;
      videos = retry.data;
    }
  }

  if (!videos || body?.code !== 0 || !hasMediaData(videos)) {
    const cadangan = await dariYtDlp(url).catch(() => null);
    if (cadangan) return cadangan;
    const detail = body?.msg ? `${body.msg} (code ${body.code})` : 'Data TikTok kosong dari server';
    throw new Error(detail);
  }

  const images = (Array.isArray(videos.images) ? videos.images : [])
    .map((item) => absolut(typeof item === 'string' ? item : item?.url || item?.image || ''))
    .filter(Boolean);

  return {
    title: videos.title,
    cover: absolut(videos.cover),
    origin_cover: absolut(videos.origin_cover),
    no_watermark: absolut(videos.hdplay || videos.play || videos.wmplay),
    watermark: absolut(videos.wmplay),
    music: {
      title: videos.music_info?.title || videos.music || 'Unknown',
      author: videos.music_info?.author || 'Unknown',
      play: absolut(videos.music),
      cover: absolut(videos.music_info?.cover || videos.cover),
    },
    images,
    duration: videos.duration,
    play_count: videos.play_count,
    digg_count: videos.digg_count,
    comment_count: videos.comment_count,
    share_count: videos.share_count,
  };
}
