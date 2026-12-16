<script setup lang="ts">
import { paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import constants from '@/apps/debtonate/constants/constants';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { getDebtonatePeriodSnapshot, DebtonatePeriodSnapshot } from '@/apps/shared/functions/timeTravel';
import { Button, CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';
import { Arc } from '@/apps/shared/types/graph';

const props = defineProps<{
  budget: MonthlyBudget;
  viewedLoanId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const isDefault: ComputedRef<boolean> = computed(() => props.budget.id === constants.DEFAULT);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null
);

const viewedPaymentSchedule: ComputedRef<paymentTypes.PaymentSchedule> = computed(() =>
  state.getPaymentSchedule(props.viewedLoanId, props.budget.id)
);

const budgetAmount: ComputedRef<string> = computed(() => `${globalOptions.Money(props.budget.absolute)}/month`);
const showPaymentWorthAtPayoff: ComputedRef<boolean> = computed(() =>
  Boolean(
    globalOptions.deflateAllMoney &&
    (globalOptions.inflationRateBigInt ?? 0n) > 0n &&
    typeof globalOptions.deflate === 'function' &&
    viewedPaymentSchedule.value?.amortizationSchedule?.length > 0
  )
);
const paymentWorthAtPayoff: ComputedRef<string> = computed(() => {
  const periods = viewedPaymentSchedule.value?.amortizationSchedule?.length || 0;
  return `${globalOptions.Money(globalOptions.deflate(props.budget.absolute, periods))}/month`;
});
const budgetPayments: ComputedRef<string | number | Date> = computed(() =>
  globalOptions.Period(viewedPaymentSchedule.value.amortizationSchedule.length, true)
);
const budgetTotalPaid: ComputedRef<string> = computed(() =>
  `${globalOptions.Money(viewedPaymentSchedule.value.lifetimeInterest + viewedPaymentSchedule.value.lifetimePrincipal)}`
);

const defaultPaymentSchedule: ComputedRef<paymentTypes.PaymentSchedule | null> = computed(() => {
  if (isDefault.value) return null;
  try {
    return state.getPaymentSchedule(props.viewedLoanId, constants.DEFAULT);
  } catch {
    return null;
  }
});

const payoffDelta = computed(() => {
  if (isDefault.value || !defaultPaymentSchedule.value || !viewedPaymentSchedule.value) {
    return null;
  }
  const defaultMonths = defaultPaymentSchedule.value.amortizationSchedule?.length || 0;
  const currentMonths = viewedPaymentSchedule.value.amortizationSchedule?.length || 0;
  const monthsDiff = defaultMonths - currentMonths;

  const defaultInterest = Number(defaultPaymentSchedule.value.lifetimeInterest) || 0;
  const currentInterest = Number(viewedPaymentSchedule.value.lifetimeInterest) || 0;
  const interestSaved = defaultInterest - currentInterest;

  if (monthsDiff <= 0 && interestSaved <= 0) return null;

  let timeText = '';
  if (monthsDiff > 0) {
    const years = Math.floor(monthsDiff / 12);
    const months = monthsDiff % 12;
    if (years > 0 && months > 0) {
      timeText = `${years}y ${months}m sooner`;
    } else if (years > 0) {
      timeText = `${years}y sooner`;
    } else {
      timeText = `${months}m sooner`;
    }
  }

  return {
    monthsDiff,
    interestSaved,
    interestSavedText: interestSaved > 0 ? `${globalOptions.Money(interestSaved)} saved` : null,
    timeText: timeText || null,
  };
});

const paymentsLabel: ComputedRef<string> = computed(() => globalOptions.periodsAsDates ? 'Debt Free' : 'Payments');
const effectiveInterestRate: ComputedRef<number | null> = computed(() =>
  state.loans.length && typeof state.getEffectiveInterestRate === 'function'
    ? state.getEffectiveInterestRate(props.viewedLoanId, props.budget.id)
    : null
);
const effectiveInterestRateFormatted: ComputedRef<string | null> = computed(() => {
  if (typeof effectiveInterestRate.value !== 'number' || Number.isNaN(effectiveInterestRate.value)) {
    return null;
  }
  const formatted = globalOptions.Percent(effectiveInterestRate.value * 100);
  return formatted !== undefined ? formatted : `${(effectiveInterestRate.value * 100).toFixed(2)}%`;
});
const budgetName: ComputedRef<string> = computed(() => state.getBudgetName(props.budget.id));
const header: ComputedRef<string> = computed(() => state.budgetCardGraphConfig.header(props.viewedLoanId));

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
  return state.cardGraphs[props.viewedLoanId]?.[props.budget.id] || [];
});

