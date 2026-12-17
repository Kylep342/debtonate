<script setup lang="ts">
import { axisBottom, axisLeft } from 'd3-axis';
import { pointer, select, type BaseType } from 'd3-selection';
import { line } from 'd3-shape';
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  shallowReactive,
  watch,
  Ref,
} from 'vue';

import HoverTemplate from '@/apps/shared/components/HoverTemplate.vue';
import {
  getAdjacentLineDasharray,
  getMarkerSvgPath,
  getSeriesMarkerShape,
} from '@/apps/shared/functions/chartTextures';
import {
  resolveFocusedGraphLineIds,
  resolveGraphSeriesColor,
} from '@/apps/shared/functions/timeTravel';
import { clampTooltipPosition, useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { GraphConfig, Point, TooltipConfig, TooltipPosition, TooltipSize } from '@/apps/shared/types/graph';

const props = withDefaults(
  defineProps<{
    graph: GraphConfig<any>;
    anchorId: string;
    scrubbedPeriod?: number | null;
    focusedSeriesId?: string | null;
  }>(),
  {
    scrubbedPeriod: null,
    focusedSeriesId: null,
  }
);

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const chart = shallowReactive<Record<string, any>>({});
const tooltipPosition: Ref<TooltipPosition> = ref({ left: 0, top: 0 });
const tooltipSize: Ref<TooltipSize> = ref({ width: 0, height: 0 });
const activePeriod: Ref<number> = ref(1);
const isHovering: Ref<boolean> = ref(false);
const isPinned: Ref<boolean> = ref(false);

const containerRef = ref<HTMLDivElement | null>(null);
const svgContainerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const containerWidth = ref(0);
const containerHeight = ref(0);
let resizeObserver: ResizeObserver | null = null;
let updateScrubberOverlay: ((period: number | null) => void) | null = null;

const syncChart = (nextGraph?: GraphConfig<any>): void => {
  Object.keys(chart).forEach((key) => {
    delete chart[key];
  });
  if (nextGraph) {
    Object.assign(chart, nextGraph);
  }
};

const getGraphPeriods = (graph: any): number[] => {
  if (!graph?.lines) return [];
  const allPeriodsSet = new Set<number>();
  Object.values(graph.lines).forEach((line: any) => {
    if (Array.isArray(line)) {
      line.forEach((p: Point) => allPeriodsSet.add(p.x));
    }
  });
  return Array.from(allPeriodsSet).sort((a, b) => a - b);
};

const findNearestPeriod = (target: number, periods: number[]): number => {
  if (periods.length === 0) return target;
  let nearest = periods[0];
  let minDiff = Math.abs(periods[0] - target);
  for (let i = 1; i < periods.length; i += 1) {
    const diff = Math.abs(periods[i] - target);
    if (diff < minDiff) {
      minDiff = diff;
      nearest = periods[i];
    }
  }
  return nearest;
};

const reconcileActivePeriod = (periods: number[]): void => {
  if (periods.length === 0) return;
  if (!periods.includes(activePeriod.value)) {
    activePeriod.value = isPinned.value
      ? findNearestPeriod(activePeriod.value, periods)
      : periods[0];
  }
};

const { isMobile, width: viewportWidth } = useBreakpoint();

const updateTooltipSize = (size: TooltipSize) => {
  if (
    tooltipSize.value.width !== size.width
    || tooltipSize.value.height !== size.height
  ) {
    tooltipSize.value = size;
  }
};

const tooltipTransform = computed<string>(() => {
  void viewportWidth.value;
  const clamped = clampTooltipPosition(
    tooltipSize.value,
    tooltipPosition.value.left,
    tooltipPosition.value.top,
    15,
  );
  return `translate3d(${clamped.left}px, ${clamped.top}px, 0)`;
});

const activeTooltipConfig = computed<TooltipConfig | null>(() => {
  const g = chart.graphs?.[props.anchorId];
  if (!g) return null;
  // React to currency, language, start date, and inflation lens changes
  const _curr = globalOptions.currency;
  const _lang = globalOptions.language;
  const _baseDate = globalOptions.baseDate;
  const _deflate = globalOptions.deflateAllMoney;
  const _infRate = globalOptions.inflationRateBigInt ?? 0n;
  const _cadence = globalOptions.inflationCadence;
  void _curr;
  void _lang;
  void _baseDate;
  void _cadence;

  const showInflationLens = Boolean(_deflate && _infRate > 0n);
  const linesObj: Record<string, Point[]> = g.lines || {};
  const hasNominalPoints = showInflationLens && Object.values(linesObj).some(
    (line) => Array.isArray(line) && line.some((pt) => pt.nominalY !== undefined)
  );

  const baseYFormat = (chart.yFormat as any) || ((y: any) => `${y}`);
  const tooltipYFormat = (y: number, id?: string, period?: number, point?: Point): string => {
    if (typeof chart.tooltipYFormat === 'function') {
      return chart.tooltipYFormat(y, id, period, props.anchorId, point);
    }
    if (showInflationLens && point?.nominalY !== undefined) {
      if (point.nominalY === 0 && y === 0) {
        return globalOptions.Money(0);
      }
      if (typeof globalOptions.MoneyWithParenthetical === 'function') {
        return globalOptions.MoneyWithParenthetical(y, point.nominalY);
      }
      return `${globalOptions.Money(y)} (${globalOptions.Money(point.nominalY)})`;
    }
    return baseYFormat(y, id, period);
  };

  const tooltipLineName = (id: string, period?: number): string => {
    if (typeof chart.tooltipLineName === 'function') {
      return chart.tooltipLineName(id, period, props.anchorId);
    }
    return typeof chart.lineName === 'function' ? chart.lineName(id) : id;
  };

  const note = typeof chart.tooltipNote === 'function'
    ? chart.tooltipNote()
    : (hasNominalPoints ? globalOptions.graphHoverInflationNote : '');

  const lineKeys = Object.keys(linesObj);
  const useTextures = Boolean(globalOptions.chartTexturesEnabled);
  const focusedIds = props.focusedSeriesId !== null && props.focusedSeriesId !== undefined
    ? resolveFocusedGraphLineIds(props.graph, props.anchorId, props.focusedSeriesId)
    : new Set<string>();
  const hasFocus = focusedIds.size > 0;

  return {
    xLabel: typeof chart.xLabel === 'function' ? chart.xLabel() : 'Period',
    xFormat: (chart.xFormat as any) || ((x: any) => `${x}`),
    minX: g.config?.minX ?? 1,
    lines: linesObj,
    color: (chart.color as any) || (() => '#ffffff'),
    lineName: tooltipLineName,
    yFormat: tooltipYFormat,
    ...(useTextures
      ? {
          markerShape: (id: string) => {
            const idx = lineKeys.indexOf(id);
            return getSeriesMarkerShape(idx >= 0 ? idx : 0);
          },
          strokeDasharray: (id: string) => {
            const nativeDash = typeof chart.strokeDasharray === 'function'
              ? chart.strokeDasharray(id)
              : undefined;
            if (!hasFocus || focusedIds.has(id)) return nativeDash;
            const idx = lineKeys.indexOf(id);
            return nativeDash || getAdjacentLineDasharray(idx >= 0 ? idx : 0);
          },
        }
      : {}),
    seriesLabel: typeof chart.seriesLabel === 'function'
      ? chart.seriesLabel()
      : (chart.seriesLabel || 'Budget'),
    valueLabel: typeof chart.valueLabel === 'function'
      ? chart.valueLabel()
      : (typeof chart.yLabel === 'function' ? chart.yLabel() : 'Amount'),
    note: note || undefined,
  };
});

const initializeChart = () => {
  if (!containerWidth.value) return;

  const graph = chart.graphs?.[props.anchorId];
  if (!graph) return;

  const totalWidth = Math.max(containerWidth.value, isMobile.value ? 600 : 480);
  const totalHeight = isMobile.value
    ? 300
    : (containerHeight.value > 0
        ? Math.min(500, Math.max(240, containerHeight.value))
        : 500);

  const margin = { top: 14, right: 32, bottom: 32, left: 70 };

  const svgNode: BaseType = svgRef.value || document.getElementById(`graph-${props.anchorId}`);
  if (!svgNode) return;

  const svg = select(svgNode)
    .attr('width', totalWidth)
    .attr('height', totalHeight);
  svg.selectAll('*').remove();

  // Create temporary Y scale to measure label width
  const tempY = chart.yScale()
    .domain([chart.y(graph.config.minY !== undefined ? graph.config.minY : 0), chart.y(graph.config.maxY * 1.1)])
    .range([totalHeight - margin.top - margin.bottom, 0]);

  const tempAxis = svg.append('g')
    .attr('class', 'temp-axis')
    .style('opacity', '0')
    .call(axisLeft(tempY).tickFormat(chart.yFormat as any));

  let maxLabelWidth = 0;
  tempAxis.selectAll('text').each(function() {
    const bbox = (this as SVGTextElement).getBBox();
    if (bbox.width > maxLabelWidth) maxLabelWidth = bbox.width;
  });

  tempAxis.remove();
  margin.left = Math.ceil(maxLabelWidth + 20);

  const innerWidth = totalWidth - margin.left - margin.right;
  const innerHeight = totalHeight - margin.top - margin.bottom;

  const g = svg.append('g')
    .attr('transform', `translate(${margin.left}, ${margin.top})`);

  const x = chart.xScale()
    .domain([chart.x(graph.config.minX || 0), chart.x(graph.config.maxX)])
    .range([0, innerWidth]);

  const y = chart.yScale()
    .domain([chart.y(graph.config.minY !== undefined ? graph.config.minY : 0), chart.y(graph.config.maxY * 1.1)])
    .range([innerHeight, 0]);

  const draw: any = line<Point>()
    .x((point: Point) => x(chart.x(point.x)))
    .y((point: Point) => y(chart.y(point.y)));

  // X Axis
  g.append('g')
    .attr('transform', `translate(0, ${innerHeight})`)
    .call(axisBottom(x).ticks(innerWidth / 80).tickSizeOuter(0).tickFormat(chart.xFormat as any));

  // Y Axis & horizontal grid lines
  g.append('g')
    .call(axisLeft(y).ticks(innerHeight / 40).tickFormat(chart.yFormat as any))
    .call((axis) => axis.select('.domain').remove())
    .call((axis) => axis.selectAll('.tick line').clone()
      .attr('x2', innerWidth)
      .attr('stroke-opacity', 0.1));

  // Line paths (draw adjacent/unfocused lines dotted first, focused line(s) crisp on top)
  const useTextures = Boolean(globalOptions.chartTexturesEnabled);
  const focusedLineIds = props.focusedSeriesId !== null && props.focusedSeriesId !== undefined
    ? resolveFocusedGraphLineIds(props.graph, props.anchorId, props.focusedSeriesId)
    : new Set<string>();
  const hasFocus = focusedLineIds.size > 0;
  const lineEntries = Object.entries(graph.lines);
  const seriesIndexMap = new Map<string, number>(lineEntries.map(([id], idx) => [id, idx]));
  const orderedEntries = hasFocus
    ? [
        ...lineEntries.filter(([id]) => !focusedLineIds.has(id)),
        ...lineEntries.filter(([id]) => focusedLineIds.has(id)),
      ]
    : lineEntries;

  orderedEntries.forEach(([id, linePts]: [string, any]) => {
    const seriesIdx = seriesIndexMap.get(id) ?? 0;
    const isFocused = !hasFocus || focusedLineIds.has(id);
    const baseWidth = typeof chart.strokeWidth === 'function' ? chart.strokeWidth(id) : 2;
    const strokeWidth = hasFocus
      ? (isFocused ? Math.max(baseWidth, 2.5) : Math.min(baseWidth, 1.75))
      : baseWidth;
    const nativeDash = typeof chart.strokeDasharray === 'function'
      ? chart.strokeDasharray(id)
      : undefined;
    const adjacentDash = useTextures ? getAdjacentLineDasharray(seriesIdx) : '2,4';
    const dash = isFocused ? nativeDash : (nativeDash || adjacentDash);
    const markerShape = useTextures ? getSeriesMarkerShape(seriesIdx) : 'circle';

    const path = g.append('path')
      .datum(linePts)
      .attr('class', isFocused ? 'graph-line graph-line-focused' : 'graph-line graph-line-adjacent')
      .attr('data-series-id', id)
      .attr('data-marker-shape', markerShape)
      .attr('fill', 'none')
      .attr('stroke', chart.color(id))
      .attr('stroke-width', strokeWidth)
      .attr('stroke-opacity', isFocused ? 1 : 0.72)
      .attr('d', draw);

    if (dash) {
      path.attr('stroke-dasharray', dash);
      if (!isFocused && !nativeDash) {
        path.attr('stroke-linecap', 'round');
      }
    }
  });

  // Collect all unique period values
  const allPeriods = getGraphPeriods(graph);
  reconcileActivePeriod(allPeriods);

  // Crosshair vertical line
  const focusLine = g.append('line')
    .attr('class', 'focus-line')
    .attr('y1', 0)
    .attr('y2', innerHeight)
    .attr('stroke', 'currentColor')
    .attr('stroke-opacity', 0.3)
    .attr('stroke-width', 1.5)
    .attr('stroke-dasharray', '3,3')
    .style('display', 'none')
    .style('pointer-events', 'none');

  // Focus markers per line (circles by default; distinct geometric shapes when Accessibility textures are enabled)
  const focusDots: Record<string, any> = {};
  Object.keys(graph.lines).forEach((id) => {
    const shape = useTextures ? getSeriesMarkerShape(seriesIndexMap.get(id) ?? 0) : 'circle';
    focusDots[id] = g.append('path')
      .attr('class', 'focus-marker')
      .attr('data-marker-shape', shape)
      .attr('d', getMarkerSvgPath(shape, 4.5))
      .attr('fill', chart.color(id))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5)
      .style('display', 'none')
      .style('pointer-events', 'none');
  });

  const getClosestPeriod = (mouseX: number): number => {
    if (allPeriods.length === 0) return 1;
    let closest = allPeriods[0];
    let minDiff = Infinity;
    for (const p of allPeriods) {
      const px = x(chart.x(p));
      const diff = Math.abs(px - mouseX);
      if (diff < minDiff) {
        minDiff = diff;
        closest = p;
      } else {
        break;
      }
    }
    return closest;
  };

  const updateFocus = (period: number) => {
    activePeriod.value = period;
    const px = x(chart.x(period));
    focusLine
      .attr('x1', px)
      .attr('x2', px)
      .style('display', null);

    Object.entries(graph.lines).forEach(([id, line]: [string, any]) => {
      const pt = line.find((p: Point) => p.x === period);
      if (pt) {
        focusDots[id]
          .attr('transform', `translate(${px}, ${y(chart.y(pt.y))})`)
          .style('display', null);
      } else {
        focusDots[id].style('display', 'none');
      }
    });
  };

  // Time-Travel scrubber vertical cursor & series markers
  const focusedColor = hasFocus
    ? resolveGraphSeriesColor(props.graph, props.anchorId, props.focusedSeriesId)
    : null;
  const scrubberLine = g.append('line')
    .attr('class', 'scrubber-line')
    .attr('y1', 0)
    .attr('y2', innerHeight)
    .attr('stroke', focusedColor || 'var(--color-primary, currentColor)')
    .attr('stroke-opacity', 0.85)
    .attr('stroke-width', 2)
    .style('display', 'none')
    .style('pointer-events', 'none');

  const scrubberDots: Record<string, any> = {};
  Object.keys(graph.lines).forEach((id) => {
    const isFocused = !hasFocus || focusedLineIds.has(id);
    const shape = useTextures ? getSeriesMarkerShape(seriesIndexMap.get(id) ?? 0) : 'circle';
    const radius = hasFocus ? (isFocused ? 5.5 : 4) : 5;
    scrubberDots[id] = g.append('path')
      .attr('class', 'scrubber-dot')
      .attr('data-series-id', id)
      .attr('data-marker-shape', shape)
      .attr('d', getMarkerSvgPath(shape, radius))
      .attr('fill', chart.color(id))
      .attr('fill-opacity', isFocused ? 1 : 0.78)
      .attr('stroke', 'var(--color-base-100, #ffffff)')
      .attr('stroke-width', isFocused ? 2 : 1.5)
      .style('display', 'none')
      .style('pointer-events', 'none');
  });

  updateScrubberOverlay = (period: number | null) => {
    if (period === null || period === undefined) {
      scrubberLine.style('display', 'none');
      Object.values(scrubberDots).forEach((dot) => dot.style('display', 'none'));
      return;
    }

    const rawX = x(chart.x(period));
    const px = Number.isFinite(rawX) ? Math.max(0, Math.min(innerWidth, rawX)) : 0;
    scrubberLine
      .attr('x1', px)
      .attr('x2', px)
      .style('display', null);

    Object.entries(graph.lines).forEach(([id, linePts]: [string, any]) => {
      if (!Array.isArray(linePts) || linePts.length === 0) {
        scrubberDots[id]?.style('display', 'none');
        return;
      }
      const exact = linePts.find((p: Point) => p.x === period);
      if (exact) {
        const dotX = Math.max(0, Math.min(innerWidth, x(chart.x(exact.x))));
        scrubberDots[id]
          .attr('transform', `translate(${dotX}, ${y(chart.y(exact.y))})`)
          .style('display', null);
      } else {
        scrubberDots[id].style('display', 'none');
      }
    });
  };

  updateScrubberOverlay(props.scrubbedPeriod ?? null);

  if (isPinned.value) {
    updateFocus(activePeriod.value);
  }

  // Full-chart interactive overlay rect
  const overlay = g.append('rect')
    .attr('class', 'chart-overlay')
    .attr('width', innerWidth)
    .attr('height', innerHeight)
    .attr('fill', 'transparent')
    .style('cursor', 'crosshair')
    .style('pointer-events', 'all');

  overlay
    .on('pointerenter', (event: PointerEvent) => {
      if (!isPinned.value && typeof event?.clientX === 'number' && typeof event?.clientY === 'number') {
        tooltipPosition.value = {
          left: event.clientX,
          top: event.clientY,
        };
      }
      isHovering.value = true;
    })
    .on('pointermove', (event: PointerEvent) => {
      if (isPinned.value) return;
      const [mouseX] = pointer(event, g.node());
      const period = getClosestPeriod(mouseX);
      updateFocus(period);

      tooltipPosition.value = {
        left: event.clientX,
        top: event.clientY,
      };
      isHovering.value = true;
    })
    .on('pointerleave', () => {
      if (!isPinned.value) {
        isHovering.value = false;
        focusLine.style('display', 'none');
        Object.values(focusDots).forEach(d => d.style('display', 'none'));
      }
    })
    .on('click', (event: PointerEvent) => {
      const [mouseX] = pointer(event, g.node());
      const period = getClosestPeriod(mouseX);
      updateFocus(period);
      isPinned.value = !isPinned.value;
      if (isPinned.value) {
        tooltipPosition.value = {
          left: event.clientX,
          top: event.clientY,
        };
      }
    });
};

