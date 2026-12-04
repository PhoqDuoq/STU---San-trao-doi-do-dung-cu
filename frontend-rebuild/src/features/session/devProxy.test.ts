import { expect, it } from 'vitest';
import { shouldOmitDevOrigin } from '../../../devProxy';
it.each(['127.0.0.1:5176', 'localhost:5176'])('translates same-origin development proxy %s only', host => {
  expect(shouldOmitDevOrigin(`http://${host}`, host)).toBe(true);
});
it.each([
  ['https://evil.example', '127.0.0.1:5176'], ['http://localhost:5173', 'localhost:5176'],
  ['http://127.0.0.1:5176', 'localhost:5176'], [undefined, '127.0.0.1:5176'],
  ['http://evil.example', 'evil.example'], ['http://127.0.0.1:5176.evil.example', '127.0.0.1:5176'],
])('preserves foreign/missing Origin %s %s', (origin, host) => {
  expect(shouldOmitDevOrigin(origin, host)).toBe(false);
});
