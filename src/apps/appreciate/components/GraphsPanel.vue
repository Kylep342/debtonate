<script setup lang="ts">
import { computed, watch } from 'vue';
import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import GraphsFrame from '@/apps/shared/components/GraphsFrame.vue';
import {
  buildAppreciateCareerTimeTravelStats,
  buildAppreciateRetirementTimeTravelStats,
  TimeTravelSeriesOption,
  TimeTravelStat,
} from '@/apps/shared/functions/timeTravel';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

defineProps<{
  title?: string;
  extraViewIds?: string[];
}>();

const state: AppreciateCoreStore = useAppreciateCoreStore();
const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

const initialItemId = computed(() => state.selectedInstrumentId || constants.TOTALS);
const isRetirementPhase = computed<boolean>(() => state.viewPhase === constants.PHASE_RETIREMENT);

const scrubbedPeriod = computed<number | null>({
  get: () => state.timeTravelPeriod ?? null,
  set: (val: number | null) => {
    if (typeof state.setTimeTravelPeriod === 'function') {
      state.setTimeTravelPeriod(val);
    } else {
      state.timeTravelPeriod = val;
    }
  },
});
const scrubberSeriesOptions = computed<TimeTravelSeriesOption[]>(() =>
  isRetirementPhase.value
    ? state.monthlyWithdrawalBudgets.map((b) => ({
      id: b.id,
      label: state.getWithdrawalBudgetName(b.id),
    }))
    : state.monthlyBudgets.map((b) => ({
      id: b.id,
      label: state.getBudgetName(b.id),
    }))
);

const selectedScrubberSeriesId = computed<string>({
  get: () => {
    const candidate = (isRetirementPhase.value
      ? state.selectedWithdrawalBudgetId
      : state.selectedBudgetId) || constants.DEFAULT;
    if (scrubberSeriesOptions.value.some((o) => o.id === candidate)) {
      return candidate;
    }
    return scrubberSeriesOptions.value[0]?.id || constants.DEFAULT;
  },
  set: (val: string) => {
    if (isRetirementPhase.value) {
      if (typeof state.setSelectedWithdrawalBudgetId === 'function') {
        state.setSelectedWithdrawalBudgetId(val);
      } else {
        state.selectedWithdrawalBudgetId = val;
      }
    } else if (typeof state.setSelectedBudgetId === 'function') {
      state.setSelectedBudgetId(val);
    } else {
      state.selectedBudgetId = val;
    }
  },
});

watch(
  () => state.viewPhase,
  () => {
    scrubbedPeriod.value = null;
  }
);

const scrubberStats = computed<TimeTravelStat[]>(() => {
  if (scrubbedPeriod.value === null || !state.instruments.length) return [];
  const instrumentId = initialItemId.value;
  const seriesId = selectedScrubberSeriesId.value || constants.DEFAULT;
  const formatters = {
    Money: globalOptions.Money,
    Percent: globalOptions.Percent,
    Period: globalOptions.Period,
    periodsAsDates: globalOptions.periodsAsDates,
    cymSuffix: globalOptions.cymSuffix,
  };

  if (isRetirementPhase.value) {
    const baseCareerId = state.selectedCareerBudgetId || constants.DEFAULT;
    const careerSchedule = state.getContributionSchedule(instrumentId, baseCareerId);
    const startPeriod = careerSchedule.amortizationSchedule.length;
    const startingBalance = startPeriod > 0
      ? Number(careerSchedule.amortizationSchedule[startPeriod - 1].currentBalance || 0)
      : Number(
        instrumentId === constants.TOTALS
          ? state.totalCurrentBalance
          : (state.getInstrument(instrumentId)?.currentBalance || 0)
      );
    const withdrawalSchedule = state.getWithdrawalSchedule(instrumentId, seriesId);

    return buildAppreciateRetirementTimeTravelStats({
      period: scrubbedPeriod.value,
      startPeriod,
      startingBalance,
      retirementTaxRate: state.retirementTaxRate,
      schedule: withdrawalSchedule,
      formatters,
    });
  }

  const startingBalance = instrumentId === constants.TOTALS
    ? Number(state.totalCurrentBalance || 0)
    : Number(state.getInstrument(instrumentId)?.currentBalance || 0);
  const contributionSchedule = state.getContributionSchedule(instrumentId, seriesId);

  return buildAppreciateCareerTimeTravelStats({
    period: scrubbedPeriod.value,
    startingBalance,
    schedule: contributionSchedule,
    formatters,
  });
});
</script>

<template>
  <GraphsFrame
    :key="state.viewPhase"
    v-model:scrubbed-period="scrubbedPeriod"
    v-model:scrubber-series-id="selectedScrubberSeriesId"
    :title="title"
    :graphs="state.graphs"
    :extra-view-ids="extraViewIds"
    :pivot-items="state.instrumentsWithTotals"
    :watched-items="state.instruments"
    :get-item-name="state.getInstrumentName"
    :initial-item-id="initialItemId"
    :initial-graph-id="constants.GRAPH_BALANCES_OVER_TIME"
    pivot-label="Instrument"
    :scrubber-stats="scrubberStats"
    :scrubber-series-options="scrubberSeriesOptions"
    :scrubber-series-label="isRetirementPhase ? 'Withdrawal' : 'Budget'"
    @update:viewed-item-id="state.setSelectedInstrumentId"
  >
    <template #extraPivot>
      <slot name="extraPivot" />
    </template>
    <template
      v-for="id in extraViewIds"
      :key="id"
      #[`view-${id}`]="slotProps"
    >
      <slot
        :name="`view-${id}`"
        v-bind="slotProps"
      />
    </template>
  </GraphsFrame>
</template>
