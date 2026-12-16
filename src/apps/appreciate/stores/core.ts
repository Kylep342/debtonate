import { instrument, sorting } from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, ComputedRef, Ref, WritableComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateAnalysis } from '@/apps/appreciate/stores/analysis';
import { useAppreciateCareerGraphs } from '@/apps/appreciate/stores/careerGraphs';
import { toBigIntInstrument, toUIInstrument } from '@/apps/appreciate/stores/converters';
import { useAppreciateMetrics } from '@/apps/appreciate/stores/metrics';
import { useAppreciatePersistence } from '@/apps/appreciate/stores/persistence';
import { useAppreciateRetirementGraphs } from '@/apps/appreciate/stores/retirementGraphs';
import { useAppreciateSchedules } from '@/apps/appreciate/stores/schedules';
import { useAppreciateTables } from '@/apps/appreciate/stores/tables';
import {
  AppreciateCoreActions,
  AppreciateCoreGetters,
  AppreciateCoreState,
  CrossoverPointResult,
  SafeWithdrawalRateResult,
} from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
import { generateId } from '@/apps/shared/functions/id';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget } from '@/apps/shared/types/core';
import { GraphConfig, LineGraphContent } from '@/apps/shared/types/graph';

export type {
  AppreciateCoreActions,
  AppreciateCoreGetters,
  AppreciateCoreState,
  CrossoverPointResult,
  SafeWithdrawalRateResult,
};