onMounted(() => {
  const observeTarget = svgContainerRef.value || containerRef.value;
  if (observeTarget) {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextWidth = Math.floor(entry.contentRect.width);
        const nextHeight = Math.floor(entry.contentRect.height);
        if (nextWidth !== containerWidth.value) {
          containerWidth.value = nextWidth;
        }
        if (nextHeight !== containerHeight.value) {
          containerHeight.value = nextHeight;
        }
      }
    });
    resizeObserver.observe(observeTarget);
  }

  if (props.graph) {
    syncChart(props.graph);
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
});

watch([containerWidth, containerHeight, isMobile], () => {
  if (props.graph) initializeChart();
});

watch(
  [() => props.graph, () => props.anchorId, () => props.focusedSeriesId],
  ([value, anchor]) => {
    if (value) {
      syncChart(value);
      const nextGraph = chart.graphs?.[anchor];
      if (nextGraph) {
        reconcileActivePeriod(getGraphPeriods(nextGraph));
      }
      initializeChart();
    }
  },
  { immediate: true },
);

watch(
  () => props.scrubbedPeriod,
  (period) => {
    updateScrubberOverlay?.(period ?? null);
  },
);

const chartAriaLabel = computed<string>(() => {
  const title = typeof chart.header === 'function' ? chart.header(props.anchorId) : 'Financial chart';
  const g = chart.graphs?.[props.anchorId];
  const lineCount = g?.lines && !Array.isArray(g.lines) ? Object.keys(g.lines).length : 0;
  return lineCount > 0
    ? `${title}. Line chart with ${lineCount} ${lineCount === 1 ? 'series' : 'series'}.`
    : `${title}. Line chart.`;
});

