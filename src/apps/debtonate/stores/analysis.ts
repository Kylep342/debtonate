import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { DebtonateSchedulesSlice } from '@/apps/debtonate/stores/schedules';
import { DebtonateCoreState } from '@/apps/debtonate/stores/types';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export const useDebtonateAnalysis = (
  state: DebtonateCoreState,
  schedules: DebtonateSchedulesSlice,
  globalOptions: GlobalOptionsStore
) => {
  const getRefinancingComparativeAnalysis = (
    parentLoanId: string,
    budgetId: string = constants.DEFAULT
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const parentLoan = schedules.getLoan(parentLoanId);
    if (!parentLoan) return analysis;

    const showPaymentWorth = globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n;
    const totalInterestKey = `Total Interest${globalOptions.cymSuffix}`;
    const totalCostKey = `Total Cost${globalOptions.cymSuffix}`;
    const metrics = [
      'Current Balance',
      'Interest Rate',
      'Monthly Payment',
      ...(showPaymentWorth ? ['Payment Worth at Payoff (CYM)'] : []),
      totalInterestKey,
      'Total Fees',
      totalCostKey,
      'Interest/Principal Ratio',
      'Periods to Payoff',
    ];

    metrics.forEach((metric) => {
      analysis[metric] = {};
    });

    const budget = schedules.getBudget(budgetId);
    const extraPayment = budget?.relative || 0;
    const scenarios = [parentLoan, ...(state.refinancingScenarios.value[parentLoanId] || [])];

    scenarios.forEach((scenario) => {
      const schedule = schedules.getPaymentSchedule(scenario.id, budgetId);
      const principal = scenario.currentBalance;
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const interest = Number(schedule.lifetimeInterest);
      const fees = scenario.fees || 0;
      const total = paidPrincipal + interest + fees;
      const basePayment = scenario.id === parentLoanId
        ? (parentLoanId === constants.TOTALS && budget ? budget.absolute : parentLoan.minPayment)
        : schedules.refinancingScenarioPayment(parentLoan, scenario);
      const monthlyPayment = scenario.id === parentLoanId && parentLoanId === constants.TOTALS && budget
        ? budget.absolute
        : basePayment + extraPayment;
      const payoffPeriods = schedule.amortizationSchedule.length;

      analysis['Current Balance'][scenario.id] = globalOptions.Money(principal);
      analysis['Interest Rate'][scenario.id] = globalOptions.Percent(Number(scenario.annualRate) * 100);
      analysis['Monthly Payment'][scenario.id] = globalOptions.Money(monthlyPayment);
      if (showPaymentWorth) {
        analysis['Payment Worth at Payoff (CYM)'][scenario.id] = globalOptions.Money(
          globalOptions.deflate(monthlyPayment, payoffPeriods)
        );
      }
      analysis[totalInterestKey][scenario.id] = globalOptions.Money(interest);
      analysis['Total Fees'][scenario.id] = globalOptions.Money(fees);
      analysis[totalCostKey][scenario.id] = globalOptions.Money(total);
      analysis['Interest/Principal Ratio'][scenario.id] = paidPrincipal > 0 ? (interest / paidPrincipal).toFixed(4) : '0.0000';
      analysis['Periods to Payoff'][scenario.id] = payoffPeriods;
    });

    return analysis;
  };

  const repatriateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() =>
    getRefinancingComparativeAnalysis(
      state.selectedLoanId.value || constants.TOTALS,
      state.selectedBudgetId.value || constants.DEFAULT
    )
  );

  const getLoanComparativeAnalysis = (loanId: string): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const isTotals = loanId === constants.TOTALS;
    const loanObj = isTotals
      ? null
      : schedules.getLoan(loanId) || schedules.loansWithScenarios.value.find((s) => s.id === loanId);
    if (!isTotals && !loanObj) return analysis;

    const showPaymentWorth = globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n;
    const totalInterestKey = `Total Interest${globalOptions.cymSuffix}`;
    const totalCostKey = `Total Cost${globalOptions.cymSuffix}`;
    const metrics = [
      isTotals ? 'Total Principal' : 'Current Balance',
      'Interest Rate',
      ...(showPaymentWorth ? ['Payment Worth at Payoff (CYM)'] : []),
      totalInterestKey,
      'Total Fees',
      totalCostKey,
      'Interest/Principal Ratio',
      'Periods to Payoff',
    ];

    metrics.forEach((metric) => {
      analysis[metric] = {};
    });

    const principal = isTotals ? schedules.totalCurrentBalance.value : (loanObj?.currentBalance || 0);
    const rateStr = isTotals ? '-' : globalOptions.Percent(Number(loanObj?.annualRate || 0) * 100);
    const fees = isTotals ? schedules.totalFees.value : (loanObj?.fees || 0);

    schedules.monthlyBudgets.value.forEach((budget) => {
      const schedule = schedules.getPaymentSchedule(loanId, budget.id);
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const interest = Number(schedule.lifetimeInterest);
      const total = paidPrincipal + interest + fees;
      const payoffPeriods = schedule.amortizationSchedule.length;
      const constantPayment = isTotals ? budget.absolute : ((loanObj?.minPayment || 0) + budget.relative);

      analysis[isTotals ? 'Total Principal' : 'Current Balance'][budget.id] = globalOptions.Money(principal);
      analysis['Interest Rate'][budget.id] = rateStr;
      if (showPaymentWorth) {
        analysis['Payment Worth at Payoff (CYM)'][budget.id] = globalOptions.Money(
          globalOptions.deflate(constantPayment, payoffPeriods)
        );
      }
      analysis[totalInterestKey][budget.id] = globalOptions.Money(interest);
      analysis['Total Fees'][budget.id] = globalOptions.Money(fees);
      analysis[totalCostKey][budget.id] = globalOptions.Money(total);
      analysis['Interest/Principal Ratio'][budget.id] = paidPrincipal > 0 ? (interest / paidPrincipal).toFixed(4) : '0.0000';
      analysis['Periods to Payoff'][budget.id] = payoffPeriods;
    });

    return analysis;
  };

  const getBudgetComparativeAnalysis = (budgetId: string): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const budget = schedules.getBudget(budgetId);
    if (!budget) return analysis;

    const showPaymentWorth = globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n;
    const totalInterestKey = `Total Interest${globalOptions.cymSuffix}`;
    const totalCostKey = `Total Cost${globalOptions.cymSuffix}`;
    const metrics = [
      'Current Balance',
      'Interest Rate',
      ...(showPaymentWorth ? ['Payment Worth at Payoff (CYM)'] : []),
      totalInterestKey,
      'Total Fees',
      totalCostKey,
      'Interest/Principal Ratio',
      'Periods to Payoff',
    ];

    metrics.forEach((metric) => {
      analysis[metric] = {};
    });

    const items = state.viewPhase.value === constants.PHASE_REPATRIATE
      ? schedules.loansWithScenarios.value
      : schedules.loansWithTotals.value;

    items.forEach((loanItem) => {
      const schedule = schedules.getPaymentSchedule(loanItem.id, budgetId);
      const isTotals = loanItem.id === constants.TOTALS;
      const principal = isTotals ? schedules.totalCurrentBalance.value : loanItem.currentBalance;
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(loanItem.annualRate) * 100);
      const fees = isTotals ? schedules.totalFees.value : (loanItem.fees || 0);
      const interest = Number(schedule.lifetimeInterest);
      const total = paidPrincipal + interest + fees;
      const payoffPeriods = schedule.amortizationSchedule.length;
      const constantPayment = isTotals ? budget.absolute : (loanItem.minPayment + budget.relative);

      analysis['Current Balance'][loanItem.id] = globalOptions.Money(principal);
      analysis['Interest Rate'][loanItem.id] = rateStr;
      if (showPaymentWorth) {
        analysis['Payment Worth at Payoff (CYM)'][loanItem.id] = globalOptions.Money(
          globalOptions.deflate(constantPayment, payoffPeriods)
        );
      }
      analysis[totalInterestKey][loanItem.id] = globalOptions.Money(interest);
      analysis['Total Fees'][loanItem.id] = globalOptions.Money(fees);
      analysis[totalCostKey][loanItem.id] = globalOptions.Money(total);
      analysis['Interest/Principal Ratio'][loanItem.id] = paidPrincipal > 0 ? (interest / paidPrincipal).toFixed(4) : '0.0000';
      analysis['Periods to Payoff'][loanItem.id] = payoffPeriods;
    });

    return analysis;
  };

  const debtonateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() =>
    getLoanComparativeAnalysis(state.selectedLoanId.value || constants.TOTALS)
  );

  return {
    getRefinancingComparativeAnalysis,
    repatriateTabularAnalysis,
    getLoanComparativeAnalysis,
    getBudgetComparativeAnalysis,
    debtonateTabularAnalysis,
  };
};
