import { inflation, payments, paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import {
  toBigIntLoan,
  toFloatSchedule,
  toFloatSinglePaymentSchedule,
} from '@/apps/debtonate/stores/converters';
import { DebtonateCoreState } from '@/apps/debtonate/stores/types';
import { PaymentScenario, UIDebtLoan } from '@/apps/debtonate/types/core';
import { calculateEquivalentBaselineApr } from '@/apps/shared/functions/rates';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { MonthlyBudget } from '@/apps/shared/types/core';

export const useDebtonateSchedules = (
  state: DebtonateCoreState,
  globalOptions: GlobalOptionsStore
) => {
  const lensLoansPaymentSchedule = (
    biSchedule: paymentTypes.LoansPaymentSchedule
  ): paymentTypes.LoansPaymentSchedule => (
    globalOptions.deflateAllMoney
      ? inflation.deflateLoansPaymentSchedule(
          biSchedule,
          globalOptions.inflationRateBigInt,
          constants.PERIODS_PER_YEAR,
          globalOptions.inflationOptions
        )
      : biSchedule
  );

  // Totals across all loans
  const rawTotalMinPayment: ComputedRef<number> = computed(() =>
    state.loans.value.reduce((minPayment, loanItem) => minPayment + loanItem.minPayment, 0)
  );

  const roundedTotalMinPayment: ComputedRef<number> = computed(
    () =>
      rawTotalMinPayment.value +
      (state.roundingScale.value - (rawTotalMinPayment.value % state.roundingScale.value))
  );

  const totalMaxPeriods: ComputedRef<number> = computed(() =>
    state.loans.value.reduce(
      (curMax, loanItem) => Math.max(curMax, loanItem.periodsPerYear * loanItem.termInYears),
      0
    )
  );

  const totalMaxPeriodsPerYear: ComputedRef<number> = computed(() =>
    state.loans.value.reduce(
      (curMax, loanItem) => Math.max(curMax, loanItem.periodsPerYear),
      0
    )
  );

  const totalMaxTermInYears: ComputedRef<number> = computed(() =>
    state.loans.value.reduce((curMax, loanItem) => Math.max(curMax, loanItem.termInYears), 0)
  );

  const totalMinPayment: ComputedRef<number> = computed(() =>
    state.roundingEnabled.value ? roundedTotalMinPayment.value : rawTotalMinPayment.value
  );

  const totalPrincipal: ComputedRef<number> = computed(() =>
    state.loans.value.reduce((sum, loanItem) => sum + loanItem.principal, 0)
  );

  const totalCurrentBalance: ComputedRef<number> = computed(() =>
    state.loans.value.reduce((sum, loanItem) => sum + loanItem.currentBalance, 0)
  );

  const totalFees: ComputedRef<number> = computed(() =>
    state.loans.value.reduce((sum, loanItem) => sum + loanItem.fees, 0)
  );

  // Budgets
  const monthlyBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [...state.budgets.value, state.minimumBudget].map((budget) => ({
      ...budget,
      absolute: budget.relative + totalMinPayment.value,
    }))
  );

  // Nominal baseline and budget schedules (BigInt)
  const nominalPaymentBiScenarios: ComputedRef<
    Record<string, paymentTypes.LoansPaymentSchedule>
  > = computed(() => {
    const scenarios: Record<string, paymentTypes.LoansPaymentSchedule> = {};
    const biLoans = state.loans.value.map(toBigIntLoan);
    const minRequiredBiPayment = biLoans.reduce(
      (sum, biLoan) => sum + biLoan.minPayment,
      0n
    );
    monthlyBudgets.value.forEach((budget) => {
      const rawBiPayment = BigInt(Math.round(budget.absolute * 100));
      const biPayment =
        rawBiPayment < minRequiredBiPayment ? minRequiredBiPayment : rawBiPayment;
      scenarios[budget.id] = payments.payLoans(
        biLoans,
        biPayment,
        state.reducePayments.value,
        0
      );
    });
    return scenarios;
  });

  const totalEffectiveInterestRate: ComputedRef<number> = computed(() => {
    const initialBalance = totalCurrentBalance.value;
    if (!(initialBalance > 0)) {
      return 0;
    }
    const nominalTotals =
      nominalPaymentBiScenarios.value[constants.DEFAULT]?.[constants.TOTALS];
    if (!nominalTotals) {
      return 0;
    }
    const schedule = toFloatSinglePaymentSchedule(nominalTotals);
    const baselinePeriods = schedule.amortizationSchedule.length;
    return (
      calculateEquivalentBaselineApr(
        initialBalance,
        schedule,
        baselinePeriods,
        constants.PERIODS_PER_YEAR
      ) ?? 0
    );
  });

  // Loans derived collections
  const totalsAsALoan: ComputedRef<UIDebtLoan> = computed(() => ({
    id: constants.TOTALS,
    principal: totalPrincipal.value,
    annualRate: totalEffectiveInterestRate.value,
    periodsPerYear: totalMaxPeriodsPerYear.value,
    termInYears: totalMaxTermInYears.value,
    periodicRate: totalEffectiveInterestRate.value / constants.PERIODS_PER_YEAR,
    periods: totalMaxPeriods.value,
    minPayment: totalMinPayment.value,
    name: constants.NAME_TOTALS_AS_LOAN,
    currentBalance: totalCurrentBalance.value,
    fees: totalFees.value,
  }));

  const loansWithTotals: ComputedRef<UIDebtLoan[]> = computed(() => [
    totalsAsALoan.value,
    ...state.loans.value,
  ]);

  const loansWithScenarios: ComputedRef<UIDebtLoan[]> = computed(() => {
    const list: UIDebtLoan[] = [];
    loansWithTotals.value.forEach((loanItem) => {
      list.push(loanItem);
      const scenarios = state.refinancingScenarios.value[loanItem.id];
      if (scenarios && scenarios.length > 0) {
        list.push(...scenarios);
      }
    });
    return list;
  });

  // Entity lookups
  const getLoan = (id: string): UIDebtLoan | undefined =>
    loansWithTotals.value.find((loanItem) => loanItem.id === id);

  const getLoanIndex = (id: string): number =>
    loansWithTotals.value.findIndex((loanItem) => loanItem.id === id);

  const getLoanName = (id: string): string => {
    const found = getLoan(id);
    if (found) return found.name;
    for (const scenarios of Object.values(state.refinancingScenarios.value)) {
      const scenario = scenarios.find((s) => s.id === id);
      if (scenario) return scenario.name;
    }
    return id;
  };

  const getBudget = (id: string): MonthlyBudget | undefined =>
    monthlyBudgets.value.find((budget) => budget.id === id);

  const getBudgetIndex = (id: string): number =>
    monthlyBudgets.value.findIndex((budget) => budget.id === id) + 1;

  const getBudgetColor = (id: string): string =>
    globalOptions.colorPalette[getBudgetIndex(id) % globalOptions.colorPalette.length];

  const getBudgetName = (id: string): string =>
    id === constants.DEFAULT
      ? constants.NAME_MIN_BUDGET
      : `${constants.BUDGET} ${getBudgetIndex(id)}`;

  const getBudgetAbsoluteRate = (id: string): string => {
    const budget = getBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };

  const refinancingScenarioPayment = (
    parentLoan: UIDebtLoan,
    scenarioLoan: UIDebtLoan
  ): number =>
    state.refinancingUseHighestPayment.value
      ? Math.max(scenarioLoan.minPayment, parentLoan.minPayment)
      : scenarioLoan.minPayment;

  // Refinancing schedules
  const refinancingSchedules: ComputedRef<
    Record<string, Record<string, PaymentScenario>>
  > = computed(() => {
    const schedules: Record<string, Record<string, PaymentScenario>> = {};
    Object.entries(state.refinancingScenarios.value).forEach(
      ([parentLoanId, scenarios]) => {
        const parentLoan = getLoan(parentLoanId)!;
        schedules[parentLoanId] = {};
        scenarios.forEach((scenario) => {
          const payment = refinancingScenarioPayment(parentLoan, scenario);
          const biScenario = toBigIntLoan(scenario);
          const rawBiPayment = BigInt(Math.round(payment * 100));
          const biPayment = rawBiPayment < biScenario.minPayment ? biScenario.minPayment : rawBiPayment;
          const paymentSchedule = lensLoansPaymentSchedule(
            payments.payLoans(
              [biScenario],
              biPayment,
              false,
              0
            )
          );
          schedules[parentLoanId][scenario.id] = {
            paymentAmount: payment,
            paymentSchedule: toFloatSchedule(paymentSchedule),
          };
        });
      }
    );
    return schedules;
  });

  // Payment scenarios (deflated when CYM mode is enabled)
  const paymentScenarios: ComputedRef<Record<string, PaymentScenario>> = computed(
    () => {
      const scenarios: Record<string, PaymentScenario> = {};
      monthlyBudgets.value.forEach((budget) => {
        const biSchedule = lensLoansPaymentSchedule(nominalPaymentBiScenarios.value[budget.id]);
        scenarios[budget.id] = {
          paymentAmount: budget.relative,
          paymentSchedule: toFloatSchedule(biSchedule),
        };
      });
      return scenarios;
    }
  );

  const paymentSchedules: ComputedRef<
    Record<string, Record<string, paymentTypes.PaymentSchedule>>
  > = computed(() => {
    const schedules: Record<
      string,
      Record<string, paymentTypes.PaymentSchedule>
    > = {};

    loansWithTotals.value.forEach((loanItem: UIDebtLoan) => {
      schedules[loanItem.id] = {};
    });

    Object.keys(schedules).forEach((loanId: string) => {
      Object.keys(paymentScenarios.value).forEach((budgetId) => {
        const schedule = paymentScenarios.value[budgetId];
        schedules[loanId][budgetId] = { ...schedule.paymentSchedule[loanId] };
      });
    });
    return schedules;
  });

  // Schedule lookup & summary getters
  const getPaymentSchedule = (
    loanId: string,
    budgetId: string
  ): paymentTypes.PaymentSchedule => {
    const schedules = paymentSchedules.value[loanId];
    if (schedules && schedules[budgetId]) {
      return schedules[budgetId];
    }
    for (const [parentLoanId, scenarios] of Object.entries(state.refinancingScenarios.value)) {
      const scenario = scenarios.find((s) => s.id === loanId);
      if (scenario) {
        const budget = getBudget(budgetId);
        if (!budget || budget.relative === 0) {
          const cached = refinancingSchedules.value[parentLoanId]?.[scenario.id]?.paymentSchedule?.[scenario.id];
          if (cached) return cached;
        }
        const parentLoan = getLoan(parentLoanId);
        if (parentLoan) {
          const basePayment = refinancingScenarioPayment(parentLoan, scenario);
          const totalPayment = basePayment + (budget?.relative || 0);
          const biScenario = toBigIntLoan(scenario);
          const rawBiPayment = BigInt(Math.round(totalPayment * 100));
          const biPayment = rawBiPayment < biScenario.minPayment ? biScenario.minPayment : rawBiPayment;
          const biSchedule = lensLoansPaymentSchedule(
            payments.payLoans(
              [biScenario],
              biPayment,
              false,
              0
            )
          );
          return toFloatSchedule(biSchedule)[scenario.id];
        }
      }
    }
    return {
      lifetimeInterest: 0,
      lifetimePrincipal: 0,
      amortizationSchedule: [],
    } as any;
  };

  const getNominalPaymentSchedule = (
    loanId: string,
    budgetId: string
  ): paymentTypes.PaymentSchedule => {
    const nominalScenario = nominalPaymentBiScenarios.value[budgetId];
    if (nominalScenario && nominalScenario[loanId]) {
      return toFloatSinglePaymentSchedule(nominalScenario[loanId]);
    }
    for (const [parentLoanId, scenarios] of Object.entries(state.refinancingScenarios.value)) {
      const scenario = scenarios.find((s) => s.id === loanId);
      if (scenario) {
        const parentLoan = getLoan(parentLoanId);
        if (parentLoan) {
          const budget = getBudget(budgetId);
          const basePayment = refinancingScenarioPayment(parentLoan, scenario);
          const totalPayment = basePayment + (budget?.relative || 0);
          const biScenario = toBigIntLoan(scenario);
          const rawBiPayment = BigInt(Math.round(totalPayment * 100));
          const biPayment = rawBiPayment < biScenario.minPayment ? biScenario.minPayment : rawBiPayment;
          const biSchedule = payments.payLoans([biScenario], biPayment, false, 0);
          return toFloatSinglePaymentSchedule(biSchedule[scenario.id]);
        }
      }
    }
    return {
      lifetimeInterest: 0,
      lifetimePrincipal: 0,
      amortizationSchedule: [],
    } as any;
  };

  const getNumPayments = (loanId: string, budgetId: string): number =>
    getPaymentSchedule(loanId, budgetId).amortizationSchedule.length;

  const getLifetimeInterest = (loanId: string, budgetId: string): number =>
    Number(getPaymentSchedule(loanId, budgetId).lifetimeInterest);

  const getEffectiveInterestRate = (
    loanId: string,
    budgetId: string
  ): number | null => {
    const matchedLoan =
      loansWithScenarios.value.find((l) => l.id === loanId) || getLoan(loanId);
    const initialBalance =
      loanId === constants.TOTALS
        ? totalCurrentBalance.value
        : Number(matchedLoan?.currentBalance || 0);
    if (!(initialBalance > 0)) return null;
    const schedule = getPaymentSchedule(loanId, budgetId);
    const baselineSchedule =
      budgetId === constants.DEFAULT
        ? schedule
        : getPaymentSchedule(loanId, constants.DEFAULT);
    const baselinePeriods =
      baselineSchedule.amortizationSchedule.length ||
      schedule.amortizationSchedule.length;
    return calculateEquivalentBaselineApr(
      initialBalance,
      schedule,
      baselinePeriods,
      constants.PERIODS_PER_YEAR
    );
  };

  const getInterestUpToPeriod = (
    loanId: string,
    budgetId: string,
    period: number
  ): number =>
    getPaymentSchedule(loanId, budgetId)
      .amortizationSchedule.slice(0, period)
      .reduce((acc, record) => acc + Math.round(Number(record.interest) * 100), 0) / 100;

  const getNominalInterestUpToPeriod = (
    loanId: string,
    budgetId: string,
    period: number
  ): number =>
    getNominalPaymentSchedule(loanId, budgetId)
      .amortizationSchedule.slice(0, period)
      .reduce((acc, record) => acc + Math.round(Number(record.interest) * 100), 0) / 100;

  return {
    rawTotalMinPayment,
    roundedTotalMinPayment,
    totalMaxPeriods,
    totalMaxPeriodsPerYear,
    totalMaxTermInYears,
    totalMinPayment,
    totalPrincipal,
    totalCurrentBalance,
    totalFees,
    monthlyBudgets,
    nominalPaymentBiScenarios,
    totalEffectiveInterestRate,
    totalsAsALoan,
    loansWithTotals,
    loansWithScenarios,
    getLoan,
    getLoanIndex,
    getLoanName,
    getBudget,
    getBudgetIndex,
    getBudgetColor,
    getBudgetName,
    getBudgetAbsoluteRate,
    refinancingScenarioPayment,
    refinancingSchedules,
    paymentScenarios,
    paymentSchedules,
    getPaymentSchedule,
    getNominalPaymentSchedule,
    getNumPayments,
    getLifetimeInterest,
    getEffectiveInterestRate,
    getInterestUpToPeriod,
    getNominalInterestUpToPeriod,
  };
};

export type DebtonateSchedulesSlice = ReturnType<typeof useDebtonateSchedules>;
