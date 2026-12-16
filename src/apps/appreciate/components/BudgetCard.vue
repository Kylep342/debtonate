<script setup lang="ts">
import { contributionTypes, withdrawalTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import {
  getAppreciateCareerPeriodSnapshot,
  getAppreciateRetirementPeriodSnapshot,
  AppreciateCareerPeriodSnapshot,
  AppreciateRetirementPeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { Button, CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';
import { Arc } from '@/apps/shared/types/graph';

const props = defineProps<{
  budget: MonthlyBudget;
  viewedInstrumentId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();

const isCareerPhase: ComputedRef<boolean> = computed(() => state.viewPhase === constants.PHASE_CAREER);
const isDefault: ComputedRef<boolean> = computed(() => props.budget.id === constants.DEFAULT);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null
);

const viewedContributionSummary: ComputedRef<contributionTypes.ContributionSchedule | null> = computed(() => {
  if (!isCareerPhase.value) return null;
  return state.getContributionSchedule(props.viewedInstrumentId, props.budget.id);
});

const viewedWithdrawalSummary: ComputedRef<withdrawalTypes.WithdrawalSchedule | null> = computed(() => {
  if (isCareerPhase.value) return null;
  return state.getWithdrawalSchedule(props.viewedInstrumentId, props.budget.id);
});

const netWorth: ComputedRef<number> = computed(() => {
  if (isCareerPhase.value && viewedContributionSummary.value) {
    const schedule = viewedContributionSummary.value.amortizationSchedule;
    return schedule.length > 0
      ? Number(schedule.slice(-1)[0].currentBalance)
      : (state.getInstrument(props.viewedInstrumentId)?.currentBalance || (props.viewedInstrumentId === constants.TOTALS ? state.totalCurrentBalance : 0));
  } else if (viewedWithdrawalSummary.value) {
    const schedule = viewedWithdrawalSummary.value.amortizationSchedule;
    return schedule.length > 0 ? Number(schedule.slice(-1)[0].currentBalance) : 0;
  }
  return 0;
});

const cymSuffix: ComputedRef<string> = computed(() =>
  globalOptions.cymSuffix !== undefined
    ? globalOptions.cymSuffix
    : (globalOptions.deflateAllMoney || state.deflateAllMoney ? ' (CYM)' : '')
);

const netWorthLabel: ComputedRef<string> = computed(() => isCareerPhase.value
  ? `Retirement Balance${cymSuffix.value}`
  : `Ending Balance${cymSuffix.value}`
);

const budgetAmount: ComputedRef<string> = computed(() =>
  `${globalOptions.Money(props.budget.absolute)}/month`
);

const gainsMoreThanSpends: ComputedRef<boolean> = computed(() => {
  if (isCareerPhase.value || !viewedWithdrawalSummary.value) return false;
  const nominalSummary = typeof state.getNominalWithdrawalSchedule === 'function'
    ? state.getNominalWithdrawalSchedule(props.viewedInstrumentId, props.budget.id)
    : undefined;
  const summary = nominalSummary?.amortizationSchedule?.length
    ? nominalSummary
    : viewedWithdrawalSummary.value;
  return Number(summary.lifetimeGrowth) >= Number(summary.lifetimeWithdrawal);
});

const periodLabel: ComputedRef<string> = computed(() => {
  if (isCareerPhase.value) {
    return globalOptions.periodsAsDates ? 'Retire on' : 'Contributions';
  } else {
    if (gainsMoreThanSpends.value) {
      return 'Deplete on';
    }
    return globalOptions.periodsAsDates ? 'Deplete on' : 'Withdrawals';
  }
});

const budgetPeriodCount: ComputedRef<string | number | Date> = computed(() => {
  if (isCareerPhase.value && viewedContributionSummary.value) {
    return globalOptions.Period(viewedContributionSummary.value.amortizationSchedule.length, true);
  } else if (viewedWithdrawalSummary.value) {
    if (gainsMoreThanSpends.value) {
      return 'never';
    }
    const schedule = viewedWithdrawalSummary.value.amortizationSchedule;
    const depletionIndex = schedule.findIndex(r => Number(r.currentBalance) <= 0.01);
    if (depletionIndex !== -1) {
      const depletionRecord = schedule[depletionIndex];
      return globalOptions.periodsAsDates
        ? globalOptions.Period(depletionRecord.period, true)
        : depletionIndex + 1;
    }
    if (globalOptions.periodsAsDates && schedule.length > 0) {
      return globalOptions.Period(schedule[schedule.length - 1].period, true);
    }
    return schedule.length;
  }
  return 0;
});

const steadyStateWithdrawal: ComputedRef<number> = computed(() => {
  if (!isCareerPhase.value) return 0;
  return state.getSteadyStateMonthlyWithdrawal(props.viewedInstrumentId, props.budget.id);
});

const steadyStateWithdrawalFormatted: ComputedRef<string> = computed(() =>
  `${globalOptions.Money(steadyStateWithdrawal.value)}/mo`
);

const steadyStateLabel: ComputedRef<string> = computed(() =>
  `Steady-State Withdrawal${cymSuffix.value}`
);

const effectiveGrowthRate: ComputedRef<number | null> = computed(() => {
  void isCareerPhase.value;
  void cymSuffix.value;
  return state.instruments.length && typeof state.getEffectiveGrowthRate === 'function'
    ? state.getEffectiveGrowthRate(props.viewedInstrumentId, props.budget.id)
    : null;
});

const effectiveGrowthRateFormatted: ComputedRef<string | null> = computed(() => {
  if (typeof effectiveGrowthRate.value !== 'number' || Number.isNaN(effectiveGrowthRate.value)) {
    return null;
  }
  const formatted = globalOptions.Percent(effectiveGrowthRate.value * 100);
  return formatted !== undefined ? formatted : `${(effectiveGrowthRate.value * 100).toFixed(2)}%`;
});

const crossoverPoint = computed(() => {
  if (!isCareerPhase.value) return null;
  return state.getCrossoverPoint?.(props.viewedInstrumentId, props.budget.id) || null;
});

const crossoverFormatted = computed(() => {
  return crossoverPoint.value?.formatted || '-';
});

const safeWithdrawalResult = computed(() => {
  if (isCareerPhase.value) {
    return { rate: 0, formatted: '-', tier: 'na' as const, label: '', badgeClass: '' };
  }
  return state.getSafeWithdrawalRate?.(props.viewedInstrumentId, props.budget.id) || {
    rate: 0,
    formatted: '-',
    tier: 'na' as const,
    label: '',
    badgeClass: '',
  };
});

const budgetNetWorth: ComputedRef<string> = computed(() => `${globalOptions.Money(netWorth.value)}`);

const budgetName: ComputedRef<string> = computed(() => isCareerPhase.value
  ? state.getBudgetName(props.budget.id)
  : state.getWithdrawalBudgetName(props.budget.id)
);

const header: ComputedRef<string> = computed(() => state.budgetCardGraphConfig.header(props.viewedInstrumentId));

const startingInstrumentBalance: ComputedRef<number> = computed(() => {
  if (props.viewedInstrumentId === constants.TOTALS) {
    return Number(state.totalCurrentBalance || 0);
  }
  const inst = typeof state.getInstrument === 'function' ? state.getInstrument(props.viewedInstrumentId) : undefined;
  return Number(inst?.currentBalance || 0);
});

const periodCareerSnapshot: ComputedRef<AppreciateCareerPeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || !isCareerPhase.value || !state.instruments.length) return null;
  return getAppreciateCareerPeriodSnapshot(
    startingInstrumentBalance.value,
    viewedContributionSummary.value,
    activePeriod.value
  );
});