watch(
  [
    () => globalOptions.currency,
    () => globalOptions.language,
    () => globalOptions.baseDate,
    () => globalOptions.periodsAsDates,
    () => globalOptions.chartTexturesEnabled,
  ],
  () => {
    if (props.graph) {
      syncChart(props.graph);
      initializeChart();
    }
  },
);
</script>

<template>
  <div
    ref="containerRef"
    class="chartWrapper relative flex-1 flex flex-col min-h-0"
  >
    <div class="mb-1.5 text-center shrink-0">
      <h2
        v-if="chart.header"
        class="font-bold text-sm sm:text-base text-base-content tracking-tight"
      >
        {{ chart.header(anchorId) }}
      </h2>
      <h3
        v-if="chart.subheader"
        class="text-xs text-base-content/70 mt-0.5 max-w-2xl mx-auto leading-snug"
      >
        {{ chart.subheader(anchorId) }}
      </h3>
    </div>

    <!-- SVG Graph Container -->
    <div
      ref="svgContainerRef"
      :class="isMobile ? 'overflow-x-auto w-full' : 'relative w-full flex-1 min-h-[240px] max-h-[500px]'"
    >
      <div :class="isMobile ? 'w-full' : 'absolute inset-0 overflow-x-auto overflow-y-hidden'">
        <svg
          :id="`graph-${anchorId}`"
          ref="svgRef"
          role="img"
          :aria-label="chartAriaLabel"
          class="block mx-auto"
        />
      </div>
    </div>

    <!-- Floating Hover Tooltip (Active when hovering or pinned) -->
    <div
      v-if="activeTooltipConfig && (isHovering || isPinned)"
      id="tooltip"
      :style="{
        left: '0px',
        top: '0px',
        transform: tooltipTransform,
      }"
    >
      <div class="relative">
        <HoverTemplate
          :tooltip-config="activeTooltipConfig"
          :index="activePeriod"
          :update-tooltip-size="updateTooltipSize"
        />
        <span
          v-if="isPinned"
          class="badge badge-xs badge-secondary absolute -top-2 -right-2 z-10 uppercase font-bold tracking-wider shadow-md"
        >
          Pinned
        </span>
      </div>
    </div>
  </div>
</template>

<style>
#tooltip {
  pointer-events: none;
  position: fixed;
  z-index: 50;
  transition: transform 0.05s ease-out, opacity 0.1s ease-out;
}
.chartWrapper {
  width: 100%;
}
</style>
