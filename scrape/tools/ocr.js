import { createWorker } from 'tesseract.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let workerPromise = null;
let antrian = Promise.resolve();

const CACHE_DIR = join(tmpdir(), 'valas-tessdata');

async function ambilWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      try {
        return await createWorker('ind+eng', undefined, { cachePath: CACHE_DIR });
      } catch {
        return createWorker('eng', undefined, { cachePath: CACHE_DIR });
      }
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export async function bacaTeksDariGambar(buffer) {
  if (!buffer?.length) throw new Error('gambarnya kosong');
  const jalankan = antrian.then(async () => {
    const worker = await ambilWorker();
    const { data } = await worker.recognize(buffer);
    return String(data?.text || '').trim();
  });
  antrian = jalankan.catch(() => {});
  return jalankan;
}