const extraNetWorthAtPeriod: ComputedRef<number> = computed(() => {
  if (isDefault.value || !periodCareerSnapshot.value || !defaultContributionSummary.value || activePeriod.value === null) {
    return 0;
  }
  const baseSnap = getAppreciateCareerPeriodSnapshot(
    startingInstrumentBalance.value,
    defaultContributionSummary.value,
    activePeriod.value
  );
  return Math.max(0, Math.round((periodCareerSnapshot.value.balance - baseSnap.balance) * 100) / 100);
});

const periodRetirementSnapshot: ComputedRef<AppreciateRetirementPeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || isCareerPhase.value || !state.instruments.length) return null;
  const careerSchedule = typeof state.getContributionSchedule === 'function'
    ? state.getContributionSchedule(props.viewedInstrumentId, state.selectedCareerBudgetId || constants.DEFAULT)
    : undefined;
  const startPeriod = careerSchedule?.amortizationSchedule?.length || 0;
  const startBal = startPeriod > 0
    ? Number(careerSchedule!.amortizationSchedule[startPeriod - 1].currentBalance || 0)
    : startingInstrumentBalance.value;
  return getAppreciateRetirementPeriodSnapshot(
    startPeriod,
    startBal,
    viewedWithdrawalSummary.value,
    activePeriod.value
  );
});

