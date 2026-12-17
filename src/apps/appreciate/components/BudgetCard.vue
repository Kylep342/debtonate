<script setup lang="ts">
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import {
  buildCareerBudgetCardPresentation,
  BudgetCardPresentation,
} from '@/apps/appreciate/functions/careerBudgetCard';
import { buildRetirementBudgetCardPresentation } from '@/apps/appreciate/functions/retirementBudgetCard';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';

const props = defineProps<{
  budget: MonthlyBudget;
  viewedInstrumentId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();

const isCareerPhase: ComputedRef<boolean> = computed(() => state.viewPhase === constants.PHASE_CAREER);
const isDefault: ComputedRef<boolean> = computed(() => props.budget.id === constants.DEFAULT);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null,
);

const cymSuffix: ComputedRef<string> = computed(() =>
  globalOptions.cymSuffix !== undefined
    ? globalOptions.cymSuffix
    : (globalOptions.deflateAllMoney || state.deflateAllMoney ? ' (CYM)' : ''),
);

const budgetAmount: ComputedRef<string> = computed(() =>
  `${globalOptions.Money(props.budget.absolute)}/month`,
);

const budgetName: ComputedRef<string> = computed(() => (
  isCareerPhase.value
    ? state.getBudgetName(props.budget.id)
    : state.getWithdrawalBudgetName(props.budget.id)
));

const subtitle: ComputedRef<string> = computed(() =>
  isDefault.value ? `Baseline · ${budgetAmount.value}` : budgetAmount.value,
);

const header: ComputedRef<string> = computed(() =>
  state.budgetCardGraphConfig.header(props.viewedInstrumentId),
);

const startingInstrumentBalance: ComputedRef<number> = computed(() => {
  if (props.viewedInstrumentId === constants.TOTALS) {
    return Number(state.totalCurrentBalance || 0);
  }
  const inst = typeof state.getInstrument === 'function'
    ? state.getInstrument(props.viewedInstrumentId)
    : undefined;
  return Number(inst?.currentBalance || 0);
});

const effectiveGrowthRateFormatted: ComputedRef<string | null> = computed(() => {
  void isCareerPhase.value;
  void cymSuffix.value;
  if (!state.instruments.length || typeof state.getEffectiveGrowthRate !== 'function') {
    return null;
  }
  const rate = state.getEffectiveGrowthRate(props.viewedInstrumentId, props.budget.id);
  if (typeof rate !== 'number' || Number.isNaN(rate)) return null;
  const formatted = globalOptions.Percent(rate * 100);
  return formatted !== undefined ? formatted : `${(rate * 100).toFixed(2)}%`;
});

const presentation: ComputedRef<BudgetCardPresentation> = computed(() => {
  const palette = globalOptions.colorPalette || [];
  const hasInstruments = Boolean(state.instruments.length);

  if (isCareerPhase.value) {
    const contributionSummary = state.getContributionSchedule(props.viewedInstrumentId, props.budget.id);
    let defaultContributionSummary = null;
    if (!isDefault.value) {
      try {
        defaultContributionSummary = state.getContributionSchedule(props.viewedInstrumentId, constants.DEFAULT);
      } catch {
        defaultContributionSummary = null;
      }
    }
    const crossoverFormatted = state.getCrossoverPoint?.(props.viewedInstrumentId, props.budget.id)?.formatted || '-';
    const steadyState = state.getSteadyStateMonthlyWithdrawal(props.viewedInstrumentId, props.budget.id);

    return buildCareerBudgetCardPresentation({
      budget: props.budget,
      isDefault: isDefault.value,
      hasInstruments,
      activePeriod: activePeriod.value,
      startingBalance: startingInstrumentBalance.value,
      contributionSummary,
      defaultContributionSummary,
      cardGraphArcs: state.cardGraphs[props.viewedInstrumentId]?.[props.budget.id] || [],
      colorPalette: palette,
      cymSuffix: cymSuffix.value,
      periodsAsDates: globalOptions.periodsAsDates,
      budgetAmount: budgetAmount.value,
      effectiveGrowthRateFormatted: effectiveGrowthRateFormatted.value,
      crossoverFormatted,
      steadyStateWithdrawalFormatted: `${globalOptions.Money(steadyState)}/mo`,
      formatMoney: globalOptions.Money,
      formatPeriod: globalOptions.Period,
    });
  }

  const withdrawalSummary = state.getWithdrawalSchedule(props.viewedInstrumentId, props.budget.id);
  const nominalWithdrawalSummary = typeof state.getNominalWithdrawalSchedule === 'function'
    ? state.getNominalWithdrawalSchedule(props.viewedInstrumentId, props.budget.id)
    : undefined;
  const careerSchedule = typeof state.getContributionSchedule === 'function'
    ? state.getContributionSchedule(props.viewedInstrumentId, state.selectedCareerBudgetId || constants.DEFAULT)
    : undefined;
  const retirementStartPeriod = careerSchedule?.amortizationSchedule?.length || 0;
  const retirementStartBalance = retirementStartPeriod > 0
    ? Number(careerSchedule!.amortizationSchedule[retirementStartPeriod - 1].currentBalance || 0)
    : startingInstrumentBalance.value;
  const safeWithdrawalResult = state.getSafeWithdrawalRate?.(props.viewedInstrumentId, props.budget.id) || {
    rate: 0,
    formatted: '-',
    tier: 'na',
    label: '',
    badgeClass: '',
  };

  return buildRetirementBudgetCardPresentation({
    budget: props.budget,
    isDefault: isDefault.value,
    hasInstruments,
    activePeriod: activePeriod.value,
    retirementStartPeriod,
    retirementStartBalance,
    withdrawalSummary,
    nominalWithdrawalSummary,
    desiredNetIncome: state.desiredNetIncome,
    colorPalette: palette,
    cymSuffix: cymSuffix.value,
    periodsAsDates: globalOptions.periodsAsDates,
    budgetAmount: budgetAmount.value,
    effectiveGrowthRateFormatted: effectiveGrowthRateFormatted.value,
    safeWithdrawalResult,
    formatMoney: globalOptions.Money,
    formatPercent: globalOptions.Percent,
    formatPeriod: globalOptions.Period,
  });
});

const alertButtonIsDisabled = (): void => alert('Create an instrument to use this action');

const buttons: ComputedRef<Button[]> = computed(() => {
  const baseButtons: Button[] = [
    {
      text: constants.BTN_DETAILS,
      onClick: () => (state.instruments.length ? state.viewBudget(props.budget.id) : alertButtonIsDisabled()),
    },
  ];
  if (isDefault.value) return baseButtons;
  return [
    ...baseButtons,
    {
      text: constants.BTN_EDIT,
      onClick: () => (isCareerPhase.value ? state.editBudget(props.budget.id) : state.editWithdrawalBudget(props.budget.id)),
    },
    {
      text: constants.BTN_DELETE,
      onClick: () => (isCareerPhase.value ? state.deleteBudget(props.budget.id) : state.deleteWithdrawalBudget(props.budget.id)),
    },
  ];
});
</script>

<template>
  <SummaryCard
    :anchor-id="budget.id"
    :title="budgetName"
    :subtitle="subtitle"
    :badge="presentation.badge"
    :is-baseline="isDefault"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.instruments.length)"
    :graph-header="header"
    :graph-config="state.budgetCardGraphConfig"
    :graph-content="presentation.graphContent"
    :donut-center-label="presentation.donutCenterLabel"
    :donut-center-value="presentation.donutCenterValue"
    :metrics="presentation.metrics"
  />
</template>
