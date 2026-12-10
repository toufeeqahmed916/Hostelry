import { describe, expect, it } from 'vitest';
import { luminance, textOn } from './theme';

describe('brand colour contrast', () => {
  it('uses white text on dark brand colours and dark text on light ones', () => {
    expect(textOn([15, 118, 110])).toEqual([255, 255, 255]); // teal
    expect(textOn([0, 0, 0])).toEqual([255, 255, 255]);
    expect(textOn([250, 204, 21])).toEqual([27, 28, 28]); // yellow
  });
  it('luminance runs 0 (black) to 1 (white)', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBeCloseTo(1);
  });
});
