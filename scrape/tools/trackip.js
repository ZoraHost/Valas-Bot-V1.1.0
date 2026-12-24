import axios from 'axios';

export async function cariInfoIp(target) {
  const bersih = String(target || '').trim().split(/\s+/)[0];
  if (!bersih) throw new Error('targetnya kosong');
  const res = await axios.get(`https://ipwho.is/${encodeURIComponent(bersih)}`, {
    timeout: 20000,
    headers: { 'User-Agent': 'ValasBot/1.1' },
  });
  const d = res.data;
  if (!d?.success) throw new Error('tidak ditemukan');
  return d;
}
