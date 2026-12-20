<script setup lang="ts">
import { computed } from 'vue';

import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { TimeTravelStat, TimeTravelTone } from '@/apps/shared/functions/timeTravel';

const props = withDefaults(
  defineProps<{
    minPeriod: number;
    maxPeriod: number;
    modelValue: number | null;
    periodLabel: (period: number) => string;
    stats?: TimeTravelStat[];
    accentColor?: string | null;
  }>(),
  {
    stats: () => [],
    accentColor: null,
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | null): void;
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
  if (!isActive.value) {
    const start = props.minPeriod === 0 ? Math.min(props.maxPeriod, 1) : props.minPeriod;
    emit('update:modelValue', start);
    return;
  }
  const next = Math.min(props.maxPeriod, sliderValue.value + 1);
  emit('update:modelValue', next);
};

const resetTimeTravel = (): void => {
  emit('update:modelValue', null);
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
    role="region"
    aria-label="Time-Travel timeline controls"
    class="px-3 sm:px-4 py-1.5 bg-base-200/35 border-b border-base-content/10 flex flex-col gap-1.5 shrink-0"
  >
    <!-- Row 1: Header, Active Period Badge, and Step Controls -->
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
        <button
          :id="elementIds.BTN_SCRUBBER_PREV"
          type="button"
          class="btn btn-xs btn-outline font-mono shrink-0"
          :disabled="!canStepPrev"
          title="Previous period"
          aria-label="Previous period"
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
          aria-label="Next period"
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
          aria-label="Reset to full timeline"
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
        :aria-valuemin="minPeriod"
        :aria-valuemax="maxPeriod"
        :aria-valuenow="sliderValue"
        :aria-valuetext="displayLabel"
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
      aria-live="polite"
      aria-atomic="true"
      class="grid grid-cols-2 lg:grid-cols-4 gap-1.5"
    >
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="bg-base-100 rounded-lg px-2.5 py-1 border border-base-content/10 flex flex-col min-w-0"
        :class="accentColor ? 'time-travel-stat-card' : undefined"
        :style="accentColor ? { '--tt-accent': accentColor } : undefined"
      >
        <span class="text-[10px] text-base-content/60 leading-tight truncate">
          {{ stat.label }}
        </span>
        <span
          class="font-mono font-bold text-xs sm:text-[13px] leading-snug truncate"
          :class="accentColor ? 'time-travel-stat-value' : toneClass(stat.tone)"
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

<style scoped>
.time-travel-stat-card {
  border-left-width: 3px;
  border-left-color: var(--tt-accent);
}

.time-travel-stat-value {
  color: var(--tt-accent);
  color: color-mix(in oklab, var(--tt-accent) 40%, var(--color-base-content) 60%);
}
</style>
