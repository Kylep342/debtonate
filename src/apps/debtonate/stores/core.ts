import { scaleLinear, scaleTime, type ScaleLinear, type ScaleTime } from 'd3-scale';
import { inflation, loan, payments, paymentTypes, sorting } from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, Ref, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import keys from '@/apps/debtonate/constants/keys';
import { PaymentScenario, UIDebtLoan } from '@/apps/debtonate/types/core';
import { computeStateHash } from '@/apps/shared/functions/export';
import { generateId } from '@/apps/shared/functions/id';
import { calculateEquivalentBaselineApr } from '@/apps/shared/functions/rates';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';
import {
  Arc,
  ChartSeries,
  DonutGraphContent,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export interface DebtonateCoreState {
  budgetDetailsPanelActive: Ref<boolean>;
  budgetFormActive: Ref<boolean>;
  budgets: Ref<Budget[]>;
  currentBudgetId: Ref<string | null>;
  currentLoanId: Ref<string | null>;
  loanDetailsPanelActive: Ref<boolean>;
  loanFormActive: Ref<boolean>;
  loans: Ref<UIDebtLoan[]>;
  minimumBudget: Budget;
  optionsFormActive: Ref<boolean>;
  reducePayments: Ref<boolean>;
  refinancingFormActive: Ref<boolean>;
  refinancingScenarios: Ref<Record<string, UIDebtLoan[]>>;
  refinancingUseHighestPayment: Ref<boolean>;
  roundingEnabled: Ref<boolean>;
  roundingScale: Ref<number>;
  selectedLoanId: Ref<string | null>;
  snowballSort: Ref<boolean>;
  timeTravelPeriod: Ref<number | null>;
  viewPhase: Ref<string>;
}

export interface DebtonateCoreGetters {
  amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  >;
  balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  budgetFormTitle: ComputedRef<string>;
  cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>>;
  debtonateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>>;
  graphs: ComputedRef<Record<string, GraphConfig>>;
  graphXScale: ComputedRef<() => ScaleTime<number, number, any> | ScaleLinear<number, number, any>>;
  interestPaidGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  interestSavedGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  loanCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  loanFormTitle: ComputedRef<string>;
  loansWithScenarios: ComputedRef<UIDebtLoan[]>;
  loansWithTotals: ComputedRef<UIDebtLoan[]>;
  monthlyBudgets: ComputedRef<MonthlyBudget[]>;
  paymentScenarios: ComputedRef<Record<string, PaymentScenario>>;
  paymentSchedules: ComputedRef<
    Record<string, Record<string, paymentTypes.PaymentSchedule>>
  >;
  paymentValueGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  percentOfPaymentAsPrincipalGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  periodLabel: ComputedRef<string>;
  rawTotalMinPayment: ComputedRef<number>;
  refinancingFormTitle: ComputedRef<string>;
  repatriateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>>;
  refinancingSchedules: ComputedRef<
    Record<string, Record<string, PaymentScenario>>
  >;
  roundedTotalMinPayment: ComputedRef<number>;
  stateHash: ComputedRef<string>;
  totalCurrentBalance: ComputedRef<number>;
  totalEffectiveInterestRate: ComputedRef<number>;
  totalFees: ComputedRef<number>;
  totalMaxPeriods: ComputedRef<number>;
  totalMaxPeriodsPerYear: ComputedRef<number>;
  totalMaxTermInYears: ComputedRef<number>;
  totalMinPayment: ComputedRef<number>;
  totalPrincipal: ComputedRef<number>;
  totalsAsALoan: ComputedRef<UIDebtLoan>;
}

export interface DebtonateCoreActions {
  amortizationTableRows: (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ) => Record<string, string>[];
  amortizationTableTotals: (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ) => Record<string, string>;
  avalanche: () => UIDebtLoan[];
  buildAmortizationTableSubtitle: (
    loan: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ) => string;
  buildAmortizationTableTitle: (
    loan: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ) => string;
  buildLoanSubtitle: (loan: loan.ILoan | UIDebtLoan) => string;
  clearState: () => void;
  getBudgetComparativeAnalysis: (
    budgetId: string
  ) => Record<string, Record<string, any>>;
  getLoanComparativeAnalysis: (
    loanId: string
  ) => Record<string, Record<string, any>>;
  getRefinancingComparativeAnalysis: (
    parentLoanId: string,
    budgetId?: string
  ) => Record<string, Record<string, any>>;
  createBudget: (proposedBudget: number) => string;
  createLoan: (
    principal: number,
    interestRate: number,
    termInYears: number,
    name: string,
    currentBalance: number,
    fees: number
  ) => string;
  createRefinanceScenario: (
    parentLoanId: string,
    principal: number,
    interestRate: number,
    termInYears: number,
    name: string,
    fees: number
  ) => string;
  deleteBudget: (id: string) => void;
  deleteLoan: (id: string) => void;
  deleteRefinancingScenario: (parentLoanId: string, scenarioId: string) => void;
  editBudget: (id: string) => void;
  editLoan: (id: string) => void;
  exitBudgetForm: () => void;
  exitLoanForm: () => void;
  exitOptionsForm: () => void;
  exitRefinancingForm: () => void;
  exportState: () => Record<string, any>;
  getBudget: (id: string) => MonthlyBudget | undefined;
  getBudgetColor: (id: string) => string;
  getBudgetIndex: (id: string) => number;
  getBudgetName: (id: string) => string;
  getEffectiveInterestRate: (loanId: string, budgetId: string) => number | null;
  getInterestUpToPeriod: (
    loanId: string,
    budgetId: string,
    period: number
  ) => number;
  getLifetimeInterest: (loanId: string, budgetId: string) => number;
  getLoan: (id: string) => UIDebtLoan | undefined;
  getLoanIndex: (id: string) => number;
  getLoanName: (id: string) => string;
  getNumPayments: (loanId: string, budgetId: string) => number;
  getPaymentSchedule: (
    loanId: string,
    budgetId: string
  ) => paymentTypes.PaymentSchedule;
  getNominalPaymentSchedule: (
    loanId: string,
    budgetId: string
  ) => paymentTypes.PaymentSchedule;
  importState: (data: Record<string, any>) => void;
  loadState: () => void;
  openBudgetForm: () => void;
  openLoanForm: () => void;
  openOptionsForm: () => void;
  refinanceLoan: (id: string) => void;
  refinancingScenarioName: (parentLoanId: string, name: string) => string;
  refinancingScenarioPayment: (
    parentLoan: UIDebtLoan,
    loan: UIDebtLoan
  ) => number;
  saveState: () => void;
  setSelectedLoanId: (id: string | null) => void;
  setTimeTravelPeriod: (period: number | null) => void;
  setPhase: (phase: string) => void;
  setRoundingScale: (newScale: number) => void;
  snowball: () => UIDebtLoan[];
  sortLoans: () => void;
  toggleAvalancheSort: () => void;
  toggleReducePayments: () => void;
  toggleRefinancingUseHighestPayment: () => void;
  toggleRounding: (scale: number) => void;
  toggleSnowballSort: () => void;
  unviewBudget: () => void;
  unviewLoan: () => void;
  viewBudget: (id: string) => void;
  viewLoan: (id: string) => void;
}

// MAPPING UTILITIES
function toBigIntLoan(uiLoan: UIDebtLoan): loan.Loan {
  const biLoan = new loan.Loan(
    BigInt(Math.round(uiLoan.principal * 100)),
    BigInt(Math.round(uiLoan.annualRate * 1_000_000)),
    uiLoan.periodsPerYear,
    uiLoan.termInYears,
    uiLoan.name,
    BigInt(Math.round(uiLoan.currentBalance * 100)),
    BigInt(Math.round(uiLoan.fees * 100))
  );
  biLoan.id = uiLoan.id;
  return biLoan;
}

function toUILoan(biLoan: loan.Loan): UIDebtLoan {
  return {
    id: biLoan.id,
    name: biLoan.name,
    principal: Number(biLoan.principal) / 100,
    annualRate: Number(biLoan.annualRate) / 1_000_000,
    periodsPerYear: biLoan.periodsPerYear,
    termInYears: biLoan.termInYears,
    periodicRate: biLoan.periodicRate,
    periods: biLoan.periods,
    minPayment: Number(biLoan.minPayment) / 100,
    currentBalance: Number(biLoan.currentBalance) / 100,
    fees: Number(biLoan.fees) / 100,
  };
}

function toFloatSinglePaymentSchedule(entry: any): any {
  return {
    lifetimeInterest: Number(entry.lifetimeInterest) / 100,
    lifetimePrincipal: Number(entry.lifetimePrincipal) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      principal: Number(record.principal) / 100,
      interest: Number(record.interest) / 100,
      principalRemaining: Number(record.principalRemaining) / 100,
    })),
  };
}

function toFloatSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSinglePaymentSchedule(biSchedule[key]);
  });
  return floatSchedule;
}

