import { contributionTypes } from 'moneyfunx';

import {
  AppreciateCareerPeriodSnapshot,
  getAppreciateCareerPeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';
import { Arc } from '@/apps/shared/types/graph';

export interface BudgetCardPresentation {
  graphContent: Arc[];
  donutCenterLabel: string;
  donutCenterValue: string;
  badge: CardBadge | null;
  metrics: CardMetricRow[];
}

export interface CareerBudgetCardInput {
  budget: MonthlyBudget;
  isDefault: boolean;
  hasInstruments: boolean;
  activePeriod: number | null;
  startingBalance: number;
  contributionSummary: contributionTypes.ContributionSchedule | null;
  defaultContributionSummary: contributionTypes.ContributionSchedule | null;
  cardGraphArcs: Arc[];
  colorPalette: string[];
  cymSuffix: string;
  periodsAsDates: boolean;
  budgetAmount: string;
  effectiveGrowthRateFormatted: string | null;
  crossoverFormatted: string;
  steadyStateWithdrawalFormatted: string;
  formatMoney: (amount: number | bigint) => string;
  formatPeriod: (period: number, asStr?: boolean) => string | number | Date;
}

const computeAppreciationDelta = (
  isDefault: boolean,
  defaultSummary: contributionTypes.ContributionSchedule | null,
  currentSummary: contributionTypes.ContributionSchedule | null,
  formatMoney: (amount: number | bigint) => string,
): { extraTotal: number; extraTotalText: string } | null => {
  if (isDefault || !defaultSummary || !currentSummary) return null;
  const defaultSched = defaultSummary.amortizationSchedule;
  const currentSched = currentSummary.amortizationSchedule;
  const defaultTotal = defaultSched.length > 0
    ? Number(defaultSched[defaultSched.length - 1].currentBalance)
    : Number(defaultSummary.lifetimeContribution + defaultSummary.lifetimeGrowth);
  const currentTotal = currentSched.length > 0
    ? Number(currentSched[currentSched.length - 1].currentBalance)
    : Number(currentSummary.lifetimeContribution + currentSummary.lifetimeGrowth);
  const extraTotal = currentTotal - defaultTotal;

  if (!extraTotal || extraTotal <= 0 || Number.isNaN(extraTotal)) return null;
  return {
    extraTotal,
    extraTotalText: `+${formatMoney(extraTotal)}`,
  };
};

export const buildCareerBudgetCardPresentation = (
  input: CareerBudgetCardInput,
): BudgetCardPresentation => {
  const {
    budget,
    isDefault,
    hasInstruments,
    activePeriod,
    startingBalance,
    contributionSummary,
    defaultContributionSummary,
    cardGraphArcs,
    colorPalette,
    cymSuffix,
    periodsAsDates,
    budgetAmount,
    effectiveGrowthRateFormatted,
    crossoverFormatted,
    steadyStateWithdrawalFormatted,
    formatMoney,
    formatPeriod,
  } = input;

  const periodSnapshot: AppreciateCareerPeriodSnapshot | null = (
    activePeriod !== null && hasInstruments
      ? getAppreciateCareerPeriodSnapshot(startingBalance, contributionSummary, activePeriod)
      : null
  );

  if (periodSnapshot) {
    let extraNetWorthAtPeriod = 0;
    if (!isDefault && defaultContributionSummary && activePeriod !== null) {
      const baseSnap = getAppreciateCareerPeriodSnapshot(
        startingBalance,
        defaultContributionSummary,
        activePeriod,
      );
      extraNetWorthAtPeriod = Math.max(
        0,
        Math.round((periodSnapshot.balance - baseSnap.balance) * 100) / 100,
      );
    }

    const badge: CardBadge | null = !isDefault && extraNetWorthAtPeriod > 0
      ? { text: `+${formatMoney(extraNetWorthAtPeriod)}`, badgeClass: 'badge-success' }
      : (isDefault ? { text: 'Baseline', badgeClass: 'badge-primary badge-outline' } : null);

    const rows: CardMetricRow[] = [
      { label: `Balance${cymSuffix}`, value: formatMoney(periodSnapshot.balance) },
      { label: `Contributions${cymSuffix}`, value: formatMoney(periodSnapshot.cumulativeContributions) },
      {
        label: `Compound Growth${cymSuffix}`,
        value: formatMoney(periodSnapshot.cumulativeGrowth),
        ...(periodSnapshot.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
      },
    ];
    if (!isDefault && extraNetWorthAtPeriod > 0) {
      rows.push({
        label: `Ahead of Base${cymSuffix}`,
        value: `+${formatMoney(extraNetWorthAtPeriod)}`,
        rowClass: 'bg-success/10',
        labelClass: 'text-success font-semibold',
        valueClass: 'text-success',
      });
    }
    rows.push(
      { label: `Passive (4% SWR)${cymSuffix}`, value: `${formatMoney(periodSnapshot.monthlyPassive)}/mo` },
      { label: 'Amount', value: budgetAmount },
    );

    return {
      graphContent: [
        { label: 'Starting', value: startingBalance, color: colorPalette[1] },
        { label: 'Contributions', value: periodSnapshot.cumulativeContributions, color: colorPalette[2] },
        { label: 'Growth', value: periodSnapshot.cumulativeGrowth, color: colorPalette[0] },
      ],
      donutCenterLabel: 'Balance',
      donutCenterValue: formatMoney(periodSnapshot.balance),
      badge,
      metrics: rows,
    };
  }

  const netWorth = contributionSummary
    ? (
        contributionSummary.amortizationSchedule.length > 0
          ? Number(contributionSummary.amortizationSchedule[contributionSummary.amortizationSchedule.length - 1].currentBalance)
          : startingBalance
      )
    : 0;

  const appreciationDelta = computeAppreciationDelta(
    isDefault,
    defaultContributionSummary,
    contributionSummary,
    formatMoney,
  );

  const badge: CardBadge | null = appreciationDelta
    ? { text: appreciationDelta.extraTotalText, badgeClass: 'badge-success' }
    : null;

  const rows: CardMetricRow[] = [
    { label: `Retirement Balance${cymSuffix}`, value: formatMoney(netWorth) },
  ];

  if (effectiveGrowthRateFormatted !== null) {
    rows.push({
      label: `Effective Growth Rate${cymSuffix}`,
      value: effectiveGrowthRateFormatted,
      tooltip: `Realized annualized money-weighted return (IRR) across contributions and growth${cymSuffix ? ' in real (CYM) dollars' : ''}`,
    });
  }

  rows.push({ label: 'Amount', value: budgetAmount });

  if (!isDefault && appreciationDelta) {
    rows.push({
      label: `Extra Net Worth${cymSuffix}`,
      value: appreciationDelta.extraTotalText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  if (!isDefault) {
    rows.push({
      label: 'Extra',
      value: `+${formatMoney(budget.relative)}/mo`,
      valueClass: 'text-success font-semibold',
    });
  }

  rows.push({
    label: periodsAsDates ? 'Retire on' : 'Contributions',
    value: contributionSummary
      ? formatPeriod(contributionSummary.amortizationSchedule.length, true)
      : 0,
  });

  if (hasInstruments) {
    const steadyStateLabel = `Steady-State Withdrawal${cymSuffix}`;
    rows.push(
      {
        label: 'Crossover Point',
        value: crossoverFormatted,
        tooltip: 'Crossover Point (Growth >= Contribution)',
      },
      {
        label: steadyStateLabel,
        value: steadyStateWithdrawalFormatted,
        tooltip: steadyStateLabel,
      },
    );
  }

  return {
    graphContent: cardGraphArcs,
    donutCenterLabel: '',
    donutCenterValue: '',
    badge,
    metrics: rows,
  };
};
