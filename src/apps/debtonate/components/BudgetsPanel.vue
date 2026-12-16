<script setup lang="ts">
import { computed, ComputedRef, Ref } from 'vue';

import BudgetCard from '@/apps/debtonate/components/BudgetCard.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import { MonthlyBudget } from '@/apps/shared/types/core';

defineProps<{
  activeTab?: Ref<string>;
}>();

const state: DebtonateCoreStore = useDebtonateCoreStore();

const isRepatriatePhase = computed(() => state.viewPhase === constants.PHASE_REPATRIATE);

const availableLoans = computed(() =>
  isRepatriatePhase.value ? state.loansWithScenarios : state.loansWithTotals
);

const viewedLoanId: ComputedRef<string> = computed(() => {
  const candidate = state.selectedLoanId || constants.TOTALS;
  return availableLoans.value.some((l) => l.id === candidate)
    ? candidate
    : constants.TOTALS;
});

const defaultBudgetIndex: ComputedRef<number> = computed(
  () => state.monthlyBudgets.findIndex((budget: MonthlyBudget) => budget.id === constants.DEFAULT)
);

const orderedBudgets: ComputedRef<MonthlyBudget[]> = computed(() => [
  state.monthlyBudgets[defaultBudgetIndex.value],
  ...state.monthlyBudgets.slice(0, defaultBudgetIndex.value),
  ...state.monthlyBudgets.slice(defaultBudgetIndex.value + 1),
]);
</script>

<template>
  <ListPanel
    panel-id="budgetManagementPanel"
    :title="constants.BUDGETS"
    :items="orderedBudgets"
    :create-item="state.openBudgetForm"
    :create-text="constants.BTN_CREATE"
    :active-tab="activeTab"
  >
    <template #item="{ item }">
      <BudgetCard
        :budget="item"
        :viewed-loan-id="viewedLoanId"
      />
    </template>
  </ListPanel>
</template>
