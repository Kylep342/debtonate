import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  buildConstantReferenceLine,
  computeLineSeriesBounds,
  createDonutGraphConfig,
  createLineGraphConfig,
  formatHoverRateLineName,
  mapSchedulePoints,
} from '@/apps/shared/functions/graphBuilders';
import { getGraphXScale } from '@/apps/shared/functions/storeHelpers';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('graphBuilders', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('computes combined x/y bounds across multiple line series including negatives', () => {
    const bounds = computeLineSeriesBounds(
      {
        a: [{ x: 1, y: 100 }, { x: 12, y: 450 }],
        b: [{ x: 1, y: -25 }, { x: 24, y: 200 }],
        empty: [],
      },
      300,
    );
    expect(bounds).toEqual({ maxX: 24, minY: -25, maxY: 450 });
  });

  it('maps schedule records to points with optional nominalY tracking', () => {
    const rows = [{ period: 1, val: 95 }, { period: 2, val: 90 }];
    const nomRows = [{ period: 1, val: 100 }, { period: 2, val: 100 }];

    expect(mapSchedulePoints(rows, (r) => r.val)).toEqual([
      { x: 1, y: 95 },
      { x: 2, y: 90 },
    ]);
    expect(mapSchedulePoints(rows, (r) => r.val, nomRows, true)).toEqual([
      { x: 1, y: 95, nominalY: 100 },
      { x: 2, y: 90, nominalY: 100 },
    ]);
  });

  it('builds constant reference lines with optional nominal callback', () => {
    expect(buildConstantReferenceLine(3, 500)).toEqual([
      { x: 1, y: 500 },
      { x: 2, y: 500 },
      { x: 3, y: 500 },
    ]);
    expect(buildConstantReferenceLine(2, 500, (p) => 500 + p * 10)).toEqual([
      { x: 1, y: 500, nominalY: 510 },
      { x: 2, y: 500, nominalY: 520 },
    ]);
  });

  it('formats hover rate labels for inactive, constant-nominal, and inflation-escalating streams', () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setCurrency('USD');
    globalOptions.setLanguage('en-US');
    globalOptions.setInflationFactor(3);

    expect(formatHoverRateLineName(globalOptions, '$1,000.00/period', 1000, 12, false)).toBe('$1,000.00/period');
    expect(formatHoverRateLineName(globalOptions, '$1,000.00/period', 0, 12, true)).toBe('$1,000.00/period');

    const deflatedLabel = formatHoverRateLineName(globalOptions, '$1,000.00/period', 1000, 12, true, false);
    expect(deflatedLabel).toContain('/period ($1,000.00)');

    const escalatedLabel = formatHoverRateLineName(globalOptions, '$1,000.00/period', 1000, 12, true, true);
    expect(escalatedLabel).toMatch(/^\$1,000\.00\/period \(\$/);
  });

  it('creates standardized line and donut configs with shared defaults', () => {
    const globalOptions = useGlobalOptionsStore();
    const xScale = getGraphXScale(false);

    const lineCfg = createLineGraphConfig(globalOptions, xScale, {
      id: 'TestLine',
      color: () => '#000',
      graphs: {},
      header: (id) => `Header ${id}`,
      lineName: (id) => id,
      seriesLabel: () => 'Series',
      valueLabel: () => 'Value',
      subheader: () => 'Sub',
      yLabel: () => 'Y',
    });
    expect(lineCfg.type).toBe('line');
    expect(lineCfg.xFormat(5)).toBe(5);
    expect(lineCfg.y(42)).toBe(42);
    expect(lineCfg.xLabel()).toBe('Period');

    const donutCfg = createDonutGraphConfig(globalOptions, xScale, {
      id: 'TestDonut',
      color: () => '#fff',
      header: (id) => `Donut ${id}`,
      lineName: (id) => id,
      subheader: () => 'Sub',
    });
    expect(donutCfg.type).toBe('donut');
    expect(donutCfg.yLabel()).toBe('Amount');
  });
});
