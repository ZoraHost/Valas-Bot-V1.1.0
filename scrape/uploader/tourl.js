import axios from 'axios';
import FormData from 'form-data';

async function uploadCatbox(buffer, filename) {
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('fileToUpload', buffer, { filename });

  const { data } = await axios.post('https://catbox.moe/user/api.php', form, {
    headers: form.getHeaders(),
    timeout: 120000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const url = String(data || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Catbox gagal');
  return url;
}

async function uploadTmpfiles(buffer, filename) {
  const form = new FormData();
  form.append('file', buffer, { filename });

  const { data } = await axios.post('https://tmpfiles.org/api/v1/upload', form, {
    headers: form.getHeaders(),
    timeout: 120000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const url = data?.data?.url;
  if (!url) throw new Error('Tmpfiles gagal');
  return url.replace('tmpfiles.org/', 'tmpfiles.org/dl/');
}

async function upload0x0(buffer, filename, mime) {
  const form = new FormData();
  form.append('file', buffer, {
    filename,
    contentType: mime || 'application/octet-stream',
  });

  const { data } = await axios.post('https://0x0.st', form, {
    headers: {
      ...form.getHeaders(),
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    timeout: 120000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const url = String(data || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('0x0 gagal');
  return url;
}

async function uploadUguu(buffer, filename) {
  const form = new FormData();
  form.append('files[]', buffer, { filename });

  const { data } = await axios.post('https://uguu.se/upload.php', form, {
    headers: form.getHeaders(),
    timeout: 120000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const url = data?.files?.[0]?.url;
  if (!url) throw new Error('Uguu gagal');
  return url;
}

export const UPLOAD_SERVERS = [
  { name: 'catbox', desc: 'Permanen, max 200 MB', fn: uploadCatbox },
  { name: 'tmpfiles', desc: 'Max 100 MB', fn: uploadTmpfiles },
  { name: '0x0', desc: 'Permanen, max 512 MB', fn: upload0x0 },
  { name: 'uguu', desc: 'Sementara, max 128 MB', fn: uploadUguu },
];

export async function uploadFile(buffer, filename, mime = 'application/octet-stream') {
  const errors = [];
  for (const service of UPLOAD_SERVERS) {
    try {
      const url = await service.fn(buffer, filename, mime);
      if (url) return { url, service: service.name };
      errors.push(`${service.name}: URL kosong`);
    } catch (error) {
      errors.push(`${service.name}: ${error?.message ?? error}`);
    }
  }
  throw new Error(`Semua layanan gagal → ${errors.join(' | ')}`);
}

export default uploadFile;
