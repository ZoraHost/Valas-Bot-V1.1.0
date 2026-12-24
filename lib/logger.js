import { ConsoleLogger } from 'zapo-js';
import config from '../settings.js';
import { colors } from './colors.js';

const time = () => new Date().toLocaleTimeString('id-ID', { hour12: false });

const levelColor = {
  debug: colors.gray,
  info: colors.cyan,
  success: colors.green,
  warn: colors.yellow,
  error: colors.red,
};

function write(level, message, meta) {
  const suffix = meta === undefined ? '' : ` ${colors.gray(JSON.stringify(meta))}`;
  const paint = levelColor[level] ?? ((value) => value);
  const tag = paint(`[${level.toUpperCase()}]`);
  const body =
    level === 'success' || level === 'warn' || level === 'error' ? paint(message) : message;

  console.log(`${colors.gray(`[${time()}]`)} ${tag} ${body}${suffix}`);
}

export const logger = {
  debug(message, meta) {
    if (config.logLevel === 'debug') write('debug', message, meta);
  },
  info(message, meta) {
    write('info', message, meta);
  },
  success(message, meta) {
    write('success', message, meta);
  },
  warn(message, meta) {
    write('warn', message, meta);
  },
  error(message, meta) {
    write('error', message, meta);
  },
};

export const clientLogger = new ConsoleLogger(config.libraryLogLevel);
