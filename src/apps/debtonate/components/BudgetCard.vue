<script setup lang="ts">
import { paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import {
  buildDebtonateBudgetCardPresentation,
  DebtonateBudgetCardPresentation,
} from '@/apps/debtonate/functions/budgetCard';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';

const props = defineProps<{
  budget: MonthlyBudget;
  viewedLoanId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const isDefault: ComputedRef<boolean> = computed(() => props.budget.id === constants.DEFAULT);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null,
);

const budgetAmount: ComputedRef<string> = computed(() => `${globalOptions.Money(props.budget.absolute)}/month`);
const budgetName: ComputedRef<string> = computed(() => state.getBudgetName(props.budget.id));
const header: ComputedRef<string> = computed(() => state.budgetCardGraphConfig.header(props.viewedLoanId));

const subtitle: ComputedRef<string> = computed(() =>
  isDefault.value
    ? `Baseline · ${budgetAmount.value}`
    : `${budgetAmount.value} (+${globalOptions.Money(props.budget.relative)}/mo)`,
);

const startingLoanBalance: ComputedRef<number> = computed(() => {
  if (props.viewedLoanId === constants.TOTALS) {
    return Number(state.totalCurrentBalance || 0);
  }
  const loanObj = typeof state.getLoan === 'function' ? state.getLoan(props.viewedLoanId) : undefined;
  return Number(loanObj?.currentBalance || 0);
});

const effectiveInterestRateFormatted: ComputedRef<string | null> = computed(() => {
  if (!state.loans.length || typeof state.getEffectiveInterestRate !== 'function') {
    return null;
  }
  const rate = state.getEffectiveInterestRate(props.viewedLoanId, props.budget.id);
  if (typeof rate !== 'number' || Number.isNaN(rate)) {
    return null;
  }
  const formatted = globalOptions.Percent(rate * 100);
  return formatted !== undefined ? formatted : `${(rate * 100).toFixed(2)}%`;
});

const presentation: ComputedRef<DebtonateBudgetCardPresentation> = computed(() => {
  const paymentSchedule: paymentTypes.PaymentSchedule | null = state.getPaymentSchedule(
    props.viewedLoanId,
    props.budget.id,
  );
  let defaultPaymentSchedule: paymentTypes.PaymentSchedule | null = null;
  if (!isDefault.value) {
    try {
      defaultPaymentSchedule = state.getPaymentSchedule(props.viewedLoanId, constants.DEFAULT);
    } catch {
      defaultPaymentSchedule = null;
    }
  }

  const scheduleLen = paymentSchedule?.amortizationSchedule?.length || 0;
  const showPaymentWorthAtPayoff = Boolean(
    globalOptions.deflateAllMoney
    && (globalOptions.inflationRateBigInt ?? 0n) > 0n
    && typeof globalOptions.deflate === 'function'
    && scheduleLen > 0,
  );
  const paymentWorthAtPayoff = showPaymentWorthAtPayoff
    ? `${globalOptions.Money(globalOptions.deflate(props.budget.absolute, scheduleLen))}/month`
    : '';

  return buildDebtonateBudgetCardPresentation({
    budget: props.budget,
    isDefault: isDefault.value,
    hasLoans: Boolean(state.loans.length),
    isMobile: isMobile.value,
    activePeriod: activePeriod.value,
    startingBalance: startingLoanBalance.value,
    paymentSchedule,
    defaultPaymentSchedule,
    cardGraphArcs: state.cardGraphs[props.viewedLoanId]?.[props.budget.id] || [],
    colorPalette: globalOptions.colorPalette || [],
    cymSuffix: globalOptions.cymSuffix || '',
    periodsAsDates: globalOptions.periodsAsDates,
    budgetAmount: budgetAmount.value,
    showPaymentWorthAtPayoff,
    paymentWorthAtPayoff,
    effectiveInterestRateFormatted: effectiveInterestRateFormatted.value,
    formatMoney: globalOptions.Money,
    formatPeriod: globalOptions.Period,
  });
});

const alertButtonIsDisabled = (): void => alert('Create a loan to use this action');

const buttons: ComputedRef<Button[]> = computed(() => {
  const baseButtons: Button[] = [
    {
      text: constants.BTN_DETAILS,
      onClick: () => (state.loans.length ? state.viewBudget(props.budget.id) : alertButtonIsDisabled()),
    },
  ];
  if (isDefault.value) return baseButtons;
  return [
    ...baseButtons,
    {
      text: constants.BTN_EDIT,
      onClick: () => state.editBudget(props.budget.id),
    },
    {
      text: constants.BTN_DELETE,
      onClick: () => state.deleteBudget(props.budget.id),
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
    :show-graph="Boolean(state.loans.length)"
    :graph-header="header"
    :graph-config="state.budgetCardGraphConfig"
    :graph-content="presentation.graphContent"
    :donut-center-label="presentation.donutCenterLabel"
    :donut-center-value="presentation.donutCenterValue"
    :metrics="presentation.metrics"
  />
</template>
