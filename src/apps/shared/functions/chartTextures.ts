export type MarkerShape = 'circle' | 'diamond' | 'square' | 'triangle' | 'cross';
export type DonutTexture = 'solid' | 'diagonal' | 'dots' | 'crosshatch';

const MARKER_SHAPES: readonly MarkerShape[] = Object.freeze([
  'circle',
  'diamond',
  'square',
  'triangle',
  'cross',
]);

const ADJACENT_DASH_RHYTHMS: readonly string[] = Object.freeze([
  '2,4',
  '6,4',
  '6,3,2,3',
  '2,3,2,3,6,3',
]);

const DONUT_TEXTURES: readonly DonutTexture[] = Object.freeze([
  'solid',
  'diagonal',
  'dots',
  'crosshatch',
]);

export const getSeriesMarkerShape = (index: number): MarkerShape =>
  MARKER_SHAPES[((index % MARKER_SHAPES.length) + MARKER_SHAPES.length) % MARKER_SHAPES.length];

export const getAdjacentLineDasharray = (index: number): string =>
  ADJACENT_DASH_RHYTHMS[
    ((index % ADJACENT_DASH_RHYTHMS.length) + ADJACENT_DASH_RHYTHMS.length) % ADJACENT_DASH_RHYTHMS.length
  ];

export const getDonutTexture = (index: number): DonutTexture =>
  DONUT_TEXTURES[((index % DONUT_TEXTURES.length) + DONUT_TEXTURES.length) % DONUT_TEXTURES.length];

export const getDonutPatternId = (anchorId: string, index: number): string => {
  const safeAnchor = String(anchorId || 'donut').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `donut-tex-${safeAnchor}-${index}`;
};

export const getMarkerSvgPath = (shape: MarkerShape, radius = 4.5): string => {
  const r = Number.isFinite(radius) && radius > 0 ? radius : 4.5;
  switch (shape) {
    case 'diamond': {
      const d = +(r * 1.2).toFixed(2);
      return `M 0 ${-d} L ${d} 0 L 0 ${d} L ${-d} 0 Z`;
    }
    case 'square': {
      const s = +(r * 0.9).toFixed(2);
      return `M ${-s} ${-s} L ${s} ${-s} L ${s} ${s} L ${-s} ${s} Z`;
    }
    case 'triangle': {
      const top = +(r * 1.15).toFixed(2);
      const bot = +(r * 0.85).toFixed(2);
      const side = +(r * 1.1).toFixed(2);
      return `M 0 ${-top} L ${side} ${bot} L ${-side} ${bot} Z`;
    }
    case 'cross': {
      const arm = +(r * 1.05).toFixed(2);
      const w = +(r * 0.36).toFixed(2);
      return [
        `M ${-w} ${-arm} L ${w} ${-arm} L ${w} ${-w} L ${arm} ${-w}`,
        `L ${arm} ${w} L ${w} ${w} L ${w} ${arm} L ${-w} ${arm}`,
        `L ${-w} ${w} L ${-arm} ${w} L ${-arm} ${-w} L ${-w} ${-w} Z`,
      ].join(' ');
    }
    case 'circle':
    default: {
      const cr = +r.toFixed(2);
      return `M ${-cr} 0 a ${cr} ${cr} 0 1 0 ${+(cr * 2).toFixed(2)} 0 a ${cr} ${cr} 0 1 0 ${+(-cr * 2).toFixed(2)} 0`;
    }
  }
};

export const getTextureSwatchStyle = (
  color: string,
  texture: DonutTexture = 'solid'
): Record<string, string> => {
  const base: Record<string, string> = { backgroundColor: color };
  const ink = 'color-mix(in oklab, var(--color-base-100, #ffffff) 48%, transparent)';

  switch (texture) {
    case 'diagonal':
      return {
        ...base,
        backgroundImage: `repeating-linear-gradient(-45deg, transparent 0 2px, ${ink} 2px 3.5px)`,
      };
    case 'dots':
      return {
        ...base,
        backgroundImage: `radial-gradient(${ink} 1px, transparent 1.25px)`,
        backgroundSize: '4px 4px',
      };
    case 'crosshatch':
      return {
        ...base,
        backgroundImage: [
          `repeating-linear-gradient(45deg, transparent 0 2px, ${ink} 2px 3px)`,
          `repeating-linear-gradient(-45deg, transparent 0 2px, ${ink} 2px 3px)`,
        ].join(', '),
      };
    case 'solid':
    default:
      return base;
  }
};
