import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import keys from '@/apps/debtonate/constants/keys';
import { reconstructStoredUILoan } from '@/apps/debtonate/stores/converters';
import { DebtonateCoreState } from '@/apps/debtonate/stores/types';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import { computeStateHash } from '@/apps/shared/functions/export';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export const resolveRefinancingSelectedLoanId = (
  currentSelectedId: string | null,
  loans: UIDebtLoan[],
  refinancingScenarios: Record<string, UIDebtLoan[]>
): string => {
  const validIds = new Set([constants.TOTALS, ...loans.map((l) => l.id)]);
  const normalized = currentSelectedId && validIds.has(currentSelectedId)
    ? currentSelectedId
    : constants.TOTALS;
  if ((refinancingScenarios[normalized]?.length ?? 0) > 0) {
    return normalized;
  }
  const loanWithOffers = loans.find(
    (loanItem) => (refinancingScenarios[loanItem.id]?.length ?? 0) > 0
  );
  return loanWithOffers ? loanWithOffers.id : normalized;
};

export const useDebtonatePersistence = (
  state: DebtonateCoreState,
  globalOptions: GlobalOptionsStore
) => {
  const clearState = (): void => {
    globalOptions.clearState();

    state.budgetDetailsPanelActive.value = false;
    state.budgetFormActive.value = false;
    state.budgets.value = [];
    state.currentBudgetId.value = null;
    state.currentLoanId.value = null;
    state.loanDetailsPanelActive.value = false;
    state.loanFormActive.value = false;
    state.loans.value = [];
    state.optionsFormActive.value = false;
    state.reducePayments.value = true;
    state.refinancingFormActive.value = false;
    state.refinancingScenarios.value = {};
    state.refinancingUseHighestPayment.value = false;
    state.roundingEnabled.value = false;
    state.roundingScale.value = 100;
    state.selectedBudgetId.value = constants.DEFAULT;
    state.selectedLoanId.value = constants.TOTALS;
    state.selectedRefinancingScenarioId.value = null;
    state.snowballSort.value = true;
    state.timeTravelPeriod.value = null;
    state.viewPhase.value = constants.PHASE_DEBTONATE;
  };

  const importState = (data: Record<string, any>): void => {
    globalOptions.importState(data);

    const rawBudgets = data[keys.LS_BUDGETS] || data.budgets;
    if (rawBudgets) {
      state.budgets.value = rawBudgets;
    }

    const rawLoans = data[keys.LS_LOANS] || data.loans;
    if (rawLoans) {
      state.loans.value = rawLoans.map(reconstructStoredUILoan);
    }

    const parsedScenarios = data[keys.LS_REFINANCING_SCENARIOS] ?? data.refinancingScenarios;
    if (parsedScenarios) {
      const reconstructedScenarios: Record<string, UIDebtLoan[]> = {};
      const loanIdsToLoad = [...state.loans.value.map((l) => l.id), constants.TOTALS];

      loanIdsToLoad.forEach((id) => {
        if (parsedScenarios[id]) {
          reconstructedScenarios[id] = (parsedScenarios[id] as any[]).map(reconstructStoredUILoan);
        }
      });
      state.refinancingScenarios.value = reconstructedScenarios;
    }

    const importedReducePayments = data[keys.LS_REDUCE_PAYMENTS] ?? data.reducePayments;
    if (importedReducePayments !== undefined) {
      state.reducePayments.value = importedReducePayments;
    }

    const importedUseHighest = data[keys.LS_REFINANCING_USE_HIGHEST_PAYMENT]
      ?? data.refinancingUseHighestPayment;
    if (importedUseHighest !== undefined) {
      state.refinancingUseHighestPayment.value = importedUseHighest;
    }

    const importedRoundingEnabled = data[keys.LS_ROUNDING_ENABLED] ?? data.roundingEnabled;
    if (importedRoundingEnabled !== undefined) {
      state.roundingEnabled.value = importedRoundingEnabled;
    }

    const importedRoundingScale = data[keys.LS_ROUNDING_SCALE] ?? data.roundingScale;
    if (importedRoundingScale !== undefined) {
      state.roundingScale.value = importedRoundingScale;
    }

    const importedSnowballSort = data[keys.LS_SNOWBALL_SORT] ?? data.snowballSort;
    if (importedSnowballSort !== undefined) {
      state.snowballSort.value = importedSnowballSort;
    }

    const importedViewPhase = data[keys.LS_VIEW_PHASE] ?? data.viewPhase;
    if (importedViewPhase !== undefined) {
      state.viewPhase.value = importedViewPhase;
    }

    const validLoanIds = new Set([constants.TOTALS, ...state.loans.value.map((l) => l.id)]);
    const importedSelectedLoanId = data.selectedLoanId;
    const candidateLoanId =
      typeof importedSelectedLoanId === 'string' && validLoanIds.has(importedSelectedLoanId)
        ? importedSelectedLoanId
        : state.selectedLoanId.value && validLoanIds.has(state.selectedLoanId.value)
          ? state.selectedLoanId.value
          : constants.TOTALS;

    state.selectedLoanId.value = state.viewPhase.value === constants.PHASE_REPATRIATE
      ? resolveRefinancingSelectedLoanId(
          candidateLoanId,
          state.loans.value,
          state.refinancingScenarios.value
        )
      : candidateLoanId;
    state.selectedRefinancingScenarioId.value = null;
  };

  const loadState = (): void => {
    globalOptions.loadState();
    const data: Record<string, any> = {};

    const storageKeys = [
      keys.LS_BUDGETS,
      keys.LS_LOANS,
      keys.LS_REFINANCING_SCENARIOS,
      keys.LS_REDUCE_PAYMENTS,
      keys.LS_REFINANCING_USE_HIGHEST_PAYMENT,
      keys.LS_ROUNDING_ENABLED,
      keys.LS_ROUNDING_SCALE,
      keys.LS_SNOWBALL_SORT,
      keys.LS_VIEW_PHASE,
    ];

    storageKeys.forEach((key) => {
      const raw = localStorage.getItem(key);
      if (raw) {
        data[key] = JSON.parse(raw);
      }
    });

    importState(data);
  };

  const saveState = (): void => {
    globalOptions.saveState();

    localStorage.setItem(keys.LS_BUDGETS, JSON.stringify(state.budgets.value));
    localStorage.setItem(keys.LS_LOANS, JSON.stringify(state.loans.value));
    localStorage.setItem(keys.LS_REDUCE_PAYMENTS, JSON.stringify(state.reducePayments.value));
    localStorage.setItem(
      keys.LS_REFINANCING_USE_HIGHEST_PAYMENT,
      JSON.stringify(state.refinancingUseHighestPayment.value)
    );
    localStorage.setItem(
      keys.LS_REFINANCING_SCENARIOS,
      JSON.stringify(state.refinancingScenarios.value)
    );
    localStorage.setItem(keys.LS_ROUNDING_ENABLED, JSON.stringify(state.roundingEnabled.value));
    localStorage.setItem(keys.LS_ROUNDING_SCALE, JSON.stringify(state.roundingScale.value));
    localStorage.setItem(keys.LS_SNOWBALL_SORT, JSON.stringify(state.snowballSort.value));
    localStorage.setItem(keys.LS_VIEW_PHASE, JSON.stringify(state.viewPhase.value));
  };

  const exportState = (): Record<string, any> => ({
    ...globalOptions.exportState(),

    [keys.LS_BUDGETS]: state.budgets.value,
    [keys.LS_LOANS]: state.loans.value,
    [keys.LS_REDUCE_PAYMENTS]: state.reducePayments.value,
    [keys.LS_REFINANCING_SCENARIOS]: state.refinancingScenarios.value,
    [keys.LS_REFINANCING_USE_HIGHEST_PAYMENT]: state.refinancingUseHighestPayment.value,
    [keys.LS_ROUNDING_ENABLED]: state.roundingEnabled.value,
    [keys.LS_ROUNDING_SCALE]: state.roundingScale.value,
    [keys.LS_SNOWBALL_SORT]: state.snowballSort.value,
    [keys.LS_VIEW_PHASE]: state.viewPhase.value,
  });

  const stateHash: ComputedRef<string> = computed(() => computeStateHash(exportState()));

  return {
    clearState,
    importState,
    loadState,
    saveState,
    exportState,
    stateHash,
  };
};