const startingLoanBalance: ComputedRef<number> = computed(() => {
  if (props.viewedLoanId === constants.TOTALS) {
    return Number(state.totalCurrentBalance || 0);
  }
  const loanObj = typeof state.getLoan === 'function' ? state.getLoan(props.viewedLoanId) : undefined;
  return Number(loanObj?.currentBalance || 0);
});

const periodSnapshot: ComputedRef<DebtonatePeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || !state.loans.length) return null;
  return getDebtonatePeriodSnapshot(
    startingLoanBalance.value,
    viewedPaymentSchedule.value,
    activePeriod.value
  );
});

const balanceAheadAtPeriod: ComputedRef<number> = computed(() => {
  if (isDefault.value || !periodSnapshot.value || !defaultPaymentSchedule.value || activePeriod.value === null) {
    return 0;
  }
  const baseSnap = getDebtonatePeriodSnapshot(
    startingLoanBalance.value,
    defaultPaymentSchedule.value,
    activePeriod.value
  );
  return Math.max(0, Math.round((baseSnap.remainingBalance - periodSnapshot.value.remainingBalance) * 100) / 100);
});

const donutCenterLabel: ComputedRef<string> = computed(() => {
  if (!periodSnapshot.value) return '';
  return periodSnapshot.value.isPaidOff ? 'Debt-Free' : 'Remaining';
});

const donutCenterValue: ComputedRef<string> = computed(() => {
  if (!periodSnapshot.value) return '';
  return globalOptions.Money(periodSnapshot.value.remainingBalance);
});

const subtitle: ComputedRef<string> = computed(() =>
  isDefault.value
    ? `Baseline · ${budgetAmount.value}`
    : `${budgetAmount.value} (+${globalOptions.Money(props.budget.relative)}/mo)`
);

const cardBadge: ComputedRef<CardBadge | null> = computed(() => {
  if (periodSnapshot.value) {
    if (periodSnapshot.value.isPaidOff) {
      return { text: 'Debt-Free', badgeClass: 'badge-success' };
    }
    if (!isDefault.value && balanceAheadAtPeriod.value > 0) {
      return { text: `${globalOptions.Money(balanceAheadAtPeriod.value)} less debt`, badgeClass: 'badge-success' };
    }
    if (isDefault.value) {
      return { text: 'Baseline', badgeClass: 'badge-primary badge-outline' };
    }
    return null;
  }
  if (payoffDelta.value && (payoffDelta.value.timeText || payoffDelta.value.interestSavedText)) {
    return {
      text: (payoffDelta.value.timeText || payoffDelta.value.interestSavedText)!,
      badgeClass: 'badge-success',
    };
  }
  if (isDefault.value) {
    return {
      text: 'Baseline',
      badgeClass: 'badge-primary badge-outline',
    };
  }
  return null;
});

