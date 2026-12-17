import { paymentTypes } from 'moneyfunx';

import {
  DebtonatePeriodSnapshot,
  getDebtonatePeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';
import { Arc } from '@/apps/shared/types/graph';

export interface DebtonateBudgetCardPresentation {
  graphContent: Arc[];
  donutCenterLabel: string;
  donutCenterValue: string;
  badge: CardBadge | null;
  metrics: CardMetricRow[];
}

export interface DebtonateBudgetCardInput {
  budget: MonthlyBudget;
  isDefault: boolean;
  hasLoans: boolean;
  isMobile: boolean;
  activePeriod: number | null;
  startingBalance: number;
  paymentSchedule: paymentTypes.PaymentSchedule | null;
  defaultPaymentSchedule: paymentTypes.PaymentSchedule | null;
  cardGraphArcs: Arc[];
  colorPalette: string[];
  cymSuffix: string;
  periodsAsDates: boolean;
  budgetAmount: string;
  showPaymentWorthAtPayoff: boolean;
  paymentWorthAtPayoff: string;
  effectiveInterestRateFormatted: string | null;
  formatMoney: (amount: number | bigint) => string;
  formatPeriod: (period: number, asStr?: boolean) => string | number | Date;
}

interface PayoffDelta {
  monthsDiff: number;
  interestSaved: number;
  interestSavedText: string | null;
  timeText: string | null;
}

const computePayoffDelta = (
  isDefault: boolean,
  defaultSchedule: paymentTypes.PaymentSchedule | null,
  currentSchedule: paymentTypes.PaymentSchedule | null,
  formatMoney: (amount: number | bigint) => string,
): PayoffDelta | null => {
  if (isDefault || !defaultSchedule || !currentSchedule) {
    return null;
  }
  const defaultMonths = defaultSchedule.amortizationSchedule?.length || 0;
  const currentMonths = currentSchedule.amortizationSchedule?.length || 0;
  const monthsDiff = defaultMonths - currentMonths;

  const defaultInterest = Number(defaultSchedule.lifetimeInterest) || 0;
  const currentInterest = Number(currentSchedule.lifetimeInterest) || 0;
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
    interestSavedText: interestSaved > 0 ? `${formatMoney(interestSaved)} saved` : null,
    timeText: timeText || null,
  };
};

