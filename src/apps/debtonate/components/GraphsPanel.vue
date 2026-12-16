<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import GraphsFrame from '@/apps/shared/components/GraphsFrame.vue';
import {
  buildDebtonateTimeTravelStats,
  TimeTravelSeriesOption,
  TimeTravelStat,
} from '@/apps/shared/functions/timeTravel';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

defineProps<{
  extraViewIds?: string[];
}>();

const state: DebtonateCoreStore = useDebtonateCoreStore();
const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

const pivotItems = computed(() => state.loansWithTotals);

const watchedItems = computed(() => state.loans);

const getScenarioNameLocal = (id: string) => state.getLoanName(id);

const initialItemId = computed(() => state.selectedLoanId || constants.TOTALS);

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
const selectedScrubberBudgetId = ref<string>(constants.DEFAULT);

const scrubberSeriesOptions = computed<TimeTravelSeriesOption[]>(() =>
  state.monthlyBudgets.map((b) => ({
    id: b.id,
    label: state.getBudgetName(b.id),
  }))
);

watch(
  scrubberSeriesOptions,
  (opts) => {
    if (!opts.some((o) => o.id === selectedScrubberBudgetId.value)) {
      selectedScrubberBudgetId.value = opts[0]?.id || constants.DEFAULT;
    }
  },
  { immediate: true }
);

watch(
  () => state.viewPhase,
  () => {
    scrubbedPeriod.value = null;
  }
);

const scrubberStats = computed<TimeTravelStat[]>(() => {
  if (scrubbedPeriod.value === null || !state.loans.length) return [];
  const loanId = initialItemId.value;
  const budgetId = selectedScrubberBudgetId.value || constants.DEFAULT;

  const isTotals = loanId === constants.TOTALS;
  const loanObj = isTotals
    ? null
    : state.getLoan(loanId) || state.loansWithScenarios.find((s) => s.id === loanId);
  const startingBalance = isTotals
    ? Number(state.totalCurrentBalance || 0)
    : Number(loanObj?.currentBalance || 0);

  const schedule = state.getPaymentSchedule(loanId, budgetId);
  const loanPayoffPeriods = isTotals
    ? state.loans.map((l) => ({
      id: l.id,
      name: state.getLoanName(l.id),
      payoffPeriod: state.getNumPayments(l.id, budgetId),
    }))
    : [];

  return buildDebtonateTimeTravelStats({
    period: scrubbedPeriod.value,
    startingBalance,
    schedule,
    loanPayoffPeriods,
    formatters: {
      Money: globalOptions.Money,
      Percent: globalOptions.Percent,
      Period: globalOptions.Period,
      periodsAsDates: globalOptions.periodsAsDates,
      cymSuffix: globalOptions.cymSuffix,
    },
  });
});
</script>

<template>
  <GraphsFrame
    :key="state.viewPhase"
    v-model:scrubbed-period="scrubbedPeriod"
    v-model:scrubber-series-id="selectedScrubberBudgetId"
    :graphs="state.graphs"
    :extra-view-ids="extraViewIds"
    :pivot-items="pivotItems"
    :watched-items="watchedItems"
    :get-item-name="getScenarioNameLocal"
    :initial-item-id="initialItemId"
    :initial-graph-id="constants.GRAPH_BALANCES_OVER_TIME"
    pivot-label="Loan"
    :scrubber-stats="scrubberStats"
    :scrubber-series-options="scrubberSeriesOptions"
    scrubber-series-label="Budget"
    @update:viewed-item-id="state.setSelectedLoanId"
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
