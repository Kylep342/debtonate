<script setup lang="ts">
import { computed, ComputedRef, Ref } from 'vue';

import BudgetCard from '@/apps/debtonate/components/BudgetCard.vue';
import RefinancingScenarioCard from '@/apps/debtonate/components/RefinancingScenarioCard.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import { MonthlyBudget } from '@/apps/shared/types/core';

defineProps<{
  activeTab?: Ref<string>;
}>();

const state: DebtonateCoreStore = useDebtonateCoreStore();

const isRepatriatePhase = computed<boolean>(() => state.viewPhase === constants.PHASE_REPATRIATE);

const viewedLoanId: ComputedRef<string> = computed(() => {
  const candidate = state.selectedLoanId || constants.TOTALS;
  return state.loansWithTotals.some((l) => l.id === candidate)
    ? candidate
    : constants.TOTALS;
});

const viewedBudgetId: ComputedRef<string> = computed(() => {
  const candidate = state.selectedBudgetId || constants.DEFAULT;
  return state.monthlyBudgets.some((b) => b.id === candidate)
    ? candidate
    : constants.DEFAULT;
});

const focusedParentLoan: ComputedRef<UIDebtLoan | undefined> = computed(() =>
  state.loansWithTotals.find((l) => l.id === viewedLoanId.value) || state.totalsAsALoan
);

const refinancingScenarioItems: ComputedRef<UIDebtLoan[]> = computed(() => {
  const parent = focusedParentLoan.value;
  if (!parent) return [];
  const offers = state.refinancingScenarios?.[parent.id] || [];
  return [parent, ...offers];
});

const defaultBudgetIndex: ComputedRef<number> = computed(
  () => state.monthlyBudgets.findIndex((budget: MonthlyBudget) => budget.id === constants.DEFAULT)
);

const orderedBudgets: ComputedRef<MonthlyBudget[]> = computed(() => (
  defaultBudgetIndex.value >= 0
    ? [
        state.monthlyBudgets[defaultBudgetIndex.value],
        ...state.monthlyBudgets.slice(0, defaultBudgetIndex.value),
        ...state.monthlyBudgets.slice(defaultBudgetIndex.value + 1),
      ]
    : state.monthlyBudgets
));

const panelTitle = computed<string>(() => (
  isRepatriatePhase.value ? constants.SCENARIOS : constants.BUDGETS
));

const panelItems = computed<any[]>(() => (
  isRepatriatePhase.value ? refinancingScenarioItems.value : orderedBudgets.value
));

const createItemAction = (): void => {
  if (isRepatriatePhase.value) {
    if (state.loans.length) {
      state.refinanceLoan(viewedLoanId.value);
    } else {
      alert('Create a loan to use this action');
    }
    return;
  }
  state.openBudgetForm();
};
</script>

<template>
  <ListPanel
    panel-id="budgetManagementPanel"
    :title="panelTitle"
    :items="panelItems"
    :create-item="createItemAction"
    :create-text="constants.BTN_CREATE"
    :active-tab="activeTab"
  >
    <template #item="{ item }">
      <RefinancingScenarioCard
        v-if="isRepatriatePhase && focusedParentLoan"
        :scenario="item"
        :parent-loan="focusedParentLoan"
        :viewed-budget-id="viewedBudgetId"
        :is-core-loan="item.id === focusedParentLoan.id"
      />
      <BudgetCard
        v-else
        :budget="item"
        :viewed-loan-id="viewedLoanId"
      />
    </template>
  </ListPanel>
</template>
