<script setup lang="ts">
import { computed, ComputedRef, Ref } from 'vue';

import LoanCard from '@/apps/debtonate/components/LoanCard.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';

defineProps<{
  activeTab?: Ref<string>;
}>();

const state: DebtonateCoreStore = useDebtonateCoreStore();

const viewedBudgetId: ComputedRef<string> = computed(() => {
  const candidate = state.selectedBudgetId || constants.DEFAULT;
  return state.monthlyBudgets.some((b) => b.id === candidate)
    ? candidate
    : constants.DEFAULT;
});
</script>

<template>
  <ListPanel
    panel-id="loanManagementPanel"
    :title="constants.LOANS"
    :items="state.loansWithTotals"
    :create-item="state.openLoanForm"
    :create-text="constants.BTN_CREATE"
    :active-tab="activeTab"
  >
    <template #item="{ item }">
      <LoanCard
        :loan="item"
        :viewed-budget-id="viewedBudgetId"
      />
    </template>
  </ListPanel>
</template>
