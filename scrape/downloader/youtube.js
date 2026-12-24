import yts from 'yt-search';

let scraperPromise = null;

async function getScraper() {
  if (!scraperPromise) {
    scraperPromise = import('@denzy-official/youtube_scraper').then(
      (mod) => mod.default || mod,
    );
  }
  return scraperPromise;
}

export function isYouTubeUrl(text) {
  return /(?:youtube\.com\/(?:watch|shorts|live|embed)|youtu\.be\/|music\.youtube\.com)/i.test(
    String(text ?? ''),
  );
}

export async function searchYouTube(query) {
  const result = await yts(String(query));
  const videos = result?.videos || [];
  if (!videos.length) return null;

  const v = videos[0];
  return {
    title: v.title,
    url: v.url,
    thumbnail: v.thumbnail,
    duration: v.timestamp || v.duration || '-',
    views: v.views,
    channel: v.author?.name || v.channel || '-',
  };
}

function normalizeResult(result, type) {
  const downloadUrl = result?.download?.url;
  if (!downloadUrl) {
    throw new Error(
      `Link ${type === 'mp3' ? 'audio' : 'video'} tidak ditemukan. ` +
        'Video mungkin terlalu panjang atau sedang dibatasi layanan converter — coba video lain.',
    );
  }
  return {
    title: result?.metadata?.title || result?.download?.title || 'YouTube',
    url: result?.metadata?.url || result?.download?.url,
    downloadUrl,
    fileName: result?.download?.filename || `${result?.metadata?.title || 'youtube'}.${type}`,
    filesize: result?.download?.filesize ?? null,
    quality: result?.download?.quality || null,
    duration: result?.download?.duration ?? result?.metadata?.timestamp ?? null,
  };
}

export async function ytAudio(input) {
  const scraper = await getScraper();
  const result = await scraper.ytmp3(String(input));
  return normalizeResult(result, 'mp3');
}

export async function ytVideo(input) {
  const scraper = await getScraper();
  const result = await scraper.ytmp4(String(input));
  return normalizeResult(result, 'mp4');
}

export default { searchYouTube, ytAudio, ytVideo, isYouTubeUrl };
