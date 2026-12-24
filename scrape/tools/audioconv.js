import { spawn } from 'node:child_process';
import { promises as fsp } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { FFMPEG_PATH } from './ytdlp.js';

async function jalankanFfmpeg(buffer, args, extOut) {
  if (!buffer?.length) throw new Error('buffernya kosong');
  const id = randomUUID();
  const inputPath = join(tmpdir(), `valas-audio-${id}.input`);
  const outputPath = `${inputPath}.${extOut}`;
  await fsp.writeFile(inputPath, buffer);
  try {
    await new Promise((resolve, reject) => {
      const p = spawn(FFMPEG_PATH, ['-y', '-i', inputPath, ...args, outputPath]);
      let stderr = '';
      const timer = setTimeout(() => {
        p.kill('SIGKILL');
        reject(new Error('konversi audionya terlalu lama'));
      }, 600000);
      p.stderr.on('data', (d) => {
        stderr = (stderr + d).slice(-4000);
      });
      p.stdin.on('error', () => {});
      p.stdin.end();
      p.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      p.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) return resolve();
        const baris = stderr.trim().split('\n').filter(Boolean).pop() || 'ffmpeg gagal';
        reject(new Error(baris.slice(0, 200)));
      });
    });
    return fsp.readFile(outputPath);
  } finally {
    await fsp.rm(inputPath, { force: true }).catch(() => {});
    await fsp.rm(outputPath, { force: true }).catch(() => {});
  }
}

export async function konversiKeVoiceNote(buffer) {
  return jalankanFfmpeg(buffer, ['-vn', '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', '-ar', '48000', '-ac', '1'], 'ogg');
}

export async function konversiKeMp3(buffer) {
  return jalankanFfmpeg(buffer, ['-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2'], 'mp3');
}
