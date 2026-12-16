<script setup lang="ts">
import { computed, ComputedRef, Ref } from 'vue';

import BudgetCard from '@/apps/appreciate/components/BudgetCard.vue';
import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import { MonthlyBudget } from '@/apps/shared/types/core';

defineProps<{
  activeTab?: Ref<string>;
}>();

const state: AppreciateCoreStore = useAppreciateCoreStore();

const viewedInstrumentId: ComputedRef<string> = computed(() => {
  const candidate = state.selectedInstrumentId || constants.TOTALS;
  return state.instrumentsWithTotals.some((i) => i.id === candidate)
    ? candidate
    : constants.TOTALS;
});

const isCareerPhase = computed(() => state.viewPhase === constants.PHASE_CAREER);

const displayedBudgets = computed(() => isCareerPhase.value ? state.monthlyBudgets : state.monthlyWithdrawalBudgets);

const defaultBudgetIndex: ComputedRef<number> = computed(
  () => displayedBudgets.value.findIndex((budget: MonthlyBudget) => budget.id === constants.DEFAULT)
);

const orderedBudgets: ComputedRef<MonthlyBudget[]> = computed(() => [
  displayedBudgets.value[defaultBudgetIndex.value],
  ...displayedBudgets.value.slice(0, defaultBudgetIndex.value),
  ...displayedBudgets.value.slice(defaultBudgetIndex.value + 1),
]);

const panelTitle = computed(() => isCareerPhase.value ? constants.BUDGETS : constants.WITHDRAWALS);
const createBudgetAction = () => state.openBudgetForm();
</script>

<template>
  <ListPanel
    panel-id="budgetManagementPanel"
    :title="panelTitle"
    :items="orderedBudgets"
    :create-item="createBudgetAction"
    :create-text="constants.BTN_CREATE"
    :active-tab="activeTab"
  >
    <template #item="{ item }">
      <BudgetCard
        :budget="item"
        :viewed-instrument-id="viewedInstrumentId"
      />
    </template>
  </ListPanel>
</template>
