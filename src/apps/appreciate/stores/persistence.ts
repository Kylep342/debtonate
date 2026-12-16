import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import keys from '@/apps/appreciate/constants/keys';
import { reconstructStoredUIInstrument } from '@/apps/appreciate/stores/converters';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { computeStateHash } from '@/apps/shared/functions/export';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export const useAppreciatePersistence = (
  state: AppreciateCoreState,
  globalOptions: GlobalOptionsStore
) => {
  const clearState = (): void => {
    globalOptions.clearState();

    state.accrueBeforeContribution.value = false;
    state.budgetDetailsPanelActive.value = false;
    state.budgetFormActive.value = false;
    state.budgets.value = [];
    state.currentBudgetId.value = null;
    state.currentInstrumentId.value = null;
    state.desiredNetIncome.value = constants.DEFAULT_DESIRED_NET_INCOME;
    state.indexLimitsToInflation.value = false;
    state.inflateContributions.value = false;
    state.inflateWithdrawals.value = false;
    state.retirementTaxRate.value = constants.DEFAULT_RETIREMENT_TAX_RATE;
    state.instrumentDetailsPanelActive.value = false;
    state.instrumentFormActive.value = false;
    state.instruments.value = [];
    state.optionsFormActive.value = false;
    state.selectedBudgetId.value = constants.DEFAULT;
    state.selectedCareerBudgetId.value = constants.DEFAULT;
    state.selectedInstrumentId.value = constants.TOTALS;
    state.selectedWithdrawalBudgetId.value = constants.DEFAULT;
    state.timeTravelPeriod.value = null;
    state.viewPhase.value = constants.PHASE_CAREER;
    state.withdrawalBudgets.value = [];
    state.yearsToContribute.value = constants.DEFAULT_YEARS_TO_CONTRIBUTE;
    state.yearsToSpend.value = constants.DEFAULT_YEARS_TO_SPEND;
  };

  const importState = (data: Record<string, any>): void => {
    globalOptions.importState(data);

    if (data[keys.LS_ACCRUE_BEFORE_CONTRIBUTION] !== undefined) {
      state.accrueBeforeContribution.value = data[keys.LS_ACCRUE_BEFORE_CONTRIBUTION];
    }
    const rawBudgets = data[keys.LS_BUDGETS] || data.budgets;
    if (rawBudgets) {
      state.budgets.value = rawBudgets;
    }
    if (data[keys.LS_DESIRED_NET_INCOME] !== undefined || data.desiredNetIncome !== undefined) {
      state.desiredNetIncome.value = data[keys.LS_DESIRED_NET_INCOME] ?? data.desiredNetIncome;
    }
    if (data[keys.LS_INDEX_LIMITS_TO_INFLATION] !== undefined || data.indexLimitsToInflation !== undefined) {
      state.indexLimitsToInflation.value = Boolean(
        data[keys.LS_INDEX_LIMITS_TO_INFLATION] ?? data.indexLimitsToInflation
      );
    }
    if (data[keys.LS_INFLATE_CONTRIBUTIONS] !== undefined || data.inflateContributions !== undefined) {
      state.inflateContributions.value = Boolean(
        data[keys.LS_INFLATE_CONTRIBUTIONS] ?? data.inflateContributions
      );
    }
    if (data[keys.LS_INFLATE_WITHDRAWALS] !== undefined || data.inflateWithdrawals !== undefined) {
      state.inflateWithdrawals.value = Boolean(
        data[keys.LS_INFLATE_WITHDRAWALS] ?? data.inflateWithdrawals
      );
    }
    if (data[keys.LS_RETIREMENT_TAX_RATE] !== undefined || data.retirementTaxRate !== undefined) {
      state.retirementTaxRate.value = data[keys.LS_RETIREMENT_TAX_RATE] ?? data.retirementTaxRate;
    }
    const rawInstruments = data[keys.LS_INSTRUMENTS] || data.instruments;
    if (rawInstruments) {
      state.instruments.value = rawInstruments.map(reconstructStoredUIInstrument);
    }
    if (data[keys.LS_SELECTED_CAREER_BUDGET_ID] !== undefined || data.selectedCareerBudgetId !== undefined) {
      state.selectedCareerBudgetId.value = data[keys.LS_SELECTED_CAREER_BUDGET_ID] ?? data.selectedCareerBudgetId;
    }
    if (data[keys.LS_VIEW_PHASE] !== undefined || data.viewPhase !== undefined) {
      state.viewPhase.value = data[keys.LS_VIEW_PHASE] ?? data.viewPhase;
    }
    const rawWithdrawalBudgets = data[keys.LS_WITHDRAWAL_BUDGETS] || data.withdrawalBudgets;
    if (rawWithdrawalBudgets) {
      state.withdrawalBudgets.value = rawWithdrawalBudgets;
    }
    if (data[keys.LS_YEARS_TO_CONTRIBUTE] !== undefined || data.yearsToContribute !== undefined) {
      state.yearsToContribute.value = data[keys.LS_YEARS_TO_CONTRIBUTE] ?? data.yearsToContribute;
    }
    if (data[keys.LS_YEARS_TO_SPEND] !== undefined || data.yearsToSpend !== undefined) {
      state.yearsToSpend.value = data[keys.LS_YEARS_TO_SPEND] ?? data.yearsToSpend;
    }
  };

  const loadState = (): void => {
    globalOptions.loadState();
    const data: Record<string, any> = {};

    const storageKeys = [
      keys.LS_ACCRUE_BEFORE_CONTRIBUTION,
      keys.LS_BUDGETS,
      keys.LS_DESIRED_NET_INCOME,
      keys.LS_INDEX_LIMITS_TO_INFLATION,
      keys.LS_INFLATE_CONTRIBUTIONS,
      keys.LS_INFLATE_WITHDRAWALS,
      keys.LS_RETIREMENT_TAX_RATE,
      keys.LS_INSTRUMENTS,
      keys.LS_SELECTED_CAREER_BUDGET_ID,
      keys.LS_VIEW_PHASE,
      keys.LS_WITHDRAWAL_BUDGETS,
      keys.LS_YEARS_TO_CONTRIBUTE,
      keys.LS_YEARS_TO_SPEND,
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

    localStorage.setItem(
      keys.LS_ACCRUE_BEFORE_CONTRIBUTION,
      JSON.stringify(state.accrueBeforeContribution.value)
    );
    localStorage.setItem(keys.LS_BUDGETS, JSON.stringify(state.budgets.value));
    localStorage.setItem(keys.LS_DESIRED_NET_INCOME, JSON.stringify(state.desiredNetIncome.value));
    localStorage.setItem(
      keys.LS_INDEX_LIMITS_TO_INFLATION,
      JSON.stringify(state.indexLimitsToInflation.value)
    );
    localStorage.setItem(
      keys.LS_INFLATE_CONTRIBUTIONS,
      JSON.stringify(state.inflateContributions.value)
    );
    localStorage.setItem(
      keys.LS_INFLATE_WITHDRAWALS,
      JSON.stringify(state.inflateWithdrawals.value)
    );
    localStorage.setItem(
      keys.LS_RETIREMENT_TAX_RATE,
      JSON.stringify(state.retirementTaxRate.value)
    );
    localStorage.setItem(keys.LS_INSTRUMENTS, JSON.stringify(state.instruments.value));
    localStorage.setItem(
      keys.LS_SELECTED_CAREER_BUDGET_ID,
      JSON.stringify(state.selectedCareerBudgetId.value)
    );
    localStorage.setItem(keys.LS_VIEW_PHASE, JSON.stringify(state.viewPhase.value));
    localStorage.setItem(keys.LS_WITHDRAWAL_BUDGETS, JSON.stringify(state.withdrawalBudgets.value));
    localStorage.setItem(
      keys.LS_YEARS_TO_CONTRIBUTE,
      JSON.stringify(state.yearsToContribute.value)
    );
    localStorage.setItem(keys.LS_YEARS_TO_SPEND, JSON.stringify(state.yearsToSpend.value));
  };

  const exportState = (): Record<string, any> => ({
    ...globalOptions.exportState(),

    [keys.LS_ACCRUE_BEFORE_CONTRIBUTION]: state.accrueBeforeContribution.value,
    [keys.LS_BUDGETS]: state.budgets.value,
    [keys.LS_DESIRED_NET_INCOME]: state.desiredNetIncome.value,
    [keys.LS_INDEX_LIMITS_TO_INFLATION]: state.indexLimitsToInflation.value,
    [keys.LS_INFLATE_CONTRIBUTIONS]: state.inflateContributions.value,
    [keys.LS_INFLATE_WITHDRAWALS]: state.inflateWithdrawals.value,
    [keys.LS_RETIREMENT_TAX_RATE]: state.retirementTaxRate.value,
    [keys.LS_INSTRUMENTS]: state.instruments.value,
    [keys.LS_SELECTED_CAREER_BUDGET_ID]: state.selectedCareerBudgetId.value,
    [keys.LS_VIEW_PHASE]: state.viewPhase.value,
    [keys.LS_WITHDRAWAL_BUDGETS]: state.withdrawalBudgets.value,
    [keys.LS_YEARS_TO_CONTRIBUTE]: state.yearsToContribute.value,
    [keys.LS_YEARS_TO_SPEND]: state.yearsToSpend.value,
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
