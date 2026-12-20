<script setup lang="ts">
import { scaleOrdinal } from 'd3-scale';
import { schemeCategory10 } from 'd3-scale-chromatic';
import { select } from 'd3-selection';
import { arc as d3Arc, pie as d3Pie, type PieArcDatum } from 'd3-shape';
import { getActivePinia } from 'pinia';
import { computed, getCurrentInstance, onMounted, ref, shallowReactive, watch } from 'vue';

import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import {
  getDonutPatternId,
  getDonutTexture,
} from '@/apps/shared/functions/chartTextures';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Arc } from '@/apps/shared/types/graph';

const props = defineProps({
  config: {
    type: Object,
    required: true
  },
  graph: {
    type: Array as () => Arc[],
    required: true
  },
  anchorId: {
    type: String,
    required: true
  },
  centerLabel: {
    type: String,
    default: ''
  },
  centerValue: {
    type: String,
    default: ''
  },
  compact: {
    type: Boolean,
    default: true
  },
  textured: {
    type: Boolean,
    default: undefined
  }
});

const getGlobalOptions = () => {
  const vm = getCurrentInstance();
  if (vm && !vm.appContext.config.globalProperties.$pinia) {
    return null;
  }
  return getActivePinia() ? useGlobalOptionsStore() : null;
};
const globalOptions = getGlobalOptions();

const isTextured = computed<boolean>(() => (
  props.textured !== undefined
    ? props.textured
    : Boolean(globalOptions?.chartTexturesEnabled)
));

const elId = computed<string>(() => `donut-graph-${props.anchorId}`);
const svgRef = ref<SVGSVGElement | null>(null);

const chart = shallowReactive<Record<string, any>>({});

const initializeChart = () => {
  const svgNode = svgRef.value;
  if (!svgNode) return;

  const width = 220;
  const height = 220;
  const margin = 12;
  const radius = Math.min(width, height) / 2 - margin;

  const rootSvg = select(svgNode)
    .html('')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const defs = rootSvg.append('defs');
  const svg = rootSvg
    .append('g')
    .attr('transform', `translate(${width / 2}, ${height / 2})`);

  const color = scaleOrdinal()
    .domain(props.graph.map(d => d.label))
    .range(schemeCategory10);

  const indexByDatum = new Map<Arc, number>(props.graph.map((item, idx) => [item, idx]));
  const patternInk = 'var(--color-base-100, #ffffff)';

  const getSliceFill = (datum: Arc): { fill: string; baseColor: string; texture: string } => {
    const idx = indexByDatum.get(datum) ?? 0;
    const baseColor = datum.color || (color(datum.label) as string);
    const texture = isTextured.value ? getDonutTexture(idx) : 'solid';
    if (texture === 'solid') {
      return { fill: baseColor, baseColor, texture };
    }

    const patternId = getDonutPatternId(props.anchorId, idx);
    const pattern = defs.append('pattern')
      .attr('id', patternId)
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('width', 7)
      .attr('height', 7);

    if (texture === 'diagonal' || texture === 'crosshatch') {
      pattern.attr('patternTransform', 'rotate(45)');
    }

    pattern.append('rect')
      .attr('width', 7)
      .attr('height', 7)
      .attr('fill', baseColor);

    if (texture === 'diagonal') {
      pattern.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', 0)
        .attr('y2', 7)
        .attr('stroke', patternInk)
        .attr('stroke-opacity', 0.42)
        .attr('stroke-width', 2);
    } else if (texture === 'dots') {
      pattern.append('circle')
        .attr('cx', 2)
        .attr('cy', 2)
        .attr('r', 1.25)
        .attr('fill', patternInk)
        .attr('fill-opacity', 0.48);
      pattern.append('circle')
        .attr('cx', 5.5)
        .attr('cy', 5.5)
        .attr('r', 1.25)
        .attr('fill', patternInk)
        .attr('fill-opacity', 0.48);
    } else if (texture === 'crosshatch') {
      pattern.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', 0)
        .attr('y2', 7)
        .attr('stroke', patternInk)
        .attr('stroke-opacity', 0.4)
        .attr('stroke-width', 1.4);
      pattern.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', 7)
        .attr('y2', 0)
        .attr('stroke', patternInk)
        .attr('stroke-opacity', 0.4)
        .attr('stroke-width', 1.4);
    }

    return { fill: `url(#${patternId})`, baseColor, texture };
  };

  const pie = d3Pie<Arc>()
    .sort(null)
    .value(d => Math.max(0, Number(d.value) || 0));

  const positiveSlices = props.graph.filter(d => Number(d.value) > 0).length;

  const arc = d3Arc<PieArcDatum<Arc>>()
    .innerRadius(radius * 0.68)
    .outerRadius(radius)
    .cornerRadius(positiveSlices > 1 ? 3 : 0)
    .padAngle(positiveSlices > 1 ? 0.02 : 0);

  svg.selectAll('path')
    .data(pie(props.graph))
    .enter()
    .append('path')
    .attr('d', arc)
    .each(function(d: PieArcDatum<Arc>) {
      const { fill, baseColor, texture } = getSliceFill(d.data);
      select(this)
        .attr('fill', fill)
        .attr('data-base-color', baseColor)
        .attr('data-texture', texture);
    })
    .style('stroke-width', '1.5px')
    .style('opacity', 0.92);
};

