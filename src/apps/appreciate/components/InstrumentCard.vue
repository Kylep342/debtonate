<script setup lang="ts">
import { computed, ComputedRef } from 'vue';

import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import constants from '@/apps/appreciate/constants/constants';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button, CardBadge, CardMetricRow } from '@/apps/shared/types/app';
import { Arc } from '@/apps/shared/types/graph';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import {
  getAppreciateCareerPeriodSnapshot,
  getAppreciateRetirementPeriodSnapshot,
  AppreciateCareerPeriodSnapshot,
  AppreciateRetirementPeriodSnapshot,
} from '@/apps/shared/functions/timeTravel';
import { UIInstrument } from '@/apps/appreciate/types/core';

const props = defineProps<{
  instrument: UIInstrument;
  viewedBudgetId: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();
const { isMobile } = useBreakpoint();

const isCareerPhase = computed(() => state.viewPhase === constants.PHASE_CAREER);
const isTotals = computed(() => props.instrument.id === constants.TOTALS);
const activePeriod: ComputedRef<number | null> = computed(() =>
  typeof state.timeTravelPeriod === 'number' ? state.timeTravelPeriod : null
);

const periodCareerSnapshot: ComputedRef<AppreciateCareerPeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || !isCareerPhase.value || !state.instruments.length) return null;
  const schedule = typeof state.getContributionSchedule === 'function'
    ? state.getContributionSchedule(props.instrument.id, props.viewedBudgetId)
    : undefined;
  return getAppreciateCareerPeriodSnapshot(
    Number(props.instrument.currentBalance || 0),
    schedule,
    activePeriod.value
  );
});

const periodRetirementSnapshot: ComputedRef<AppreciateRetirementPeriodSnapshot | null> = computed(() => {
  if (activePeriod.value === null || isCareerPhase.value || !state.instruments.length) return null;
  const careerSchedule = typeof state.getContributionSchedule === 'function'
    ? state.getContributionSchedule(props.instrument.id, state.selectedCareerBudgetId || constants.DEFAULT)
    : undefined;
  const startPeriod = careerSchedule?.amortizationSchedule?.length || 0;
  const startBal = startPeriod > 0
    ? Number(careerSchedule!.amortizationSchedule[startPeriod - 1].currentBalance || 0)
    : Number(props.instrument.currentBalance || 0);
  const withdrawalSchedule = typeof state.getWithdrawalSchedule === 'function'
    ? state.getWithdrawalSchedule(props.instrument.id, props.viewedBudgetId)
    : state.withdrawalSchedules?.[props.instrument.id]?.[props.viewedBudgetId];
  return getAppreciateRetirementPeriodSnapshot(
    startPeriod,
    startBal,
    withdrawalSchedule,
    activePeriod.value
  );
});

const instrumentCurrentBalance: ComputedRef<string> = computed(() => `${globalOptions.Money(props.instrument.currentBalance)}`);
const instrumentInterestRate: ComputedRef<string> = computed(() => `${globalOptions.Percent(props.instrument.annualRate * 100)}`);
const instrumentAnnualLimit: ComputedRef<string> = computed(() => `${globalOptions.Money(props.instrument.annualLimit)}`);
const instrumentMaxMonthlyContribution: ComputedRef<string> = computed(() => `${globalOptions.Money(props.instrument.annualLimit / constants.PERIODS_PER_YEAR)}/month`);

const startingBalance: ComputedRef<string> = computed(() => {
  const careerSchedule = state.getContributionSchedule(
    props.instrument.id,
    state.selectedCareerBudgetId || constants.DEFAULT
  );
  const lastBalance = careerSchedule?.amortizationSchedule?.slice(-1)[0]?.currentBalance || 0;
  return `${globalOptions.Money(lastBalance)}`;
});

const instrumentName: ComputedRef<string> = computed(() => state.getInstrumentName(props.instrument.id));
const header: ComputedRef<string> = computed(() => state.instrumentCardGraphConfig.header(props.viewedBudgetId));

