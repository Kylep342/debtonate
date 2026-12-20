<script setup lang="ts">
import { computed, ref, watch, ComputedRef, Ref } from 'vue';

import BaseGraph from '@/apps/shared/components/ui/BaseGraph.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import TimeTravelScrubber from '@/apps/shared/components/TimeTravelScrubber.vue';
import { usePivot } from '@/apps/shared/composables/usePivot';
import elementIds from '@/apps/shared/constants/elementIds';
import {
  formatScrubberPeriod,
  resolveGraphSeriesColor,
  TimeTravelSeriesOption,
  TimeTravelStat,
} from '@/apps/shared/functions/timeTravel';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { GraphConfig, LineGraphContent, Point } from '@/apps/shared/types/graph';

const props = withDefaults(
  defineProps<{
    title?: string;
    graphs: Record<string, GraphConfig<LineGraphContent>>;
    extraViewIds?: string[];
    deepDiveGraphIds?: string[];
    headlineTakeaway?: string;
    pivotItems: any[];
    watchedItems: any[];
    getItemName: (id: string) => string;
    initialItemId: string;
    initialGraphId: string;
    pivotLabel?: string;
    showScrubber?: boolean;
    scrubbedPeriod?: number | null;
    scrubberStats?: TimeTravelStat[];
    scrubberSeriesOptions?: TimeTravelSeriesOption[];
    scrubberSeriesId?: string;
    scrubberSeriesLabel?: string;
  }>(),
  {
    title: '',
    extraViewIds: () => [],
    deepDiveGraphIds: () => [],
    headlineTakeaway: '',
    pivotLabel: 'Item',
    showScrubber: true,
    scrubbedPeriod: undefined,
    scrubberStats: () => [],
    scrubberSeriesOptions: () => [],
    scrubberSeriesId: '',
    scrubberSeriesLabel: 'Budget',
  }
);