const graphContent: ComputedRef<Arc[]> = computed(() => {
  if (periodCareerSnapshot.value) {
    const snap = periodCareerSnapshot.value;
    const palette = globalOptions.colorPalette || [];
    return [
      { label: 'Starting', value: startingInstrumentBalance.value, color: palette[1] },
      { label: 'Contributions', value: snap.cumulativeContributions, color: palette[2] },
      { label: 'Growth', value: snap.cumulativeGrowth, color: palette[0] },
    ];
  }
  if (periodRetirementSnapshot.value) {
    const snap = periodRetirementSnapshot.value;
    const palette = globalOptions.colorPalette || [];
    return [
      { label: 'Remaining', value: snap.balance, color: palette[1] },
      { label: 'Growth', value: snap.cumulativeGrowth, color: palette[0] },
      { label: 'Withdrawn', value: snap.cumulativeWithdrawals, color: palette[2] },
    ];
  }
  if (isCareerPhase.value) {
    return state.cardGraphs[props.viewedInstrumentId]?.[props.budget.id] || [];
  } else {
    const summary = viewedWithdrawalSummary.value;
    if (!summary) return [];
    return [
      { label: 'Growth', value: Number(summary.lifetimeGrowth), color: globalOptions.colorPalette[0] },
      { label: 'Withdrawals', value: Number(summary.lifetimeWithdrawal), color: globalOptions.colorPalette[2] },
    ];
  }
});

const donutCenterLabel: ComputedRef<string> = computed(() => {
  if (periodCareerSnapshot.value) return 'Balance';
  if (periodRetirementSnapshot.value) {
    return periodRetirementSnapshot.value.isDepleted ? 'Depleted' : 'Balance';
  }
  return '';
});

const donutCenterValue: ComputedRef<string> = computed(() => {
  if (periodCareerSnapshot.value) return globalOptions.Money(periodCareerSnapshot.value.balance);
  if (periodRetirementSnapshot.value) return globalOptions.Money(periodRetirementSnapshot.value.balance);
  return '';
});

const alertButtonIsDisabled = (): void => alert('Create an instrument to use this action');

const defaultContributionSummary = computed(() => {
  if (!isCareerPhase.value || isDefault.value) return null;
  try {
    return state.getContributionSchedule(props.viewedInstrumentId, constants.DEFAULT);
  } catch {
    return null;
  }
});

const appreciationDelta = computed(() => {
  if (!isCareerPhase.value || isDefault.value || !defaultContributionSummary.value || !viewedContributionSummary.value) {
    return null;
  }
  const defaultSched = defaultContributionSummary.value.amortizationSchedule;
  const currentSched = viewedContributionSummary.value.amortizationSchedule;
  const defaultTotal = defaultSched.length > 0
    ? Number(defaultSched.slice(-1)[0].currentBalance)
    : Number(defaultContributionSummary.value.lifetimeContribution + defaultContributionSummary.value.lifetimeGrowth);
  const currentTotal = currentSched.length > 0
    ? Number(currentSched.slice(-1)[0].currentBalance)
    : Number(viewedContributionSummary.value.lifetimeContribution + viewedContributionSummary.value.lifetimeGrowth);
  const extraTotal = currentTotal - defaultTotal;

  if (!extraTotal || extraTotal <= 0 || Number.isNaN(extraTotal)) return null;
  return {
    extraTotal,
    extraTotalText: `+${globalOptions.Money(extraTotal)}`,
  };
});

