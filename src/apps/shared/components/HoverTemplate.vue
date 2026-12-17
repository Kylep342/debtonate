<script setup lang="ts">
import { computed, onMounted, onUnmounted, onUpdated, ref } from 'vue';
import {
  getMarkerSvgPath,
  type MarkerShape,
} from '@/apps/shared/functions/chartTextures';
import { Point, TooltipConfig, TooltipSize } from '@/apps/shared/types/graph';

const props = defineProps<{
  tooltipConfig: TooltipConfig;
  index: number;
  updateTooltipSize?: (size: TooltipSize) => void;
}>();

const templateRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;

const reportSize = () => {
  if (templateRef.value && props.updateTooltipSize) {
    const rect = templateRef.value.getBoundingClientRect();
    props.updateTooltipSize({ width: rect.width, height: rect.height });
  }
};

const getPoint = (line: Point[]): Point | undefined => {
  if (!line || line.length === 0) return undefined;
  const match = line.find((p: Point) => p.x === props.index);
  if (match !== undefined) return match;
  if (line.length === 2 && line[0].y === line[1].y) return line[0];
  const minX = props.tooltipConfig.minX || 0;
  const idx = Math.max(0, Math.min(props.index - minX, line.length - 1));
  return line[idx];
};

const formatPoint = (line: Point[], id: string): string => {
  const pt = getPoint(line);
  return props.tooltipConfig.yFormat(pt?.y ?? 0, id, props.index, pt);
};

interface TextSegment {
  primary: string;
  secondary: string | null;
}

const splitSegments = (raw: string): TextSegment[] => {
  if (!raw) return [{ primary: '', secondary: null }];
  return raw.split(' | ').map((part) => {
    const match = part.match(/^(.+?)\s(\([^()]+\))$/);
    if (match) {
      return { primary: match[1], secondary: match[2] };
    }
    return { primary: part, secondary: null };
  });
};

const showTexturedLegend = computed<boolean>(
  () => typeof props.tooltipConfig.markerShape === 'function'
);

const resolveMarkerShape = (id: string): MarkerShape => (
  typeof props.tooltipConfig.markerShape === 'function'
    ? props.tooltipConfig.markerShape(id)
    : 'circle'
);

const resolveLineDash = (id: string): string | undefined => (
  typeof props.tooltipConfig.strokeDasharray === 'function'
    ? props.tooltipConfig.strokeDasharray(id)
    : undefined
);

onMounted(() => {
  reportSize();
  if (templateRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(reportSize);
    resizeObserver.observe(templateRef.value);
  }
});

onUpdated(reportSize);

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});
</script>

<template>
  <div
    ref="templateRef"
    class="bg-base-200/95 backdrop-blur-md border border-base-content/15 shadow-2xl rounded-xl p-3 text-xs text-base-content min-w-48 w-max max-w-[min(56rem,calc(100vw-2rem))] overflow-hidden pointer-events-none"
  >
    <div class="flex items-center justify-between gap-4 border-b border-base-content/10 pb-1.5 mb-2">
      <span class="font-semibold text-[11px] text-base-content/70">{{ tooltipConfig.xLabel }}</span>
      <span class="badge badge-xs badge-primary font-mono font-bold">{{ tooltipConfig.xFormat(index) }}</span>
    </div>
    <table class="table table-xs w-full">
      <thead>
        <tr class="border-b border-base-content/10 text-[10px] uppercase font-bold text-base-content/60 tracking-wider">
          <th :class="showTexturedLegend ? 'p-1 w-6' : 'p-1 w-4'" />
          <th class="p-1 text-left font-bold text-base-content/70">
            {{ tooltipConfig.seriesLabel || 'Budget' }}
          </th>
          <th class="p-1 pl-3 text-right font-bold text-base-content/70">
            {{ tooltipConfig.valueLabel || 'Balance' }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(line, id) in tooltipConfig.lines"
          :key="id"
          class="border-b border-base-content/5"
        >
          <td :class="showTexturedLegend ? 'p-1 w-6' : 'p-1 w-4'">
            <svg
              v-if="showTexturedLegend"
              aria-hidden="true"
              class="inline-block w-5 h-3.5 align-middle"
              viewBox="-10 -6 20 12"
              :data-marker-shape="resolveMarkerShape(id as string)"
            >
              <line
                x1="-9"
                y1="0"
                x2="9"
                y2="0"
                :stroke="tooltipConfig.color(id as string)"
                stroke-width="2"
                :stroke-dasharray="resolveLineDash(id as string)"
                stroke-linecap="round"
              />
              <path
                :d="getMarkerSvgPath(resolveMarkerShape(id as string), 3.6)"
                :fill="tooltipConfig.color(id as string)"
                stroke="var(--color-base-100, #ffffff)"
                stroke-width="1"
              />
            </svg>
            <span
              v-else
              aria-hidden="true"
              class="inline-block w-2.5 h-2.5 rounded-full"
              :style="{ backgroundColor: tooltipConfig.color(id as string) }"
            />
          </td>
          <td class="p-1 font-medium">
            <template
              v-for="(seg, segIdx) in splitSegments(tooltipConfig.lineName(id as string, index))"
              :key="segIdx"
            >
              <span
                v-if="segIdx > 0"
                class="text-base-content/40"
              > | </span>
              <span>{{ seg.primary }}</span>
              <template v-if="seg.secondary">
                <wbr>
                <span
                  class="ml-1 text-[11px] font-mono font-normal text-base-content/55 whitespace-nowrap"
                >{{ seg.secondary }}</span>
              </template>
            </template>
          </td>
          <td class="p-1 pl-3 text-right font-mono font-bold">
            <template
              v-for="(seg, segIdx) in splitSegments(formatPoint(line, id as string))"
              :key="segIdx"
            >
              <span
                v-if="segIdx > 0"
                class="text-base-content/40 font-normal"
              > | </span>
              <span class="whitespace-nowrap">{{ seg.primary }}</span>
              <template v-if="seg.secondary">
                <wbr>
                <span
                  class="ml-1 text-[11px] font-normal text-base-content/55 whitespace-nowrap"
                >{{ seg.secondary }}</span>
              </template>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <p
      v-if="tooltipConfig.note"
      class="w-0 min-w-full mt-1.5 pt-1 border-t border-base-content/10 text-[10px] text-base-content/55 leading-tight"
    >
      {{ tooltipConfig.note }}
    </p>
  </div>
</template>