const emit = defineEmits<{
  (e: 'update:viewed-item-id', id: string): void;
  (e: 'update:scrubbed-period', period: number | null): void;
  (e: 'update:scrubber-series-id', id: string): void;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const { isMobile } = useBreakpoint();
const menuAlign = computed<'start' | 'end'>(() => (isMobile.value ? 'start' : 'end'));

const {
  viewedItemId,
  setViewedItemId
} = usePivot(props.initialItemId);

watch(
  () => props.initialItemId,
  (nextId) => {
    if (nextId && nextId !== viewedItemId.value) {
      setViewedItemId(nextId);
    }
  }
);

watch(viewedItemId, (newId) => {
  if (newId) {
    emit('update:viewed-item-id', newId);
  }
});

const viewedGraphId: Ref<string> = ref(props.initialGraphId);
const activeGraph: ComputedRef<GraphConfig<LineGraphContent> | undefined> = computed(() => props.graphs[viewedGraphId.value]);
const isExtraView = computed(() => props.extraViewIds?.includes(viewedGraphId.value));

const setViewedGraphId = (graphId: string) => viewedGraphId.value = graphId;

const graphButtons: ComputedRef<Button[]> = computed(() => {
  const allGraphIds = Object.keys(props.graphs);
  const deepDiveSet = new Set(props.deepDiveGraphIds || []);
  const hasGrouping = deepDiveSet.size > 0 && allGraphIds.some((id) => deepDiveSet.has(id));

  if (!hasGrouping) {
    const gButtons = allGraphIds.map((graphId) => ({
      text: graphId,
      onClick: () => setViewedGraphId(graphId),
    }));
    const extraButtons = (props.extraViewIds || []).map((viewId) => ({
      text: viewId,
      onClick: () => setViewedGraphId(viewId),
    }));
    return [...gButtons, ...extraButtons];
  }

  const coreButtons: Button[] = allGraphIds
    .filter((graphId) => !deepDiveSet.has(graphId))
    .map((graphId) => ({
      text: graphId,
      section: 'Core Views',
      onClick: () => setViewedGraphId(graphId),
    }));

  const extraButtons: Button[] = (props.extraViewIds || []).map((viewId) => ({
    text: viewId,
    section: 'Core Views',
    onClick: () => setViewedGraphId(viewId),
  }));

  const deepDiveButtons: Button[] = allGraphIds
    .filter((graphId) => deepDiveSet.has(graphId))
    .map((graphId) => ({
      text: graphId,
      section: 'Deep Dive',
      onClick: () => setViewedGraphId(graphId),
    }));

  return [...coreButtons, ...extraButtons, ...deepDiveButtons];
});

const pivotButtons: ComputedRef<Button[]> = computed(() =>
  props.pivotItems.map((item) => ({
    text: props.getItemName(item.id),
    onClick: () => setViewedItemId(item.id),
  }))
);

const activeSeriesId = computed<string>(
  () => props.scrubberSeriesId || props.scrubberSeriesOptions[0]?.id || ''
);

const selectedSeriesLabel = computed<string>(() => {
  const match = props.scrubberSeriesOptions.find((opt) => opt.id === props.scrubberSeriesId);
  return match?.label || props.scrubberSeriesOptions[0]?.label || '';
});

const scrubberAccentColor = computed<string | null>(() =>
  resolveGraphSeriesColor(activeGraph.value, viewedItemId.value, activeSeriesId.value)
);

const seriesButtons: ComputedRef<Button[]> = computed(() =>
  props.scrubberSeriesOptions.map((opt) => ({
    text: opt.label,
    onClick: () => emit('update:scrubber-series-id', opt.id),
  }))
);

const scrubberBounds = computed<{ min: number; max: number }>(() => {
  const graphData = viewedItemId.value ? activeGraph.value?.graphs?.[viewedItemId.value] : undefined;
  if (!graphData) return { min: 0, max: 0 };

  let minX = typeof graphData.config?.minX === 'number' ? graphData.config.minX : Infinity;
  let maxX = typeof graphData.config?.maxX === 'number' ? graphData.config.maxX : 0;

  if (!Number.isFinite(minX) || maxX <= 0) {
    Object.values(graphData.lines || {}).forEach((pts: any) => {
      if (Array.isArray(pts)) {
        pts.forEach((pt: Point) => {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
        });
      }
    });
  }

  if (!Number.isFinite(minX)) minX = 0;
  const effectiveMin = Math.max(0, Math.round(minX));
  return {
    min: effectiveMin,
    max: Math.max(effectiveMin, Math.round(maxX)),
  };
});

const internalScrubbedPeriod: Ref<number | null> = ref(
  props.scrubbedPeriod !== undefined ? props.scrubbedPeriod : null
);

watch(
  () => props.scrubbedPeriod,
  (next) => {
    if (next !== undefined) {
      internalScrubbedPeriod.value = next;
    }
  }
);

const activeScrubbedPeriod = computed<number | null>({
  get: () => (props.scrubbedPeriod !== undefined ? props.scrubbedPeriod : internalScrubbedPeriod.value),
  set: (val: number | null) => {
    internalScrubbedPeriod.value = val;
    emit('update:scrubbed-period', val);
  },
});

watch(scrubberBounds, ({ min, max }) => {
  const current = activeScrubbedPeriod.value;
  if (current === null) return;
  if (max <= min) {
    activeScrubbedPeriod.value = null;
  } else if (current < min || current > max) {
    activeScrubbedPeriod.value = Math.min(max, Math.max(min, current));
  }
});

watch(isExtraView, (inExtraView) => {
  if (inExtraView && activeScrubbedPeriod.value !== null) {
    activeScrubbedPeriod.value = null;
  }
});

const scrubberPeriodLabel = (period: number): string =>
  formatScrubberPeriod(period, globalOptions.periodsAsDates, globalOptions.Period);

watch(() => props.watchedItems, (newItems) => {
  if (!newItems.map((item) => item.id).includes(viewedItemId.value)) {
    setViewedItemId(props.initialItemId);
  }
});

watch(() => props.graphs, (newGraphs) => {
  const isExtra = props.extraViewIds?.includes(viewedGraphId.value);
  if (!isExtra && !newGraphs[viewedGraphId.value]) {
    viewedGraphId.value = props.initialGraphId;
  }
});
</script>

<template>
  <div class="flex-1 flex flex-col min-h-0">
    <div class="card-actions px-3 py-2 sm:px-4 border-b border-base-content/15 relative z-20 shrink-0">
      <div class="flex flex-wrap sm:flex-nowrap items-center justify-between w-full min-w-0 gap-2">
        <OverflowTooltip
          v-if="title"
          tag="h2"
          :text="title"
          class="truncate font-semibold text-lg shrink-0"
        >
          {{ title }}
        </OverflowTooltip>
        <h2
          v-else
          class="cardHeaderTitle font-bold text-base sm:text-lg tracking-tight sr-only"
        >
          {{ viewedGraphId }}
        </h2>
        <!-- Hoisted Controls Group: Graph selector, Entity pivot selector, Budget/Withdrawal selector, Extra pivots -->
        <div class="flex flex-wrap items-center sm:justify-end gap-1.5 min-w-0">
          <!-- Graph Selection Dropdown Button -->
          <base-menu
            :id="elementIds.MENU_ANALYSIS_GRAPH"
            :text="viewedGraphId"
            :buttons="graphButtons"
            :classes="['btn-secondary', 'btn-sm', 'text-xs', 'px-2.5', 'brightness-90', 'whitespace-nowrap']"
            align="start"
          />
          <!-- Pivot Entity Dropdown Button (e.g. Loan / Instrument) -->
          <base-menu
            v-if="!isExtraView && pivotItems && pivotItems.length > 0 && viewedItemId"
            :id="elementIds.MENU_ANALYSIS_ENTITY"
            :text="getItemName(viewedItemId)"
            :buttons="pivotButtons"
            :classes="['btn-outline', 'btn-sm', 'text-xs', 'px-2.5', 'whitespace-nowrap']"
            :align="menuAlign"
          />
          <!-- Budget / Withdrawal Selector Dropdown Button -->
          <base-menu
            v-if="!isExtraView && scrubberSeriesOptions.length > 0"
            :id="elementIds.MENU_ANALYSIS_SERIES"
            :text="selectedSeriesLabel"
            :buttons="seriesButtons"
            :classes="['btn-outline', 'btn-sm', 'text-xs', 'px-2.5', 'whitespace-nowrap']"
            :align="menuAlign"
          />
          <!-- Additional Pivot Slot (e.g. Career Budget in Investigate) -->
          <slot name="extraPivot" />
        </div>
      </div>
    </div>

    <!-- Plain-English Headline Takeaway (hidden during active Time-Travel scrubbing) -->
    <div
      v-if="headlineTakeaway && !isExtraView && activeScrubbedPeriod === null"
      :id="elementIds.ANALYSIS_HEADLINE_TAKEAWAY"
      class="px-3 sm:px-4 py-1.5 border-b border-base-content/10 bg-base-200/35 text-xs sm:text-[13px] text-base-content/85 leading-snug shrink-0"
    >
      {{ headlineTakeaway }}
    </div>

    <!-- Time-Travel Period Scrubber & Dynamic Milestone Ribbon -->
    <TimeTravelScrubber
      v-if="showScrubber && !isExtraView && scrubberBounds.max > scrubberBounds.min"
      v-model="activeScrubbedPeriod"
      :min-period="scrubberBounds.min"
      :max-period="scrubberBounds.max"
      :period-label="scrubberPeriodLabel"
      :stats="scrubberStats"
      :accent-color="scrubberAccentColor"
    />

    <!-- Content: Extra View or Base Graph -->
    <div class="tabframe w-full flex-1 flex flex-col min-h-0">
      <div
        v-if="isExtraView"
        class="p-3 sm:p-4"
      >
        <slot
          :name="`view-${viewedGraphId}`"
          :viewed-item-id="viewedItemId"
        />
      </div>
      <div
        v-else
        class="px-2 sm:px-3 pt-2 pb-1 flex-1 flex flex-col min-h-0"
      >
        <base-graph
          v-if="activeGraph && viewedItemId"
          :graph="activeGraph"
          :anchor-id="viewedItemId"
          :scrubbed-period="activeScrubbedPeriod"
          :focused-series-id="activeSeriesId"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.chart-container {
  position: relative;
  padding-left: 4rem;
  overflow: visible;
}
</style>
