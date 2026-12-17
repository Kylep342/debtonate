<script setup lang="ts">
import { computed, watch } from 'vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import GraphsFrame from '@/apps/shared/components/GraphsFrame.vue';
import { buildDebtonateHeadlineTakeaway } from '@/apps/shared/functions/headlineTakeaway';
import {
  buildDebtonateTimeTravelStats,
  TimeTravelSeriesOption,
  TimeTravelStat,
} from '@/apps/shared/functions/timeTravel';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

defineProps<{
  title?: string;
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
const scrubberSeriesOptions = computed<TimeTravelSeriesOption[]>(() =>
  state.monthlyBudgets.map((b) => ({
    id: b.id,
    label: state.getBudgetName(b.id),
  }))
);

const selectedScrubberBudgetId = computed<string>({
  get: () => {
    const candidate = state.selectedBudgetId || constants.DEFAULT;
    if (scrubberSeriesOptions.value.some((o) => o.id === candidate)) {
      return candidate;
    }
    return scrubberSeriesOptions.value[0]?.id || constants.DEFAULT;
  },
  set: (val: string) => {
    if (typeof state.setSelectedBudgetId === 'function') {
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

const deepDiveGraphIds: string[] = [
  constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL,
  constants.GRAPH_PAYMENT_VALUE_OVER_TIME,
];

const headlineTakeaway = computed<string>(() => {
  if (!state.loans.length) return '';
  const loanId = initialItemId.value;
  const budgetId = selectedScrubberBudgetId.value || constants.DEFAULT;
  const baseSchedule = typeof state.getPaymentSchedule === 'function'
    ? state.getPaymentSchedule(loanId, constants.DEFAULT)
    : undefined;
  const selectedSchedule = typeof state.getPaymentSchedule === 'function'
    ? state.getPaymentSchedule(loanId, budgetId)
    : undefined;
  if (!baseSchedule || !selectedSchedule) return '';

  const isRefinancingPhase = state.viewPhase === constants.PHASE_REPATRIATE;
  const selectedBudget = state.monthlyBudgets.find((b) => b.id === budgetId);
  const refinanceOffers = isRefinancingPhase
    ? (state.refinancingScenarios?.[loanId] || [])
        .map((scenario) => {
          const refiSched = state.refinancingSchedules?.[loanId]?.[scenario.id]?.paymentSchedule?.[scenario.id];
          if (!refiSched) return null;
          return {
            name: scenario.name || scenario.id,
            payoffMonths: refiSched.amortizationSchedule.length,
            lifetimeInterest: Number(refiSched.lifetimeInterest),
          };
        })
        .filter((offer): offer is NonNullable<typeof offer> => offer !== null)
    : undefined;

  return buildDebtonateHeadlineTakeaway({
    isRefinancingPhase,
    isDefaultBudget: budgetId === constants.DEFAULT,
    extraMonthlyPayment: Number(selectedBudget?.relative || 0),
    totalMonthlyPayment: Number(selectedBudget?.absolute || state.totalMinPayment || 0),
    selectedPayoffMonths: selectedSchedule.amortizationSchedule.length,
    selectedLifetimeInterest: Number(selectedSchedule.lifetimeInterest),
    baselinePayoffMonths: baseSchedule.amortizationSchedule.length,
    baselineLifetimeInterest: Number(baseSchedule.lifetimeInterest),
    refinanceOffers,
    formatters: {
      Money: globalOptions.Money,
      cymSuffix: globalOptions.cymSuffix || '',
    },
  });
});
</script>

<template>
  <GraphsFrame
    :key="state.viewPhase"
    v-model:scrubbed-period="scrubbedPeriod"
    v-model:scrubber-series-id="selectedScrubberBudgetId"
    :title="title"
    :graphs="state.graphs"
    :extra-view-ids="extraViewIds"
    :deep-dive-graph-ids="deepDiveGraphIds"
    :headline-takeaway="headlineTakeaway"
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
