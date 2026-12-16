<script setup lang="ts">
import { computed } from 'vue';

import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { TimeTravelSeriesOption, TimeTravelStat, TimeTravelTone } from '@/apps/shared/functions/timeTravel';

const props = withDefaults(
  defineProps<{
    minPeriod: number;
    maxPeriod: number;
    modelValue: number | null;
    periodLabel: (period: number) => string;
    stats?: TimeTravelStat[];
    seriesOptions?: TimeTravelSeriesOption[];
    selectedSeriesId?: string;
    seriesLabel?: string;
  }>(),
  {
    stats: () => [],
    seriesOptions: () => [],
    selectedSeriesId: '',
    seriesLabel: 'Budget',
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | null): void;
  (e: 'update:selectedSeriesId', id: string): void;
}>();

const isActive = computed<boolean>(() => props.modelValue !== null);

const sliderValue = computed<number>(() => {
  if (props.modelValue === null) return props.minPeriod;
  return Math.min(props.maxPeriod, Math.max(props.minPeriod, props.modelValue));
});

const displayLabel = computed<string>(() => (
  isActive.value
    ? props.periodLabel(sliderValue.value)
    : 'Full Timeline'
));

const startLabel = computed<string>(() => props.periodLabel(props.minPeriod));
const endLabel = computed<string>(() => props.periodLabel(props.maxPeriod));

const canStepPrev = computed<boolean>(() => isActive.value && sliderValue.value > props.minPeriod);
const canStepNext = computed<boolean>(() => !isActive.value || sliderValue.value < props.maxPeriod);

const onSliderInput = (event: Event): void => {
  const raw = Number((event.target as HTMLInputElement).value);
  if (!Number.isNaN(raw)) {
    const clamped = Math.min(props.maxPeriod, Math.max(props.minPeriod, Math.round(raw)));
    emit('update:modelValue', clamped);
  }
};

const stepBackward = (): void => {
  if (!isActive.value) return;
  const next = Math.max(props.minPeriod, sliderValue.value - 1);
  emit('update:modelValue', next);
};

const stepForward = (): void => {
  const base = isActive.value ? sliderValue.value : props.minPeriod;
  const next = Math.min(props.maxPeriod, base + 1);
  emit('update:modelValue', next);
};

const resetTimeTravel = (): void => {
  emit('update:modelValue', null);
};

const onSeriesChange = (event: Event): void => {
  const nextId = (event.target as HTMLSelectElement).value;
  if (nextId) {
    emit('update:selectedSeriesId', nextId);
  }
};

const toneClass = (tone?: TimeTravelTone): string => {
  switch (tone) {
    case 'primary':
      return 'text-primary';
    case 'success':
      return 'text-success';
    case 'warning':
      return 'text-warning';
    default:
      return 'text-base-content';
  }
};
</script>

<template>
  <div
    v-if="maxPeriod > minPeriod"
    :id="elementIds.TIME_TRAVEL_SCRUBBER"
    class="px-3 sm:px-4 py-1.5 bg-base-200/35 border-b border-base-content/10 flex flex-col gap-1.5 shrink-0"
  >
    <!-- Row 1: Header, Active Period Badge, Series Selector, and Step Controls -->
    <div class="flex flex-wrap items-center justify-between gap-1.5">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-[11px] font-bold uppercase tracking-wider text-base-content/65 shrink-0">
          Time-Travel
        </span>
        <span
          class="badge badge-sm font-mono text-[11px] truncate max-w-[220px]"
          :class="isActive ? 'badge-primary font-semibold' : 'badge-ghost border border-base-content/15 text-base-content/70'"
        >
          {{ displayLabel }}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 shrink-0">
        <div
          v-if="seriesOptions.length > 1"
          class="flex items-center gap-1.5 mr-1"
        >
          <label
            :for="elementIds.SELECT_SCRUBBER_SERIES"
            class="text-[11px] text-base-content/60 font-medium shrink-0"
          >
            {{ seriesLabel }}:
          </label>
          <select
            :id="elementIds.SELECT_SCRUBBER_SERIES"
            :value="selectedSeriesId"
            class="select select-xs bg-base-100 border border-base-content/20 font-mono text-[11px] max-w-[155px]"
            @change="onSeriesChange"
          >
            <option
              v-for="opt in seriesOptions"
              :key="opt.id"
              :value="opt.id"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>

        <button
          :id="elementIds.BTN_SCRUBBER_PREV"
          type="button"
          class="btn btn-xs btn-outline font-mono shrink-0"
          :disabled="!canStepPrev"
          title="Previous period"
          @click="stepBackward"
        >
          -1
        </button>
        <button
          :id="elementIds.BTN_SCRUBBER_NEXT"
          type="button"
          class="btn btn-xs btn-outline font-mono shrink-0"
          :disabled="!canStepNext"
          title="Next period"
          @click="stepForward"
        >
          +1
        </button>
        <button
          :id="elementIds.BTN_SCRUBBER_RESET"
          type="button"
          class="btn btn-xs btn-ghost border border-base-content/15 shrink-0"
          :disabled="!isActive"
          title="Return to full timeline"
          @click="resetTimeTravel"
        >
          Reset
        </button>
      </div>
    </div>

    <!-- Row 2: Dedicated Full-Width Range Track (Fixed Geometry — Never Shifts While Dragging) -->
    <div class="flex items-center gap-2 w-full">
      <span class="text-[10px] font-mono text-base-content/55 shrink-0 hidden sm:inline">
        {{ startLabel }}
      </span>
      <input
        :id="elementIds.INPUT_SCRUBBER_RANGE"
        type="range"
        :min="minPeriod"
        :max="maxPeriod"
        step="1"
        :value="sliderValue"
        aria-label="Timeline period slider"
        class="range range-xs range-primary flex-1 min-w-0"
        @input="onSliderInput"
      >
      <span class="text-[10px] font-mono text-base-content/55 shrink-0 hidden sm:inline">
        {{ endLabel }}
      </span>
    </div>

    <!-- Row 3: Dynamic Milestone Stat Ribbon (Expands cleanly below slider when active) -->
    <div
      v-if="isActive && stats.length > 0"
      class="grid grid-cols-2 lg:grid-cols-4 gap-1.5"
    >
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="bg-base-100 rounded-lg px-2.5 py-1 border border-base-content/10 flex flex-col min-w-0"
      >
        <span class="text-[10px] text-base-content/60 leading-tight truncate">
          {{ stat.label }}
        </span>
        <span
          class="font-mono font-bold text-xs sm:text-[13px] leading-snug truncate"
          :class="toneClass(stat.tone)"
        >
          {{ stat.value }}
        </span>
        <OverflowTooltip
          v-if="stat.sub"
          tag="span"
          :text="stat.sub"
          class="text-[10px] font-mono text-base-content/60 leading-tight truncate"
        >
          {{ stat.sub }}
        </OverflowTooltip>
      </div>
    </div>
  </div>
</template>
