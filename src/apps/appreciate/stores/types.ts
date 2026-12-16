import { type ScaleLinear, type ScaleTime } from 'd3-scale';
import { contributionTypes, withdrawalTypes } from 'moneyfunx';
import { ComputedRef, Ref, WritableComputedRef } from 'vue';

import { ContributionScenario, UIInstrument } from '@/apps/appreciate/types/core';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';
import {
  Arc,
  DonutGraphContent,
  GraphConfig,
  LineGraphContent,
} from '@/apps/shared/types/graph';

export interface SafeWithdrawalRateResult {
  rate: number;
  formatted: string;
  tier: 'safe' | 'benchmark' | 'warning' | 'danger' | 'na';
  label: string;
  badgeClass: string;
}

export interface CrossoverPointResult {
  period: number | null;
  formatted: string;
  reached: boolean;
}

export interface AppreciateCoreState {
  accrueBeforeContribution: Ref<boolean>;
  budgetDetailsPanelActive: Ref<boolean>;
  budgetFormActive: Ref<boolean>;
  budgets: Ref<Budget[]>;
  currentBudgetId: Ref<string | null>;
  currentInstrumentId: Ref<string | null>;
  deflateAllMoney: WritableComputedRef<boolean>;
  desiredNetIncome: Ref<number>;
  indexLimitsToInflation: Ref<boolean>;
  inflateContributions: Ref<boolean>;
  inflateWithdrawals: Ref<boolean>;
  retirementTaxRate: Ref<number>;
  inflationFactor: WritableComputedRef<number>;
  instrumentDetailsPanelActive: Ref<boolean>;
  instrumentFormActive: Ref<boolean>;
  instruments: Ref<UIInstrument[]>;
  minimumBudget: Budget;
  optionsFormActive: Ref<boolean>;
  selectedBudgetId: Ref<string | null>;
  selectedCareerBudgetId: Ref<string | null>;
  selectedInstrumentId: Ref<string | null>;
  selectedWithdrawalBudgetId: Ref<string | null>;
  timeTravelPeriod: Ref<number | null>;
  viewPhase: Ref<string>;
  withdrawalBudgets: Ref<Budget[]>;
  yearsToContribute: Ref<number>;
  yearsToSpend: Ref<number>;
}

export interface AppreciateCoreGetters {
  amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  >;
  balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  budgetFormTitle: ComputedRef<string>;
  cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>>;
  contributionScenarios: ComputedRef<Record<string, ContributionScenario>>;
  contributionSchedules: ComputedRef<
    Record<string, Record<string, contributionTypes.ContributionSchedule>>
  >;
  contributionsVsGrowthGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  escapeVelocityGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  graphs: ComputedRef<Record<string, GraphConfig>>;
  graphXScale: ComputedRef<() => ScaleTime<number, number, any> | ScaleLinear<number, number, any>>;
  inflationRate: ComputedRef<number>;
  instrumentCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  instrumentFormTitle: ComputedRef<string>;
  instrumentsWithTotals: ComputedRef<UIInstrument[]>;
  passiveIncomeGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  retirementTaxRateEffective: ComputedRef<number>;
  monthlyBudgets: ComputedRef<MonthlyBudget[]>;
  monthlyWithdrawalBudgets: ComputedRef<MonthlyBudget[]>;
  periodLabel: ComputedRef<string>;
  purchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  totalAnnualLimit: ComputedRef<number>;
  totalCurrentBalance: ComputedRef<number>;
  totalMaxPeriodsPerYear: ComputedRef<number>;
  totalsAsAnInstrument: ComputedRef<UIInstrument>;
  careerRetirementComparison: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  >;
  withdrawalBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalLongevityEnvelopeGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalPurchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  >;
  withdrawalSchedules: ComputedRef<
    Record<string, Record<string, withdrawalTypes.WithdrawalSchedule>>
  >;
  withdrawalYieldVsDrawdownGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  stateHash: ComputedRef<string>;
}

