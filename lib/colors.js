const enabled =
  !process.env.NO_COLOR &&
  process.env.TERM !== 'dumb' &&
  process.env.FORCE_COLOR !== '0';

const wrap = (open, close) => (text) =>
  enabled ? `\x1b[${open}m${text}\x1b[${close}m` : String(text);

export const colorsEnabled = enabled;

export const colors = {
  reset: wrap('0', '0'),
  bold: wrap('1', '22'),
  dim: wrap('2', '22'),
  red: wrap('31', '39'),
  green: wrap('32', '39'),
  yellow: wrap('33', '39'),
  blue: wrap('34', '39'),
  magenta: wrap('35', '39'),
  cyan: wrap('36', '39'),
  white: wrap('97', '39'),
  gray: wrap('90', '39'),
  bgGreen: wrap('42', '49'),
  bgCyan: wrap('46', '49'),
  bgYellow: wrap('43', '49'),
};
