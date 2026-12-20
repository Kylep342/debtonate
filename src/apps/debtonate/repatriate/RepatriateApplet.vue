<script setup lang="ts">
import { computed } from 'vue';

import GraphsPanel from '@/apps/debtonate/components/GraphsPanel.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import TabularAnalysis from '@/apps/shared/components/TabularAnalysis.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';

const state = useDebtonateCoreStore();
const globalOptions = useGlobalOptionsStore();
const { isMobile } = useBreakpoint();

const extraViewIds = [constants.VIEW_REFINANCING_COMPARISON];

const activeBudgetId = computed<string>(() => {
  const budgets = state.monthlyBudgets || [];
  const candidate = state.selectedBudgetId || constants.DEFAULT;
  if (budgets.some((b) => b.id === candidate)) {
    return candidate;
  }
  return budgets[0]?.id || constants.DEFAULT;
});

const budgetPivotText = computed<string>(() => (
  `Budget: ${state.getBudgetName(activeBudgetId.value)}`
));

const budgetPivotButtons = computed<Button[]>(() =>
  (state.monthlyBudgets || []).map((budget: MonthlyBudget) => ({
    text: state.getBudgetName(budget.id),
    onClick: () => state.setSelectedBudgetId(budget.id),
  }))
);

const focusedLoanId = computed<string>(() => state.selectedLoanId || constants.TOTALS);

const comparisonItems = computed<UIDebtLoan[]>(() => {
  const parentLoan = state.getLoan(focusedLoanId.value);
  if (!parentLoan) return [];
  return [parentLoan, ...(state.refinancingScenarios?.[parentLoan.id] || [])];
});

const comparisonBaselineId = computed<string>(() => {
  const focused = state.selectedRefinancingScenarioId;
  if (focused && comparisonItems.value.some((item) => item.id === focused)) {
    return focused;
  }
  return focusedLoanId.value;
});

const comparisonSubtitle = computed<string>(() => {
  const budget = state.getBudget(activeBudgetId.value);
  const budgetLabel = budget
    ? `${state.getBudgetName(budget.id)} (${globalOptions.Money(budget.absolute)}/mo)`
    : state.getBudgetName(activeBudgetId.value);
  return state.refinancingUseHighestPayment
    ? `${budgetLabel} · Use Highest Payment`
    : budgetLabel;
});

const getComparisonItemName = (id: string): string => (
  id === focusedLoanId.value ? constants.NAME_CURRENT_TERMS : state.getLoanName(id)
);

const handleSelectBaseline = (id: string): void => {
  state.setSelectedRefinancingScenarioId(id === focusedLoanId.value ? null : id);
};
</script>

<template>
  <div :class="['px-3', 'sm:px-4', 'pb-2', 'flex-1', 'flex', 'flex-col', 'items-center', 'min-h-0']">
    <div :class="['w-full', 'max-w-6xl', 'flex-1', 'flex', 'flex-col', 'min-h-0']">
      <GraphsPanel
        title="Graphs"
        :extra-view-ids="extraViewIds"
      >
        <template #extraPivot>
          <base-menu
            :id="elementIds.MENU_ANALYSIS_REFINANCING_BUDGET"
            :text="budgetPivotText"
            :buttons="budgetPivotButtons"
            :classes="['btn-outline', 'btn-sm', 'text-xs', 'px-2.5', 'whitespace-nowrap']"
            :align="isMobile ? 'start' : 'end'"
          />
        </template>
        <template #[`view-${constants.VIEW_REFINANCING_COMPARISON}`]>
          <TabularAnalysis
            :title="`${state.getLoanName(focusedLoanId)} - Refinancing Comparison`"
            :subtitle="comparisonSubtitle"
            :note="globalOptions.comparativeInflationNote"
            :analysis="state.repatriateTabularAnalysis"
            :items="comparisonItems"
            :get-item-name="getComparisonItemName"
            :baseline-id="comparisonBaselineId"
            :state-hash="state.stateHash"
            @select-baseline="handleSelectBaseline"
          />
        </template>
      </GraphsPanel>
    </div>
  </div>
</template>
