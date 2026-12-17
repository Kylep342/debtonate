import { withdrawalTypes } from 'moneyfunx';

import { BudgetCardPresentation } from '@/apps/appreciate/functions/careerBudgetCard';
import {
  AppreciateRetirementPeriodSnapshot,
  getAppreciateRetirementPeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';

export interface SafeWithdrawalSummary {
  rate: number;
  formatted: string;
  tier: string;
  label: string;
  badgeClass: string;
}

export interface RetirementBudgetCardInput {
  budget: MonthlyBudget;
  isDefault: boolean;
  hasInstruments: boolean;
  activePeriod: number | null;
  retirementStartPeriod: number;
  retirementStartBalance: number;
  withdrawalSummary: withdrawalTypes.WithdrawalSchedule | null;
  nominalWithdrawalSummary?: withdrawalTypes.WithdrawalSchedule;
  desiredNetIncome: number;
  colorPalette: string[];
  cymSuffix: string;
  periodsAsDates: boolean;
  budgetAmount: string;
  effectiveGrowthRateFormatted: string | null;
  safeWithdrawalResult: SafeWithdrawalSummary;
  formatMoney: (amount: number | bigint) => string;
  formatPercent: (amount: number | bigint) => string;
  formatPeriod: (period: number, asStr?: boolean) => string | number | Date;
}

export const buildRetirementBudgetCardPresentation = (
  input: RetirementBudgetCardInput,
): BudgetCardPresentation => {
  const {
    budget,
    isDefault,
    hasInstruments,
    activePeriod,
    retirementStartPeriod,
    retirementStartBalance,
    withdrawalSummary,
    nominalWithdrawalSummary,
    desiredNetIncome,
    colorPalette,
    cymSuffix,
    periodsAsDates,
    budgetAmount,
    effectiveGrowthRateFormatted,
    safeWithdrawalResult,
    formatMoney,
    formatPercent,
    formatPeriod,
  } = input;

  const periodSnapshot: AppreciateRetirementPeriodSnapshot | null = (
    activePeriod !== null && hasInstruments
      ? getAppreciateRetirementPeriodSnapshot(
          retirementStartPeriod,
          retirementStartBalance,
          withdrawalSummary,
          activePeriod,
        )
      : null
  );

  if (periodSnapshot) {
    const badge: CardBadge = periodSnapshot.isDepleted
      ? { text: 'Depleted', badgeClass: 'badge-warning' }
      : {
          text: `${formatPercent(periodSnapshot.remainingPct)} left`,
          badgeClass: 'badge-primary badge-outline',
        };

    return {
      graphContent: [
        { label: 'Remaining', value: periodSnapshot.balance, color: colorPalette[1] },
        { label: 'Growth', value: periodSnapshot.cumulativeGrowth, color: colorPalette[0] },
        { label: 'Withdrawn', value: periodSnapshot.cumulativeWithdrawals, color: colorPalette[2] },
      ],
      donutCenterLabel: periodSnapshot.isDepleted ? 'Depleted' : 'Balance',
      donutCenterValue: formatMoney(periodSnapshot.balance),
      badge,
      metrics: [
        { label: `Balance${cymSuffix}`, value: formatMoney(periodSnapshot.balance) },
        { label: `Withdrawn${cymSuffix}`, value: formatMoney(periodSnapshot.cumulativeWithdrawals) },
        {
          label: `Retirement Growth${cymSuffix}`,
          value: formatMoney(periodSnapshot.cumulativeGrowth),
          ...(periodSnapshot.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
        },
        {
          label: `Monthly Net${cymSuffix}`,
          value: `${formatMoney(periodSnapshot.isDepleted ? 0 : periodSnapshot.monthlyNet)}/mo`,
        },
        { label: 'Amount', value: budgetAmount },
      ],
    };
  }

  const netWorth = withdrawalSummary && withdrawalSummary.amortizationSchedule.length > 0
    ? Number(withdrawalSummary.amortizationSchedule[withdrawalSummary.amortizationSchedule.length - 1].currentBalance)
    : 0;

  const summaryForPerpetualCheck = nominalWithdrawalSummary?.amortizationSchedule?.length
    ? nominalWithdrawalSummary
    : withdrawalSummary;
  const gainsMoreThanSpends = Boolean(
    summaryForPerpetualCheck
    && Number(summaryForPerpetualCheck.lifetimeGrowth) >= Number(summaryForPerpetualCheck.lifetimeWithdrawal),
  );

  const periodLabel = gainsMoreThanSpends || periodsAsDates ? 'Deplete on' : 'Withdrawals';

  let periodCount: string | number | Date = 0;
  if (withdrawalSummary) {
    if (gainsMoreThanSpends) {
      periodCount = 'never';
    } else {
      const schedule = withdrawalSummary.amortizationSchedule;
      const depletionIndex = schedule.findIndex((r) => Number(r.currentBalance) <= 0.01);
      if (depletionIndex !== -1) {
        periodCount = periodsAsDates
          ? formatPeriod(schedule[depletionIndex].period, true)
          : depletionIndex + 1;
      } else if (periodsAsDates && schedule.length > 0) {
        periodCount = formatPeriod(schedule[schedule.length - 1].period, true);
      } else {
        periodCount = schedule.length;
      }
    }
  }

  const badge: CardBadge | null = (
    !safeWithdrawalResult
    || safeWithdrawalResult.tier === 'na'
    || !safeWithdrawalResult.label
    || safeWithdrawalResult.label === 'N/A'
  )
    ? null
    : {
        text: `${safeWithdrawalResult.label} (${safeWithdrawalResult.formatted})`,
        badgeClass: safeWithdrawalResult.badgeClass || 'badge-primary',
      };

  const rows: CardMetricRow[] = [
    { label: `Ending Balance${cymSuffix}`, value: formatMoney(netWorth) },
  ];

  if (effectiveGrowthRateFormatted !== null) {
    rows.push({
      label: `Effective Growth Rate${cymSuffix}`,
      value: effectiveGrowthRateFormatted,
      tooltip: `Realized annualized money-weighted return (IRR) across retirement drawdowns and growth${cymSuffix ? ' in real (CYM) dollars' : ''}`,
    });
  }

  rows.push({ label: 'Amount', value: budgetAmount });

  if (!isDefault) {
    if (budget.relative > desiredNetIncome) {
      rows.push({
        label: 'vs Target',
        value: `+${formatMoney(budget.relative - desiredNetIncome)}/mo`,
        valueClass: 'text-success font-semibold',
      });
    } else if (budget.relative < desiredNetIncome) {
      rows.push({
        label: 'vs Target',
        value: `-${formatMoney(desiredNetIncome - budget.relative)}/mo`,
        valueClass: 'text-warning font-semibold',
      });
    } else {
      rows.push({
        label: 'vs Target',
        value: `${formatMoney(0)}/mo`,
        valueClass: 'text-primary font-semibold',
      });
    }
  }

  rows.push({ label: periodLabel, value: periodCount });

  if (hasInstruments) {
    rows.push({
      label: 'Withdrawal Rate',
      value: safeWithdrawalResult.formatted,
      tooltip: 'Safe Withdrawal Rate (SWR)',
      badge: safeWithdrawalResult.tier !== 'na'
        ? {
            text: safeWithdrawalResult.label,
            badgeClass: safeWithdrawalResult.badgeClass,
          }
        : null,
    });
  }

  const graphContent = withdrawalSummary
    ? [
        { label: 'Growth', value: Number(withdrawalSummary.lifetimeGrowth), color: colorPalette[0] },
        { label: 'Withdrawals', value: Number(withdrawalSummary.lifetimeWithdrawal), color: colorPalette[2] },
      ]
    : [];

  return {
    graphContent,
    donutCenterLabel: '',
    donutCenterValue: '',
    badge,
    metrics: rows,
  };
};
