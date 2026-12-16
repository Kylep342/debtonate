<script setup lang="ts">
import { computed, ComputedRef, Ref } from 'vue';

import InstrumentCard from '@/apps/appreciate/components/InstrumentCard.vue';
import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';

defineProps<{
  activeTab?: Ref<string>;
}>();

const state: AppreciateCoreStore = useAppreciateCoreStore();

const viewedBudgetId: ComputedRef<string> = computed(() => {
  const isCareer = state.viewPhase === constants.PHASE_CAREER;
  const budgets = isCareer ? state.monthlyBudgets : state.monthlyWithdrawalBudgets;
  const candidate = (isCareer ? state.selectedBudgetId : state.selectedWithdrawalBudgetId) || constants.DEFAULT;
  return budgets.some((b) => b.id === candidate)
    ? candidate
    : constants.DEFAULT;
});
</script>

<template>
  <ListPanel
    panel-id="instrumentManagementPanel"
    :title="constants.INSTRUMENTS"
    :items="state.instrumentsWithTotals"
    :create-item="state.openInstrumentForm"
    :create-text="constants.BTN_CREATE"
    :active-tab="activeTab"
  >
    <template #item="{ item }">
      <InstrumentCard
        :instrument="item"
        :viewed-budget-id="viewedBudgetId"
      />
    </template>
  </ListPanel>
</template>
