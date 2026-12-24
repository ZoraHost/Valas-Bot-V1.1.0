export const BAHASA_TUJUAN = {
  id: 'id',
  indonesia: 'id',
  en: 'en',
  inggris: 'en',
  english: 'en',
  ja: 'ja',
  jepang: 'ja',
  ko: 'ko',
  korea: 'ko',
  ar: 'ar',
  arab: 'ar',
  zh: 'zh-CN',
  mandarin: 'zh-CN',
  es: 'es',
  spanyol: 'es',
  fr: 'fr',
  prancis: 'fr',
  de: 'de',
  jerman: 'de',
  ms: 'ms',
  melayu: 'ms',
  th: 'th',
  thailand: 'th',
  vi: 'vi',
  vietnam: 'vi',
  hi: 'hi',
  hindi: 'hi',
  it: 'it',
  italia: 'it',
  pt: 'pt',
  portugis: 'pt',
  ru: 'ru',
  rusia: 'ru',
};

export async function terjemahkanTeks(teks, target = 'id') {
  const bersih = String(teks || '').trim();
  if (!bersih) throw new Error('teksnya kosong');
  const url = new URL('https://translate.googleapis.com/translate_a/single');
  url.searchParams.set('client', 'gtx');
  url.searchParams.set('sl', 'auto');
  url.searchParams.set('dt', 't');
  url.searchParams.set('tl', target);
  url.searchParams.set('q', bersih.slice(0, 4500));
  const res = await fetch(url.href, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`layanan terjemahan membalas ${res.status}`);
  const data = await res.json();
  const hasil = (data?.[0] || []).map((item) => item?.[0] || '').join(' ').replace(/\s+/g, ' ').trim();
  if (!hasil) throw new Error('hasil terjemahannya kosong');
  return hasil;
}
