import type { ScaleLinear, ScaleTime } from 'd3-scale';
import type { Selection } from 'd3-selection';

// Core drawable types, one for each type of graph
// Arc for DonutGraphContent
export type Arc = {label: string, value: number; color?: string};
// Point for LineGraphContent
export type Point = { x: number; y: number; nominalY?: number };

// Drawable is the multitype for the drawable types
export type Drawable = Point | Arc;

export type ChartSeries<TDrawable extends Drawable> = Record<string, TDrawable[]>;

export type LineGraphContent = {
  config: {
    minX?: number
    minY?: number
    maxX: number
    maxY: number
  },
  lines: ChartSeries<Point>,
};

export type DonutGraphContent = {
  config: {},
  lines: ChartSeries<Arc>,
};

export type GraphType = 'line' | 'donut' | 'bar' | 'scatter';

export type GraphContent = DonutGraphContent | LineGraphContent;

export type Graphs<TGraphContent extends GraphContent> = Record<string, TGraphContent>;

export type D3Container = Selection<SVGGElement, unknown, HTMLElement, any>;

/**
 * Type definition for a generic drawer function.
 * It takes the D3 container and the specific graph data, and returns void.
 * TGraph ensures the correct structure (e.g., LineGraph) is passed.
 */
export type DrawerFunction<TGraphContent extends GraphContent> = (
  container: D3Container,
  graph: TGraphContent,
) => void;


export type GraphConfig<TGraphContent extends GraphContent = GraphContent> = {
  id: string;
  type: GraphType;
  drawer?: DrawerFunction<TGraphContent>;
  color: (id: string) => string;
  strokeDasharray?: (id: string) => string | undefined;
  strokeWidth?: (id: string) => number;
  graphs?: Graphs<TGraphContent>;
  header: (id: string) => string;
  lineName: (id: string) => string;
  tooltipLineName?: (id: string, period?: number, anchorId?: string) => string;
  subheader: (id: string) => string;
  xLabel: () => string;
  yLabel: () => string;
  seriesLabel?: () => string;
  valueLabel?: () => string;
  x: (value: any) => any;
  y: (value: any) => any;
  xFormat: (value: number | Date) => string | number | Date;
  yFormat: (value: number, id?: string, period?: number) => string;
  tooltipYFormat?: (
    value: number,
    id?: string,
    period?: number,
    anchorId?: string,
    point?: Point
  ) => string;
  tooltipNote?: () => string;
  xScale: () => ScaleTime<number, number, any> | ScaleLinear<number, number, any>;
  yScale: () => ScaleLinear<number, number, any>;
};

export type TooltipConfig = {
  xLabel: string;
  xFormat: (value: number | Date) => string;
  minX?: number;
  lines: Record<string, Point[]>;
  color: (id: string) => string;
  lineName: (id: string, period?: number) => string;
  yFormat: (value: number, id?: string, period?: number, point?: Point) => string;
  markerShape?: (id: string) => 'circle' | 'diamond' | 'square' | 'triangle' | 'cross';
  strokeDasharray?: (id: string) => string | undefined;
  seriesLabel?: string;
  valueLabel?: string;
  note?: string;
};

export type TooltipPosition = { left: number, top: number };
export type TooltipSize = { width: number, height: number };