const graphContent: ComputedRef<Arc[]> = computed(() => {
  if (periodCareerSnapshot.value) {
    const snap = periodCareerSnapshot.value;
    const palette = globalOptions.colorPalette || [];
    return [
      { label: 'Starting', value: Number(props.instrument.currentBalance || 0), color: palette[1] },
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
    return state.cardGraphs[props.instrument.id]?.[props.viewedBudgetId] || [];
  } else {
    const scheduleMap = state.withdrawalSchedules[props.instrument.id];
    if (!scheduleMap || !scheduleMap[props.viewedBudgetId]) {
      return [];
    }
    const summary = scheduleMap[props.viewedBudgetId];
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

const subtitle: ComputedRef<string> = computed(() => {
  if (isTotals.value) {
    return state.instruments.length
      ? `${state.instruments.length} ${state.instruments.length === 1 ? 'Account' : 'Accounts'} · ${instrumentInterestRate.value} APY`
      : 'Portfolio Summary';
  }
  return `${instrumentInterestRate.value} Return · ${instrumentCurrentBalance.value}`;
});

const cardBadge: ComputedRef<CardBadge | null> = computed(() => {
  if (periodRetirementSnapshot.value?.isDepleted) {
    return { text: 'Depleted', badgeClass: 'badge-warning' };
  }
  return isTotals.value ? { text: 'Aggregate', badgeClass: 'badge-primary badge-outline' } : null;
});

const projectedBalance: ComputedRef<string> = computed(() => {
  const schedule = state.getContributionSchedule?.(props.instrument.id, props.viewedBudgetId);
  if (schedule && schedule.amortizationSchedule && schedule.amortizationSchedule.length > 0) {
    const finalBalance = Number(schedule.amortizationSchedule[schedule.amortizationSchedule.length - 1].currentBalance);
    return `${globalOptions.Money(finalBalance)}`;
  }
  const sliceSum = graphContent.value.reduce((acc, item) => acc + (Number(item.value) || 0), 0);
  const total = (Number(props.instrument.currentBalance) || 0) + sliceSum;
  return `${globalOptions.Money(total)}`;
});

const metrics: ComputedRef<CardMetricRow[]> = computed(() => {
  if (periodCareerSnapshot.value) {
    const snap = periodCareerSnapshot.value;
    const cym = globalOptions.cymSuffix || '';
    return [
      {
        label: `Balance${cym}`,
        value: globalOptions.Money(snap.balance),
      },
      {
        label: `Contributions${cym}`,
        value: globalOptions.Money(snap.cumulativeContributions),
      },
      {
        label: `Compound Growth${cym}`,
        value: globalOptions.Money(snap.cumulativeGrowth),
        ...(snap.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
      },
      {
        label: `Passive (4% SWR)${cym}`,
        value: `${globalOptions.Money(snap.monthlyPassive)}/mo`,
      },
      {
        label: 'Expected Return',
        value: instrumentInterestRate.value,
      },
    ];
  }
  if (periodRetirementSnapshot.value) {
    const snap = periodRetirementSnapshot.value;
    const cym = globalOptions.cymSuffix || '';
    return [
      {
        label: `Balance${cym}`,
        value: globalOptions.Money(snap.balance),
      },
      {
        label: `Withdrawn${cym}`,
        value: globalOptions.Money(snap.cumulativeWithdrawals),
      },
      {
        label: `Retirement Growth${cym}`,
        value: globalOptions.Money(snap.cumulativeGrowth),
        ...(snap.cumulativeGrowth > 0 ? { valueClass: 'text-success font-semibold' } : {}),
      },
      {
        label: `Monthly Net${cym}`,
        value: `${globalOptions.Money(snap.isDepleted ? 0 : snap.monthlyNet)}/mo`,
      },
    ];
  }

  const rows: CardMetricRow[] = [
    isCareerPhase.value
      ? {
          label: `Retirement Balance${globalOptions.cymSuffix}`,
          value: projectedBalance.value,
        }
      : {
          label: `Starting Balance${globalOptions.cymSuffix}`,
          value: startingBalance.value,
        },
    {
      label: 'Expected Return',
      value: instrumentInterestRate.value,
    },
  ];

  if (isCareerPhase.value) {
    if (props.instrument.annualLimit) {
      rows.push(
        {
          label: isMobile.value ? 'Max Monthly' : 'Max Contribution',
          value: instrumentMaxMonthlyContribution.value,
        },
        {
          label: 'Annual Limit',
          value: instrumentAnnualLimit.value,
        }
      );
    }

    rows.push({
      label: 'Current Balance',
      value: instrumentCurrentBalance.value,
    });
  }

  return rows;
});

const alertButtonIsDisabled = (): void => alert('Create an instrument to use this action');

const baseButtons: ComputedRef<Button[]> = computed(() => ([
  {
    text: constants.BTN_DETAILS,
    onClick: () => state.instruments.length ? state.viewInstrument(props.instrument.id) : alertButtonIsDisabled(),
  },
]));

const editButtons: ComputedRef<Button[]> = computed(() => ([
  ...baseButtons.value,
  {
    text: constants.BTN_EDIT,
    onClick: () => state.editInstrument(props.instrument.id),
  },
  {
    text: constants.BTN_DELETE,
    onClick: () => state.deleteInstrument(props.instrument.id),
  },
]));

const buttons: ComputedRef<Button[]> = computed(() => isTotals.value ? baseButtons.value : editButtons.value);
</script>

<template>
  <SummaryCard
    :anchor-id="instrument.id"
    :title="instrumentName"
    :subtitle="subtitle"
    :badge="cardBadge"
    :is-baseline="isTotals"
    :menu-text="constants.BTN_MENU"
    :menu-buttons="buttons"
    :show-graph="Boolean(state.instruments.length)"
    :graph-header="header"
    :graph-config="state.instrumentCardGraphConfig"
    :graph-content="graphContent"
    :donut-center-label="donutCenterLabel"
    :donut-center-value="donutCenterValue"
    :metrics="metrics"
  />
</template>


