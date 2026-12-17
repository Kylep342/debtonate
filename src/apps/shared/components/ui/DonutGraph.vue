<script setup lang="ts">
import { scaleOrdinal } from 'd3-scale';
import { schemeCategory10 } from 'd3-scale-chromatic';
import { select } from 'd3-selection';
import { arc as d3Arc, pie as d3Pie, type PieArcDatum } from 'd3-shape';
import { computed, onMounted, shallowReactive, watch } from 'vue';

import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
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
  }
});

const elId = `donut-graph-${props.anchorId}`;

const chart = shallowReactive<Record<string, any>>({});

const initializeChart = () => {
  const width = 220;
  const height = 220;
  const margin = 12;
  const radius = Math.min(width, height) / 2 - margin;

  const svg = select(`#${elId}`)
    .html('')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .append('g')
    .attr('transform', `translate(${width / 2}, ${height / 2})`);

  const color = scaleOrdinal()
    .domain(props.graph.map(d => d.label))
    .range(schemeCategory10);

  const pie = d3Pie<Arc>()
    .sort(null)
    .value(d => Math.max(0, Number(d.value) || 0));

  const positiveSlices = props.graph.filter(d => Number(d.value) > 0).length;

  const arc = d3Arc<PieArcDatum<Arc>>()
    .innerRadius(radius * 0.62)
    .outerRadius(radius)
    .cornerRadius(positiveSlices > 1 ? 3 : 0)
    .padAngle(positiveSlices > 1 ? 0.02 : 0);

  svg.selectAll('path')
    .data(pie(props.graph))
    .enter()
    .append('path')
    .attr('d', arc)
    .attr('fill', (d: any) => d.data.color || (color(d.data.label) as string))
    .style('stroke-width', '1.5px')
    .style('opacity', 0.88);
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

onMounted(() => {
  if (props.graph) {
    Object.assign(chart, props.graph);
    initializeChart();
  }
});

watch(
  () => props.graph,
  (value) => {
    if (value) {
      Object.assign(chart, value);
      initializeChart();
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="relative flex items-center justify-center w-full min-w-0 overflow-hidden my-1">
    <svg
      :id="elId"
      role="img"
      :aria-label="donutAriaLabel"
      width="220"
      height="220"
      viewBox="0 0 220 220"
      :class="[
        'w-full h-auto aspect-square',
        compact ? 'max-w-[136px] max-h-[136px]' : 'max-w-[180px] max-h-[180px]'
      ]"
    />
    <div
      v-if="centerLabel || centerValue"
      class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4"
    >
      <OverflowTooltip
        v-if="centerLabel"
        tag="span"
        :text="centerLabel"
        class="donut-center-label pointer-events-auto text-[9px] uppercase tracking-wider font-semibold text-base-content/55 leading-tight truncate max-w-[78px]"
      >
        {{ centerLabel }}
      </OverflowTooltip>
      <OverflowTooltip
        v-if="centerValue"
        tag="span"
        :text="centerValue"
        class="donut-center-value pointer-events-auto font-mono font-bold text-xs text-base-content leading-tight mt-0.5 truncate max-w-[84px]"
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

