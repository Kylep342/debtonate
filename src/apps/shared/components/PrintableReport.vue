<script setup lang="ts">
import { computed } from 'vue';

import appreciateConstants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import debtonateConstants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import elementIds from '@/apps/shared/constants/elementIds';
import {
  buildAppreciateAnnualSummary,
  buildDebtonateAnnualSummary,
  type AppreciateAnnualRow,
  type DebtonateAnnualRow,
} from '@/apps/shared/functions/printReport';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

const props = defineProps<{
  appType: 'debtonate' | 'appreciate';
}>();

const globalOptions = useGlobalOptionsStore();
const debtonateStore = props.appType === 'debtonate' ? useDebtonateCoreStore() : null;
const appreciateStore = props.appType === 'appreciate' ? useAppreciateCoreStore() : null;

const generatedAt = computed<string>(() => (
  new Date().toLocaleString(globalOptions.language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
));

const isRetirementPhase = computed<boolean>(() => (
  props.appType === 'appreciate'
  && appreciateStore?.viewPhase === appreciateConstants.PHASE_RETIREMENT
));

const isRefinancingPhase = computed<boolean>(() => (
  props.appType === 'debtonate'
  && debtonateStore?.viewPhase === debtonateConstants.PHASE_REPATRIATE
));

const reportTitle = computed<string>(() => {
  if (props.appType === 'debtonate') {
    return isRefinancingPhase.value
      ? 'Debtonate — Debt & Refinancing Executive Summary'
      : 'Debtonate — Debt Payoff Executive Summary';
  }
  return isRetirementPhase.value
    ? 'Appreciate — Retirement Drawdown Executive Summary'
    : 'Appreciate — Career Investment Executive Summary';
});

const lensSummary = computed<string>(() => (
  globalOptions.isInflationActive
    ? `Today's Dollars (CYM) at ${globalOptions.Percent(globalOptions.inflationFactor)}/yr (${globalOptions.inflationCadence})`
    : 'Nominal Dollars (Unadjusted)'
));

const hasEntities = computed<boolean>(() => {
  if (props.appType === 'debtonate' && debtonateStore) {
    return debtonateStore.loans.length > 0;
  }
  if (props.appType === 'appreciate' && appreciateStore) {
    return appreciateStore.instruments.length > 0;
  }
  return false;
});

// --- Debtonate Report Computations --- //

const debtonateActiveBudget = computed(() => {
  if (!debtonateStore) return null;
  const budgets = debtonateStore.monthlyBudgets;
  if (!budgets.length) return null;
  return budgets[budgets.length - 1];
});

const debtonateMetrics = computed(() => {
  if (!debtonateStore || !debtonateStore.loans.length) return [];

  const baselineSchedule = debtonateStore.getPaymentSchedule(
    debtonateConstants.TOTALS,
    debtonateConstants.DEFAULT,
  );
  const activeBudget = debtonateActiveBudget.value;
  const activeSchedule = activeBudget
    ? debtonateStore.getPaymentSchedule(debtonateConstants.TOTALS, activeBudget.id)
    : baselineSchedule;

  const totalDebt = debtonateStore.totalCurrentBalance || debtonateStore.totalPrincipal;
  const baselinePeriods = baselineSchedule.amortizationSchedule.length;
  const activePeriods = activeSchedule.amortizationSchedule.length;
  const baselineInterest = Number(baselineSchedule.lifetimeInterest || 0);
  const activeInterest = Number(activeSchedule.lifetimeInterest || 0);
  const interestSaved = Math.max(0, baselineInterest - activeInterest);

  const payoffValue = activePeriods > 0
    ? (globalOptions.periodsAsDates
      ? String(globalOptions.Period(activePeriods, true))
      : `${activePeriods} months`)
    : 'N/A';

  const payoffSub = activeBudget && activeBudget.id !== debtonateConstants.DEFAULT
    ? `Baseline: ${globalOptions.periodsAsDates ? globalOptions.Period(baselinePeriods, true) : `${baselinePeriods} mo`}`
    : `${debtonateStore.loans.length} ${debtonateStore.loans.length === 1 ? 'loan' : 'loans'}`;

  const monthlyCommitment = activeBudget ? activeBudget.absolute : debtonateStore.totalMinPayment;
  const commitmentSub = activeBudget && activeBudget.relative > 0
    ? `Min ${globalOptions.Money(debtonateStore.totalMinPayment)} + ${globalOptions.Money(activeBudget.relative)} extra`
    : 'Minimum payments only';

  return [
    {
      label: 'Total Debt Balance',
      value: globalOptions.Money(totalDebt),
      sub: `Strategy: ${debtonateStore.snowballSort ? 'Snowball' : 'Avalanche'}`,
    },
    {
      label: 'Projected Debt-Free',
      value: payoffValue,
      sub: payoffSub,
    },
    {
      label: `Lifetime Interest${globalOptions.cymSuffix}`,
      value: globalOptions.Money(activeInterest),
      sub: interestSaved > 0 ? `Saves ${globalOptions.Money(interestSaved)} vs. baseline` : 'Baseline trajectory',
    },
    {
      label: 'Monthly Commitment',
      value: `${globalOptions.Money(monthlyCommitment)}/mo`,
      sub: commitmentSub,
    },
  ];
});

const debtonateBudgetRows = computed(() => {
  if (!debtonateStore || !debtonateStore.loans.length) return [];
  const baselineInterest = debtonateStore.getLifetimeInterest(
    debtonateConstants.TOTALS,
    debtonateConstants.DEFAULT,
  );
  return debtonateStore.monthlyBudgets.map((budget) => {
    const schedule = debtonateStore.getPaymentSchedule(debtonateConstants.TOTALS, budget.id);
    const periods = schedule.amortizationSchedule.length;
    const interest = Number(schedule.lifetimeInterest || 0);
    const saved = Math.max(0, baselineInterest - interest);
    const effRate = debtonateStore.getEffectiveInterestRate(debtonateConstants.TOTALS, budget.id);
    return {
      id: budget.id,
      name: debtonateStore.getBudgetName(budget.id),
      monthly: globalOptions.Money(budget.absolute),
      extra: budget.relative > 0 ? `+${globalOptions.Money(budget.relative)}` : '-',
      payoff: globalOptions.periodsAsDates
        ? String(globalOptions.Period(periods, true))
        : `${periods} mo`,
      lifetimeInterest: globalOptions.Money(interest),
      interestSaved: saved > 0 ? globalOptions.Money(saved) : '-',
      effectiveRate: effRate !== null ? globalOptions.Percent(effRate) : '-',
    };
  });
});

const debtonateAnnualRows = computed<DebtonateAnnualRow[]>(() => {
  if (!debtonateStore || !debtonateStore.loans.length) return [];
  const budgetId = debtonateActiveBudget.value?.id ?? debtonateConstants.DEFAULT;
  const schedule = debtonateStore.getPaymentSchedule(debtonateConstants.TOTALS, budgetId);
  const loanPayoffs = debtonateStore.loans.map((l) => ({
    name: debtonateStore.getLoanName(l.id),
    payoffPeriod: debtonateStore.getNumPayments(l.id, budgetId),
  }));
  return buildDebtonateAnnualSummary(
    schedule.amortizationSchedule,
    loanPayoffs,
    debtonateConstants.PERIODS_PER_YEAR,
  );
});

const debtonateScheduleCaption = computed<string>(() => {
  if (!debtonateStore || !debtonateActiveBudget.value) return '';
  return `Active budget: ${debtonateStore.getBudgetName(debtonateActiveBudget.value.id)} (${globalOptions.Money(debtonateActiveBudget.value.absolute)}/mo)`;
});

// --- Appreciate Report Computations --- //

const appreciateActiveBudget = computed(() => {
  if (!appreciateStore) return null;
  const list = isRetirementPhase.value
    ? appreciateStore.monthlyWithdrawalBudgets
    : appreciateStore.monthlyBudgets;
  if (!list.length) return null;
  return list[list.length - 1];
});

const appreciateMetrics = computed(() => {
  if (!appreciateStore || !appreciateStore.instruments.length) return [];

  if (isRetirementPhase.value) {
    const budgetId = appreciateActiveBudget.value?.id ?? appreciateConstants.DEFAULT;
    const careerId = appreciateStore.selectedCareerBudgetId || appreciateConstants.DEFAULT;
    const careerSchedule = appreciateStore.getContributionSchedule(
      appreciateConstants.TOTALS,
      careerId,
    );
    const startingNestEgg = Number(
      careerSchedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0,
    );
    const withdrawalSchedule = appreciateStore.getWithdrawalSchedule(
      appreciateConstants.TOTALS,
      budgetId,
    );
    const endingBalance = Number(
      withdrawalSchedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0,
    );
    const swr = appreciateStore.getSafeWithdrawalRate(appreciateConstants.TOTALS, budgetId);
    const monthlyDraw = appreciateActiveBudget.value?.absolute ?? appreciateStore.desiredNetIncome;

    return [
      {
        label: `Starting Nest Egg${globalOptions.cymSuffix}`,
        value: globalOptions.Money(startingNestEgg),
        sub: `Career plan: ${appreciateStore.getBudgetName(careerId)}`,
      },
      {
        label: 'Monthly Net Withdrawal',
        value: `${globalOptions.Money(monthlyDraw)}/mo`,
        sub: `Tax rate: ${globalOptions.Percent(appreciateStore.retirementTaxRate)}`,
      },
      {
        label: 'Safe Withdrawal Rate',
        value: swr.formatted,
        sub: `${swr.label} (${appreciateStore.yearsToSpend} yr horizon)`,
      },
      {
        label: `Ending Balance${globalOptions.cymSuffix}`,
        value: globalOptions.Money(endingBalance),
        sub: endingBalance <= 0 ? 'Depleted before horizon' : `Survives ${appreciateStore.yearsToSpend} years`,
      },
    ];
  }

  const budgetId = appreciateActiveBudget.value?.id ?? appreciateConstants.DEFAULT;
  const schedule = appreciateStore.getContributionSchedule(appreciateConstants.TOTALS, budgetId);
  const nestEgg = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
  const lifetimeGrowth = Number(schedule.lifetimeGrowth || 0);
  const lifetimeContribution = Number(schedule.lifetimeContribution || 0);
  const crossover = appreciateStore.getCrossoverPoint(appreciateConstants.TOTALS, budgetId);
  const horizonPeriod = schedule.amortizationSchedule.length;

  return [
    {
      label: 'Current Portfolio',
      value: globalOptions.Money(appreciateStore.totalCurrentBalance),
      sub: `${appreciateStore.instruments.length} ${appreciateStore.instruments.length === 1 ? 'account' : 'accounts'}`,
    },
    {
      label: `Projected Nest Egg${globalOptions.cymSuffix}`,
      value: globalOptions.Money(nestEgg),
      sub: globalOptions.periodsAsDates && horizonPeriod > 0
        ? `Target: ${globalOptions.Period(horizonPeriod, true)}`
        : `${appreciateStore.yearsToContribute} yr career horizon`,
    },
    {
      label: `Compound Growth${globalOptions.cymSuffix}`,
      value: globalOptions.Money(lifetimeGrowth),
      sub: `Contributions: ${globalOptions.Money(lifetimeContribution)}`,
    },
    {
      label: 'Monthly Contribution',
      value: `${globalOptions.Money(appreciateActiveBudget.value?.absolute || 0)}/mo`,
      sub: crossover.reached ? `Crossover: ${crossover.formatted}` : 'Crossover: Not reached',
    },
  ];
});

const appreciateBudgetRows = computed(() => {
  if (!appreciateStore || !appreciateStore.instruments.length) return [];

  if (isRetirementPhase.value) {
    return appreciateStore.monthlyWithdrawalBudgets.map((budget) => {
      const schedule = appreciateStore.getWithdrawalSchedule(appreciateConstants.TOTALS, budget.id);
      const ending = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
      const swr = appreciateStore.getSafeWithdrawalRate(appreciateConstants.TOTALS, budget.id);
      return {
        id: budget.id,
        name: appreciateStore.getWithdrawalBudgetName(budget.id),
        monthly: globalOptions.Money(budget.absolute),
        totalFlow: globalOptions.Money(Number(schedule.lifetimeWithdrawal || 0)),
        totalGrowth: globalOptions.Money(Number(schedule.lifetimeGrowth || 0)),
        endingBalance: globalOptions.Money(ending),
        milestone: swr.formatted,
      };
    });
  }

  return appreciateStore.monthlyBudgets.map((budget) => {
    const schedule = appreciateStore.getContributionSchedule(appreciateConstants.TOTALS, budget.id);
    const ending = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
    const crossover = appreciateStore.getCrossoverPoint(appreciateConstants.TOTALS, budget.id);
    return {
      id: budget.id,
      name: appreciateStore.getBudgetName(budget.id),
      monthly: globalOptions.Money(budget.absolute),
      totalFlow: globalOptions.Money(Number(schedule.lifetimeContribution || 0)),
      totalGrowth: globalOptions.Money(Number(schedule.lifetimeGrowth || 0)),
      endingBalance: globalOptions.Money(ending),
      milestone: crossover.formatted,
    };
  });
});

const appreciateAnnualRows = computed<AppreciateAnnualRow[]>(() => {
  if (!appreciateStore || !appreciateStore.instruments.length) return [];
  const budgetId = appreciateActiveBudget.value?.id ?? appreciateConstants.DEFAULT;
  if (isRetirementPhase.value) {
    const schedule = appreciateStore.getWithdrawalSchedule(appreciateConstants.TOTALS, budgetId);
    return buildAppreciateAnnualSummary(schedule.amortizationSchedule, {
      isRetirement: true,
      periodsPerYear: appreciateConstants.PERIODS_PER_YEAR,
    });
  }
  const schedule = appreciateStore.getContributionSchedule(appreciateConstants.TOTALS, budgetId);
  const crossover = appreciateStore.getCrossoverPoint(appreciateConstants.TOTALS, budgetId);
  return buildAppreciateAnnualSummary(schedule.amortizationSchedule, {
    isRetirement: false,
    periodsPerYear: appreciateConstants.PERIODS_PER_YEAR,
    crossoverPeriod: crossover.period,
  });
});

const appreciateScheduleCaption = computed<string>(() => {
  if (!appreciateStore || !appreciateActiveBudget.value) return '';
  const name = isRetirementPhase.value
    ? appreciateStore.getWithdrawalBudgetName(appreciateActiveBudget.value.id)
    : appreciateStore.getBudgetName(appreciateActiveBudget.value.id);
  return `Active ${isRetirementPhase.value ? 'withdrawal' : 'contribution'} plan: ${name} (${globalOptions.Money(appreciateActiveBudget.value.absolute)}/mo)`;
});

const formatYearPeriodLabel = (year: number, endPeriod: number): string => {
  if (globalOptions.periodsAsDates) {
    return `Yr ${year} (${globalOptions.Period(endPeriod, true)})`;
  }
  return `Year ${year} (P${endPeriod})`;
};
</script>

<template>
  <article
    :id="elementIds.PRINT_REPORT_ROOT"
    class="print-report hidden print:block bg-white text-black p-0 text-xs leading-normal"
  >
    <!-- Plan Header -->
    <header class="print-section border-b-2 border-black pb-3 mb-4 flex items-end justify-between gap-4">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-black m-0">
          {{ reportTitle }}
        </h1>
        <p class="text-[11px] text-neutral-700 mt-1 m-0">
          Lens: {{ lensSummary }}
          <span v-if="globalOptions.periodsAsDates">
            | Start Date: {{ globalOptions.baseDateIso }}
          </span>
        </p>
      </div>
      <div class="text-right text-[11px] text-neutral-700 shrink-0">
        <div>Generated: {{ generatedAt }}</div>
        <div>Currency: {{ globalOptions.currency }} ({{ globalOptions.language }})</div>
      </div>
    </header>

    <div
      v-if="!hasEntities"
      class="border border-neutral-300 rounded p-4 text-center text-neutral-700"
    >
      No {{ appType === 'debtonate' ? 'loans' : 'investment accounts' }} are configured in this plan yet.
    </div>

    <template v-else>
      <!-- Core Metric Ribbon -->
      <section class="print-section mb-4">
        <div class="grid grid-cols-4 gap-2">
          <div
            v-for="metric in (appType === 'debtonate' ? debtonateMetrics : appreciateMetrics)"
            :key="metric.label"
            class="border border-neutral-400 rounded p-2.5 bg-white"
          >
            <div class="text-[10px] uppercase tracking-wider font-semibold text-neutral-600">
              {{ metric.label }}
            </div>
            <div class="text-base font-bold font-mono text-black mt-0.5">
              {{ metric.value }}
            </div>
            <div class="text-[10px] text-neutral-600 mt-0.5">
              {{ metric.sub }}
            </div>
          </div>
        </div>
      </section>

      <!-- Budget Scenario Comparison -->
      <section
        v-if="appType === 'debtonate' && debtonateBudgetRows.length > 0"
        class="print-section mb-4"
      >
        <h2 class="text-sm font-bold uppercase tracking-wider border-b border-neutral-300 pb-1 mb-2 text-black">
          Budget Scenarios
        </h2>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Scenario
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Monthly
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Extra
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Debt-Free
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Lifetime Interest
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Interest Saved
              </th>
              <th class="py-1 pl-2 text-right font-semibold">
                Eff. APR
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in debtonateBudgetRows"
              :key="row.id"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-medium">
                {{ row.name }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.monthly }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.extra }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.payoff }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.lifetimeInterest }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.interestSaved }}
              </td>
              <td class="py-1 pl-2 text-right font-mono">
                {{ row.effectiveRate }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        v-if="appType === 'appreciate' && appreciateBudgetRows.length > 0"
        class="print-section mb-4"
      >
        <h2 class="text-sm font-bold uppercase tracking-wider border-b border-neutral-300 pb-1 mb-2 text-black">
          {{ isRetirementPhase ? 'Withdrawal Scenarios' : 'Contribution Scenarios' }}
        </h2>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Scenario
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Monthly
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                {{ isRetirementPhase ? 'Total Withdrawals' : 'Total Contributions' }}
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Total Growth
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Ending Balance
              </th>
              <th class="py-1 pl-2 text-right font-semibold">
                {{ isRetirementPhase ? 'SWR' : 'Crossover' }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in appreciateBudgetRows"
              :key="row.id"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-medium">
                {{ row.name }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.monthly }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.totalFlow }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.totalGrowth }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ row.endingBalance }}
              </td>
              <td class="py-1 pl-2 text-right font-mono">
                {{ row.milestone }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Entity Inventory Table -->
      <section
        v-if="appType === 'debtonate' && debtonateStore"
        class="print-section mb-4"
      >
        <h2 class="text-sm font-bold uppercase tracking-wider border-b border-neutral-300 pb-1 mb-2 text-black">
          Loan Inventory
        </h2>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Loan
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Principal
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Current Balance
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                APR
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Term
              </th>
              <th class="py-1 pl-2 text-right font-semibold">
                Min Payment
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="loanItem in debtonateStore.loans"
              :key="loanItem.id"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-medium">
                {{ debtonateStore.getLoanName(loanItem.id) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(loanItem.principal) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(loanItem.currentBalance) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Percent(loanItem.annualRate) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ loanItem.termInYears }} yrs
              </td>
              <td class="py-1 pl-2 text-right font-mono">
                {{ globalOptions.Money(loanItem.minPayment) }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        v-if="appType === 'appreciate' && appreciateStore"
        class="print-section mb-4"
      >
        <h2 class="text-sm font-bold uppercase tracking-wider border-b border-neutral-300 pb-1 mb-2 text-black">
          Investment Account Inventory
        </h2>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Account
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Current Balance
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Annual Growth
              </th>
              <th class="py-1 pl-2 text-right font-semibold">
                Annual Limit
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="inst in appreciateStore.instruments"
              :key="inst.id"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-medium">
                {{ appreciateStore.getInstrumentName(inst.id) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(inst.currentBalance) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Percent(inst.annualRate) }}
              </td>
              <td class="py-1 pl-2 text-right font-mono">
                {{ inst.annualLimit > 0 ? globalOptions.Money(inst.annualLimit) : 'Unlimited' }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Annual Amortization & Milestone Summary -->
      <section
        v-if="appType === 'debtonate' && debtonateAnnualRows.length > 0"
        class="mb-4"
      >
        <div class="flex items-baseline justify-between border-b border-neutral-300 pb-1 mb-2">
          <h2 class="text-sm font-bold uppercase tracking-wider text-black m-0">
            Annual Amortization &amp; Milestones
          </h2>
          <span class="text-[10px] text-neutral-600">
            {{ debtonateScheduleCaption }}
          </span>
        </div>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Year
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Annual Payment
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Principal
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Interest
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Ending Balance
              </th>
              <th class="py-1 pl-2 font-semibold">
                Milestones
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in debtonateAnnualRows"
              :key="row.year"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-mono whitespace-nowrap">
                {{ formatYearPeriodLabel(row.year, row.endPeriod) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(row.annualPayment) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(row.annualPrincipal) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(row.annualInterest) }}
              </td>
              <td class="py-1 px-2 text-right font-mono font-semibold">
                {{ globalOptions.Money(row.endingBalance) }}
              </td>
              <td class="py-1 pl-2 text-[10px] text-neutral-700">
                {{ row.milestones.join(' | ') || '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        v-if="appType === 'appreciate' && appreciateAnnualRows.length > 0"
        class="mb-4"
      >
        <div class="flex items-baseline justify-between border-b border-neutral-300 pb-1 mb-2">
          <h2 class="text-sm font-bold uppercase tracking-wider text-black m-0">
            {{ isRetirementPhase ? 'Annual Drawdown & Milestones' : 'Annual Growth & Milestones' }}
          </h2>
          <span class="text-[10px] text-neutral-600">
            {{ appreciateScheduleCaption }}
          </span>
        </div>
        <table class="w-full border-collapse text-[11px]">
          <thead>
            <tr class="border-b border-black text-left">
              <th class="py-1 pr-2 font-semibold">
                Year
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                {{ isRetirementPhase ? 'Annual Withdrawals' : 'Annual Contributions' }}
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Annual Growth
              </th>
              <th class="py-1 px-2 text-right font-semibold">
                Ending Balance
              </th>
              <th class="py-1 pl-2 font-semibold">
                Milestones
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in appreciateAnnualRows"
              :key="row.year"
              class="border-b border-neutral-200"
            >
              <td class="py-1 pr-2 font-mono whitespace-nowrap">
                {{ formatYearPeriodLabel(row.year, row.endPeriod) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(row.annualFlow) }}
              </td>
              <td class="py-1 px-2 text-right font-mono">
                {{ globalOptions.Money(row.annualGrowth) }}
              </td>
              <td class="py-1 px-2 text-right font-mono font-semibold">
                {{ globalOptions.Money(row.endingBalance) }}
              </td>
              <td class="py-1 pl-2 text-[10px] text-neutral-700">
                {{ row.milestones.join(' | ') || '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>

    <!-- Print Footer -->
    <footer class="border-t border-neutral-300 pt-2 mt-4 flex items-center justify-between text-[10px] text-neutral-600">
      <span>Generated client-side by Debtonate (www.debtonate.app)</span>
      <span v-if="globalOptions.amortizationInflationNote">
        {{ globalOptions.amortizationInflationNote }}
      </span>
    </footer>
  </article>
</template>