const cardHeaderBadge = computed<CardBadge | null>(() => {
  if (periodCareerSnapshot.value) {
    if (!isDefault.value && extraNetWorthAtPeriod.value > 0) {
      return { text: `+${globalOptions.Money(extraNetWorthAtPeriod.value)}`, badgeClass: 'badge-success' };
    }
    return isDefault.value ? { text: 'Baseline', badgeClass: 'badge-primary badge-outline' } : null;
  }
  if (periodRetirementSnapshot.value) {
    if (periodRetirementSnapshot.value.isDepleted) {
      return { text: 'Depleted', badgeClass: 'badge-warning' };
    }
    return {
      text: `${globalOptions.Percent(periodRetirementSnapshot.value.remainingPct)} left`,
      badgeClass: 'badge-primary badge-outline',
    };
  }
  if (isCareerPhase.value) {
    if (!appreciationDelta.value) return null;
    return {
      text: appreciationDelta.value.extraTotalText,
      badgeClass: 'badge-success',
    };
  } else {
    if (
      !safeWithdrawalResult.value ||
      safeWithdrawalResult.value.tier === 'na' ||
      !safeWithdrawalResult.value.label ||
      safeWithdrawalResult.value.label === 'N/A'
    ) {
      return null;
    }
    return {
      text: `${safeWithdrawalResult.value.label} (${safeWithdrawalResult.value.formatted})`,
      badgeClass: safeWithdrawalResult.value.badgeClass || 'badge-primary',
    };
  }
});

const subtitle: ComputedRef<string> = computed(() =>
  isDefault.value ? `Baseline · ${budgetAmount.value}` : budgetAmount.value
);

