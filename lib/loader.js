import { readdir } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { logger } from './logger.js';

const FEATURES_DIR = fileURLToPath(new URL('../plugins/', import.meta.url));
const SELF = fileURLToPath(import.meta.url);

let byCommand = new Map();
let generation = 0;

async function walk(dirPath) {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (extname(entry.name) === '.js' && fullPath !== SELF) {
      files.push(fullPath);
    }
  }

  return files;
}

export async function loadFeatures({ fresh = false } = {}) {
  if (fresh) generation += 1;
  const files = await walk(FEATURES_DIR);
  const next = new Map();
  let count = 0;

  for (const filePath of files) {
    const short = relative(FEATURES_DIR, filePath);

    let module;
    try {
      const url = pathToFileURL(filePath);
      if (fresh) url.searchParams.set('v', String(generation));
      module = await import(url.href);
    } catch (error) {
      logger.error(`Gagal memuat ${short}: ${error?.message ?? error}`);
      continue;
    }

    const feature = module.default;
    if (!feature?.name || typeof feature.run !== 'function') {
      logger.warn(`${short} tidak valid, butuh name dan run()`);
      continue;
    }

    const folder = dirname(short) === '.' ? '' : dirname(short).split(/[\\/]+/)[0];
    feature.category = String(
      feature.category ?? (folder ? folder.charAt(0).toUpperCase() + folder.slice(1) : 'Umum'),
    );

    const keys = [feature.name, ...(feature.aliases ?? [])].map((key) => key.toLowerCase());
    const clash = keys.find((key) => next.has(key));
    if (clash) {
      logger.warn(`${short} bentrok pada command/alias "${clash}"`);
      continue;
    }

    for (const key of keys) next.set(key, feature);
    count += 1;
  }

  byCommand = next;

  return count;
}

export async function reloadFeatures() {
  return loadFeatures({ fresh: true });
}

export function getFeature(name) {
  return byCommand.get(String(name ?? '').toLowerCase());
}

export function listFeatures() {
  return [...new Set(byCommand.values())];
}

export function listByCategory() {
  const groups = new Map();

  for (const feature of listFeatures()) {
    const category = feature.category ?? 'Umum';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(feature);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, features]) => ({
      category,
      features: features.sort((a, b) => a.name.localeCompare(b.name)),
    }));
}
