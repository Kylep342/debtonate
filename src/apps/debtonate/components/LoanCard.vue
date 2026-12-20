<script setup lang="ts">
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button, CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { Arc } from '@/apps/shared/types/graph';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { getDebtonatePeriodSnapshot, DebtonatePeriodSnapshot } from '@/apps/shared/functions/timeTravel';
import { UIDebtLoan } from '@/apps/debtonate/types/core';

const props = defineProps<{
  loan: UIDebtLoan;
  viewedBudgetId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const isTotals: ComputedRef<boolean> = computed(() => props.loan.id === constants.TOTALS);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null
);
const periodSnapshot: ComputedRef<DebtonatePeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || !state.loans.length || typeof state.getPaymentSchedule !== 'function') {
    return null;
  }
  const nominalSchedule = globalOptions.deflateAllMoney && typeof state.getNominalPaymentSchedule === 'function'
    ? state.getNominalPaymentSchedule(props.loan.id, props.viewedBudgetId)
    : undefined;
  return getDebtonatePeriodSnapshot(
    Number(props.loan.currentBalance || 0),
    state.getPaymentSchedule(props.loan.id, props.viewedBudgetId),
    activePeriod.value,
    nominalSchedule
  );
});

const loanInterestRate: ComputedRef<string> = computed(() => `${globalOptions.Percent(Number(props.loan.annualRate) * 100)}`);
const loanMinPayment: ComputedRef<string> = computed(() => `${globalOptions.Money(props.loan.minPayment)}/month`);
const payoffPeriods: ComputedRef<number> = computed(() => {
  const schedule = typeof state.getPaymentSchedule === 'function'
    ? state.getPaymentSchedule(props.loan.id, props.viewedBudgetId)
    : undefined;
  return schedule?.amortizationSchedule?.length || props.loan.periods || 0;
});
const showPaymentWorthAtPayoff: ComputedRef<boolean> = computed(() =>
  Boolean(
    globalOptions.deflateAllMoney &&
    (globalOptions.inflationRateBigInt ?? 0n) > 0n &&
    typeof globalOptions.deflate === 'function' &&
    payoffPeriods.value > 0
  )
);
const effectiveMonthlyPayment: ComputedRef<number> = computed(() => {
  const budget = typeof state.getBudget === 'function'
    ? state.getBudget(props.viewedBudgetId)
    : undefined;
  if (isTotals.value && budget) {
    return budget.absolute;
  }
  return props.loan.minPayment + (budget?.relative || 0);
});
const paymentWorthAtPayoff: ComputedRef<string> = computed(() =>
  `${globalOptions.Money(globalOptions.deflate(effectiveMonthlyPayment.value, payoffPeriods.value))}/month`
);
const loanPrincipal: ComputedRef<string> = computed(() => `${globalOptions.Money(props.loan.principal)}`);
const loanTermInYears: ComputedRef<string> = computed(() => `${props.loan.termInYears}`);
const loanFees: ComputedRef<string | null> = computed(() => props.loan.fees ? `${globalOptions.Money(props.loan.fees)}` : null);

const header: ComputedRef<string> = computed(() => state.loanCardGraphConfig.header(props.viewedBudgetId));
const loanName: ComputedRef<string> = computed(() => state.getLoanName(props.loan.id));

const graphContent: ComputedRef<Arc[]> = computed(() => {
  if (periodSnapshot.value) {
    const snap = periodSnapshot.value;
    const palette = globalOptions.colorPalette || [];
    return [
      { label: 'Remaining', value: snap.remainingBalance, color: palette[0] },
      { label: 'Principal Paid', value: snap.cumulativePrincipal, color: palette[1] },
      { label: 'Interest Paid', value: snap.cumulativeInterest, color: palette[2] },
    ];
  }
  return state.cardGraphs[props.loan.id]?.[props.viewedBudgetId] || [];
});

const donutCenterLabel: ComputedRef<string> = computed(() => {
  if (!periodSnapshot.value) return '';
  return periodSnapshot.value.isPaidOff ? 'Paid Off' : 'Remaining';
});

const donutCenterValue: ComputedRef<string> = computed(() => {
  if (!periodSnapshot.value) return '';
  return globalOptions.Money(periodSnapshot.value.remainingBalance);
});

const loanTotalPaid: ComputedRef<string> = computed(() => {
  if (graphContent.value.length > 0) {
    const sum = graphContent.value.reduce((acc, item) => acc + (Number(item.value) || 0), 0);
    return `${globalOptions.Money(sum)}`;
  }
  return loanPrincipal.value;
});