export const buildDebtonateBudgetCardPresentation = (
  input: DebtonateBudgetCardInput,
): DebtonateBudgetCardPresentation => {
  const {
    budget,
    isDefault,
    hasLoans,
    isMobile,
    activePeriod,
    startingBalance,
    paymentSchedule,
    defaultPaymentSchedule,
    cardGraphArcs,
    colorPalette,
    cymSuffix,
    periodsAsDates,
    budgetAmount,
    showPaymentWorthAtPayoff,
    paymentWorthAtPayoff,
    effectiveInterestRateFormatted,
    formatMoney,
    formatPeriod,
  } = input;

  const periodSnapshot: DebtonatePeriodSnapshot | null = (
    activePeriod !== null && hasLoans && paymentSchedule
      ? getDebtonatePeriodSnapshot(startingBalance, paymentSchedule, activePeriod)
      : null
  );

  if (periodSnapshot) {
    let balanceAheadAtPeriod = 0;
    if (!isDefault && defaultPaymentSchedule && activePeriod !== null) {
      const baseSnap = getDebtonatePeriodSnapshot(
        startingBalance,
        defaultPaymentSchedule,
        activePeriod,
      );
      balanceAheadAtPeriod = Math.max(
        0,
        Math.round((baseSnap.remainingBalance - periodSnapshot.remainingBalance) * 100) / 100,
      );
    }

    let badge: CardBadge | null = null;
    if (periodSnapshot.isPaidOff) {
      badge = { text: 'Debt-Free', badgeClass: 'badge-success' };
    } else if (!isDefault && balanceAheadAtPeriod > 0) {
      badge = { text: `${formatMoney(balanceAheadAtPeriod)} less debt`, badgeClass: 'badge-success' };
    } else if (isDefault) {
      badge = { text: 'Baseline', badgeClass: 'badge-primary badge-outline' };
    }

    const rows: CardMetricRow[] = [
      {
        label: `Remaining${cymSuffix}`,
        value: formatMoney(periodSnapshot.remainingBalance),
      },
      {
        label: `Paid to Date${cymSuffix}`,
        value: formatMoney(periodSnapshot.totalPaid),
      },
      {
        label: `Interest Paid${cymSuffix}`,
        value: formatMoney(periodSnapshot.cumulativeInterest),
      },
    ];
    if (!isDefault && balanceAheadAtPeriod > 0) {
      rows.push({
        label: `Ahead of Min${cymSuffix}`,
        value: `${formatMoney(balanceAheadAtPeriod)} less debt`,
        rowClass: 'bg-success/10',
        labelClass: 'text-success font-semibold',
        valueClass: 'text-success',
      });
    }
    rows.push(
      {
        label: 'Amount',
        value: budgetAmount,
      },
      {
        label: 'Status',
        value: periodSnapshot.isPaidOff ? 'Debt-Free' : `${periodSnapshot.remainingMonths} mo left`,
        ...(periodSnapshot.isPaidOff ? { valueClass: 'text-success font-semibold' } : {}),
      },
    );

    return {
      graphContent: [
        { label: 'Remaining', value: periodSnapshot.remainingBalance, color: colorPalette[0] },
        { label: 'Principal Paid', value: periodSnapshot.cumulativePrincipal, color: colorPalette[1] },
        { label: 'Interest Paid', value: periodSnapshot.cumulativeInterest, color: colorPalette[2] },
      ],
      donutCenterLabel: periodSnapshot.isPaidOff ? 'Debt-Free' : 'Remaining',
      donutCenterValue: formatMoney(periodSnapshot.remainingBalance),
      badge,
      metrics: rows,
    };
  }

  const payoffDelta = computePayoffDelta(
    isDefault,
    defaultPaymentSchedule,
    paymentSchedule,
    formatMoney,
  );

  let badge: CardBadge | null = null;
  if (payoffDelta && (payoffDelta.timeText || payoffDelta.interestSavedText)) {
    badge = {
      text: (payoffDelta.timeText || payoffDelta.interestSavedText)!,
      badgeClass: 'badge-success',
    };
  } else if (isDefault) {
    badge = {
      text: 'Baseline',
      badgeClass: 'badge-primary badge-outline',
    };
  }

  const totalPaid = paymentSchedule
    ? `${formatMoney(paymentSchedule.lifetimeInterest + paymentSchedule.lifetimePrincipal)}`
    : formatMoney(0);
  const budgetPayments = paymentSchedule
    ? formatPeriod(paymentSchedule.amortizationSchedule.length, true)
    : 0;

  const rows: CardMetricRow[] = [
    {
      label: `Total Paid${cymSuffix}`,
      value: totalPaid,
    },
  ];

  if (effectiveInterestRateFormatted !== null) {
    rows.push({
      label: `Effective Interest Rate${cymSuffix}`,
      value: effectiveInterestRateFormatted,
      tooltip: showPaymentWorthAtPayoff
        ? 'Equivalent real (CYM) APR over the baseline payoff term for this budget\'s inflation-adjusted total cost'
        : 'Equivalent APR over the baseline payoff term that would produce the same total interest paid',
    });
  }

  rows.push({
    label: 'Amount',
    value: budgetAmount,
  });

  if (showPaymentWorthAtPayoff) {
    rows.push({
      label: isMobile ? 'Final Pmt (CYM)' : 'Payment Worth at Payoff (CYM)',
      value: paymentWorthAtPayoff,
    });
  }

  if (!isDefault) {
    rows.push({
      label: 'Over Minimum',
      value: `+${formatMoney(budget.relative)}/mo`,
      valueClass: 'text-success font-semibold',
    });
  }

  if (payoffDelta && payoffDelta.interestSavedText) {
    rows.push({
      label: `Interest Saved${cymSuffix}`,
      value: payoffDelta.interestSavedText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  if (payoffDelta && payoffDelta.timeText) {
    rows.push({
      label: 'Time Saved',
      value: payoffDelta.timeText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  rows.push({
    label: periodsAsDates ? 'Debt Free' : 'Payments',
    value: budgetPayments,
  });

  return {
    graphContent: cardGraphArcs,
    donutCenterLabel: '',
    donutCenterValue: '',
    badge,
    metrics: rows,
  };
};