const metrics: ComputedRef<CardMetricRow[]> = computed(() => {
  if (periodCareerSnapshot.value) {
    const snap = periodCareerSnapshot.value;
    const rows: CardMetricRow[] = [
      {
        label: `Balance${cymSuffix.value}`,
        value: globalOptions.Money(snap.balance),
      },
      {
        label: `Contributions${cymSuffix.value}`,
        value: globalOptions.Money(snap.cumulativeContributions),
      },
      {
        label: `Compound Growth${cymSuffix.value}`,
        value: globalOptions.Money(snap.cumulativeGrowth),
        ...(snap.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
      },
    ];
    if (!isDefault.value && extraNetWorthAtPeriod.value > 0) {
      rows.push({
        label: `Ahead of Base${cymSuffix.value}`,
        value: `+${globalOptions.Money(extraNetWorthAtPeriod.value)}`,
        rowClass: 'bg-success/10',
        labelClass: 'text-success font-semibold',
        valueClass: 'text-success',
      });
    }
    rows.push(
      {
        label: `Passive (4% SWR)${cymSuffix.value}`,
        value: `${globalOptions.Money(snap.monthlyPassive)}/mo`,
      },
      {
        label: 'Amount',
        value: budgetAmount.value,
      }
    );
    return rows;
  }

  if (periodRetirementSnapshot.value) {
    const snap = periodRetirementSnapshot.value;
    return [
      {
        label: `Balance${cymSuffix.value}`,
        value: globalOptions.Money(snap.balance),
      },
      {
        label: `Withdrawn${cymSuffix.value}`,
        value: globalOptions.Money(snap.cumulativeWithdrawals),
      },
      {
        label: `Retirement Growth${cymSuffix.value}`,
        value: globalOptions.Money(snap.cumulativeGrowth),
        ...(snap.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
      },
      {
        label: `Monthly Net${cymSuffix.value}`,
        value: `${globalOptions.Money(snap.isDepleted ? 0 : snap.monthlyNet)}/mo`,
      },
      {
        label: 'Amount',
        value: budgetAmount.value,
      },
    ];
  }

  const rows: CardMetricRow[] = [
    {
      label: netWorthLabel.value,
      value: budgetNetWorth.value,
    },
  ];

  if (effectiveGrowthRateFormatted.value !== null) {
    rows.push({
      label: `Effective Growth Rate${cymSuffix.value}`,
      value: effectiveGrowthRateFormatted.value,
      tooltip: isCareerPhase.value
        ? `Realized annualized money-weighted return (IRR) across contributions and growth${cymSuffix.value ? ' in real (CYM) dollars' : ''}`
        : `Realized annualized money-weighted return (IRR) across retirement drawdowns and growth${cymSuffix.value ? ' in real (CYM) dollars' : ''}`,
    });
  }

  rows.push({
    label: 'Amount',
    value: budgetAmount.value,
  });

  if (isCareerPhase.value && !isDefault.value && appreciationDelta.value) {
    rows.push({
      label: `Extra Net Worth${cymSuffix.value}`,
      value: appreciationDelta.value.extraTotalText,
      rowClass: 'bg-success/10',
      labelClass: 'text-success font-semibold',
      valueClass: 'text-success',
    });
  }

  if (!isCareerPhase.value && !isDefault.value) {
    if (props.budget.relative > state.desiredNetIncome) {
      rows.push({
        label: 'vs Target',
        value: `+${globalOptions.Money(props.budget.relative - state.desiredNetIncome)}/mo`,
        valueClass: 'text-success font-semibold',
      });
    } else if (props.budget.relative < state.desiredNetIncome) {
      rows.push({
        label: 'vs Target',
        value: `-${globalOptions.Money(state.desiredNetIncome - props.budget.relative)}/mo`,
        valueClass: 'text-warning font-semibold',
      });
    } else {
      rows.push({
        label: 'vs Target',
        value: `${globalOptions.Money(0)}/mo`,
        valueClass: 'text-primary font-semibold',
      });
    }
  } else if (isCareerPhase.value && !isDefault.value) {
    rows.push({
      label: 'Extra',
      value: `+${globalOptions.Money(props.budget.relative)}/mo`,
      valueClass: 'text-success font-semibold',
    });
  }

  rows.push({
    label: periodLabel.value,
    value: budgetPeriodCount.value,
  });

  if (isCareerPhase.value && state.instruments.length) {
    rows.push({
      label: 'Crossover Point',
      value: crossoverFormatted.value,
      tooltip: 'Crossover Point (Growth >= Contribution)',
    });
  }

  if (!isCareerPhase.value && state.instruments.length) {
    rows.push({
      label: 'Withdrawal Rate',
      value: safeWithdrawalResult.value.formatted,
      tooltip: 'Safe Withdrawal Rate (SWR)',
      badge:
        safeWithdrawalResult.value.tier !== 'na'
          ? {
              text: safeWithdrawalResult.value.label,
              badgeClass: safeWithdrawalResult.value.badgeClass,
            }
          : null,
    });
  }

  if (isCareerPhase.value && state.instruments.length) {
    rows.push({
      label: steadyStateLabel.value,
      value: steadyStateWithdrawalFormatted.value,
      tooltip: steadyStateLabel.value,
    });
  }

  return rows;
});

const baseButtons: ComputedRef<Button[]> = computed(() => ([
  {
    text: constants.BTN_DETAILS,
    onClick: () => state.instruments.length ? state.viewBudget(props.budget.id) : alertButtonIsDisabled(),
  },
]));

const editButtons: ComputedRef<Button[]> = computed(() => ([
  ...baseButtons.value,
  {
    text: constants.BTN_EDIT,
    onClick: () => isCareerPhase.value ? state.editBudget(props.budget.id) : state.editWithdrawalBudget(props.budget.id),
  },
  {
    text: constants.BTN_DELETE,
    onClick: () => isCareerPhase.value ? state.deleteBudget(props.budget.id) : state.deleteWithdrawalBudget(props.budget.id),
  },
]));

const buttons: ComputedRef<Button[]> = computed(() => isDefault.value ? baseButtons.value : editButtons.value);
</script>

<template>
  <SummaryCard
    :anchor-id="budget.id"
    :title="budgetName"
    :subtitle="subtitle"
    :badge="cardHeaderBadge"
    :is-baseline="isDefault"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.instruments.length)"
    :graph-header="header"
    :graph-config="state.budgetCardGraphConfig"
    :graph-content="graphContent"
    :donut-center-label="donutCenterLabel"
    :donut-center-value="donutCenterValue"
    :metrics="metrics"
  />
</template>