const subtitle: ComputedRef<string> = computed(() => {
  if (isTotals.value) {
    return state.loans.length
      ? `${state.loans.length} ${state.loans.length === 1 ? 'Loan' : 'Loans'} · ${loanInterestRate.value} APR`
      : 'Portfolio Summary';
  }
  return `${loanInterestRate.value} APR · ${loanMinPayment.value}`;
});

const cardBadge: ComputedRef<CardBadge | null> = computed(() => {
  if (periodSnapshot.value) {
    return periodSnapshot.value.isPaidOff
      ? { text: 'Paid Off', badgeClass: 'badge-success' }
      : { text: `${globalOptions.Percent(periodSnapshot.value.eradicatedPct)} Paid`, badgeClass: 'badge-primary badge-outline' };
  }
  if (isTotals.value) {
    return { text: 'Aggregate', badgeClass: 'badge-primary badge-outline' };
  }
  const offerCount = state.refinancingScenarios?.[props.loan.id]?.length || 0;
  if (offerCount > 0) {
    return {
      text: `${offerCount} ${offerCount === 1 ? 'Offer' : 'Offers'}`,
      badgeClass: 'badge-secondary',
    };
  }
  return null;
});

const metrics: ComputedRef<CardMetricRow[]> = computed(() => {
  if (periodSnapshot.value) {
    const snap = periodSnapshot.value;
    const cym = globalOptions.cymSuffix || '';
    return [
      {
        label: `Paid to Date${cym}`,
        value: globalOptions.Money(snap.totalPaid),
      },
      {
        label: 'Status',
        value: snap.isPaidOff ? 'Paid Off' : `${snap.remainingMonths} mo left`,
        ...(snap.isPaidOff ? { valueClass: 'text-success font-semibold' } : {}),
      },
    ];
  }

  const rows: CardMetricRow[] = [
    {
      label: `Total Paid${globalOptions.cymSuffix}`,
      value: loanTotalPaid.value,
    },
    {
      label: 'Interest Rate',
      value: loanInterestRate.value,
      ...(isTotals.value
        ? {
            tooltip:
              'Equivalent fixed APR over the baseline payoff term that would produce the same nominal total interest across all loans',
          }
        : {}),
    },
    {
      label: isMobile.value ? 'Min Payment' : 'Minimum Payment',
      value: loanMinPayment.value,
    },
  ];

  if (showPaymentWorthAtPayoff.value) {
    rows.push({
      label: isMobile.value ? 'Final Pmt (CYM)' : 'Payment Worth at Payoff (CYM)',
      value: paymentWorthAtPayoff.value,
    });
  }

  if (Number(props.loan.principal) !== Number(props.loan.currentBalance)) {
    rows.push({
      label: 'Original Principal',
      value: loanPrincipal.value,
    });
  }

  if (loanFees.value) {
    rows.push({
      label: 'Fees',
      value: loanFees.value,
    });
  }

  rows.push({
    label: 'Term',
    value: `${loanTermInYears.value} years`,
  });

  return rows;
});

const alertButtonIsDisabled = (): void => alert('Create a loan to use this action');

const baseButtons: ComputedRef<Button[]> = computed(() => ([
  {
    text: constants.BTN_DETAILS,
    onClick: () => state.loans.length ? state.viewLoan(props.loan.id) : alertButtonIsDisabled(),
  },
  {
    text: constants.BTN_REFINANCE,
    onClick: () => state.loans.length ? state.refinanceLoan(props.loan.id) : alertButtonIsDisabled(),
  },
]));

const editButtons: ComputedRef<Button[]> = computed(() => ([
  ...baseButtons.value,
  {
    text: constants.BTN_EDIT,
    onClick: () => state.editLoan(props.loan.id),
  },
  {
    text: constants.BTN_DELETE,
    onClick: () => state.deleteLoan(props.loan.id),
  },
]));

const buttons: ComputedRef<Button[]> = computed(() => isTotals.value ? baseButtons.value : editButtons.value);
</script>

<template>
  <SummaryCard
    :anchor-id="loan.id"
    :title="loanName"
    :subtitle="subtitle"
    :badge="cardBadge"
    :is-baseline="isTotals"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.loans.length)"
    :graph-header="header"
    :graph-config="state.loanCardGraphConfig"
    :graph-content="graphContent"
    :donut-center-label="donutCenterLabel"
    :donut-center-value="donutCenterValue"
    :metrics="metrics"
  />
</template>


