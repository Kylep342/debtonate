import { paymentTypes } from 'moneyfunx';

import { UIDebtLoan } from '@/apps/debtonate/types/core';
import {
  DebtonatePeriodSnapshot,
  getDebtonatePeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { Arc } from '@/apps/shared/types/graph';

export interface RefinancingScenarioCardPresentation {
  graphContent: Arc[];
  donutCenterLabel: string;
  donutCenterValue: string;
  badge: CardBadge | null;
  metrics: CardMetricRow[];
}

export interface RefinancingScenarioCardInput {
  scenario: UIDebtLoan;
  isCoreLoan: boolean;
  hasLoans: boolean;
  isMobile: boolean;
  activePeriod: number | null;
  paymentSchedule: paymentTypes.PaymentSchedule | null;
  corePaymentSchedule: paymentTypes.PaymentSchedule | null;
  cardGraphArcs: Arc[];
  effectiveMonthlyPayment: number;
  usesHighestPaymentOverride: boolean;
  colorPalette: string[];
  cymSuffix: string;
  periodsAsDates: boolean;
  showPaymentWorthAtPayoff: boolean;
  paymentWorthAtPayoff: string;
  formatMoney: (amount: number | bigint) => string;
  formatPercent: (val: number) => string;
  formatPeriod: (period: number, asStr?: boolean) => string | number | Date;
}

const formatMonthsDelta = (months: number): string => {
  const abs = Math.abs(months);
  const years = Math.floor(abs / 12);
  const remMonths = abs % 12;
  const duration = years > 0 && remMonths > 0
    ? `${years}y ${remMonths}m`
    : (years > 0 ? `${years}y` : `${remMonths}m`);
  return months > 0 ? `${duration} sooner` : `${duration} longer`;
};

export const buildRefinancingScenarioCardPresentation = (
  input: RefinancingScenarioCardInput,
): RefinancingScenarioCardPresentation => {
  const {
    scenario,
    isCoreLoan,
    hasLoans,
    isMobile,
    activePeriod,
    paymentSchedule,
    corePaymentSchedule,
    cardGraphArcs,
    effectiveMonthlyPayment,
    usesHighestPaymentOverride,
    colorPalette,
    cymSuffix,
    periodsAsDates,
    showPaymentWorthAtPayoff,
    paymentWorthAtPayoff,
    formatMoney,
    formatPercent,
    formatPeriod,
  } = input;

  const startingBalance = Number(scenario.currentBalance || 0);
  const fees = Number(scenario.fees || 0);
  const paymentAmount = `${formatMoney(effectiveMonthlyPayment)}/mo`;

  const periodSnapshot: DebtonatePeriodSnapshot | null = (
    activePeriod !== null && hasLoans && paymentSchedule
      ? getDebtonatePeriodSnapshot(startingBalance, paymentSchedule, activePeriod)
      : null
  );

  if (periodSnapshot) {
    let interestSavedAtPeriod = 0;
    if (!isCoreLoan && corePaymentSchedule && activePeriod !== null) {
      const coreSnap = getDebtonatePeriodSnapshot(
        startingBalance,
        corePaymentSchedule,
        activePeriod,
      );
      interestSavedAtPeriod = Math.round(
        (coreSnap.cumulativeInterest - periodSnapshot.cumulativeInterest) * 100,
      ) / 100;
    }

    let badge: CardBadge | null = null;
    if (periodSnapshot.isPaidOff) {
      badge = { text: 'Paid Off', badgeClass: 'badge-success' };
    } else if (!isCoreLoan && interestSavedAtPeriod > 0) {
      badge = { text: `${formatMoney(interestSavedAtPeriod)} saved`, badgeClass: 'badge-success' };
    } else if (!isCoreLoan && interestSavedAtPeriod < 0) {
      badge = { text: `+${formatMoney(Math.abs(interestSavedAtPeriod))} interest`, badgeClass: 'badge-warning badge-outline' };
    } else if (isCoreLoan) {
      badge = { text: 'Baseline', badgeClass: 'badge-primary badge-outline' };
    }

    const paidToDateWithFees = Math.round((periodSnapshot.totalPaid + fees) * 100) / 100;
    const rows: CardMetricRow[] = [
      {
        label: `Paid to Date${cymSuffix}`,
        value: formatMoney(paidToDateWithFees),
      },
    ];
    if (!isCoreLoan && corePaymentSchedule && interestSavedAtPeriod !== 0) {
      const isSavings = interestSavedAtPeriod > 0;
      rows.push({
        label: isSavings ? `Interest Saved${cymSuffix}` : `Extra Interest${cymSuffix}`,
        value: isSavings
          ? `${formatMoney(interestSavedAtPeriod)} saved`
          : `+${formatMoney(Math.abs(interestSavedAtPeriod))}`,
        rowClass: isSavings ? 'bg-success/10' : 'bg-warning/10',
        labelClass: isSavings ? 'text-success font-semibold' : 'text-warning font-semibold',
        valueClass: isSavings ? 'text-success' : 'text-warning',
      });
    }
    rows.push(
      {
        label: isMobile ? 'Payment' : 'Monthly Payment',
        value: paymentAmount,
      },
      {
        label: 'Status',
        value: periodSnapshot.isPaidOff ? 'Paid Off' : `${periodSnapshot.remainingMonths} mo left`,
        ...(periodSnapshot.isPaidOff ? { valueClass: 'text-success font-semibold' } : {}),
      },
    );

    return {
      graphContent: [
        { label: 'Remaining', value: periodSnapshot.remainingBalance, color: colorPalette[0] },
        { label: 'Principal Paid', value: periodSnapshot.cumulativePrincipal, color: colorPalette[1] },
        { label: 'Interest Paid', value: periodSnapshot.cumulativeInterest, color: colorPalette[2] },
        ...(fees > 0 ? [{ label: 'Fees', value: fees, color: colorPalette[3] || colorPalette[2] }] : []),
      ],
      donutCenterLabel: periodSnapshot.isPaidOff ? 'Paid Off' : 'Remaining',
      donutCenterValue: formatMoney(periodSnapshot.remainingBalance),
      badge,
      metrics: rows,
    };
  }

  const lifetimeInterest = Number(paymentSchedule?.lifetimeInterest || 0);
  const lifetimePrincipal = Number(paymentSchedule?.lifetimePrincipal || 0);
  const totalCost = lifetimePrincipal + lifetimeInterest + fees;
  const payoffMonths = paymentSchedule?.amortizationSchedule?.length || 0;

  const coreInterest = Number(corePaymentSchedule?.lifetimeInterest || 0);
  const coreMonths = corePaymentSchedule?.amortizationSchedule?.length || 0;
  const interestSaved = !isCoreLoan && corePaymentSchedule
    ? Math.round((coreInterest - lifetimeInterest) * 100) / 100
    : 0;
  const monthsDiff = !isCoreLoan && corePaymentSchedule
    ? coreMonths - payoffMonths
    : 0;

  let badge: CardBadge | null = null;
  if (isCoreLoan) {
    badge = { text: 'Baseline', badgeClass: 'badge-primary badge-outline' };
  } else if (monthsDiff > 0) {
    badge = { text: formatMonthsDelta(monthsDiff), badgeClass: 'badge-success' };
  } else if (interestSaved > 0) {
    badge = { text: `${formatMoney(interestSaved)} saved`, badgeClass: 'badge-success' };
  } else if (interestSaved < 0) {
    badge = { text: `+${formatMoney(Math.abs(interestSaved))} interest`, badgeClass: 'badge-warning badge-outline' };
  }

  const rows: CardMetricRow[] = [
    {
      label: `Total Cost${cymSuffix}`,
      value: formatMoney(totalCost),
    },
    {
      label: 'Interest Rate',
      value: formatPercent(Number(scenario.annualRate) * 100),
    },
    {
      label: isMobile ? 'Payment' : 'Monthly Payment',
      value: paymentAmount,
      ...(usesHighestPaymentOverride
        ? {
            tooltip: 'Matched to the core loan payment because Use Highest Payment is enabled',
          }
        : {}),
    },
  ];

  if (showPaymentWorthAtPayoff) {
    rows.push({
      label: isMobile ? 'Final Pmt (CYM)' : 'Payment Worth at Payoff (CYM)',
      value: paymentWorthAtPayoff,
    });
  }

  if (fees > 0) {
    rows.push({
      label: 'Fees',
      value: formatMoney(fees),
    });
  }

  if (!isCoreLoan && corePaymentSchedule && interestSaved !== 0) {
    const isSavings = interestSaved > 0;
    rows.push({
      label: isSavings ? `Interest Saved${cymSuffix}` : `Extra Interest${cymSuffix}`,
      value: isSavings ? `${formatMoney(interestSaved)} saved` : `+${formatMoney(Math.abs(interestSaved))}`,
      rowClass: isSavings ? 'bg-success/10' : 'bg-warning/10',
      labelClass: isSavings ? 'text-success font-semibold' : 'text-warning font-semibold',
      valueClass: isSavings ? 'text-success' : 'text-warning',
    });
  }

  if (!isCoreLoan && corePaymentSchedule && monthsDiff !== 0) {
    const isFaster = monthsDiff > 0;
    rows.push({
      label: isFaster ? 'Time Saved' : 'Payoff Change',
      value: formatMonthsDelta(monthsDiff),
      rowClass: isFaster ? 'bg-success/10' : '',
      labelClass: isFaster ? 'text-success font-semibold' : '',
      valueClass: isFaster ? 'text-success' : 'text-warning',
    });
  }

  rows.push({
    label: periodsAsDates ? 'Debt Free' : 'Payments',
    value: payoffMonths > 0 ? formatPeriod(payoffMonths, true) : 0,
  });

  const graphContent: Arc[] = cardGraphArcs.length > 0
    ? cardGraphArcs
    : [
        { label: 'Lifetime Interest', value: lifetimeInterest, color: colorPalette[0] },
        { label: 'Principal', value: lifetimePrincipal, color: colorPalette[1] },
        ...(fees > 0 ? [{ label: 'Fees', value: fees, color: colorPalette[2] }] : []),
      ];

  return {
    graphContent,
    donutCenterLabel: '',
    donutCenterValue: '',
    badge,
    metrics: rows,
  };
};
