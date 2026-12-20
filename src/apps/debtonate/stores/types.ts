import { type ScaleLinear, type ScaleTime } from 'd3-scale';
import { loan, paymentTypes } from 'moneyfunx';
import { ComputedRef, Ref } from 'vue';

import { PaymentScenario, UIDebtLoan } from '@/apps/debtonate/types/core';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';
import {
  Arc,
  DonutGraphContent,
  GraphConfig,
  LineGraphContent,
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
  selectedBudgetId: Ref<string | null>;
  selectedLoanId: Ref<string | null>;
  selectedRefinancingScenarioId: Ref<string | null>;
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
  setSelectedBudgetId: (id: string | null) => void;
  setSelectedLoanId: (id: string | null) => void;
  setSelectedRefinancingScenarioId: (id: string | null) => void;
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
  viewLoan: (id: string, scenarioId?: string) => void;
}
