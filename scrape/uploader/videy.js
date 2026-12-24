import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import FormData from 'form-data';

const UPLOAD_URL = 'https://jtu.videy.co/api/upload';

function serverMessage(data) {
  if (!data) return '';
  if (typeof data === 'string') {
    const text = data.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return text ? `: ${text.slice(0, 160)}` : '';
  }
  const found = data.message || data.error || data.errorMessage;
  return found ? `: ${String(found).slice(0, 160)}` : '';
}

export async function upVidey(buffer, filename = 'video.mp4', mime = 'video/mp4') {
  try {
    if (!buffer) throw new Error('File diperlukan');

    const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    const form = new FormData();
    if (Buffer.isBuffer(data) && data.length) {
      form.append('file', data, { filename, contentType: mime || 'video/mp4' });
    } else if (typeof buffer === 'string' && fs.existsSync(buffer)) {
      form.append('file', fs.createReadStream(buffer), {
        filename: path.basename(buffer),
        contentType: mime || 'video/mp4',
      });
    } else {
      throw new Error('Format file tidak valid');
    }

    let r;
    try {
      r = await axios.post(`${UPLOAD_URL}?visitorId=${crypto.randomUUID()}`, form, {
        headers: {
          ...form.getHeaders(),
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          origin: 'https://videy.co',
          referer: 'https://videy.co/',
          accept: 'application/json',
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 180000,
      });
    } catch (error) {
      const status = error?.response?.status;
      if (status) {
        throw new Error(`Upload gagal (HTTP ${status})${serverMessage(error.response.data)}`);
      }
      throw error;
    }

    const payload = r.data?.data && typeof r.data.data === 'object' ? { ...r.data.data, ...r.data } : r.data;
    const id = payload?.id;
    if (!id) {
      throw new Error(`Upload gagal — respons server tidak valid${serverMessage(r.data)}`);
    }

    return {
      status: true,
      id,
      link: payload.link || `https://videy.co/v?id=${id}`,
      cdn: `https://cdn.videy.co/${id}.mp4`,
    };
  } catch (error) {
    return {
      status: false,
      msg: error?.message || 'Upload gagal',
    };
  }
}

export default upVidey;