export const useDebtonateCoreStore = defineStore('debtonateCore', () => {
  // dependent stores

  const globalOptions = useGlobalOptionsStore();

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

  /** STATE */

  const budgetDetailsPanelActive: Ref<boolean> = ref(false);
  const budgetFormActive: Ref<boolean> = ref(false);
  const budgets: Ref<Budget[]> = ref([]);
  const currentBudgetId: Ref<string | null> = ref(null);
  const currentLoanId: Ref<string | null> = ref(null);
  const loanDetailsPanelActive: Ref<boolean> = ref(false);
  const loanFormActive: Ref<boolean> = ref(false);
  const loans: Ref<UIDebtLoan[]> = ref([]);
  const minimumBudget: Budget = { id: constants.DEFAULT, relative: 0 };
  const optionsFormActive: Ref<boolean> = ref(false);
  const reducePayments: Ref<boolean> = ref(true);
  const refinancingFormActive: Ref<boolean> = ref(false);
  const refinancingScenarios: Ref<Record<string, UIDebtLoan[]>> = ref({});
  const refinancingUseHighestPayment: Ref<boolean> = ref(false);
  const roundingEnabled: Ref<boolean> = ref(false);
  const roundingScale: Ref<number> = ref(100);
  const selectedLoanId: Ref<string | null> = ref(constants.TOTALS);
  const snowballSort: Ref<boolean> = ref(false);
  const timeTravelPeriod: Ref<number | null> = ref(null);
  const viewPhase: Ref<string> = ref(constants.PHASE_DEBTONATE);

  /** GETTERS */

  // total values across all instruments
  const rawTotalMinPayment: ComputedRef<number> = computed(() =>
    loans.value.reduce((minPayment, loan) => minPayment + loan.minPayment, 0)
  );

  const roundedTotalMinPayment: ComputedRef<number> = computed(
    () =>
      rawTotalMinPayment.value +
      (roundingScale.value - (rawTotalMinPayment.value % roundingScale.value))
  );

  const totalMaxPeriods: ComputedRef<number> = computed(() =>
    loans.value.reduce(
      (curMax, loan) => Math.max(curMax, loan.periodsPerYear * loan.termInYears),
      0
    )
  );

  const totalMaxPeriodsPerYear: ComputedRef<number> = computed(() =>
    loans.value.reduce(
      (curMax, loan) => Math.max(curMax, loan.periodsPerYear),
      0
    )
  );

  const totalMaxTermInYears: ComputedRef<number> = computed(() =>
    loans.value.reduce((curMax, loan) => Math.max(curMax, loan.termInYears), 0)
  );

  const totalMinPayment: ComputedRef<number> = computed(() =>
    roundingEnabled.value ? roundedTotalMinPayment.value : rawTotalMinPayment.value
  );

  const totalPrincipal: ComputedRef<number> = computed(() =>
    loans.value.reduce((totalPrincipal, loan) => totalPrincipal + loan.principal, 0)
  );

  const totalCurrentBalance: ComputedRef<number> = computed(() =>
    loans.value.reduce(
      (totalBalance, loan) => totalBalance + loan.currentBalance,
      0
    )
  );

  const totalFees: ComputedRef<number> = computed(() =>
    loans.value.reduce((totalFees, loan) => totalFees + loan.fees, 0)
  );

  // Budgets
  const monthlyBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [...budgets.value, minimumBudget].map((budget) => ({
      ...budget,
      absolute: budget.relative + totalMinPayment.value,
    }))
  );

  // Payments (nominal baseline and budget schedules)
  const nominalPaymentBiScenarios: ComputedRef<
    Record<string, paymentTypes.LoansPaymentSchedule>
  > = computed(() => {
    const scenarios: Record<string, paymentTypes.LoansPaymentSchedule> = {};
    const biLoans = loans.value.map(toBigIntLoan);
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
        reducePayments.value,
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

  // Loans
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
    ...loans.value,
  ]);

  const loansWithScenarios: ComputedRef<UIDebtLoan[]> = computed(() => {
    const list: UIDebtLoan[] = [];
    loansWithTotals.value.forEach((loanItem) => {
      list.push(loanItem);
      const scenarios = refinancingScenarios.value[loanItem.id];
      if (scenarios && scenarios.length > 0) {
        list.push(...scenarios);
      }
    });
    return list;
  });

  // Refinancing
  const refinancingSchedules: ComputedRef<
    Record<string, Record<string, PaymentScenario>>
  > = computed(() => {
    const schedules = <Record<string, Record<string, PaymentScenario>>>{};
    Object.entries(refinancingScenarios.value).forEach(
      ([parentLoanId, scenarios]) => {
        const parentLoan = getLoan(parentLoanId)!;
        schedules[parentLoanId] = <Record<string, PaymentScenario>>{};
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
          schedules[parentLoanId][scenario.id] = <PaymentScenario>{
            paymentAmount: payment,
            paymentSchedule: toFloatSchedule(paymentSchedule),
          };
        });
      }
    );
    return schedules;
  });

  const getRefinancingComparativeAnalysis = (
    parentLoanId: string,
    budgetId: string = constants.DEFAULT
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const parentLoan = getLoan(parentLoanId);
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

    metrics.forEach(metric => {
      analysis[metric] = {};
    });

    const budget = getBudget(budgetId);
    const extraPayment = budget?.relative || 0;
    const scenarios = [parentLoan, ...(refinancingScenarios.value[parentLoanId] || [])];

    scenarios.forEach(scenario => {
      const schedule = getPaymentSchedule(scenario.id, budgetId);
      const principal = scenario.currentBalance;
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const interest = Number(schedule.lifetimeInterest);
      const fees = scenario.fees || 0;
      const total = paidPrincipal + interest + fees;
      const basePayment = scenario.id === parentLoanId
        ? parentLoan.minPayment
        : refinancingScenarioPayment(parentLoan, scenario);
      const monthlyPayment = basePayment + extraPayment;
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

  const repatriateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    return getRefinancingComparativeAnalysis(selectedLoanId.value || constants.TOTALS, constants.DEFAULT);
  });

  const getLoanComparativeAnalysis = (loanId: string): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const isTotals = loanId === constants.TOTALS;
    const loan = isTotals
      ? null
      : getLoan(loanId) || loansWithScenarios.value.find((s) => s.id === loanId);
    if (!isTotals && !loan) return analysis;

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

    metrics.forEach(metric => {
      analysis[metric] = {};
    });

    const principal = isTotals ? totalCurrentBalance.value : (loan?.currentBalance || 0);
    const rateStr = isTotals ? '-' : globalOptions.Percent(Number(loan?.annualRate || 0) * 100);
    const fees = isTotals ? totalFees.value : (loan?.fees || 0);

    monthlyBudgets.value.forEach(budget => {
      const schedule = getPaymentSchedule(loanId, budget.id);
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const interest = Number(schedule.lifetimeInterest);
      const total = paidPrincipal + interest + fees;
      const payoffPeriods = schedule.amortizationSchedule.length;
      const constantPayment = isTotals ? budget.absolute : ((loan?.minPayment || 0) + budget.relative);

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
    const budget = getBudget(budgetId);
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

    metrics.forEach(metric => {
      analysis[metric] = {};
    });

    const items = viewPhase.value === constants.PHASE_REPATRIATE
      ? loansWithScenarios.value
      : loansWithTotals.value;

    items.forEach(loanItem => {
      const schedule = getPaymentSchedule(loanItem.id, budgetId);
      const isTotals = loanItem.id === constants.TOTALS;
      const principal = isTotals ? totalCurrentBalance.value : loanItem.currentBalance;
      const paidPrincipal = globalOptions.deflateAllMoney
        ? Number(schedule.lifetimePrincipal)
        : principal;
      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(loanItem.annualRate) * 100);
      const fees = isTotals ? totalFees.value : (loanItem.fees || 0);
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

  const debtonateTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    return getLoanComparativeAnalysis(selectedLoanId.value || constants.TOTALS);
  });

  // String builders
  const budgetFormTitle: ComputedRef<string> = computed(() =>
    currentBudgetId.value && budgetFormActive.value
      ? `Editing ${getBudgetName(currentBudgetId.value)}`
      : 'Creating a Budget'
  );

  const loanFormTitle: ComputedRef<string> = computed(() =>
    currentLoanId.value && loanFormActive.value
      ? `Editing ${getLoanName(currentLoanId.value)}`
      : 'Creating a Loan'
  );

  const refinancingFormTitle: ComputedRef<string> = computed(() =>
    currentLoanId.value && refinancingFormActive.value
      ? `Refinancing ${getLoanName(currentLoanId.value)}`
      : 'Refinancing'
  );

  // Payment scenarios (deflated when CYM mode is enabled)
  const paymentScenarios: ComputedRef<Record<string, PaymentScenario>> = computed(
    () => {
      const scenarios: Record<string, PaymentScenario> = {};
      monthlyBudgets.value.forEach((budget) => {
        const biSchedule = lensLoansPaymentSchedule(nominalPaymentBiScenarios.value[budget.id]);
        scenarios[budget.id] = <PaymentScenario>{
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

    loansWithTotals.value.forEach((loan: UIDebtLoan) => {
      schedules[loan.id] = <Record<string, paymentTypes.PaymentSchedule>>{};
    });

    Object.keys(schedules).forEach((loanId: string) => {
      Object.keys(paymentScenarios.value).forEach((budgetId) => {
        const schedule = paymentScenarios.value[budgetId];
        schedules[loanId][budgetId] = { ...schedule.paymentSchedule[loanId] };
      });
    });
    return schedules;
  });

  // ease-of-use getters over computed values
  const periodLabel: ComputedRef<string> = computed(() =>
    globalOptions.periodsAsDates ? 'Payment Date' : 'Payment Number'
  );

  // Graphing
  const graphXScale: ComputedRef<() => ScaleTime<number, number, any> | ScaleLinear<number, number, any>> = computed(() =>
    globalOptions.periodsAsDates ? scaleTime : scaleLinear
  );

  const isInflationHoverActive: ComputedRef<boolean> = computed(
    () => globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n
  );

  const getBudgetHoverLineName = (id: string, period?: number): string => {
    const base = getBudgetAbsoluteRate(id);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const budget = getBudget(id);
    if (!budget) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    const deflated = globalOptions.deflate(budget.absolute, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(budget.absolute)})`;
  };

  const getNominalInterestUpToPeriod = (
    loanId: string,
    budgetId: string,
    period: number
  ): number =>
    getNominalPaymentSchedule(loanId, budgetId)
      .amortizationSchedule.slice(0, period)
      .reduce((acc, record) => acc + Math.round(Number(record.interest) * 100), 0) / 100;

  // graph data
  const balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(
    () => {
      const graphs = <Graphs<LineGraphContent>>{};
      const trackNominal = isInflationHoverActive.value;
      loansWithTotals.value.forEach((loan: UIDebtLoan) => {
        graphs[loan.id] = <LineGraphContent>{
          config: {
            minX: 1,
            minY: 0,
            maxX: getNumPayments(loan.id, constants.DEFAULT),
            maxY: getLoan(loan.id)!.currentBalance,
          },
          lines: <ChartSeries<Point>>{},
        };
        monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const nomSchedule = trackNominal
            ? getNominalPaymentSchedule(loan.id, budget.id).amortizationSchedule
            : undefined;
          getPaymentSchedule(loan.id, budget.id).amortizationSchedule.forEach(
            (record: paymentTypes.PaymentRecord, idx: number) => {
              const pt: Point = { x: record.period, y: Number(record.principalRemaining) };
              if (trackNominal && nomSchedule?.[idx]) {
                pt.nominalY = Number(nomSchedule[idx].principalRemaining);
              }
              line.push(pt);
            }
          );
          graphs[loan.id].lines[budget.id] = line;
        });
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'Balances',
        type: 'line',
        color: getBudgetColor,
        graphs: graphs,
        header: (loanId: string) =>
          `Balances over Time by Budget${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
        lineName: getBudgetAbsoluteRate,
        tooltipLineName: getBudgetHoverLineName,
        seriesLabel: () => 'Budget',
        valueLabel: () => 'Balance',
        subheader: () =>
          globalOptions.deflateAllMoney
            ? 'Compare accelerated debt elimination timelines in today\'s real purchasing power (CYM)'
            : 'Compare accelerated debt elimination timelines and debt-free milestones across payment plans',
        x: globalOptions.Period,
        xFormat: (x: number | Date) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => `Balance${globalOptions.cymSuffix}`,
        yScale: scaleLinear,
      };
    }
  );

  const budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(
    () => ({
      id: 'BudgetCardSummary',
      type: 'donut',
      color: getBudgetColor,
      header: (loanId: string) => `Cost Breakdown - ${getLoanName(loanId)}`,
      lineName: getBudgetAbsoluteRate,
      subheader: (loanId: string) => {
        const l = getLoan(loanId) || loansWithScenarios.value.find((s) => s.id === loanId);
        return l ? buildLoanSubtitle(l) : '';
      },
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Amount',
      yScale: scaleLinear,
    })
  );

  const loanCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(
    () => ({
      id: 'LoanCardSummary',
      type: 'donut',
      color: () => '#FFFFFF',
      header: (budgetId: string) =>
        `Cost Breakdown - ${getBudgetAbsoluteRate(budgetId)}`,
      lineName: getBudgetAbsoluteRate,
      subheader: (loanId: string) => {
        const l = getLoan(loanId) || loansWithScenarios.value.find((s) => s.id === loanId);
        return l ? buildLoanSubtitle(l) : '';
      },
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Amount',
      yScale: scaleLinear,
    })
  );

  const cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>> =
    computed(() => {
      const config = <Record<string, Record<string, Arc[]>>>{};
      loansWithScenarios.value.forEach((loan: UIDebtLoan) => {
        config[loan.id] = <Record<string, Arc[]>>{};
        monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
          const paymentSchedule = getPaymentSchedule(loan.id, budget.id);
          config[loan.id][budget.id] = <Arc[]>[
            <Arc>{
              label: 'Lifetime Interest',
              value: Number(paymentSchedule.lifetimeInterest),
              color: globalOptions.colorPalette[0],
            },
            <Arc>{
              label: 'Lifetime Principal',
              value: Number(paymentSchedule.lifetimePrincipal),
              color: globalOptions.colorPalette[2],
            },
          ];
        });
      });
      return config;
    });

  const interestSavedGraphs: ComputedRef<GraphConfig<LineGraphContent>> =
    computed(() => {
      const graphs = <Graphs<LineGraphContent>>{};
      const trackNominal = isInflationHoverActive.value;

      loansWithTotals.value.forEach((loan: UIDebtLoan) => {
        const lines = <ChartSeries<Point>>{};
        const maxX = getNumPayments(loan.id, constants.DEFAULT);
        const defaultInterest = getLifetimeInterest(loan.id, constants.DEFAULT);
        const nomDefaultSchedule = trackNominal
          ? getNominalPaymentSchedule(loan.id, constants.DEFAULT)
          : undefined;
        const nomDefaultInterest = nomDefaultSchedule
          ? Number(nomDefaultSchedule.lifetimeInterest)
          : undefined;

        monthlyBudgets.value
          .filter((budget: MonthlyBudget) => budget.id !== constants.DEFAULT)
          .forEach((budget: MonthlyBudget) => {
            const line: Point[] = [];
            const defaultRows = getPaymentSchedule(loan.id, constants.DEFAULT).amortizationSchedule;
            const budgetRows = getPaymentSchedule(loan.id, budget.id).amortizationSchedule;
            const nomBudgetRows = trackNominal
              ? getNominalPaymentSchedule(loan.id, budget.id).amortizationSchedule
              : undefined;
            const nomDefaultRows = nomDefaultSchedule?.amortizationSchedule;
            let defaultCumCents = 0;
            let budgetCumCents = 0;
            let nomDefaultCumCents = 0;
            let nomBudgetCumCents = 0;
            defaultRows.forEach(
              (record: paymentTypes.PaymentRecord, index: number) => {
                defaultCumCents += Math.round(Number(record.interest) * 100);
                if (budgetRows[index]) {
                  budgetCumCents += Math.round(Number(budgetRows[index].interest) * 100);
                }
                const pt: Point = {
                  x: record.period,
                  y: (defaultCumCents - budgetCumCents) / 100,
                };
                if (trackNominal) {
                  if (nomDefaultRows?.[index]) {
                    nomDefaultCumCents += Math.round(Number(nomDefaultRows[index].interest) * 100);
                  }
                  if (nomBudgetRows?.[index]) {
                    nomBudgetCumCents += Math.round(Number(nomBudgetRows[index].interest) * 100);
                  }
                  pt.nominalY = (nomDefaultCumCents - nomBudgetCumCents) / 100;
                }
                line.push(pt);
              }
            );
            lines[budget.id] = line;
          });

        // Benchmark reference line for interest paid on default payment (max ceiling line)
        const defaultInterestLine: Point[] = [];
        for (let p = 1; p <= maxX; p++) {
          const pt: Point = { x: p, y: defaultInterest };
          if (trackNominal && nomDefaultInterest !== undefined) {
            pt.nominalY = nomDefaultInterest;
          }
          defaultInterestLine.push(pt);
        }
        lines['default_interest_ref'] = defaultInterestLine;

        graphs[loan.id] = <LineGraphContent>{
          config: {
            minX: 1,
            minY: 0,
            maxX,
            maxY: defaultInterest,
          },
          lines,
        };
      });
      return <GraphConfig<LineGraphContent>>{
        id: 'InterestSaved',
        type: 'line',
        color: (id: string) =>
          id === 'default_interest_ref' ? '#a855f7' : getBudgetColor(id),
        strokeDasharray: (id: string) =>
          id === 'default_interest_ref' ? '5,5' : undefined,
        strokeWidth: (id: string) =>
          id === 'default_interest_ref' ? 2.5 : 2,
        graphs: graphs,
        header: (loanId: string) =>
          `Interest Saved over Time by Budget${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
        lineName: (id: string) => {
          if (id === 'default_interest_ref') {
            return 'Default Payment (Saved | Paid)';
          }
          return getBudgetAbsoluteRate(id);
        },
        tooltipLineName: (id: string, period?: number) => {
          if (id === 'default_interest_ref') {
            return 'Default Payment (Saved | Paid)';
          }
          return getBudgetHoverLineName(id, period);
        },
        seriesLabel: () => 'Budget / Metric',
        valueLabel: () => 'Saved | Paid',
        subheader: () =>
          globalOptions.deflateAllMoney
            ? 'Calculate cumulative real purchasing power saved and interest eliminated in today\'s dollars (CYM)'
            : 'Calculate cumulative dollars saved and interest expense eliminated compared to minimum payments',
        x: globalOptions.Period,
        xFormat: (x: number) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: (y: number, id?: string, period?: number) => {
          if (!id || typeof id !== 'string') {
            return globalOptions.Money(y);
          }
          if (id === 'default_interest_ref') {
            return `${globalOptions.Money(0)} | ${globalOptions.Money(y)}`;
          }
          const parentId = selectedLoanId.value || constants.TOTALS;
          const p = period !== undefined ? period : 0;
          const paid = getInterestUpToPeriod(parentId, id, p);
          return `${globalOptions.Money(y)} | ${globalOptions.Money(paid)}`;
        },
        tooltipYFormat: (y: number, id?: string, period?: number, anchorId?: string, point?: Point) => {
          if (!id || typeof id !== 'string') {
            return globalOptions.Money(y);
          }
          if (id === 'default_interest_ref') {
            const paidStr = isInflationHoverActive.value && point?.nominalY !== undefined
              ? formatMoneyWithAlt(y, point.nominalY)
              : globalOptions.Money(y);
            return `${globalOptions.Money(0)} | ${paidStr}`;
          }
          const parentId = anchorId || selectedLoanId.value || constants.TOTALS;
          const p = period !== undefined ? period : 0;
          const paid = getInterestUpToPeriod(parentId, id, p);
          if (isInflationHoverActive.value && point?.nominalY !== undefined) {
            const nomPaid = getNominalInterestUpToPeriod(parentId, id, p);
            const savedStr = point.nominalY === 0 && y === 0
              ? globalOptions.Money(0)
              : formatMoneyWithAlt(y, point.nominalY);
            const paidStr = nomPaid === 0 && paid === 0
              ? globalOptions.Money(0)
              : formatMoneyWithAlt(paid, nomPaid);
            return `${savedStr} | ${paidStr}`;
          }
          return `${globalOptions.Money(y)} | ${globalOptions.Money(paid)}`;
        },
        yLabel: () => `Interest Saved${globalOptions.cymSuffix}`,
        yScale: scaleLinear,
      };
    });

  const interestPaidGraphs: ComputedRef<
    GraphConfig<LineGraphContent>
  > = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    loansWithTotals.value.forEach((loan: UIDebtLoan) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMaxY = loan.currentBalance;

      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = getPaymentSchedule(loan.id, budget.id);
        const nomRows = trackNominal
          ? getNominalPaymentSchedule(loan.id, budget.id).amortizationSchedule
          : undefined;
        let cumInterest = 0;
        let nomCumInterest = 0;
        const line: Point[] = [];
        schedule.amortizationSchedule.forEach((record: paymentTypes.PaymentRecord, idx: number) => {
          cumInterest += Number(record.interest);
          const pt: Point = {
            x: record.period,
            y: cumInterest,
          };
          if (trackNominal && nomRows?.[idx]) {
            nomCumInterest += Number(nomRows[idx].interest);
            pt.nominalY = nomCumInterest;
          }
          line.push(pt);
        });
        lines[budget.id] = line;
        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, cumInterest);
      });

      // Benchmark reference line for loan principal
      const principalLine: Point[] = [];
      for (let p = 1; p <= overallMaxX; p++) {
        const pt: Point = { x: p, y: loan.currentBalance };
        if (trackNominal) {
          pt.nominalY = globalOptions.inflate(loan.currentBalance, p);
        }
        principalLine.push(pt);
      }
      lines['principal_ref'] = principalLine;

      graphs[loan.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'InterestPaid',
      type: 'line',
      color: (id: string) => (id === 'principal_ref' ? '#a855f7' : getBudgetColor(id)),
      strokeDasharray: (id: string) => (id === 'principal_ref' ? '5,5' : undefined),
      strokeWidth: (id: string) => (id === 'principal_ref' ? 2.5 : 2),
      graphs,
      header: (loanId: string) =>
        `Cumulative Interest Paid over Time by Budget${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
      lineName: (id: string) => {
        if (id === 'principal_ref') {
          const parentId = selectedLoanId.value || constants.TOTALS;
          const parentLoan = getLoan(parentId);
          const bal = parentLoan?.currentBalance || 0;
          return `Loan Principal (${globalOptions.Money(bal)})`;
        }
        return getBudgetAbsoluteRate(id);
      },
      tooltipLineName: (id: string, period?: number, anchorId?: string) => {
        if (id === 'principal_ref') {
          const parentId = anchorId || selectedLoanId.value || constants.TOTALS;
          const parentLoan = getLoan(parentId);
          const bal = parentLoan?.currentBalance || 0;
          return `Loan Principal (${globalOptions.Money(bal)})`;
        }
        return getBudgetHoverLineName(id, period);
      },
      seriesLabel: () => 'Budget / Metric',
      valueLabel: () => 'Interest Paid',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Quantify real inflation-adjusted lifetime borrowing costs in today\'s dollars (CYM)'
          : 'Quantify total lifetime borrowing costs and track how extra payments prevent interest from exceeding principal',
      x: globalOptions.Period,
      xFormat: (x: number) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Cumulative Interest Paid${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const percentOfPaymentAsPrincipalGraphs: ComputedRef<
    GraphConfig<LineGraphContent>
  > = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    // idea; toggle presence of lines as data with boolean k-v
    loansWithTotals.value.forEach((loan: UIDebtLoan) => {
      graphs[loan.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: 0,
          maxX: getNumPayments(loan.id, constants.DEFAULT),
          maxY: 100,
        },
        lines: <ChartSeries<Point>>{},
      };
      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        getPaymentSchedule(loan.id, budget.id).amortizationSchedule.forEach(
          (record: paymentTypes.PaymentRecord) => {
            line.push({
              x: record.period,
              y: (Number(record.principal) * 100) / (Number(record.principal) + Number(record.interest)),
            });
          }
        );
        graphs[loan.id].lines[budget.id] = line;
      });
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'PercentOfPaymentAsPrincipal',
      type: 'line',
      color: getBudgetColor,
      graphs: graphs,
      header: (loanId: string) =>
        `Percent of Payment as Principal over Time by Budget - ${getLoanName(
          loanId
        )}`,
      lineName: getBudgetAbsoluteRate,
      tooltipLineName: getBudgetHoverLineName,
      tooltipNote: () => globalOptions.graphHoverInflationNote,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Principal %',
      subheader: () =>
        'Track payment efficiency as amortization shifts monthly dollars from lender interest to loan principal',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yLabel: () => 'Percent of Payment to Principal',
      yFormat: globalOptions.Percent,
      yScale: scaleLinear,
    };
  });

  const getScenarioPaymentRate = (id: string, anchorId?: string): number => {
    const parentId = anchorId || selectedLoanId.value || constants.TOTALS;
    const parentLoan = getLoan(parentId);
    if (!parentLoan) return 0;
    if (id === parentId) {
      return parentLoan.minPayment;
    }
    return refinancingSchedules.value[parentId]?.[id]?.paymentAmount || 0;
  };

  const getScenarioLineName = (id: string, anchorId?: string): string => {
    const payment = getScenarioPaymentRate(id, anchorId);
    if (payment > 0) {
      const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
      return `${globalOptions.Money(payment)}/${suffix}`;
    }
    return id;
  };

  const getScenarioHoverLineName = (id: string, period?: number, anchorId?: string): string => {
    const base = getScenarioLineName(id, anchorId);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const payment = getScenarioPaymentRate(id, anchorId);
    if (payment <= 0) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    const deflated = globalOptions.deflate(payment, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(payment)})`;
  };

  const refinancingBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(
    () => {
      const graphs = <Graphs<LineGraphContent>>{};
      const trackNominal = isInflationHoverActive.value;

      loansWithTotals.value.forEach((parentLoan) => {
        const parentLoanId = parentLoan.id;
        const scenarios = [
          parentLoan,
          ...(refinancingScenarios.value[parentLoanId] || []),
        ];

        let maxX = 0;
        let maxY = 0;
        const lines: ChartSeries<Point> = {};

        scenarios.forEach((scenario) => {
          let schedule: paymentTypes.PaymentSchedule;
          if (scenario.id === parentLoanId) {
            schedule = getPaymentSchedule(parentLoanId, constants.DEFAULT);
          } else {
            schedule =
              refinancingSchedules.value[parentLoanId][scenario.id]
                .paymentSchedule[scenario.id];
          }
          const nomRows = trackNominal
            ? getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
            : undefined;

          maxX = Math.max(maxX, schedule.amortizationSchedule.length);
          maxY = Math.max(maxY, scenario.currentBalance);

          lines[scenario.id] = schedule.amortizationSchedule.map(
            (record: paymentTypes.PaymentRecord, idx: number) => {
              const pt: Point = {
                x: record.period,
                y: Number(record.principalRemaining),
              };
              if (trackNominal && nomRows?.[idx]) {
                pt.nominalY = Number(nomRows[idx].principalRemaining);
              }
              return pt;
            }
          );
        });

        graphs[parentLoanId] = <LineGraphContent>{
          config: {
            maxX,
            minY: 0,
            maxY,
          },
          lines,
        };
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'RefinancingBalances',
        type: 'line',
        color: (id: string) => {
          if (getLoan(id)) return globalOptions.colorPalette[0];
          for (const scenarios of Object.values(refinancingScenarios.value)) {
            const index = scenarios.findIndex((s) => s.id === id);
            if (index !== -1) {
              return globalOptions.colorPalette[
                (index + 1) % globalOptions.colorPalette.length
              ];
            }
          }
          return globalOptions.colorPalette[0];
        },
        graphs: graphs,
        header: (loanId: string) => `Balance Comparison${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
        lineName: (id: string) => getScenarioLineName(id),
        tooltipLineName: getScenarioHoverLineName,
        seriesLabel: () => 'Scenario',
        valueLabel: () => 'Balance',
        subheader: () =>
          globalOptions.deflateAllMoney
            ? 'Compare real debt elimination trajectories in today\'s dollars (CYM) between current terms and refinancing offers'
            : 'Compare payoff trajectory and debt elimination speed between current terms and refinancing offers',
        x: globalOptions.Period,
        xFormat: (x: number | Date) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => `Balance${globalOptions.cymSuffix}`,
        yScale: scaleLinear,
      };
    }
  );

  const refinancingInterestPaidGraphs: ComputedRef<
    GraphConfig<LineGraphContent>
  > = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(refinancingScenarios.value[parentLoanId] || []),
      ];

      let maxX = 0;
      let maxY = 0;
      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        let schedule: paymentTypes.PaymentSchedule;
        if (scenario.id === parentLoanId) {
          schedule = getPaymentSchedule(parentLoanId, constants.DEFAULT);
        } else {
          schedule =
            refinancingSchedules.value[parentLoanId][scenario.id]
              .paymentSchedule[scenario.id];
        }
        const nomRows = trackNominal
          ? getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
          : undefined;

        maxX = Math.max(maxX, schedule.amortizationSchedule.length);

        let cumulativeInterest = 0;
        let nomCumulativeInterest = 0;
        lines[scenario.id] = schedule.amortizationSchedule.map(
          (record: paymentTypes.PaymentRecord, idx: number) => {
            cumulativeInterest += Number(record.interest);
            const pt: Point = {
              x: record.period,
              y: cumulativeInterest,
            };
            if (trackNominal && nomRows?.[idx]) {
              nomCumulativeInterest += Number(nomRows[idx].interest);
              pt.nominalY = nomCumulativeInterest;
            }
            return pt;
          }
        );
        maxY = Math.max(maxY, cumulativeInterest);
      });

      graphs[parentLoanId] = <LineGraphContent>{
        config: {
          maxX,
          minY: 0,
          maxY,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'RefinancingInterestPaid',
      type: 'line',
      color: (id: string) => {
        if (getLoan(id)) return globalOptions.colorPalette[0];
        for (const scenarios of Object.values(refinancingScenarios.value)) {
          const index = scenarios.findIndex((s) => s.id === id);
          if (index !== -1) {
            return globalOptions.colorPalette[
              (index + 1) % globalOptions.colorPalette.length
            ];
          }
        }
        return globalOptions.colorPalette[0];
      },
      graphs: graphs,
      header: (loanId: string) =>
        `Interest Paid Comparison${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
      lineName: (id: string) => getScenarioLineName(id),
      tooltipLineName: getScenarioHoverLineName,
      seriesLabel: () => 'Scenario',
      valueLabel: () => 'Interest Paid',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Compare real inflation-adjusted lifetime interest expense (CYM) between your current loan and refinancing proposals'
          : 'Compare total lifetime interest expense between your current loan and new refinancing proposals',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Interest Paid${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const paymentValueGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    loansWithTotals.value.forEach((loan: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMaxY = 0;

      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const nomRows = trackNominal
          ? getNominalPaymentSchedule(loan.id, budget.id).amortizationSchedule
          : undefined;
        getPaymentSchedule(loan.id, budget.id).amortizationSchedule.forEach(
          (record: paymentTypes.PaymentRecord, idx: number) => {
            const paymentVal = Number(record.principal) + Number(record.interest);
            const pt: Point = { x: record.period, y: paymentVal };
            if (trackNominal && nomRows?.[idx]) {
              pt.nominalY = Number(nomRows[idx].principal) + Number(nomRows[idx].interest);
            }
            line.push(pt);
            overallMaxY = Math.max(overallMaxY, paymentVal);
          }
        );
        lines[budget.id] = line;
        if (line.length > 0) {
          overallMaxX = Math.max(overallMaxX, line[line.length - 1].x);
        }
      });

      graphs[loan.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'PaymentValue',
      type: 'line',
      color: getBudgetColor,
      graphs,
      header: (loanId: string) =>
        `Real Payment Value over Time${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
      lineName: getBudgetAbsoluteRate,
      tooltipLineName: getBudgetHoverLineName,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Payment Worth',
      subheader: () =>
        `See how ${globalOptions.Percent(globalOptions.inflationFactor)}/yr inflation erodes the real purchasing power of your constant monthly payment over time`,
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Payment Worth${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const refinancingPaymentValueGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(refinancingScenarios.value[parentLoanId] || []),
      ];

      let maxX = 0;
      let maxY = 0;
      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = scenario.id === parentLoanId
          ? getPaymentSchedule(parentLoanId, constants.DEFAULT)
          : refinancingSchedules.value[parentLoanId][scenario.id].paymentSchedule[scenario.id];
        const nomRows = trackNominal
          ? getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
          : undefined;

        maxX = Math.max(maxX, schedule.amortizationSchedule.length);
        lines[scenario.id] = schedule.amortizationSchedule.map(
          (record: paymentTypes.PaymentRecord, idx: number) => {
            const paymentVal = Number(record.principal) + Number(record.interest);
            maxY = Math.max(maxY, paymentVal);
            const pt: Point = { x: record.period, y: paymentVal };
            if (trackNominal && nomRows?.[idx]) {
              pt.nominalY = Number(nomRows[idx].principal) + Number(nomRows[idx].interest);
            }
            return pt;
          }
        );
      });

      graphs[parentLoanId] = <LineGraphContent>{
        config: {
          minX: 1,
          maxX,
          minY: 0,
          maxY: maxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'RefinancingPaymentValue',
      type: 'line',
      color: (id: string) => {
        if (getLoan(id)) return globalOptions.colorPalette[0];
        for (const scenarios of Object.values(refinancingScenarios.value)) {
          const index = scenarios.findIndex((s) => s.id === id);
          if (index !== -1) {
            return globalOptions.colorPalette[
              (index + 1) % globalOptions.colorPalette.length
            ];
          }
        }
        return globalOptions.colorPalette[0];
      },
      graphs,
      header: (loanId: string) =>
        `Real Payment Value Comparison${globalOptions.cymSuffix} - ${getLoanName(loanId)}`,
      lineName: (id: string) => getScenarioLineName(id),
      tooltipLineName: getScenarioHoverLineName,
      seriesLabel: () => 'Scenario',
      valueLabel: () => 'Payment Worth',
      subheader: () =>
        `Compare how ${globalOptions.Percent(globalOptions.inflationFactor)}/yr inflation reduces the real monthly payment burden of your current loan vs refinancing offers`,
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Payment Worth${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const graphs: ComputedRef<
    Record<string, GraphConfig<LineGraphContent>>
  > = computed((): Record<string, GraphConfig<LineGraphContent>> => {
    if (viewPhase.value === constants.PHASE_REPATRIATE) {
      return {
        [constants.GRAPH_BALANCES_OVER_TIME]: refinancingBalancesGraphs.value,
        [constants.GRAPH_INTEREST_PAID_OVER_TIME]:
          refinancingInterestPaidGraphs.value,
        ...(isInflationHoverActive.value
          ? { [constants.GRAPH_PAYMENT_VALUE_OVER_TIME]: refinancingPaymentValueGraphs.value }
          : {}),
      };
    }
    return {
      [constants.GRAPH_BALANCES_OVER_TIME]: balancesGraphs.value,
      [constants.GRAPH_INTEREST_PAID_OVER_TIME]: interestPaidGraphs.value,
      [constants.GRAPH_INTEREST_SAVED_OVER_TIME]: interestSavedGraphs.value,
      [constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL]:
        percentOfPaymentAsPrincipalGraphs.value,
      ...(isInflationHoverActive.value
        ? { [constants.GRAPH_PAYMENT_VALUE_OVER_TIME]: paymentValueGraphs.value }
        : {}),
    };
  });

  /** ACTIONS */

  // state management
  const clearState = () => {
    globalOptions.clearState();

    budgetDetailsPanelActive.value = false;
    budgetFormActive.value = false;
    budgets.value = [];
    currentBudgetId.value = null;
    currentLoanId.value = null;
    loanDetailsPanelActive.value = false;
    loanFormActive.value = false;
    loans.value = [];
    optionsFormActive.value = false;
    reducePayments.value = true;
    refinancingFormActive.value = false;
    refinancingScenarios.value = {};
    refinancingUseHighestPayment.value = false;
    roundingEnabled.value = false;
    roundingScale.value = 100;
    selectedLoanId.value = constants.TOTALS;
    snowballSort.value = true;
    timeTravelPeriod.value = null;
    viewPhase.value = constants.PHASE_DEBTONATE;
  };

  const importState = (data: Record<string, any>): void => {
    globalOptions.importState(data);

    const rawBudgets = data[keys.LS_BUDGETS] || data.budgets;
    if (rawBudgets) {
      budgets.value = rawBudgets;
    }

    const rawLoans = data[keys.LS_LOANS] || data.loans;
    if (rawLoans) {
      loans.value = rawLoans.map((storedLoan: any) => {
        const principalVal = Number(storedLoan.principal) || 0;
        const currentBalanceVal = Number(storedLoan.currentBalance ?? storedLoan.principal) || 0;
        const annualRateVal = Number(storedLoan.annualRate) || 0;
        const termInYearsVal = Number(storedLoan.termInYears) || 1;
        const feesVal = Number(storedLoan.fees ?? 0) || 0;
        const biLoan = new loan.Loan(
          BigInt(Math.round(principalVal * 100)),
          BigInt(Math.round(annualRateVal * 1_000_000)),
          constants.PERIODS_PER_YEAR,
          termInYearsVal,
          storedLoan.name ?? '',
          BigInt(Math.round(currentBalanceVal * 100)),
          BigInt(Math.round(feesVal * 100))
        );
        const uiLoan = toUILoan(biLoan);
        uiLoan.id = storedLoan.id;
        return uiLoan;
      });
    }

    const parsedScenarios = data[keys.LS_REFINANCING_SCENARIOS] ?? data.refinancingScenarios;
    if (parsedScenarios) {
      const reconstructedScenarios: Record<string, UIDebtLoan[]> = {};

      const loanIdsToLoad = [...loans.value.map((l) => l.id), constants.TOTALS];

      loanIdsToLoad.forEach((id) => {
        if (parsedScenarios[id]) {
          reconstructedScenarios[id] = (parsedScenarios[id] as any[]).map(
            (storedScenario: any) => {
              const principalVal = Number(storedScenario.principal) || 0;
              const currentBalanceVal = Number(storedScenario.currentBalance ?? storedScenario.principal) || 0;
              const annualRateVal = Number(storedScenario.annualRate) || 0;
              const termInYearsVal = Number(storedScenario.termInYears) || 1;
              const feesVal = Number(storedScenario.fees ?? 0) || 0;
              const biLoan = new loan.Loan(
                BigInt(Math.round(principalVal * 100)),
                BigInt(Math.round(annualRateVal * 1_000_000)),
                constants.PERIODS_PER_YEAR,
                termInYearsVal,
                storedScenario.name ?? '',
                BigInt(Math.round(currentBalanceVal * 100)),
                BigInt(Math.round(feesVal * 100))
              );
              const uiLoan = toUILoan(biLoan);
              uiLoan.id = storedScenario.id;
              return uiLoan;
            }
          );
        }
      });
      refinancingScenarios.value = reconstructedScenarios;
    }

    const importedReducePayments = data[keys.LS_REDUCE_PAYMENTS] ?? data.reducePayments;
    if (importedReducePayments !== undefined) {
      reducePayments.value = importedReducePayments;
    }

    const importedUseHighest = data[keys.LS_REFINANCING_USE_HIGHEST_PAYMENT]
      ?? data.refinancingUseHighestPayment;
    if (importedUseHighest !== undefined) {
      refinancingUseHighestPayment.value = importedUseHighest;
    }

    const importedRoundingEnabled = data[keys.LS_ROUNDING_ENABLED] ?? data.roundingEnabled;
    if (importedRoundingEnabled !== undefined) {
      roundingEnabled.value = importedRoundingEnabled;
    }

    const importedRoundingScale = data[keys.LS_ROUNDING_SCALE] ?? data.roundingScale;
    if (importedRoundingScale !== undefined) {
      roundingScale.value = importedRoundingScale;
    }

    const importedSnowballSort = data[keys.LS_SNOWBALL_SORT] ?? data.snowballSort;
    if (importedSnowballSort !== undefined) {
      snowballSort.value = importedSnowballSort;
    }

    const importedViewPhase = data[keys.LS_VIEW_PHASE] ?? data.viewPhase;
    if (importedViewPhase !== undefined) {
      viewPhase.value = importedViewPhase;
    }
  };

  const loadState = (): void => {
    globalOptions.loadState();
    const data: Record<string, any> = {};

    const storedBudgets = localStorage.getItem(keys.LS_BUDGETS);
    if (storedBudgets) data[keys.LS_BUDGETS] = JSON.parse(storedBudgets);

    const storedLoans = localStorage.getItem(keys.LS_LOANS);
    if (storedLoans) data[keys.LS_LOANS] = JSON.parse(storedLoans);

    const storedRefinancingScenarios = localStorage.getItem(
      keys.LS_REFINANCING_SCENARIOS
    );
    if (storedRefinancingScenarios) {
      data[keys.LS_REFINANCING_SCENARIOS] = JSON.parse(storedRefinancingScenarios);
    }

    const storedReducePayments = localStorage.getItem(keys.LS_REDUCE_PAYMENTS);
    if (storedReducePayments) {
      data[keys.LS_REDUCE_PAYMENTS] = JSON.parse(storedReducePayments);
    }

    const storedRefinancingUseHighestPayment = localStorage.getItem(
      keys.LS_REFINANCING_USE_HIGHEST_PAYMENT
    );
    if (storedRefinancingUseHighestPayment) {
      data[keys.LS_REFINANCING_USE_HIGHEST_PAYMENT] = JSON.parse(
        storedRefinancingUseHighestPayment
      );
    }

    const storedRoundingEnabled = localStorage.getItem(keys.LS_ROUNDING_ENABLED);
    if (storedRoundingEnabled) {
      data[keys.LS_ROUNDING_ENABLED] = JSON.parse(storedRoundingEnabled);
    }

    const storedRoundingScale = localStorage.getItem(keys.LS_ROUNDING_SCALE);
    if (storedRoundingScale) {
      data[keys.LS_ROUNDING_SCALE] = JSON.parse(storedRoundingScale);
    }

    const storedSnowballSort = localStorage.getItem(keys.LS_SNOWBALL_SORT);
    if (storedSnowballSort) {
      data[keys.LS_SNOWBALL_SORT] = JSON.parse(storedSnowballSort);
    }

    const storedViewPhase = localStorage.getItem(keys.LS_VIEW_PHASE);
    if (storedViewPhase) {
      data[keys.LS_VIEW_PHASE] = JSON.parse(storedViewPhase);
    }

    importState(data);
  };

  const saveState = (): void => {
    globalOptions.saveState();

    localStorage.setItem(keys.LS_BUDGETS, JSON.stringify(budgets.value));
    localStorage.setItem(keys.LS_LOANS, JSON.stringify(loans.value));
    localStorage.setItem(
      keys.LS_REDUCE_PAYMENTS,
      JSON.stringify(reducePayments.value)
    );
    localStorage.setItem(
      keys.LS_REFINANCING_USE_HIGHEST_PAYMENT,
      JSON.stringify(refinancingUseHighestPayment.value)
    );
    localStorage.setItem(
      keys.LS_REFINANCING_SCENARIOS,
      JSON.stringify(refinancingScenarios.value)
    );
    localStorage.setItem(
      keys.LS_ROUNDING_ENABLED,
      JSON.stringify(roundingEnabled.value)
    );
    localStorage.setItem(
      keys.LS_ROUNDING_SCALE,
      JSON.stringify(roundingScale.value)
    );
    localStorage.setItem(
      keys.LS_SNOWBALL_SORT,
      JSON.stringify(snowballSort.value)
    );
    localStorage.setItem(
      keys.LS_VIEW_PHASE,
      JSON.stringify(viewPhase.value)
    );
  };

  const exportState = () => ({
    ...globalOptions.exportState(),

    [keys.LS_BUDGETS]: budgets.value,
    [keys.LS_LOANS]: loans.value,
    [keys.LS_REDUCE_PAYMENTS]: reducePayments.value,
    [keys.LS_REFINANCING_SCENARIOS]: refinancingScenarios.value,
    [keys.LS_REFINANCING_USE_HIGHEST_PAYMENT]: refinancingUseHighestPayment.value,
    [keys.LS_ROUNDING_ENABLED]: roundingEnabled.value,
    [keys.LS_ROUNDING_SCALE]: roundingScale.value,
    [keys.LS_SNOWBALL_SORT]: snowballSort.value,
    [keys.LS_VIEW_PHASE]: viewPhase.value,
  });

  const stateHash: ComputedRef<string> = computed(() => computeStateHash(exportState()));

  // debtonate settings
  const setSelectedLoanId = (id: string | null): void => {
    selectedLoanId.value = id;
  };

  const setPhase = (phase: string): void => {
    if (viewPhase.value !== phase) {
      unviewBudget();
      unviewLoan();
      timeTravelPeriod.value = null;
      viewPhase.value = phase;
    }
  };

  const setTimeTravelPeriod = (period: number | null): void => {
    timeTravelPeriod.value = period;
  };

  const setRoundingScale = (newScale: number): void => {
    if (!Number.isNaN(newScale) && newScale > 0) {
      roundingScale.value = newScale;
    }
  };
  const toggleReducePayments = (): void => {
    reducePayments.value = !reducePayments.value;
  };
  const toggleRefinancingUseHighestPayment = (): void => {
    refinancingUseHighestPayment.value = !refinancingUseHighestPayment.value;
  };
  const toggleRounding = (scale: number): void => {
    roundingEnabled.value = !roundingEnabled.value;
    if (roundingEnabled.value) {
      setRoundingScale(scale);
    }
  };
  const avalanche = (): UIDebtLoan[] => {
    const biLoans = loans.value.map(toBigIntLoan);
    const sortedBi = sorting.sortWith(
      sorting.sortWith(biLoans, sorting.snowball),
      sorting.avalanche
    );
    return sortedBi.map(bi => loans.value.find(ui => ui.id === bi.id)!);
  };
  const snowball = (): UIDebtLoan[] => {
    const biLoans = loans.value.map(toBigIntLoan);
    const sortedBi = sorting.sortWith(
      sorting.sortWith(biLoans, sorting.avalanche),
      sorting.snowball
    );
    return sortedBi.map(bi => loans.value.find(ui => ui.id === bi.id)!);
  };

  const sortLoans = (): void => {
    loans.value = snowballSort.value === true ? snowball() : avalanche();
  };

  const toggleAvalancheSort = (): void => {
    snowballSort.value = false;
    sortLoans();
  };

  const toggleSnowballSort = (): void => {
    snowballSort.value = true;
    sortLoans();
  };

  // Loans
  const getLoan = (id: string): UIDebtLoan | undefined =>
    loansWithTotals.value.find((loan) => loan.id === id);

  const deleteLoan = (id: string): void => {
    loans.value = loans.value.filter((loan) => loan.id !== id);
  };
  const editLoan = (id: string): void => {
    currentLoanId.value = id;
    openLoanForm();
  };
  const getLoanIndex = (id: string): number =>
    loansWithTotals.value.findIndex((loan) => loan.id === id);
  const getLoanName = (id: string): string => {
    const found = getLoan(id);
    if (found) return found.name;
    for (const scenarios of Object.values(refinancingScenarios.value)) {
      const scenario = scenarios.find((s) => s.id === id);
      if (scenario) return scenario.name;
    }
    return id;
  };
  const unviewLoan = () => {
    loanDetailsPanelActive.value = false;
    currentLoanId.value = null;
  };
  const viewLoan = (id: string): void => {
    currentLoanId.value = id;
    loanDetailsPanelActive.value = true;
  };

  // Budgets
  const getBudget = (id: string): MonthlyBudget | undefined =>
    monthlyBudgets.value.find((budget) => budget.id === id);

  const deleteBudget = (id: string): void => {
    budgets.value = budgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
  };
  const editBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };
  const getBudgetColor = (id: string): string =>
    globalOptions.colorPalette[getBudgetIndex(id) % globalOptions.colorPalette.length];
  const getBudgetIndex = (id: string): number =>
    monthlyBudgets.value.findIndex((budget) => budget.id === id) + 1;
  const getBudgetName = (id: string): string =>
    id === constants.DEFAULT
      ? constants.NAME_MIN_BUDGET
      : `${constants.BUDGET} ${getBudgetIndex(id)}`;
  const getBudgetAbsoluteRate = (id: string): string => {
    const budget = getBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };
  const unviewBudget = (): void => {
    budgetDetailsPanelActive.value = false;
    currentBudgetId.value = null;
  };
  const viewBudget = (id: string): void => {
    currentBudgetId.value = id;
    budgetDetailsPanelActive.value = true;
  };

  // Forms
  const openBudgetForm = (): void => {
    budgetFormActive.value = true;
  };
  const openLoanForm = (): void => {
    loanFormActive.value = true;
  };
  const openOptionsForm = (): void => {
    optionsFormActive.value = true;
  };
  const refinanceLoan = (id: string): void => {
    currentLoanId.value = id;
    refinancingFormActive.value = true;
  };
  const exitBudgetForm = (): void => {
    budgetFormActive.value = false;
    currentBudgetId.value = null;
  };
  const exitLoanForm = (): void => {
    loanFormActive.value = false;
    currentLoanId.value = null;
  };
  const exitOptionsForm = (): void => {
    optionsFormActive.value = false;
  };
  const exitRefinancingForm = (): void => {
    refinancingFormActive.value = false;
    if (!loanDetailsPanelActive.value) {
      currentLoanId.value = null;
    }
  };

  // Refinancing scenarios
  const refinancingScenarioPayment = (
    parentLoan: UIDebtLoan,
    loan: UIDebtLoan
  ): number =>
    refinancingUseHighestPayment.value
      ? Math.max(loan.minPayment, parentLoan.minPayment)
      : loan.minPayment;

  const refinancingScenarioName = (
    parentLoanId: string,
    name: string
  ): string =>
    name ||
    `Scenario ${refinancingScenarios.value[parentLoanId]?.length + 1 || 1}`;

  const createRefinanceScenario = (
    parentLoanId: string,
    principal: number,
    interestRate: number,
    termInYears: number,
    name: string,
    fees: number
  ): string => {
    const biLoan = new loan.Loan(
      BigInt(Math.round(principal * 100)),
      BigInt(Math.round(interestRate * 1_000_000)),
      constants.PERIODS_PER_YEAR,
      termInYears,
      refinancingScenarioName(parentLoanId, name),
      undefined,
      fees ? BigInt(Math.round(fees * 100)) : undefined
    );
    biLoan.id = generateId();
    const uiLoan = toUILoan(biLoan);
    if (refinancingScenarios.value[parentLoanId]) {
      refinancingScenarios.value[parentLoanId].push(uiLoan);
    } else {
      refinancingScenarios.value[parentLoanId] = [uiLoan];
    }
    return uiLoan.id;
  };

  const deleteRefinancingScenario = (
    parentLoanId: string,
    scenarioId: string
  ) => {
    refinancingScenarios.value[parentLoanId] = refinancingScenarios.value[
      parentLoanId
    ].filter((scenario) => scenario.id !== scenarioId);
  };

  // Creation functions

  // Budget
  const createBudget = (proposedBudget: number): string => {
    const budget = <Budget>{
      id: generateId(),
      relative: proposedBudget,
    };
    if (currentBudgetId.value && currentBudgetId.value !== constants.DEFAULT) {
      deleteBudget(currentBudgetId.value);
      currentBudgetId.value = null;
    }
    budgets.value.push(budget);
    budgets.value.sort((a: Budget, b: Budget) => b.relative - a.relative);
    return budget.id;
  };

  // Loan
  const createLoan = (
    principal: number,
    interestRate: number,
    termInYears: number,
    name: string,
    currentBalance: number,
    fees: number
  ): string => {
    const biLoan = new loan.Loan(
      BigInt(Math.round(principal * 100)),
      BigInt(Math.round(interestRate * 1_000_000)),
      constants.PERIODS_PER_YEAR,
      termInYears,
      name,
      currentBalance ? BigInt(Math.round(currentBalance * 100)) : undefined,
      fees ? BigInt(Math.round(fees * 100)) : undefined
    );
    biLoan.id = generateId();
    const uiLoan = toUILoan(biLoan);
    if (currentLoanId.value && currentLoanId.value !== constants.TOTALS) {
      deleteLoan(currentLoanId.value);
      currentLoanId.value = null;
    }
    loans.value.push(uiLoan);
    sortLoans();
    return uiLoan.id;
  };

  // ease-of-use getters over computed values
  const getPaymentSchedule = (
    loanId: string,
    budgetId: string
  ): paymentTypes.PaymentSchedule => {
    const schedules = paymentSchedules.value[loanId];
    if (schedules && schedules[budgetId]) {
      return schedules[budgetId];
    }
    for (const [parentLoanId, scenarios] of Object.entries(refinancingScenarios.value)) {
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

  const amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  > = computed(() => [
    { key: constants.TK_PERIOD, label: periodLabel.value },
    { key: constants.TK_AMOUNT_PAID, label: 'Total Payment' },
    { key: constants.TK_PRINCIPAL_PAID, label: 'Principal' },
    { key: constants.TK_INTEREST_PAID, label: 'Interest' },
    { key: constants.TK_PRINCIPAL_REMAINING, label: 'Principal Remaining' },
  ]);

  const getNominalPaymentSchedule = (
    loanId: string,
    budgetId: string
  ): paymentTypes.PaymentSchedule => {
    const nominalScenario = nominalPaymentBiScenarios.value[budgetId];
    if (nominalScenario && nominalScenario[loanId]) {
      return toFloatSinglePaymentSchedule(nominalScenario[loanId]);
    }
    for (const [parentLoanId, scenarios] of Object.entries(refinancingScenarios.value)) {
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

  const resolveCounterpartPaymentSchedule = (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ): paymentTypes.PaymentSchedule | null => {
    if (!globalOptions.deflateAllMoney || globalOptions.inflationRateBigInt <= 0n || !schedule?.amortizationSchedule?.length) {
      return null;
    }
    if (counterpartSchedule && counterpartSchedule.amortizationSchedule?.length === schedule.amortizationSchedule.length) {
      return counterpartSchedule;
    }
    return null;
  };

  const formatMoneyWithAlt = (primary: number, secondary?: number): string => {
    if (typeof globalOptions.MoneyWithParenthetical === 'function') {
      return globalOptions.MoneyWithParenthetical(primary, secondary);
    }
    const primaryStr = globalOptions.Money(primary);
    return secondary === undefined ? primaryStr : `${primaryStr} (${globalOptions.Money(secondary)})`;
  };

  const amortizationTableRows = (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ) => {
    const counterpart = resolveCounterpartPaymentSchedule(schedule, counterpartSchedule);
    return schedule.amortizationSchedule.map(
      (record: paymentTypes.PaymentRecord, idx: number) => {
        const alt = counterpart?.amortizationSchedule[idx];
        const totalPayment = Number(record.interest) + Number(record.principal);
        const altTotalPayment = alt !== undefined
          ? Number(alt.interest) + Number(alt.principal)
          : undefined;
        return {
          [constants.TK_PERIOD]: globalOptions.Period(record.period, true) as string,
          [constants.TK_AMOUNT_PAID]: formatMoneyWithAlt(totalPayment, altTotalPayment),
          [constants.TK_PRINCIPAL_PAID]: formatMoneyWithAlt(
            Number(record.principal),
            alt !== undefined ? Number(alt.principal) : undefined
          ),
          [constants.TK_INTEREST_PAID]: formatMoneyWithAlt(
            Number(record.interest),
            alt !== undefined ? Number(alt.interest) : undefined
          ),
          [constants.TK_PRINCIPAL_REMAINING]: Number(record.principalRemaining) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                Number(record.principalRemaining),
                alt !== undefined ? Number(alt.principalRemaining) : undefined
              ),
        };
      }
    );
  };

  const amortizationTableTotals = (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ) => {
    const counterpart = resolveCounterpartPaymentSchedule(schedule, counterpartSchedule);
    const lifetimePrincipal = Number(schedule.lifetimePrincipal);
    const lifetimeInterest = Number(schedule.lifetimeInterest);
    const altPrincipal = counterpart ? Number(counterpart.lifetimePrincipal) : undefined;
    const altInterest = counterpart ? Number(counterpart.lifetimeInterest) : undefined;
    const altTotal = altPrincipal !== undefined && altInterest !== undefined
      ? altPrincipal + altInterest
      : undefined;
    return {
      [constants.TK_PERIOD]: 'Totals',
      [constants.TK_AMOUNT_PAID]: formatMoneyWithAlt(
        lifetimePrincipal + lifetimeInterest,
        altTotal
      ),
      [constants.TK_PRINCIPAL_PAID]: formatMoneyWithAlt(lifetimePrincipal, altPrincipal),
      [constants.TK_INTEREST_PAID]: formatMoneyWithAlt(lifetimeInterest, altInterest),
      [constants.TK_PRINCIPAL_REMAINING]: globalOptions.Money(0),
    };
  };

  // title building functions
  const buildAmortizationTableTitle = (
    loan: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ): string =>
    `Amortization Table${globalOptions.cymSuffix} - ${getLoanName(loan.id)} | ${getBudgetName(
      monthlyBudget.id
    )}`;

  const buildAmortizationTableSubtitle = (
    loan: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ): string =>
    `(${globalOptions.Money(loan.currentBalance)} | ${globalOptions.Percent(
      Number(loan.annualRate) * 100
    )} | ${globalOptions.Money(
      monthlyBudget.absolute
    )}/month | ${getNumPayments(loan.id, monthlyBudget.id)} Payments)`;

  const buildLoanSubtitle = (loan: loan.ILoan | UIDebtLoan): string =>
    `(${globalOptions.Money(loan.currentBalance)} | ${globalOptions.Percent(
      Number(loan.annualRate) * 100
    )} | ${loan.termInYears * ((loan as any).periodsPerYear || 12)} Payments)`;

  /** return */

  return {
    // STATE
    budgetDetailsPanelActive,
    budgetFormActive,
    budgets,
    currentBudgetId,
    currentLoanId,
    loanDetailsPanelActive,
    loanFormActive,
    loans,
    minimumBudget,
    optionsFormActive,
    reducePayments,
    refinancingFormActive,
    refinancingScenarios,
    refinancingUseHighestPayment,
    roundingEnabled,
    roundingScale,
    selectedLoanId,
    snowballSort,
    timeTravelPeriod,
    viewPhase,

    // GETTERS
    amortizationTableHeaders,
    balancesGraphs,
    budgetCardGraphConfig,
    budgetFormTitle,
    cardGraphs,
    debtonateTabularAnalysis,
    graphs,
    graphXScale,
    interestPaidGraphs,
    interestSavedGraphs,
    loanCardGraphConfig,
    loanFormTitle,
    loansWithScenarios,
    loansWithTotals,
    monthlyBudgets,
    paymentScenarios,
    paymentSchedules,
    paymentValueGraphs,
    percentOfPaymentAsPrincipalGraphs,
    periodLabel,
    rawTotalMinPayment,
    refinancingFormTitle,
    repatriateTabularAnalysis,
    refinancingSchedules,
    roundedTotalMinPayment,
    totalCurrentBalance,
    totalEffectiveInterestRate,
    totalFees,
    totalMaxPeriods,
    totalMaxPeriodsPerYear,
    totalMaxTermInYears,
    totalMinPayment,
    totalPrincipal,
    totalsAsALoan,

    // ACTIONS
    amortizationTableRows,
    amortizationTableTotals,
    avalanche,
    buildAmortizationTableSubtitle,
    buildAmortizationTableTitle,
    buildLoanSubtitle,
    clearState,
    createBudget,
    createLoan,
    createRefinanceScenario,
    deleteBudget,
    deleteLoan,
    deleteRefinancingScenario,
    editBudget,
    editLoan,
    exitBudgetForm,
    exitLoanForm,
    exitOptionsForm,
    exitRefinancingForm,
    exportState,
    getBudget,
    getBudgetColor,
    getBudgetComparativeAnalysis,
    getBudgetIndex,
    getBudgetName,
    getEffectiveInterestRate,
    getLoanComparativeAnalysis,
    getRefinancingComparativeAnalysis,
    getInterestUpToPeriod,
    getLifetimeInterest,
    getLoan,
    getLoanIndex,
    getLoanName,
    getNumPayments,
    getNominalPaymentSchedule,
    getPaymentSchedule,
    importState,
    loadState,
    openBudgetForm,
    openLoanForm,
    openOptionsForm,
    refinanceLoan,
    refinancingScenarioName,
    refinancingScenarioPayment,
    saveState,
    setSelectedLoanId,
    setTimeTravelPeriod,
    setPhase,
    setRoundingScale,
    snowball,
    sortLoans,
    stateHash,
    toggleAvalancheSort,
    toggleReducePayments,
    toggleRefinancingUseHighestPayment,
    toggleRounding,
    toggleSnowballSort,
    unviewBudget,
    unviewLoan,
    viewBudget,
    viewLoan,
  };
});

export type DebtonateCoreStore = ReturnType<typeof useDebtonateCoreStore>;

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useDebtonateCoreStore, import.meta.hot));
}
