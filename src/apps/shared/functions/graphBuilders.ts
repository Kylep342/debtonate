import { scaleLinear } from 'd3-scale';

import { GraphXScaleFactory } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import {
  ChartSeries,
  DonutGraphContent,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export interface LineSeriesBounds {
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Computes combined x/y bounds across all line series in a graph panel.
 */
export const computeLineSeriesBounds = (
  lines: ChartSeries<Point>,
  initialMaxY: number = 0,
): LineSeriesBounds => {
  let maxX = 0;
  let minY = 0;
  let maxY = initialMaxY;

  Object.values(lines).forEach((line) => {
    if (line.length > 0) {
      maxX = Math.max(maxX, line[line.length - 1].x);
    }
    for (let i = 0; i < line.length; i++) {
      const y = line[i].y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  });

  return { maxX, minY, maxY };
};

/**
 * Maps schedule records into chart points, attaching nominalY when inflation hover tracking is active.
 */
export const mapSchedulePoints = <TRecord extends { period: number }>(
  rows: readonly TRecord[],
  getValue: (record: TRecord) => number,
  nomRows?: readonly TRecord[],
  trackNominal: boolean = false,
): Point[] => rows.map((record, idx) => {
  const pt: Point = { x: record.period, y: getValue(record) };
  if (trackNominal && nomRows?.[idx]) {
    pt.nominalY = getValue(nomRows[idx]);
  }
  return pt;
});

/**
 * Builds a constant horizontal reference series (e.g. target income, principal, default interest).
 */
export const buildConstantReferenceLine = (
  maxX: number,
  value: number,
  getNominalValue?: (period: number) => number | undefined,
): Point[] => {
  const line: Point[] = [];
  for (let p = 1; p <= maxX; p++) {
    const pt: Point = { x: p, y: value };
    const nominalY = getNominalValue?.(p);
    if (nominalY !== undefined) {
      pt.nominalY = nominalY;
    }
    line.push(pt);
  }
  return line;
};

/**
 * Formats a periodic rate legend/tooltip label with inflation-adjusted counterpart when active.
 */
export const formatHoverRateLineName = (
  globalOptions: GlobalOptionsStore,
  baseLabel: string,
  rateAmount: number | undefined,
  period: number | undefined,
  isInflationActive: boolean,
  escalatesWithInflation: boolean = false,
): string => {
  if (!isInflationActive || !period || period <= 0 || !rateAmount || rateAmount <= 0) {
    return baseLabel;
  }
  if (escalatesWithInflation) {
    const nom = globalOptions.inflate(rateAmount, period);
    return `${baseLabel} (${globalOptions.Money(nom)})`;
  }
  const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
  const deflated = globalOptions.deflate(rateAmount, period);
  return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(rateAmount)})`;
};

export interface LineGraphConfigInput {
  id: string;
  graphs: Graphs<LineGraphContent>;
  color: (id: string) => string;
  header: (id: string) => string;
  subheader: (id?: string) => string;
  lineName: (id: string) => string;
  seriesLabel: () => string;
  valueLabel: () => string;
  yLabel: () => string;
  yFormat?: (y: any, id?: string, period?: number) => any;
  tooltipLineName?: (id: string, period?: number, anchorId?: string) => string;
  tooltipYFormat?: (y: number, id?: string, period?: number, anchorId?: string, point?: Point) => string;
  tooltipNote?: () => string;
  strokeDasharray?: (id: string) => string | undefined;
  strokeWidth?: (id: string) => number;
}

/**
 * Creates a standardized Line GraphConfig with shared period/money axis defaults.
 */
export const createLineGraphConfig = (
  globalOptions: GlobalOptionsStore,
  xScale: GraphXScaleFactory,
  input: LineGraphConfigInput,
): GraphConfig<LineGraphContent> => {
  const {
    id,
    color,
    graphs,
    header,
    lineName,
    subheader,
    yFormat,
    yLabel,
    ...optionalFields
  } = input;

  return {
    id,
    type: 'line',
    color,
    ...optionalFields,
    graphs,
    header,
    lineName,
    subheader,
    x: globalOptions.Period,
    xFormat: (x: number | Date) => globalOptions.Period(x, true),
    xLabel: () => globalOptions.Time,
    xScale,
    y: (y: number) => y,
    yFormat: yFormat ?? globalOptions.Money,
    yLabel,
    yScale: scaleLinear,
  } as GraphConfig<LineGraphContent>;
};

export interface DonutGraphConfigInput {
  id: string;
  color: (id: string) => string;
  header: (id: string) => string;
  lineName: (id: string) => string;
  subheader: (id: string) => string;
  yLabel?: () => string;
}

/**
 * Creates a standardized Donut GraphConfig with shared axis/formatter defaults.
 */
export const createDonutGraphConfig = (
  globalOptions: GlobalOptionsStore,
  xScale: GraphXScaleFactory,
  input: DonutGraphConfigInput,
): GraphConfig<DonutGraphContent> => ({
  id: input.id,
  type: 'donut',
  color: input.color,
  header: input.header,
  lineName: input.lineName,
  subheader: input.subheader,
  x: globalOptions.Period,
  xFormat: (x: number | Date) => globalOptions.Period(x, true),
  xLabel: () => globalOptions.Time,
  xScale,
  y: (y: number) => y,
  yFormat: globalOptions.Money,
  yLabel: input.yLabel ?? (() => 'Amount'),
  yScale: scaleLinear,
} as GraphConfig<DonutGraphContent>);
