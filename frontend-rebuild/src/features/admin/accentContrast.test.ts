import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from './adminPrefs';

/** Chữ trên nền màu nhấn phải đạt 4,5:1 (WCAG AA) cho cả 5 màu, nền sáng và tối; màu đọc thẳng từ admin.css. */
const css = readFileSync(resolve(__dirname, 'admin.css'), 'utf8');
const hexOf = (accent: string) => {
  if (accent === 'blue') return /--c-brand: (#[0-9a-f]{6});/i.exec(css)![1];
  return new RegExp(`data-adm-accent='${accent}'\\][^{]*\\{ --c-brand: (#[0-9a-f]{6})`, 'i').exec(css)![1];
};

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
/** color-mix(in srgb, a p%, b) */
const mix = (a: RGB, p: number, b: RGB): RGB => a.map((v, i) => v * p + b[i] * (1 - p)) as RGB;
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const WHITE = rgb('#ffffff');
const BLACK = rgb('#000000');
const DARK_SURFACE = rgb('#111827');

describe('màu nhấn đủ tương phản', () => {
  it.each(ACCENTS)('%s', (accent) => {
    const brand = rgb(hexOf(accent));
    const pairs: Array<[string, RGB, RGB]> = [
      ['nút chính (sáng)', WHITE, brand],
      ['nút chính khi rê (sáng)', WHITE, mix(brand, 0.84, BLACK)],
      ['chữ nhấn trên nền nhạt (sáng)', mix(brand, 0.78, BLACK), mix(brand, 0.11, WHITE)],
      ['chữ nhấn trên nền trắng (sáng)', mix(brand, 0.78, BLACK), WHITE],
      ['chữ nhấn trên nền nhạt (tối)', mix(brand, 0.45, WHITE), mix(brand, 0.24, DARK_SURFACE)],
      ['chữ nhấn trên nền thẻ (tối)', mix(brand, 0.45, WHITE), DARK_SURFACE],
      ['nút chính (tối)', WHITE, brand],
    ];
    pairs.forEach(([name, fg, bg]) => expect(ratio(fg, bg), name).toBeGreaterThanOrEqual(4.5));
  });
});
