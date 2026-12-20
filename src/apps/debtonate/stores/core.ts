import { loan, sorting } from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, Ref, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateAnalysis } from '@/apps/debtonate/stores/analysis';
import { toBigIntLoan, toUILoan } from '@/apps/debtonate/stores/converters';
import { useDebtonateGraphs } from '@/apps/debtonate/stores/graphs';
import {
  resolveRefinancingSelectedLoanId,
  useDebtonatePersistence,
} from '@/apps/debtonate/stores/persistence';
import { useDebtonateRefinancingGraphs } from '@/apps/debtonate/stores/refinancingGraphs';
import { useDebtonateSchedules } from '@/apps/debtonate/stores/schedules';
import { useDebtonateTables } from '@/apps/debtonate/stores/tables';
import {
  DebtonateCoreActions,
  DebtonateCoreGetters,
  DebtonateCoreState,
} from '@/apps/debtonate/stores/types';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import { generateId } from '@/apps/shared/functions/id';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget } from '@/apps/shared/types/core';
import { GraphConfig, LineGraphContent } from '@/apps/shared/types/graph';

export type {
  DebtonateCoreActions,
  DebtonateCoreGetters,
  DebtonateCoreState,
};

export const useDebtonateCoreStore = defineStore('debtonateCore', () => {
  const globalOptions = useGlobalOptionsStore();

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
  const selectedBudgetId: Ref<string | null> = ref(constants.DEFAULT);
  const selectedLoanId: Ref<string | null> = ref(constants.TOTALS);
  const selectedRefinancingScenarioId: Ref<string | null> = ref(null);
  const snowballSort: Ref<boolean> = ref(false);
  const timeTravelPeriod: Ref<number | null> = ref(null);
  const viewPhase: Ref<string> = ref(constants.PHASE_DEBTONATE);

  const state: DebtonateCoreState = {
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
    selectedBudgetId,
    selectedLoanId,
    selectedRefinancingScenarioId,
    snowballSort,
    timeTravelPeriod,
    viewPhase,
  };

  /** COMPOSED DOMAIN SLICES */
  const schedules = useDebtonateSchedules(state, globalOptions);
  const analysis = useDebtonateAnalysis(state, schedules, globalOptions);
  const tables = useDebtonateTables(
    {
      getLoanName: schedules.getLoanName,
      getBudgetName: schedules.getBudgetName,
      getNumPayments: schedules.getNumPayments,
    },
    globalOptions
  );
  const graphSlice = useDebtonateGraphs(
    state,
    schedules,
    tables.buildLoanSubtitle,
    globalOptions
  );
  const refinancingGraphSlice = useDebtonateRefinancingGraphs(
    state,
    schedules,
    graphSlice.graphXScale,
    graphSlice.isInflationHoverActive,
    globalOptions
  );
  const persistence = useDebtonatePersistence(state, globalOptions);

  /** FORM TITLES & ACTIVE GRAPH ROUTING */
  const budgetFormTitle: ComputedRef<string> = computed(() =>
    currentBudgetId.value && budgetFormActive.value
      ? `Editing ${schedules.getBudgetName(currentBudgetId.value)}`
      : 'Creating a Budget'
  );

  const loanFormTitle: ComputedRef<string> = computed(() =>
    currentLoanId.value && loanFormActive.value
      ? `Editing ${schedules.getLoanName(currentLoanId.value)}`
      : 'Creating a Loan'
  );

  const refinancingFormTitle: ComputedRef<string> = computed(() =>
    currentLoanId.value && refinancingFormActive.value
      ? `Refinancing ${schedules.getLoanName(currentLoanId.value)}`
      : 'Refinancing'
  );

  const graphs: ComputedRef<Record<string, GraphConfig<LineGraphContent>>> = computed(() => {
    if (viewPhase.value === constants.PHASE_REPATRIATE) {
      return {
        [constants.GRAPH_BALANCES_OVER_TIME]: refinancingGraphSlice.refinancingBalancesGraphs.value,
        [constants.GRAPH_INTEREST_PAID_OVER_TIME]: refinancingGraphSlice.refinancingInterestPaidGraphs.value,
        ...(graphSlice.isInflationHoverActive.value
          ? { [constants.GRAPH_PAYMENT_VALUE_OVER_TIME]: refinancingGraphSlice.refinancingPaymentValueGraphs.value }
          : {}),
      };
    }
    return {
      [constants.GRAPH_BALANCES_OVER_TIME]: graphSlice.balancesGraphs.value,
      [constants.GRAPH_INTEREST_PAID_OVER_TIME]: graphSlice.interestPaidGraphs.value,
      [constants.GRAPH_INTEREST_SAVED_OVER_TIME]: graphSlice.interestSavedGraphs.value,
      [constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL]: graphSlice.percentOfPaymentAsPrincipalGraphs.value,
      ...(graphSlice.isInflationHoverActive.value
        ? { [constants.GRAPH_PAYMENT_VALUE_OVER_TIME]: graphSlice.paymentValueGraphs.value }
        : {}),
    };
  });

  /** SETTINGS, FORMS & ENTITY CRUD ACTIONS */
  const unviewLoan = (): void => {
    loanDetailsPanelActive.value = false;
    currentLoanId.value = null;
  };
  const viewLoan = (id: string, scenarioId?: string): void => {
    if (scenarioId !== undefined) {
      selectedRefinancingScenarioId.value = scenarioId === id ? null : scenarioId;
    }
    currentLoanId.value = id;
    loanDetailsPanelActive.value = true;
  };
  const unviewBudget = (): void => {
    budgetDetailsPanelActive.value = false;
    currentBudgetId.value = null;
  };
  const viewBudget = (id: string): void => {
    currentBudgetId.value = id;
    budgetDetailsPanelActive.value = true;
  };

  const setSelectedBudgetId = (id: string | null): void => {
    selectedBudgetId.value = id;
  };
  const setSelectedLoanId = (id: string | null): void => {
    if (selectedLoanId.value !== id) {
      selectedRefinancingScenarioId.value = null;
    }
    selectedLoanId.value = id;
  };
  const setSelectedRefinancingScenarioId = (id: string | null): void => {
    selectedRefinancingScenarioId.value = id;
  };
  const setPhase = (phase: string): void => {
    if (viewPhase.value !== phase) {
      unviewBudget();
      unviewLoan();
      timeTravelPeriod.value = null;
      viewPhase.value = phase;
      if (phase === constants.PHASE_REPATRIATE) {
        selectedLoanId.value = resolveRefinancingSelectedLoanId(
          selectedLoanId.value,
          loans.value,
          refinancingScenarios.value
        );
      }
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
    return sortedBi.map((bi) => loans.value.find((ui) => ui.id === bi.id)!);
  };
  const snowball = (): UIDebtLoan[] => {
    const biLoans = loans.value.map(toBigIntLoan);
    const sortedBi = sorting.sortWith(
      sorting.sortWith(biLoans, sorting.avalanche),
      sorting.snowball
    );
    return sortedBi.map((bi) => loans.value.find((ui) => ui.id === bi.id)!);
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

  // Entity CRUD
  const deleteLoan = (id: string): void => {
    loans.value = loans.value.filter((loanItem) => loanItem.id !== id);
    if (selectedLoanId.value === id) {
      selectedLoanId.value = constants.TOTALS;
      selectedRefinancingScenarioId.value = null;
    }
  };
  const editLoan = (id: string): void => {
    currentLoanId.value = id;
    openLoanForm();
  };
  const deleteBudget = (id: string): void => {
    budgets.value = budgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
    if (selectedBudgetId.value === id) {
      selectedBudgetId.value = constants.DEFAULT;
    }
  };
  const editBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };

  const refinancingScenarioName = (parentLoanId: string, name: string): string =>
    name || `Scenario ${refinancingScenarios.value[parentLoanId]?.length + 1 || 1}`;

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

  const deleteRefinancingScenario = (parentLoanId: string, scenarioId: string): void => {
    refinancingScenarios.value[parentLoanId] = refinancingScenarios.value[
      parentLoanId
    ].filter((scenario) => scenario.id !== scenarioId);
    if (selectedRefinancingScenarioId.value === scenarioId) {
      selectedRefinancingScenarioId.value = null;
    }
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

  return {
    // STATE
    ...state,

    // GETTERS
    amortizationTableHeaders: tables.amortizationTableHeaders,
    balancesGraphs: graphSlice.balancesGraphs,
    budgetCardGraphConfig: graphSlice.budgetCardGraphConfig,
    budgetFormTitle,
    cardGraphs: graphSlice.cardGraphs,
    debtonateTabularAnalysis: analysis.debtonateTabularAnalysis,
    graphs,
    graphXScale: graphSlice.graphXScale,
    interestPaidGraphs: graphSlice.interestPaidGraphs,
    interestSavedGraphs: graphSlice.interestSavedGraphs,
    loanCardGraphConfig: graphSlice.loanCardGraphConfig,
    loanFormTitle,
    loansWithScenarios: schedules.loansWithScenarios,
    loansWithTotals: schedules.loansWithTotals,
    monthlyBudgets: schedules.monthlyBudgets,
    paymentScenarios: schedules.paymentScenarios,
    paymentSchedules: schedules.paymentSchedules,
    paymentValueGraphs: graphSlice.paymentValueGraphs,
    percentOfPaymentAsPrincipalGraphs: graphSlice.percentOfPaymentAsPrincipalGraphs,
    periodLabel: tables.periodLabel,
    rawTotalMinPayment: schedules.rawTotalMinPayment,
    refinancingFormTitle,
    repatriateTabularAnalysis: analysis.repatriateTabularAnalysis,
    refinancingSchedules: schedules.refinancingSchedules,
    roundedTotalMinPayment: schedules.roundedTotalMinPayment,
    totalCurrentBalance: schedules.totalCurrentBalance,
    totalEffectiveInterestRate: schedules.totalEffectiveInterestRate,
    totalFees: schedules.totalFees,
    totalMaxPeriods: schedules.totalMaxPeriods,
    totalMaxPeriodsPerYear: schedules.totalMaxPeriodsPerYear,
    totalMaxTermInYears: schedules.totalMaxTermInYears,
    totalMinPayment: schedules.totalMinPayment,
    totalPrincipal: schedules.totalPrincipal,
    totalsAsALoan: schedules.totalsAsALoan,

    // ACTIONS
    amortizationTableRows: tables.amortizationTableRows,
    amortizationTableTotals: tables.amortizationTableTotals,
    avalanche,
    buildAmortizationTableSubtitle: tables.buildAmortizationTableSubtitle,
    buildAmortizationTableTitle: tables.buildAmortizationTableTitle,
    buildLoanSubtitle: tables.buildLoanSubtitle,
    clearState: persistence.clearState,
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
    exportState: persistence.exportState,
    getBudget: schedules.getBudget,
    getBudgetColor: schedules.getBudgetColor,
    getBudgetComparativeAnalysis: analysis.getBudgetComparativeAnalysis,
    getBudgetIndex: schedules.getBudgetIndex,
    getBudgetName: schedules.getBudgetName,
    getEffectiveInterestRate: schedules.getEffectiveInterestRate,
    getLoanComparativeAnalysis: analysis.getLoanComparativeAnalysis,
    getRefinancingComparativeAnalysis: analysis.getRefinancingComparativeAnalysis,
    getInterestUpToPeriod: schedules.getInterestUpToPeriod,
    getLifetimeInterest: schedules.getLifetimeInterest,
    getLoan: schedules.getLoan,
    getLoanIndex: schedules.getLoanIndex,
    getLoanName: schedules.getLoanName,
    getNumPayments: schedules.getNumPayments,
    getNominalPaymentSchedule: schedules.getNominalPaymentSchedule,
    getPaymentSchedule: schedules.getPaymentSchedule,
    importState: persistence.importState,
    loadState: persistence.loadState,
    openBudgetForm,
    openLoanForm,
    openOptionsForm,
    refinanceLoan,
    refinancingScenarioName,
    refinancingScenarioPayment: schedules.refinancingScenarioPayment,
    saveState: persistence.saveState,
    setSelectedBudgetId,
    setSelectedLoanId,
    setSelectedRefinancingScenarioId,
    setTimeTravelPeriod,
    setPhase,
    setRoundingScale,
    snowball,
    sortLoans,
    stateHash: persistence.stateHash,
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
