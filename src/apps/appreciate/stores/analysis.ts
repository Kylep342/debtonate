import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { AppreciateMetricsSlice } from '@/apps/appreciate/stores/metrics';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export const useAppreciateAnalysis = (
  state: AppreciateCoreState,
  schedules: AppreciateSchedulesSlice,
  metrics: AppreciateMetricsSlice,
  globalOptions: GlobalOptionsStore
) => {
  const investmentTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;
    const principalKey = `Principal${cym}`;
    const interestKey = `Interest${cym}`;
    const avgSavedKey = `Effective Avg Saved/Yr of Work${cym}`;
    const metricNames = [
      principalKey,
      interestKey,
      'Interest/Principal Ratio',
      'Share of Balance at Retirement as Principal',
      avgSavedKey,
      'Growth Factor from Present',
      'Crossover Point',
      'Age of > $1M Saved',
    ];

    metricNames.forEach((metric) => {
      analysis[metric] = {};
    });

    schedules.monthlyBudgets.value.forEach((budget) => {
      const schedule = schedules.getContributionSchedule(constants.TOTALS, budget.id);
      const startingPrincipal = schedules.totalCurrentBalance.value;
      const contributedPrincipal = Number(schedule.lifetimeContribution);
      const principal = startingPrincipal + contributedPrincipal;
      const interest = Number(schedule.lifetimeGrowth);
      const total = principal + interest;

      analysis[principalKey][budget.id] = globalOptions.Money(principal);
      analysis[interestKey][budget.id] = globalOptions.Money(interest);
      analysis['Interest/Principal Ratio'][budget.id] = principal > 0 ? (interest / principal).toFixed(4) : '-';
      analysis['Share of Balance at Retirement as Principal'][budget.id] = total > 0 ? globalOptions.Percent((principal / total) * 100) : '0.00%';
      analysis[avgSavedKey][budget.id] = globalOptions.Money(contributedPrincipal / state.yearsToContribute.value);
      analysis['Growth Factor from Present'][budget.id] = principal > 0 ? (total / principal).toFixed(4) : '-';
      analysis['Crossover Point'][budget.id] = metrics.getCrossoverPoint(constants.TOTALS, budget.id).formatted;

      const milestonePeriod = schedule.amortizationSchedule.find((r) => Number(r.currentBalance) >= 1000000)?.period;
      analysis['Age of > $1M Saved'][budget.id] = milestonePeriod ? Math.floor(milestonePeriod / 12) + 26 : '-';
    });

    return analysis;
  });

  const retirementTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;
    const initialBalKey = `Initial Balance${cym}`;
    const growthKey = `Growth${cym}`;
    const avgSavedKey = `Effective Avg Saved/Yr${cym}`;
    const metricNames = [
      initialBalKey,
      growthKey,
      'Growth/Initial Ratio',
      'Share of Value Retirement End as Growth',
      avgSavedKey,
      'Growth Factor from Retirement Start',
      'Safe Withdrawal Rate',
      'Age of > $1M Saved',
    ];

    metricNames.forEach((metric) => {
      analysis[metric] = {};
    });

    schedules.monthlyWithdrawalBudgets.value.forEach((budget) => {
      const schedule = schedules.getWithdrawalSchedule(constants.TOTALS, budget.id);
      const initialBalance = Number(
        schedules
          .getContributionSchedule(constants.TOTALS, state.selectedCareerBudgetId.value || constants.DEFAULT)
          .amortizationSchedule.slice(-1)[0]?.currentBalance || 0
      );
      const growth = Number(schedule.lifetimeGrowth);
      const finalBalance = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

      analysis[initialBalKey][budget.id] = globalOptions.Money(initialBalance);
      analysis[growthKey][budget.id] = globalOptions.Money(growth);
      analysis['Growth/Initial Ratio'][budget.id] = initialBalance > 0 ? (growth / initialBalance).toFixed(4) : '0.0000';
      analysis['Share of Value Retirement End as Growth'][budget.id] = finalBalance > 0 ? globalOptions.Percent((growth / finalBalance) * 100) : '0.00%';
      analysis[avgSavedKey][budget.id] = globalOptions.Money(growth / state.yearsToSpend.value);
      analysis['Growth Factor from Retirement Start'][budget.id] = initialBalance > 0 ? (finalBalance / initialBalance).toFixed(4) : '0.0000';
      analysis['Safe Withdrawal Rate'][budget.id] = metrics.getSafeWithdrawalRate(constants.TOTALS, budget.id).formatted;

      const milestonePeriod = schedule.amortizationSchedule.find((r) => Number(r.currentBalance) >= 1000000)?.period;
      analysis['Age of > $1M Saved'][budget.id] = milestonePeriod ? Math.floor(milestonePeriod / 12) + 65 : '-';
    });

    return analysis;
  });

  const getInstrumentComparativeAnalysis = (
    instrumentId: string,
    isCareer: boolean = true
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const isTotals = instrumentId === constants.TOTALS;
    const inst = isTotals ? null : schedules.getInstrument(instrumentId);
    if (!isTotals && !inst) return analysis;

    const cym = globalOptions.cymSuffix;

    if (isCareer) {
      const principalContribKey = `Principal Contributed${cym}`;
      const interestGrowthKey = `Interest Growth${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metricNames = [
        'Starting Balance',
        'Expected Return',
        principalContribKey,
        interestGrowthKey,
        finalBalKey,
        'Interest/Principal Ratio',
        'Growth Factor from Present',
        'Crossover Point',
      ];
      metricNames.forEach((m) => { analysis[m] = {}; });

      const startBal = isTotals ? schedules.totalCurrentBalance.value : (inst?.currentBalance || 0);
      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(inst?.annualRate || 0) * 100);

      schedules.monthlyBudgets.value.forEach((budget) => {
        const schedule = schedules.getContributionSchedule(instrumentId, budget.id);
        const contributed = Number(schedule.lifetimeContribution);
        const totalPrincipal = startBal + contributed;
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis['Starting Balance'][budget.id] = globalOptions.Money(startBal);
        analysis['Expected Return'][budget.id] = rateStr;
        analysis[principalContribKey][budget.id] = globalOptions.Money(contributed);
        analysis[interestGrowthKey][budget.id] = globalOptions.Money(growth);
        analysis[finalBalKey][budget.id] = globalOptions.Money(finalBal);
        analysis['Interest/Principal Ratio'][budget.id] = totalPrincipal > 0 ? (growth / totalPrincipal).toFixed(4) : '-';
        analysis['Growth Factor from Present'][budget.id] = totalPrincipal > 0 ? (finalBal / totalPrincipal).toFixed(4) : '-';
        analysis['Crossover Point'][budget.id] = metrics.getCrossoverPoint(instrumentId, budget.id).formatted;
      });
    } else {
      const initialBalKey = `Initial Balance${cym}`;
      const growthRetKey = `Growth in Retirement${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metricNames = [
        initialBalKey,
        'Expected Return',
        growthRetKey,
        finalBalKey,
        'Growth/Initial Ratio',
        'Growth Factor from Retirement Start',
        'Safe Withdrawal Rate',
      ];
      metricNames.forEach((m) => { analysis[m] = {}; });

      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(inst?.annualRate || 0) * 100);

      schedules.monthlyWithdrawalBudgets.value.forEach((budget) => {
        const schedule = schedules.getWithdrawalSchedule(instrumentId, budget.id);
        const initialBal = Number(
          schedules
            .getContributionSchedule(instrumentId, state.selectedCareerBudgetId.value || constants.DEFAULT)
            .amortizationSchedule.slice(-1)[0]?.currentBalance || 0
        );
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis[initialBalKey][budget.id] = globalOptions.Money(initialBal);
        analysis['Expected Return'][budget.id] = rateStr;
        analysis[growthRetKey][budget.id] = globalOptions.Money(growth);
        analysis[finalBalKey][budget.id] = globalOptions.Money(finalBal);
        analysis['Growth/Initial Ratio'][budget.id] = initialBal > 0 ? (growth / initialBal).toFixed(4) : '0.0000';
        analysis['Growth Factor from Retirement Start'][budget.id] = initialBal > 0 ? (finalBal / initialBal).toFixed(4) : '0.0000';
        analysis['Safe Withdrawal Rate'][budget.id] = metrics.getSafeWithdrawalRate(instrumentId, budget.id).formatted;
      });
    }

    return analysis;
  };

  const getBudgetComparativeAnalysis = (
    budgetId: string,
    isCareer: boolean = true
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;

    if (isCareer) {
      const budget = schedules.getBudget(budgetId);
      if (!budget) return analysis;

      const principalContribKey = `Principal Contributed${cym}`;
      const interestGrowthKey = `Interest Growth${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metricNames = [
        'Starting Balance',
        'Expected Return',
        principalContribKey,
        interestGrowthKey,
        finalBalKey,
        'Interest/Principal Ratio',
        'Growth Factor from Present',
        'Crossover Point',
      ];
      metricNames.forEach((m) => { analysis[m] = {}; });

      schedules.instrumentsWithTotals.value.forEach((instItem) => {
        const schedule = schedules.getContributionSchedule(instItem.id, budgetId);
        const isTotals = instItem.id === constants.TOTALS;
        const startBal = isTotals ? schedules.totalCurrentBalance.value : instItem.currentBalance;
        const rateStr = isTotals ? '-' : globalOptions.Percent(Number(instItem.annualRate) * 100);
        const contributed = Number(schedule.lifetimeContribution);
        const totalPrincipal = startBal + contributed;
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis['Starting Balance'][instItem.id] = globalOptions.Money(startBal);
        analysis['Expected Return'][instItem.id] = rateStr;
        analysis[principalContribKey][instItem.id] = globalOptions.Money(contributed);
        analysis[interestGrowthKey][instItem.id] = globalOptions.Money(growth);
        analysis[finalBalKey][instItem.id] = globalOptions.Money(finalBal);
        analysis['Interest/Principal Ratio'][instItem.id] = totalPrincipal > 0 ? (growth / totalPrincipal).toFixed(4) : '-';
        analysis['Growth Factor from Present'][instItem.id] = totalPrincipal > 0 ? (finalBal / totalPrincipal).toFixed(4) : '-';
        analysis['Crossover Point'][instItem.id] = metrics.getCrossoverPoint(instItem.id, budgetId).formatted;
      });
    } else {
      const budget = schedules.getWithdrawalBudget(budgetId);
      if (!budget) return analysis;

      const initialBalKey = `Initial Balance${cym}`;
      const growthRetKey = `Growth in Retirement${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metricNames = [
        initialBalKey,
        'Expected Return',
        growthRetKey,
        finalBalKey,
        'Growth/Initial Ratio',
        'Growth Factor from Retirement Start',
        'Safe Withdrawal Rate',
      ];
      metricNames.forEach((m) => { analysis[m] = {}; });

      schedules.instrumentsWithTotals.value.forEach((instItem) => {
        const schedule = schedules.getWithdrawalSchedule(instItem.id, budgetId);
        const isTotals = instItem.id === constants.TOTALS;
        const initialBal = Number(
          schedules
            .getContributionSchedule(instItem.id, state.selectedCareerBudgetId.value || constants.DEFAULT)
            .amortizationSchedule.slice(-1)[0]?.currentBalance || 0
        );
        const rateStr = isTotals ? '-' : globalOptions.Percent(Number(instItem.annualRate) * 100);
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis[initialBalKey][instItem.id] = globalOptions.Money(initialBal);
        analysis['Expected Return'][instItem.id] = rateStr;
        analysis[growthRetKey][instItem.id] = globalOptions.Money(growth);
        analysis[finalBalKey][instItem.id] = globalOptions.Money(finalBal);
        analysis['Growth/Initial Ratio'][instItem.id] = initialBal > 0 ? (growth / initialBal).toFixed(4) : '0.0000';
        analysis['Growth Factor from Retirement Start'][instItem.id] = initialBal > 0 ? (finalBal / initialBal).toFixed(4) : '0.0000';
        analysis['Safe Withdrawal Rate'][instItem.id] = metrics.getSafeWithdrawalRate(instItem.id, budgetId).formatted;
      });
    }

    return analysis;
  };

  return {
    investmentTabularAnalysis,
    retirementTabularAnalysis,
    getInstrumentComparativeAnalysis,
    getBudgetComparativeAnalysis,
  };
};
