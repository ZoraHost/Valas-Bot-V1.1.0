import { colors } from './colors.js';

const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

function visibleLength(text) {
  return [...String(text).replace(ANSI_PATTERN, '')].length;
}

export function printSeparator(label) {
  const pad = Math.max(0, Math.floor((29 - visibleLength(label)) / 2));
  console.log('');
  console.log(colors.cyan('─────────────────────────────'));
  console.log(colors.bold(colors.cyan(`${' '.repeat(pad)}${label}`)));
  console.log(colors.cyan('─────────────────────────────'));
  console.log('');
}
