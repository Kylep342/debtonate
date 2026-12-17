import { describe, expect, it } from 'vitest';

import {
  getAdjacentLineDasharray,
  getDonutPatternId,
  getDonutTexture,
  getMarkerSvgPath,
  getSeriesMarkerShape,
  getTextureSwatchStyle,
} from '@/apps/shared/functions/chartTextures';

describe('chartTextures helpers', () => {
  it('cycles distinct marker shapes, adjacent dash rhythms, and donut textures', () => {
    expect([0, 1, 2, 3, 4, 5].map(getSeriesMarkerShape)).toEqual([
      'circle',
      'diamond',
      'square',
      'triangle',
      'cross',
      'circle',
    ]);
    expect([0, 1, 2, 3, 4].map(getAdjacentLineDasharray)).toEqual([
      '2,4',
      '6,4',
      '6,3,2,3',
      '2,3,2,3,6,3',
      '2,4',
    ]);
    expect([0, 1, 2, 3, 4].map(getDonutTexture)).toEqual([
      'solid',
      'diagonal',
      'dots',
      'crosshatch',
      'solid',
    ]);
  });

  it('builds sanitized donut pattern IDs and valid SVG marker paths for every shape', () => {
    expect(getDonutPatternId('loan/1:abc', 2)).toBe('donut-tex-loan-1-abc-2');
    expect(getDonutPatternId('', 0)).toBe('donut-tex-donut-0');

    (['circle', 'diamond', 'square', 'triangle', 'cross'] as const).forEach((shape) => {
      const d = getMarkerSvgPath(shape, 5);
      expect(d.startsWith('M ')).toBe(true);
    });
    expect(getMarkerSvgPath('circle', 0)).toContain('4.5');
  });

  it('returns matching CSS swatch styles for solid, diagonal, dots, and crosshatch textures', () => {
    expect(getTextureSwatchStyle('#123456', 'solid')).toEqual({ backgroundColor: '#123456' });
    expect(getTextureSwatchStyle('#123456', 'diagonal').backgroundImage).toContain('repeating-linear-gradient');
    expect(getTextureSwatchStyle('#123456', 'dots').backgroundImage).toContain('radial-gradient');
    expect(getTextureSwatchStyle('#123456', 'crosshatch').backgroundImage).toContain('45deg');
  });
});
