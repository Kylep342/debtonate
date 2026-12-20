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

const isRefinancingPhase = computed<boolean>(() => state.viewPhase === constants.PHASE_REPATRIATE);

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

const activeBudgetId = computed<string>(() => {
  const budgets = state.monthlyBudgets || [];
  const candidate = state.selectedBudgetId || constants.DEFAULT;
  if (budgets.some((b) => b.id === candidate)) {
    return candidate;
  }
  return budgets[0]?.id || constants.DEFAULT;
});

const scrubberSeriesOptions = computed<TimeTravelSeriesOption[]>(() => {
  if (isRefinancingPhase.value) {
    const loanId = initialItemId.value;
    const offers = state.refinancingScenarios?.[loanId] || [];
    return [
      { id: loanId, label: constants.NAME_CURRENT_TERMS },
      ...offers.map((scenario) => ({
        id: scenario.id,
        label: state.getLoanName(scenario.id),
      })),
    ];
  }
  return (state.monthlyBudgets || []).map((b) => ({
    id: b.id,
    label: state.getBudgetName(b.id),
  }));
});

const scrubberSeriesLabel = computed<string>(() => (
  isRefinancingPhase.value ? 'Scenario' : 'Budget'
));

const selectedScrubberSeriesId = computed<string>({
  get: () => {
    if (isRefinancingPhase.value) {
      const loanId = initialItemId.value;
      const candidate = state.selectedRefinancingScenarioId || loanId;
      if (scrubberSeriesOptions.value.some((o) => o.id === candidate)) {
        return candidate;
      }
      return loanId;
    }
    return activeBudgetId.value;
  },
  set: (val: string) => {
    if (isRefinancingPhase.value) {
      const nextVal = val === initialItemId.value ? null : val;
      if (typeof state.setSelectedRefinancingScenarioId === 'function') {
        state.setSelectedRefinancingScenarioId(nextVal);
      } else {
        state.selectedRefinancingScenarioId = nextVal;
      }
      return;
    }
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
  const budgetId = activeBudgetId.value;
  const targetId = isRefinancingPhase.value
    ? (selectedScrubberSeriesId.value || loanId)
    : loanId;

  const isTotals = targetId === constants.TOTALS;
  const loanObj = isTotals
    ? null
    : state.getLoan(targetId) || state.loansWithScenarios.find((s) => s.id === targetId);
  const startingBalance = isTotals
    ? Number(state.totalCurrentBalance || 0)
    : Number(loanObj?.currentBalance || 0);

  const schedule = state.getPaymentSchedule(targetId, budgetId);
  const nominalSchedule = globalOptions.deflateAllMoney && typeof state.getNominalPaymentSchedule === 'function'
    ? state.getNominalPaymentSchedule(targetId, budgetId)
    : undefined;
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
    nominalSchedule,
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
  const budgetId = activeBudgetId.value;
  const baseSchedule = typeof state.getPaymentSchedule === 'function'
    ? state.getPaymentSchedule(loanId, isRefinancingPhase.value ? budgetId : constants.DEFAULT)
    : undefined;
  const selectedSchedule = typeof state.getPaymentSchedule === 'function'
    ? state.getPaymentSchedule(loanId, budgetId)
    : undefined;
  if (!baseSchedule || !selectedSchedule) return '';

  const selectedBudget = (state.monthlyBudgets || []).find((b) => b.id === budgetId);
  const refinanceOffers = isRefinancingPhase.value
    ? (state.refinancingScenarios?.[loanId] || [])
        .map((scenario) => {
          const refiSched = state.getPaymentSchedule(scenario.id, budgetId);
          if (!refiSched || !refiSched.amortizationSchedule?.length) return null;
          return {
            name: scenario.name || scenario.id,
            payoffMonths: refiSched.amortizationSchedule.length,
            lifetimeInterest: Number(refiSched.lifetimeInterest),
          };
        })
        .filter((offer): offer is NonNullable<typeof offer> => offer !== null)
    : undefined;

  return buildDebtonateHeadlineTakeaway({
    isRefinancingPhase: isRefinancingPhase.value,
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
    v-model:scrubber-series-id="selectedScrubberSeriesId"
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
    :scrubber-series-label="scrubberSeriesLabel"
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
