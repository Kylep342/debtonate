<script setup lang="ts">
import { computed, ref, watch, ComputedRef, Ref } from 'vue';

import BaseGraph from '@/apps/shared/components/ui/BaseGraph.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import TimeTravelScrubber from '@/apps/shared/components/TimeTravelScrubber.vue';
import { usePivot } from '@/apps/shared/composables/usePivot';
import {
  formatScrubberPeriod,
  TimeTravelSeriesOption,
  TimeTravelStat,
} from '@/apps/shared/functions/timeTravel';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { GraphConfig, LineGraphContent, Point } from '@/apps/shared/types/graph';

const props = withDefaults(
  defineProps<{
    graphs: Record<string, GraphConfig<LineGraphContent>>;
    extraViewIds?: string[];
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
    extraViewIds: () => [],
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

const {
  viewedItemId,
  setViewedItemId
} = usePivot(props.initialItemId);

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
  const gButtons = Object.keys(props.graphs).map((graphId) => ({
    text: graphId,
    onClick: () => setViewedGraphId(graphId),
  }));

  const extraButtons = (props.extraViewIds || []).map((viewId) => ({
    text: viewId,
    onClick: () => setViewedGraphId(viewId),
  }));

  return [...gButtons, ...extraButtons];
});

const pivotButtons: ComputedRef<Button[]> = computed(() =>
  props.pivotItems.map((item) => ({
    text: props.getItemName(item.id),
    onClick: () => setViewedItemId(item.id),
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
  const effectiveMin = minX > 1 ? minX : 0;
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
    <div class="card-actions px-3 py-1.5 sm:px-4 sm:py-2 border-b border-base-content/10 relative z-20 shrink-0">
      <div class="flex flex-wrap items-center justify-between w-full min-w-0 gap-2">
        <!-- Controls Group: Graph selector, Entity pivot selector, Extra pivots -->
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <h2 class="cardHeaderTitle font-bold text-base sm:text-lg tracking-tight sr-only">
            {{ viewedGraphId }}
          </h2>
          <!-- Graph Selection Dropdown Button -->
          <base-menu
            :text="`Graph: ${viewedGraphId}`"
            :buttons="graphButtons"
            :classes="['btn-secondary', 'btn-sm', 'brightness-90']"
            align="start"
          />
          <!-- Pivot Entity Dropdown Button (e.g. Loan / Instrument / Budget) -->
          <base-menu
            v-if="!isExtraView && pivotItems && pivotItems.length > 0 && viewedItemId"
            :text="`${pivotLabel}: ${getItemName(viewedItemId)}`"
            :buttons="pivotButtons"
            :classes="['btn-outline', 'btn-sm']"
            align="start"
          />
          <!-- Additional Pivot Slot (e.g. Career Budget in Investigate) -->
          <slot name="extraPivot" />
        </div>
      </div>
    </div>

    <!-- Time-Travel Period Scrubber & Dynamic Milestone Ribbon -->
    <TimeTravelScrubber
      v-if="showScrubber && !isExtraView && scrubberBounds.max > scrubberBounds.min"
      v-model="activeScrubbedPeriod"
      :min-period="scrubberBounds.min"
      :max-period="scrubberBounds.max"
      :period-label="scrubberPeriodLabel"
      :stats="scrubberStats"
      :series-options="scrubberSeriesOptions"
      :selected-series-id="scrubberSeriesId"
      :series-label="scrubberSeriesLabel"
      @update:selected-series-id="emit('update:scrubber-series-id', $event)"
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