const metrics: ComputedRef<CardMetricRow[]> = computed(() => {
  if (periodSnapshot.value) {
    const snap = periodSnapshot.value;
    const cym = globalOptions.cymSuffix || '';
    const rows: CardMetricRow[] = [
      {
        label: `Remaining${cym}`,
        value: globalOptions.Money(snap.remainingBalance),
      },
      {
        label: `Paid to Date${cym}`,
        value: globalOptions.Money(snap.totalPaid),
      },
      {
        label: `Interest Paid${cym}`,
        value: globalOptions.Money(snap.cumulativeInterest),
      },
    ];
    if (!isDefault.value && balanceAheadAtPeriod.value > 0) {
      rows.push({
        label: `Ahead of Min${cym}`,
        value: `${globalOptions.Money(balanceAheadAtPeriod.value)} less debt`,
        rowClass: 'bg-success/10',
        labelClass: 'text-success font-semibold',
        valueClass: 'text-success',
      });
    }
    rows.push(
      {
        label: 'Amount',
        value: budgetAmount.value,
      },
      {
        label: 'Status',
        value: snap.isPaidOff ? 'Debt-Free' : `${snap.remainingMonths} mo left`,
        ...(snap.isPaidOff ? { valueClass: 'text-success font-semibold' } : {}),
      }
    );
    return rows;
  }

  const rows: CardMetricRow[] = [
    {
      label: `Total Paid${globalOptions.cymSuffix}`,
      value: budgetTotalPaid.value,
    },
  ];

  if (effectiveInterestRateFormatted.value !== null) {
    rows.push({
      label: `Effective Interest Rate${globalOptions.cymSuffix}`,
      value: effectiveInterestRateFormatted.value,
      tooltip: showPaymentWorthAtPayoff.value
        ? 'Equivalent real (CYM) APR over the baseline payoff term for this budget\'s inflation-adjusted total cost'
        : 'Equivalent APR over the baseline payoff term that would produce the same total interest paid',
    });
  }

  rows.push({
    label: 'Amount',
    value: budgetAmount.value,
  });

  if (showPaymentWorthAtPayoff.value) {
    rows.push({
      label: isMobile.value ? 'Final Pmt (CYM)' : 'Payment Worth at Payoff (CYM)',
      value: paymentWorthAtPayoff.value,
    });
  }

  if (!isDefault.value) {
    rows.push({
      label: 'Over Minimum',
      value: `+${globalOptions.Money(props.budget.relative)}/mo`,
      valueClass: 'text-success font-semibold',
    });
  }

  if (payoffDelta.value && payoffDelta.value.interestSavedText) {
    rows.push({
      label: `Interest Saved${globalOptions.cymSuffix}`,
      value: payoffDelta.value.interestSavedText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  if (payoffDelta.value && payoffDelta.value.timeText) {
    rows.push({
      label: 'Time Saved',
      value: payoffDelta.value.timeText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  rows.push({
    label: paymentsLabel.value,
    value: budgetPayments.value,
  });

  return rows;
});

const alertButtonIsDisabled = (): void => alert('Create a loan to use this action');

const baseButtons: ComputedRef<Button[]> = computed(() => ([
  {
    text: constants.BTN_DETAILS,
    onClick: () => state.loans.length ? state.viewBudget(props.budget.id) : alertButtonIsDisabled(),
  },
]));

const editButtons: ComputedRef<Button[]> = computed(() => ([
  ...baseButtons.value,
  {
    text: constants.BTN_EDIT,
    onClick: () => state.editBudget(props.budget.id),
  },
  {
    text: constants.BTN_DELETE,
    onClick: () => state.deleteBudget(props.budget.id),
  },
]));

const buttons: ComputedRef<Button[]> = computed(() => isDefault.value ? baseButtons.value : editButtons.value);
</script>

<template>
  <SummaryCard
    :anchor-id="budget.id"
    :title="budgetName"
    :subtitle="subtitle"
    :badge="cardBadge"
    :is-baseline="isDefault"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.loans.length)"
    :graph-header="header"
    :graph-config="state.budgetCardGraphConfig"
    :graph-content="graphContent"
    :donut-center-label="donutCenterLabel"
    :donut-center-value="donutCenterValue"
    :metrics="metrics"
  />
</template>


