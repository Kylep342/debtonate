<script setup lang="ts">
import { computed } from 'vue';
import GraphsPanel from '@/apps/appreciate/components/GraphsPanel.vue';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import constants from '@/apps/appreciate/constants/constants';
import elementIds from '@/apps/shared/constants/elementIds';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { Button } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';

const state = useAppreciateCoreStore();
const { isMobile } = useBreakpoint();

const investmentAnalysisPivotText = computed<string>(() => (
  `Career: ${state.getBudgetName(state.selectedCareerBudgetId || constants.DEFAULT)}`
));

const careerBudgetSelectors = computed<Button[]>(
  () => (state.monthlyBudgets.map((budget: MonthlyBudget) => ({
    text: state.getBudgetName(budget.id),
    onClick: () => state.setSelectedCareerBudgetId(budget.id),
  })))
);
</script>

<template>
  <div :class="['px-3', 'sm:px-4', 'pb-2', 'flex-1', 'flex', 'flex-col', 'items-center', 'min-h-0']">
    <div :class="['w-full', 'max-w-6xl', 'flex-1', 'flex', 'flex-col', 'min-h-0']">
      <GraphsPanel title="Graphs">
        <template #extraPivot>
          <base-menu
            :id="elementIds.MENU_ANALYSIS_CAREER_BUDGET"
            :text="investmentAnalysisPivotText"
            :buttons="careerBudgetSelectors"
            :classes="['btn-outline', 'btn-sm', 'text-xs', 'px-2.5', 'whitespace-nowrap']"
            :align="isMobile ? 'start' : 'end'"
          />
        </template>
      </GraphsPanel>
    </div>
  </div>
</template>