export const useAppreciateCoreStore = defineStore('appreciateCore', () => {
  const globalOptions = useGlobalOptionsStore();

  /** STATE */
  const accrueBeforeContribution: Ref<boolean> = ref(false);
  const budgetDetailsPanelActive: Ref<boolean> = ref(false);
  const budgetFormActive: Ref<boolean> = ref(false);
  const budgets: Ref<Budget[]> = ref([]);
  const currentBudgetId: Ref<string | null> = ref(null);
  const currentInstrumentId: Ref<string | null> = ref(null);
  const deflateAllMoney: WritableComputedRef<boolean> = computed({
    get: () => globalOptions.deflateAllMoney,
    set: (val: boolean) => {
      globalOptions.deflateAllMoney = val;
    },
  });
  const desiredNetIncome: Ref<number> = ref(constants.DEFAULT_DESIRED_NET_INCOME);
  const indexLimitsToInflation: Ref<boolean> = ref(false);
  const inflateContributions: Ref<boolean> = ref(false);
  const inflateWithdrawals: Ref<boolean> = ref(false);
  const retirementTaxRate: Ref<number> = ref(constants.DEFAULT_RETIREMENT_TAX_RATE);
  const inflationFactor: WritableComputedRef<number> = computed({
    get: () => globalOptions.inflationFactor,
    set: (val: number) => {
      globalOptions.inflationFactor = val;
    },
  });
  const instrumentDetailsPanelActive: Ref<boolean> = ref(false);
  const instrumentFormActive: Ref<boolean> = ref(false);
  const instruments: Ref<UIInstrument[]> = ref([]);
  const minimumBudget: Budget = { id: constants.DEFAULT, relative: 0 };
  const optionsFormActive: Ref<boolean> = ref(false);
  const selectedBudgetId: Ref<string | null> = ref(constants.DEFAULT);
  const selectedCareerBudgetId: Ref<string | null> = ref(constants.DEFAULT);
  const selectedInstrumentId: Ref<string | null> = ref(constants.TOTALS);
  const selectedWithdrawalBudgetId: Ref<string | null> = ref(constants.DEFAULT);
  const timeTravelPeriod: Ref<number | null> = ref(null);
  const viewPhase: Ref<string> = ref(constants.PHASE_CAREER);
  const withdrawalBudgets: Ref<Budget[]> = ref([]);
  const yearsToContribute: Ref<number> = ref(constants.DEFAULT_YEARS_TO_CONTRIBUTE);
  const yearsToSpend: Ref<number> = ref(constants.DEFAULT_YEARS_TO_SPEND);

  const state: AppreciateCoreState = {
    accrueBeforeContribution,
    budgetDetailsPanelActive,
    budgetFormActive,
    budgets,
    currentBudgetId,
    currentInstrumentId,
    deflateAllMoney,
    desiredNetIncome,
    indexLimitsToInflation,
    inflateContributions,
    inflateWithdrawals,
    retirementTaxRate,
    inflationFactor,
    instrumentDetailsPanelActive,
    instrumentFormActive,
    instruments,
    minimumBudget,
    optionsFormActive,
    selectedBudgetId,
    selectedCareerBudgetId,
    selectedInstrumentId,
    selectedWithdrawalBudgetId,
    timeTravelPeriod,
    viewPhase,
    withdrawalBudgets,
    yearsToContribute,
    yearsToSpend,
  };

  /** COMPOSED DOMAIN SLICES */
  const schedules = useAppreciateSchedules(state, globalOptions);
  const metrics = useAppreciateMetrics(state, schedules, globalOptions);
  const analysis = useAppreciateAnalysis(state, schedules, metrics, globalOptions);
  const tables = useAppreciateTables(
    state,
    {
      getInstrumentName: schedules.getInstrumentName,
      getBudgetName: schedules.getBudgetName,
      getWithdrawalBudgetName: schedules.getWithdrawalBudgetName,
      getNumContributions: schedules.getNumContributions,
      getNumWithdrawals: schedules.getNumWithdrawals,
    },
    globalOptions
  );
  const careerGraphs = useAppreciateCareerGraphs(
    state,
    schedules,
    tables.buildInstrumentSubtitle,
    globalOptions
  );
  const retirementGraphs = useAppreciateRetirementGraphs(
    state,
    schedules,
    careerGraphs.graphXScale,
    careerGraphs.isInflationHoverActive,
    globalOptions
  );
  const persistence = useAppreciatePersistence(state, globalOptions);

  /** FORM TITLES & ACTIVE GRAPH ROUTING */
  const budgetFormTitle: ComputedRef<string> = computed(() =>
    currentBudgetId.value && budgetFormActive.value
      ? `Editing ${schedules.getBudgetName(currentBudgetId.value)}`
      : 'Creating a Budget'
  );

  const instrumentFormTitle: ComputedRef<string> = computed(() =>
    currentInstrumentId.value && instrumentFormActive.value
      ? `Editing ${schedules.getInstrumentName(currentInstrumentId.value)}`
      : 'Creating an Instrument'
  );

  const graphs: ComputedRef<Record<string, GraphConfig<LineGraphContent>>> = computed(
    (): Record<string, GraphConfig<LineGraphContent>> => {
    if (viewPhase.value === constants.PHASE_RETIREMENT) {
      return {
        [constants.GRAPH_BALANCES_OVER_TIME]: retirementGraphs.withdrawalBalancesGraphs.value,
        [constants.GRAPH_PURCHASING_POWER_OVER_TIME]: retirementGraphs.withdrawalPurchasingPowerGraphs.value,
        [constants.GRAPH_LONGEVITY_ENVELOPE_OVER_TIME]: retirementGraphs.withdrawalLongevityEnvelopeGraphs.value,
        [constants.GRAPH_YIELD_VS_DRAWDOWN_OVER_TIME]: retirementGraphs.withdrawalYieldVsDrawdownGraphs.value,
      };
    }
    return {
      [constants.GRAPH_BALANCES_OVER_TIME]: careerGraphs.balancesGraphs.value,
      [constants.GRAPH_PURCHASING_POWER_OVER_TIME]: careerGraphs.purchasingPowerGraphs.value,
      [constants.GRAPH_CONTRIBUTIONS_VS_GROWTH_OVER_TIME]: careerGraphs.contributionsVsGrowthGraphs.value,
      [constants.GRAPH_ESCAPE_VELOCITY_OVER_TIME]: careerGraphs.escapeVelocityGraphs.value,
      [constants.GRAPH_PASSIVE_INCOME_OVER_TIME]: careerGraphs.passiveIncomeGraphs.value,
    };
  });

  /** SETTINGS, FORMS & ENTITY CRUD ACTIONS */
  const unviewInstrument = (): void => {
    instrumentDetailsPanelActive.value = false;
    currentInstrumentId.value = null;
  };
  const viewInstrument = (id: string): void => {
    currentInstrumentId.value = id;
    instrumentDetailsPanelActive.value = true;
  };
  const unviewBudget = (): void => {
    budgetDetailsPanelActive.value = false;
    currentBudgetId.value = null;
  };
  const viewBudget = (id: string): void => {
    currentBudgetId.value = id;
    budgetDetailsPanelActive.value = true;
  };

  const setInflationFactor = (newFactor: number): void => {
    globalOptions.setInflationFactor(newFactor);
  };
  const setDesiredNetIncome = (newIncome: number): void => {
    if (!Number.isNaN(newIncome) && newIncome >= 0) {
      desiredNetIncome.value = newIncome;
      persistence.saveState();
    }
  };
  const setRetirementTaxRate = (newRate: number): void => {
    if (!Number.isNaN(newRate) && newRate >= 0 && newRate < 100) {
      retirementTaxRate.value = newRate;
      persistence.saveState();
    }
  };
  const setSelectedBudgetId = (id: string | null): void => {
    selectedBudgetId.value = id;
  };
  const setSelectedCareerBudgetId = (id: string): void => {
    selectedCareerBudgetId.value = id;
    persistence.saveState();
  };
  const setSelectedInstrumentId = (id: string | null): void => {
    selectedInstrumentId.value = id;
  };
  const setSelectedWithdrawalBudgetId = (id: string | null): void => {
    selectedWithdrawalBudgetId.value = id;
  };
  const setYearsToContribute = (newYears: number): void => {
    if (!Number.isNaN(newYears && newYears > 0 && newYears < constants.MAX_DURATION_YEARS)) {
      yearsToContribute.value = newYears;
      persistence.saveState();
    }
  };
  const setYearsToSpend = (newYears: number): void => {
    if (!Number.isNaN(newYears && newYears > 0 && newYears < constants.MAX_DURATION_YEARS)) {
      yearsToSpend.value = newYears;
      persistence.saveState();
    }
  };
  const setPhase = (phase: string): void => {
    if (viewPhase.value !== phase) {
      unviewBudget();
      unviewInstrument();
      timeTravelPeriod.value = null;
      viewPhase.value = phase;
    }
  };
  const setTimeTravelPeriod = (period: number | null): void => {
    timeTravelPeriod.value = period;
  };
  const togglePhase = (): void => {
    setPhase(
      viewPhase.value === constants.PHASE_CAREER
        ? constants.PHASE_RETIREMENT
        : constants.PHASE_CAREER
    );
  };
  const toggleAccrueBeforeContribution = (): void => {
    accrueBeforeContribution.value = !accrueBeforeContribution.value;
  };
  const toggleDeflateAllMoney = (newFactor?: number): void => {
    globalOptions.toggleDeflateAllMoney(newFactor);
  };
  const toggleIndexLimitsToInflation = (): void => {
    indexLimitsToInflation.value = !indexLimitsToInflation.value;
  };
  const toggleInflateContributions = (): void => {
    inflateContributions.value = !inflateContributions.value;
  };
  const toggleInflateWithdrawals = (): void => {
    inflateWithdrawals.value = !inflateWithdrawals.value;
  };

  const avalanche = (): UIInstrument[] => {
    const biInsts = instruments.value.map((inst) => toBigIntInstrument(inst));
    const sortedBi = sorting.sortWith(
      sorting.sortWith(biInsts, sorting.snowball),
      sorting.avalanche
    );
    return sortedBi.map((bi) => instruments.value.find((ui) => ui.id === bi.id)!);
  };
  const deflate = (amount: number, periods: number): number =>
    globalOptions.deflate(amount, periods);
  const sortInstruments = (): void => {
    instruments.value = avalanche();
  };

  // Forms
  const openBudgetForm = (): void => {
    budgetFormActive.value = true;
  };
  const openInstrumentForm = (): void => {
    instrumentFormActive.value = true;
  };
  const openOptionsForm = (): void => {
    optionsFormActive.value = true;
  };
  const exitBudgetForm = (): void => {
    budgetFormActive.value = false;
    currentBudgetId.value = null;
  };
  const exitInstrumentForm = (): void => {
    instrumentFormActive.value = false;
    currentInstrumentId.value = null;
  };
  const exitOptionsForm = (): void => {
    optionsFormActive.value = false;
  };

  // Entity CRUD
  const deleteInstrument = (id: string): void => {
    instruments.value = instruments.value.filter(
      (inst: UIInstrument) => inst.id !== id
    );
    if (selectedInstrumentId.value === id) {
      selectedInstrumentId.value = constants.TOTALS;
    }
  };
  const editInstrument = (id: string): void => {
    currentInstrumentId.value = id;
    openInstrumentForm();
  };
  const deleteBudget = (id: string): void => {
    budgets.value = budgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
    if (selectedBudgetId.value === id) {
      selectedBudgetId.value = constants.DEFAULT;
    }
    if (selectedCareerBudgetId.value === id) {
      selectedCareerBudgetId.value = constants.DEFAULT;
    }
  };
  const editBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };
  const deleteWithdrawalBudget = (id: string): void => {
    withdrawalBudgets.value = withdrawalBudgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
    if (selectedWithdrawalBudgetId.value === id) {
      selectedWithdrawalBudgetId.value = constants.DEFAULT;
    }
  };
  const editWithdrawalBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };

  const createWithdrawalBudget = (proposedBudget: number): string => {
    const budget: Budget = {
      id: generateId(),
      relative: proposedBudget,
    };
    if (currentBudgetId.value && currentBudgetId.value !== constants.DEFAULT) {
      deleteWithdrawalBudget(currentBudgetId.value);
      currentBudgetId.value = null;
    }
    withdrawalBudgets.value.push(budget);
    withdrawalBudgets.value.sort((a: Budget, b: Budget) => b.relative - a.relative);
    return budget.id;
  };

  const createBudget = (proposedBudget: number): string => {
    const budget: Budget = {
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

  const createInstrument = (
    currentBalance: number,
    interestRate: number,
    name: string,
    annualLimit: number
  ): string => {
    const biInst = new instrument.Instrument(
      BigInt(Math.round(currentBalance * 100)),
      BigInt(Math.round(interestRate * 1_000_000)),
      constants.PERIODS_PER_YEAR,
      name,
      annualLimit ? BigInt(Math.round(annualLimit * 100)) : undefined
    );
    biInst.id = generateId();
    const uiInst = toUIInstrument(biInst);
    if (currentInstrumentId.value && currentInstrumentId.value !== constants.TOTALS) {
      deleteInstrument(currentInstrumentId.value);
      currentInstrumentId.value = null;
    }
    instruments.value.push(uiInst);
    sortInstruments();
    return uiInst.id;
  };

  return {
    // STATE
    ...state,

    // GETTERS
    amortizationTableHeaders: tables.amortizationTableHeaders,
    balancesGraphs: careerGraphs.balancesGraphs,
    budgetCardGraphConfig: careerGraphs.budgetCardGraphConfig,
    budgetFormTitle,
    cardGraphs: careerGraphs.cardGraphs,
    contributionScenarios: schedules.contributionScenarios,
    contributionSchedules: schedules.contributionSchedules,
    contributionsVsGrowthGraphs: careerGraphs.contributionsVsGrowthGraphs,
    escapeVelocityGraphs: careerGraphs.escapeVelocityGraphs,
    graphs,
    graphXScale: careerGraphs.graphXScale,
    inflationRate: schedules.inflationRate,
    retirementTaxRateEffective: schedules.retirementTaxRateEffective,
    instrumentCardGraphConfig: careerGraphs.instrumentCardGraphConfig,
    instrumentFormTitle,
    instrumentsWithTotals: schedules.instrumentsWithTotals,
    monthlyBudgets: schedules.monthlyBudgets,
    monthlyWithdrawalBudgets: schedules.monthlyWithdrawalBudgets,
    passiveIncomeGraphs: careerGraphs.passiveIncomeGraphs,
    periodLabel: tables.periodLabel,
    purchasingPowerGraphs: careerGraphs.purchasingPowerGraphs,
    totalAnnualLimit: schedules.totalAnnualLimit,
    totalCurrentBalance: schedules.totalCurrentBalance,
    totalMaxPeriodsPerYear: schedules.totalMaxPeriodsPerYear,
    totalsAsAnInstrument: schedules.totalsAsAnInstrument,
    careerRetirementComparison: schedules.careerRetirementComparison,
    investmentTabularAnalysis: analysis.investmentTabularAnalysis,
    retirementTabularAnalysis: analysis.retirementTabularAnalysis,
    withdrawalBalancesGraphs: retirementGraphs.withdrawalBalancesGraphs,
    withdrawalLongevityEnvelopeGraphs: retirementGraphs.withdrawalLongevityEnvelopeGraphs,
    withdrawalPurchasingPowerGraphs: retirementGraphs.withdrawalPurchasingPowerGraphs,
    withdrawalScenarios: schedules.withdrawalScenarios,
    withdrawalSchedules: schedules.withdrawalSchedules,
    withdrawalYieldVsDrawdownGraphs: retirementGraphs.withdrawalYieldVsDrawdownGraphs,

    // ACTIONS
    amortizationTableRows: tables.amortizationTableRows,
    amortizationTableTotals: tables.amortizationTableTotals,
    avalanche,
    buildAmortizationTableSubtitle: tables.buildAmortizationTableSubtitle,
    buildAmortizationTableTitle: tables.buildAmortizationTableTitle,
    buildInstrumentSubtitle: tables.buildInstrumentSubtitle,
    clearState: persistence.clearState,
    createBudget,
    createWithdrawalBudget,
    createInstrument,
    deflate,
    deleteBudget,
    deleteWithdrawalBudget,
    deleteInstrument,
    editBudget,
    editWithdrawalBudget,
    editInstrument,
    exitBudgetForm,
    exitInstrumentForm,
    exitOptionsForm,
    exportState: persistence.exportState,
    getBudget: schedules.getBudget,
    getBudgetColor: schedules.getBudgetColor,
    getBudgetComparativeAnalysis: analysis.getBudgetComparativeAnalysis,
    getBudgetIndex: schedules.getBudgetIndex,
    getBudgetName: schedules.getBudgetName,
    getInstrumentComparativeAnalysis: analysis.getInstrumentComparativeAnalysis,
    getWithdrawalBudget: schedules.getWithdrawalBudget,
    getWithdrawalBudgetName: schedules.getWithdrawalBudgetName,
    getContributionSchedule: schedules.getContributionSchedule,
    getNominalContributionSchedule: schedules.getNominalContributionSchedule,
    getNominalWithdrawalSchedule: schedules.getNominalWithdrawalSchedule,
    getWithdrawalSchedule: schedules.getWithdrawalSchedule,
    getSteadyStateMonthlyWithdrawal: metrics.getSteadyStateMonthlyWithdrawal,
    getEffectiveGrowthRate: metrics.getEffectiveGrowthRate,
    getCrossoverPeriod: metrics.getCrossoverPeriod,
    getCrossoverPoint: metrics.getCrossoverPoint,
    getSafeWithdrawalRate: metrics.getSafeWithdrawalRate,
    getSafeWithdrawalRateForCareerBudget: metrics.getSafeWithdrawalRateForCareerBudget,
    getInstrument: schedules.getInstrument,
    getInstrumentIndex: schedules.getInstrumentIndex,
    getInstrumentName: schedules.getInstrumentName,
    getMaxMoney: schedules.getMaxMoney,
    getMaxWithdrawalMoney: schedules.getMaxWithdrawalMoney,
    getNumContributions: schedules.getNumContributions,
    getNumWithdrawals: schedules.getNumWithdrawals,
    importState: persistence.importState,
    loadState: persistence.loadState,
    openBudgetForm,
    openInstrumentForm,
    openOptionsForm,
    saveState: persistence.saveState,
    setSelectedBudgetId,
    setSelectedCareerBudgetId,
    setSelectedInstrumentId,
    setSelectedWithdrawalBudgetId,
    setTimeTravelPeriod,
    setDesiredNetIncome,
    setRetirementTaxRate,
    setInflationFactor,
    setPhase,
    setYearsToContribute,
    setYearsToSpend,
    sortInstruments,
    stateHash: persistence.stateHash,
    toggleAccrueBeforeContribution,
    toggleDeflateAllMoney,
    toggleIndexLimitsToInflation,
    toggleInflateContributions,
    toggleInflateWithdrawals,
    togglePhase,
    unviewBudget,
    unviewInstrument,
    viewBudget,
    viewInstrument,
  };
});

export type AppreciateCoreStore = ReturnType<typeof useAppreciateCoreStore>;

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAppreciateCoreStore, import.meta.hot));
}
