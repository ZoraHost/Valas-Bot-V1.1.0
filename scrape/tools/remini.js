import axios from 'axios';
import sharp from 'sharp';
import { sniffImageMime } from '../../lib/myfunct.js';

function magicGambar(buf) {
  if (!buf?.length) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true;
  if (buf.length > 8 && buf.toString('ascii', 1, 4) === 'PNG') return true;
  return false;
}

export async function tajamkanGambar(buffer) {
  if (!buffer?.length) throw new Error('gambarnya kosong');
  try {
    const form = new FormData();
    form.append('model_version', '1');
    form.append('image', new Blob([buffer], { type: sniffImageMime(buffer) }), 'enhance_image_body.jpg');
    const res = await axios.post('https://inferenceengine.vyro.ai/enhance', form, {
      headers: { 'User-Agent': 'okhttp/4.9.3' },
      responseType: 'arraybuffer',
      timeout: 90000,
      maxContentLength: 25 * 1024 * 1024,
      validateStatus: () => true,
    });
    const out = Buffer.from(res.data || []);
    if (res.status >= 200 && res.status < 300 && magicGambar(out)) return out;
    throw new Error(`layanan enhance membalas ${res.status}`);
  } catch {
    const meta = await sharp(buffer).metadata();
    const lebarAsli = meta.width || 800;
    const targetW = Math.min(1920, Math.max(800, lebarAsli * 2));
    return sharp(buffer)
      .rotate()
      .resize({ width: targetW })
      .sharpen({ sigma: 1 })
      .modulate({ brightness: 1.02, saturation: 1.08 })
      .jpeg({ quality: 90 })
      .toBuffer();
  }
}