const donutAriaLabel = computed<string>(() => {
  const positive = (props.graph || []).filter((d) => Number(d?.value) > 0);
  const total = positive.reduce((sum, d) => sum + Number(d.value), 0);
  if (total <= 0) {
    return props.centerLabel ? `${props.centerLabel} donut chart` : 'Breakdown donut chart';
  }
  const summary = positive
    .map((d) => `${d.label} ${Math.round((Number(d.value) / total) * 100)}%`)
    .join(', ');
  return `Breakdown chart: ${summary}`;
});

const centerValueSizeClass = computed<string>(() => {
  const len = (props.centerValue || '').length;
  if (props.compact) {
    if (len >= 11) return 'text-[10px]';
    if (len >= 8) return 'text-[11px]';
    return 'text-xs';
  }
  return len >= 12 ? 'text-xs' : 'text-sm';
});

onMounted(() => {
  if (props.graph) {
    Object.assign(chart, props.graph);
    initializeChart();
  }
});

watch(
  [() => props.graph, () => props.anchorId, isTextured],
  ([value]) => {
    if (value) {
      Object.assign(chart, value);
      initializeChart();
    }
  },
);
</script>

<template>
  <div class="relative flex items-center justify-center w-full min-w-0 overflow-hidden my-1">
    <svg
      :id="elId"
      ref="svgRef"
      role="img"
      :aria-label="donutAriaLabel"
      width="220"
      height="220"
      viewBox="0 0 220 220"
      :class="[
        'w-full h-auto aspect-square',
        compact ? 'max-w-[156px] max-h-[156px]' : 'max-w-[180px] max-h-[180px]'
      ]"
    />
    <div
      v-if="centerLabel || centerValue"
      class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3"
    >
      <OverflowTooltip
        v-if="centerLabel"
        tag="span"
        :text="centerLabel"
        :class="[
          'donut-center-label pointer-events-auto text-[8.5px] uppercase tracking-wider font-semibold text-base-content/60 leading-none truncate',
          compact ? 'max-w-[72px]' : 'max-w-[92px]',
        ]"
      >
        {{ centerLabel }}
      </OverflowTooltip>
      <OverflowTooltip
        v-if="centerValue"
        tag="span"
        :text="centerValue"
        :class="[
          'donut-center-value pointer-events-auto font-mono font-bold text-base-content leading-tight mt-0.5 truncate',
          centerValueSizeClass,
          compact ? 'max-w-[78px]' : 'max-w-[98px]',
        ]"
      >
        {{ centerValue }}
      </OverflowTooltip>
    </div>
  </div>
</template>

<style scoped>
svg {
  display: block;
}
</style>