export interface AppreciateCoreActions {
  amortizationTableRows: (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => Record<string, string>[];
  amortizationTableTotals: (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => Record<string, string>;
  avalanche: () => UIInstrument[];
  buildAmortizationTableSubtitle: (
    instrument: UIInstrument,
    budget: Budget
  ) => string;
  buildAmortizationTableTitle: (
    instrument: UIInstrument,
    budget: Budget
  ) => string;
  buildInstrumentSubtitle: (instrument: UIInstrument) => string;
  clearState: () => void;
  getBudgetComparativeAnalysis: (
    budgetId: string,
    isCareer?: boolean
  ) => Record<string, Record<string, any>>;
  getInstrumentComparativeAnalysis: (
    instrumentId: string,
    isCareer?: boolean
  ) => Record<string, Record<string, any>>;
  createBudget: (proposedBudget: number) => string;
  createWithdrawalBudget: (proposedBudget: number) => string;
  createInstrument: (
    currentBalance: number,
    interestRate: number,
    name: string,
    annualLimit: number
  ) => string;
  deflate: (amount: number, periods: number) => number;
  deleteBudget: (id: string) => void;
  deleteWithdrawalBudget: (id: string) => void;
  deleteInstrument: (id: string) => void;
  editBudget: (id: string) => void;
  editWithdrawalBudget: (id: string) => void;
  editInstrument: (id: string) => void;
  exitBudgetForm: () => void;
  exitInstrumentForm: () => void;
  exitOptionsForm: () => void;
  exportState: () => Record<string, any>;
  getBudget: (id: string) => MonthlyBudget | undefined;
  getWithdrawalBudget: (id: string) => MonthlyBudget | undefined;
  getBudgetColor: (id: string) => string;
  getBudgetIndex: (id: string) => number;
  getBudgetName: (id: string) => string;
  getWithdrawalBudgetName: (id: string) => string;
  getContributionSchedule: (
    instrumentId: string,
    budgetId: string
  ) => contributionTypes.ContributionSchedule;
  getNominalContributionSchedule: (
    instrumentId: string,
    budgetId: string
  ) => contributionTypes.ContributionSchedule;
  getWithdrawalSchedule: (
    instrumentId: string,
    budgetId: string
  ) => withdrawalTypes.WithdrawalSchedule;
  getNominalWithdrawalSchedule: (
    instrumentId: string,
    budgetId: string
  ) => withdrawalTypes.WithdrawalSchedule;
  getSteadyStateMonthlyWithdrawal: (
    instrumentId: string,
    budgetId: string
  ) => number;
  getCrossoverPeriod: (
    instrumentId: string,
    budgetId: string
  ) => number | null;
  getCrossoverPoint: (
    instrumentId: string,
    budgetId: string
  ) => CrossoverPointResult;
  getSafeWithdrawalRate: (
    instrumentId: string,
    budgetId: string
  ) => SafeWithdrawalRateResult;
  getEffectiveGrowthRate: (
    instrumentId: string,
    budgetId: string
  ) => number | null;
  getSafeWithdrawalRateForCareerBudget: (
    careerBudgetId: string,
    instrumentId?: string
  ) => SafeWithdrawalRateResult;
  getInstrument: (id: string) => UIInstrument | undefined;
  getInstrumentIndex: (id: string) => number;
  getInstrumentName: (id: string) => string;
  getMaxMoney: (instrumentId: string) => number;
  getMaxWithdrawalMoney: (instrumentId: string) => number;
  getNumContributions: (instrumentId: string, budgetId: string) => number;
  getNumWithdrawals: (instrumentId: string, budgetId: string) => number;
  importState: (data: Record<string, any>) => void;
  loadState: () => void;
  openBudgetForm: () => void;
  openInstrumentForm: () => void;
  openOptionsForm: () => void;
  saveState: () => void;
  setSelectedBudgetId: (id: string | null) => void;
  setSelectedCareerBudgetId: (id: string) => void;
  setSelectedInstrumentId: (id: string | null) => void;
  setSelectedWithdrawalBudgetId: (id: string | null) => void;
  setTimeTravelPeriod: (period: number | null) => void;
  setDesiredNetIncome: (newIncome: number) => void;
  setRetirementTaxRate: (newRate: number) => void;
  setInflationFactor: (newFactor: number) => void;
  setYearsToContribute: (newYears: number) => void;
  setYearsToSpend: (newYears: number) => void;
  sortInstruments: () => void;
  toggleAccrueBeforeContribution: () => void;
  toggleDeflateAllMoney: (newFactor?: number) => void;
  toggleIndexLimitsToInflation: () => void;
  toggleInflateContributions: () => void;
  toggleInflateWithdrawals: () => void;
  togglePhase: () => void;
  unviewBudget: () => void;
  unviewInstrument: () => void;
  viewBudget: (id: string) => void;
  viewInstrument: (id: string) => void;
}
