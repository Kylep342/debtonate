<script setup lang="ts">
import { paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import {
  buildRefinancingScenarioCardPresentation,
  RefinancingScenarioCardPresentation,
} from '@/apps/debtonate/functions/refinancingScenarioCard';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';

const props = defineProps<{
  scenario: UIDebtLoan;
  parentLoan: UIDebtLoan;
  viewedBudgetId: string;
  isCoreLoan: boolean;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null,
);

const activeBudget = computed(() =>
  typeof state.getBudget === 'function' ? state.getBudget(props.viewedBudgetId) : undefined,
);

const extraPayment = computed<number>(() => activeBudget.value?.relative || 0);

const baseScenarioPayment = computed<number>(() => {
  if (props.isCoreLoan) {
    if (props.parentLoan.id === constants.TOTALS && activeBudget.value) {
      return activeBudget.value.absolute;
    }
    return props.parentLoan.minPayment;
  }
  return typeof state.refinancingScenarioPayment === 'function'
    ? state.refinancingScenarioPayment(props.parentLoan, props.scenario)
    : props.scenario.minPayment;
});

const effectiveMonthlyPayment = computed<number>(() => {
  if (props.isCoreLoan && props.parentLoan.id === constants.TOTALS && activeBudget.value) {
    return activeBudget.value.absolute;
  }
  return baseScenarioPayment.value + extraPayment.value;
});

const usesHighestPaymentOverride = computed<boolean>(() => Boolean(
  !props.isCoreLoan
  && state.refinancingUseHighestPayment
  && props.parentLoan.minPayment > props.scenario.minPayment,
));

const cardAnchorId: ComputedRef<string> = computed(() => `scenario-${props.scenario.id}`);

const scenarioName: ComputedRef<string> = computed(() => (
  props.isCoreLoan ? constants.NAME_CURRENT_TERMS : state.getLoanName(props.scenario.id)
));

const header: ComputedRef<string> = computed(() =>
  state.loanCardGraphConfig.header(props.viewedBudgetId),
);

const subtitle: ComputedRef<string> = computed(() => {
  const apr = globalOptions.Percent(Number(props.scenario.annualRate) * 100);
  const pmt = `${globalOptions.Money(effectiveMonthlyPayment.value)}/mo`;
  if (props.isCoreLoan) {
    return `${state.getLoanName(props.parentLoan.id)} · ${apr} APR · ${pmt}`;
  }
  if (usesHighestPaymentOverride.value) {
    return `${apr} APR · ${pmt} · Matched`;
  }
  return `${apr} APR · ${pmt}`;
});

const presentation: ComputedRef<RefinancingScenarioCardPresentation> = computed(() => {
  const paymentSchedule: paymentTypes.PaymentSchedule | null =
    typeof state.getPaymentSchedule === 'function'
      ? state.getPaymentSchedule(props.scenario.id, props.viewedBudgetId)
      : null;

  let corePaymentSchedule: paymentTypes.PaymentSchedule | null = null;
  if (!props.isCoreLoan && typeof state.getPaymentSchedule === 'function') {
    corePaymentSchedule = state.getPaymentSchedule(props.parentLoan.id, props.viewedBudgetId);
  }

  const scheduleLen = paymentSchedule?.amortizationSchedule?.length || 0;
  const showPaymentWorthAtPayoff = Boolean(
    globalOptions.deflateAllMoney
    && (globalOptions.inflationRateBigInt ?? 0n) > 0n
    && typeof globalOptions.deflate === 'function'
    && scheduleLen > 0,
  );
  const paymentWorthAtPayoff = showPaymentWorthAtPayoff
    ? `${globalOptions.Money(globalOptions.deflate(effectiveMonthlyPayment.value, scheduleLen))}/mo`
    : '';

  return buildRefinancingScenarioCardPresentation({
    scenario: props.scenario,
    isCoreLoan: props.isCoreLoan,
    hasLoans: Boolean(state.loans.length),
    isMobile: isMobile.value,
    activePeriod: activePeriod.value,
    paymentSchedule,
    corePaymentSchedule,
    cardGraphArcs: state.cardGraphs?.[props.scenario.id]?.[props.viewedBudgetId] || [],
    effectiveMonthlyPayment: effectiveMonthlyPayment.value,
    usesHighestPaymentOverride: usesHighestPaymentOverride.value,
    colorPalette: globalOptions.colorPalette || [],
    cymSuffix: globalOptions.cymSuffix || '',
    periodsAsDates: globalOptions.periodsAsDates,
    showPaymentWorthAtPayoff,
    paymentWorthAtPayoff,
    formatMoney: globalOptions.Money,
    formatPercent: globalOptions.Percent,
    formatPeriod: globalOptions.Period,
  });
});

const buttons: ComputedRef<Button[]> = computed(() => {
  const list: Button[] = [
    {
      text: 'Focus on Chart',
      onClick: () => state.setSelectedRefinancingScenarioId(props.isCoreLoan ? null : props.scenario.id),
    },
    {
      text: constants.BTN_DETAILS,
      onClick: () => state.viewLoan(props.parentLoan.id, props.scenario.id),
    },
  ];
  if (!props.isCoreLoan) {
    list.push({
      text: constants.BTN_DELETE,
      onClick: () => state.deleteRefinancingScenario(props.parentLoan.id, props.scenario.id),
    });
  }
  return list;
});
</script>

<template>
  <SummaryCard
    :anchor-id="cardAnchorId"
    :title="scenarioName"
    :subtitle="subtitle"
    :badge="presentation.badge"
    :is-baseline="isCoreLoan"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.loans.length)"
    :graph-header="header"
    :graph-config="state.loanCardGraphConfig"
    :graph-content="presentation.graphContent"
    :donut-center-label="presentation.donutCenterLabel"
    :donut-center-value="presentation.donutCenterValue"
    :metrics="presentation.metrics"
  />
</template>
