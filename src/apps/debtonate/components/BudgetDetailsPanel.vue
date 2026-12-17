<script setup lang="ts">
import { loan, paymentTypes } from 'moneyfunx';
import { computed, ref, watch, ComputedRef, Ref } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import TabularAnalysis from '@/apps/shared/components/TabularAnalysis.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { usePivot } from '@/apps/shared/composables/usePivot';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';
import { MonthlyBudget } from '@/apps/shared/types/core';
import { UIDebtLoan } from '@/apps/debtonate/types/core';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const currentBudget: Ref<MonthlyBudget|null> = ref(null);

const { viewedItemId, setViewedItemId } = usePivot(constants.TOTALS);

const isRepatriatePhase = computed<boolean>(() => state.viewPhase === constants.PHASE_REPATRIATE);

const availableVehicles = computed<UIDebtLoan[]>(() =>
  isRepatriatePhase.value ? state.loansWithScenarios : state.loansWithTotals
);

watch(availableVehicles, (vehicles) => {
  if (viewedItemId.value && !vehicles.some((v) => v.id === viewedItemId.value)) {
    setViewedItemId(constants.TOTALS);
  }
});

const currentLoan: ComputedRef<loan.ILoan | UIDebtLoan | null> = computed(() => {
  if (!viewedItemId.value) return null;
  return (
    state.getLoan(viewedItemId.value) ||
    state.loansWithScenarios.find((s) => s.id === viewedItemId.value) ||
    null
  );
});

const paymentSchedule: ComputedRef<paymentTypes.PaymentSchedule> = computed(() => {
  if (!currentBudget.value || !viewedItemId.value) {
    return {
      lifetimeInterest: 0n,
      lifetimePrincipal: 0n,
      amortizationSchedule: [],
    };
  }
  return state.getPaymentSchedule(viewedItemId.value, currentBudget.value.id);
});

const amortizationTitle: ComputedRef<string> = computed(() => {
  if (!currentLoan.value || !currentBudget.value) return '';
  return state.buildAmortizationTableTitle(currentLoan.value, currentBudget.value);
});

const amortizationSubtitle: ComputedRef<string> = computed(() => {
  if (!currentLoan.value || !currentBudget.value) return '';
  return state.buildAmortizationTableSubtitle(currentLoan.value, currentBudget.value);
});

const nominalPaymentSchedule: ComputedRef<paymentTypes.PaymentSchedule | undefined> = computed(() => {
  if (!globalOptions.deflateAllMoney || !currentBudget.value || !viewedItemId.value) {
    return undefined;
  }
  return state.getNominalPaymentSchedule?.(viewedItemId.value, currentBudget.value.id);
});

const tableRows: ComputedRef<{}[]> = computed(() => {
  if (!paymentSchedule.value) return [];
  if (globalOptions.deflateAllMoney && nominalPaymentSchedule.value?.amortizationSchedule?.length) {
    return state.amortizationTableRows(paymentSchedule.value, nominalPaymentSchedule.value);
  }
  return state.amortizationTableRows(paymentSchedule.value);
});

const tableFooter: ComputedRef<{}> = computed(() => {
  if (!paymentSchedule.value) return {};
  if (globalOptions.deflateAllMoney && nominalPaymentSchedule.value?.amortizationSchedule?.length) {
    return state.amortizationTableTotals(paymentSchedule.value, nominalPaymentSchedule.value);
  }
  return state.amortizationTableTotals(paymentSchedule.value);
})

const panelTitle = computed(() => (
  currentBudget.value
    ? `Budget Details - ${state.getBudgetName(currentBudget.value.id)}`
    : constants.BUDGET_DETAILS
));

const panelSubtitle = computed(() => {
  if (!currentBudget.value) return '';
  return `${globalOptions.Money(currentBudget.value.absolute)}/month (+${globalOptions.Money(currentBudget.value.relative)} over minimum)`;
});

const paymentWorthAtPayoff = computed<string | null>(() => {
  if (
    !currentBudget.value ||
    !globalOptions.deflateAllMoney ||
    (globalOptions.inflationRateBigInt ?? 0n) <= 0n ||
    typeof globalOptions.deflate !== 'function'
  ) {
    return null;
  }
  const periods = paymentSchedule.value?.amortizationSchedule?.length || 0;
  if (periods <= 0) return null;
  return `${globalOptions.Money(globalOptions.deflate(currentBudget.value.absolute, periods))}/mo`;
});

const activeView = ref<'amortization' | 'comparative'>('amortization');

const scheduleTabLabel = computed(() => (
  isMobile.value ? 'Schedule' : 'Amortization Schedule'
));

const comparativeTabLabel = computed(() => (
  isMobile.value ? 'Comparison' : 'Comparative Analysis'
));

const loanDropdownLabel = computed(() => (
  viewedItemId.value ? state.getLoanName(viewedItemId.value) : 'Select Loan'
));

const loanDropdownButtons = computed<Button[]>(() =>
  availableVehicles.value.map((loanItem) => ({
    text: state.getLoanName(loanItem.id),
    onClick: () => setViewedItemId(loanItem.id),
  }))
);

const loanComparativeAnalysis = computed(() => {
  if (!viewedItemId.value) return {};
  return state.getLoanComparativeAnalysis(viewedItemId.value);
});

watch(
  () => state.currentBudgetId,
  (newId) => {
    if (newId && state.budgetDetailsPanelActive) {
      currentBudget.value = state.getBudget(newId)!;
    }
  },
  { immediate: true },
);

const onSelectBaseline = (id: string) => {
  const budget = state.getBudget(id);
  if (budget) {
    currentBudget.value = budget;
    state.currentBudgetId = id;
  }
};
</script>

<template>
  <base-modal
    :id="constants.BUDGET_DETAILS_ID"
    :max-width="'5xl'"
    :body-classes="['p-2.5', 'sm:p-4', 'flex', 'flex-col']"
    composite-size="details"
    @exit="state.unviewBudget"
  >
    <template #header>
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0 pr-2">
        <OverflowTooltip
          tag="h2"
          :text="panelTitle"
          class="text-base sm:text-lg md:text-xl font-bold tracking-tight text-base-content truncate"
        >
          {{ panelTitle }}
        </OverflowTooltip>
        <OverflowTooltip
          v-if="panelSubtitle"
          tag="p"
          :text="panelSubtitle"
          class="hidden sm:block text-xs text-base-content/70 font-mono truncate"
        >
          {{ panelSubtitle }}
        </OverflowTooltip>
      </div>
    </template>
    <template #headerActions>
      <base-button
        class="btn btn-circle btn-ghost btn-sm"
        aria-label="Close"
        @click="state.unviewBudget"
      >
        x
      </base-button>
    </template>
    <template #subHeader>
      <div
        v-if="currentBudget"
        class="flex flex-col gap-2.5"
      >
        <!-- Compact Stat Ribbon -->
        <div class="bg-base-200/50 rounded-xl px-3.5 py-2.5 border border-base-content/10 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Monthly Budget</span>
            <span class="font-mono font-bold text-sm leading-snug text-base-content mt-0.5 block">
              {{ globalOptions.Money(currentBudget.absolute) }}/mo
            </span>
            <span
              v-if="paymentWorthAtPayoff"
              class="font-mono text-[11px] leading-tight text-base-content/60 mt-0.5 block"
            >
              Worth {{ paymentWorthAtPayoff }} at payoff (CYM)
            </span>
          </div>
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Over Minimum</span>
            <span class="font-mono font-bold text-sm leading-snug text-success mt-0.5 block">
              +{{ globalOptions.Money(currentBudget.relative) }}/mo
            </span>
          </div>
          <div class="col-span-2 sm:col-span-1 flex items-center justify-between sm:block border-t border-base-content/10 pt-2 sm:border-t-0 sm:pt-0">
            <span class="text-base-content/60 text-[11px] leading-tight block whitespace-nowrap">Baseline Minimum</span>
            <span class="font-mono font-bold text-sm leading-snug text-base-content sm:mt-0.5 block">
              {{ globalOptions.Money(state.totalMinPayment) }}/mo
            </span>
          </div>
        </div>

        <!-- Paired Navigation Tabs & Focused Vehicle Dropdown -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div
            role="tablist"
            aria-label="Detail views"
            class="tabs tabs-box bg-base-300/40 p-1 rounded-xl grid grid-cols-2 w-full sm:w-auto sm:flex"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="activeView === 'amortization'"
              class="tab tab-sm font-medium transition-all whitespace-nowrap flex-1 text-center"
              :class="{ 'tab-active font-bold': activeView === 'amortization' }"
              @click="activeView = 'amortization'"
            >
              {{ scheduleTabLabel }}
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="activeView === 'comparative'"
              class="tab tab-sm font-medium transition-all whitespace-nowrap flex-1 text-center"
              :class="{ 'tab-active font-bold': activeView === 'comparative' }"
              @click="activeView = 'comparative'"
            >
              {{ comparativeTabLabel }}
            </button>
          </div>

          <div class="flex items-center justify-between sm:justify-end gap-1.5">
            <span class="text-xs text-base-content/60 font-medium">Vehicle:</span>
            <base-menu
              :text="loanDropdownLabel"
              :buttons="loanDropdownButtons"
              :classes="['btn-xs', 'sm:btn-sm', 'btn-outline']"
              align="end"
            />
          </div>
        </div>
      </div>
    </template>
    <template #body>
      <div
        v-if="currentBudget"
        class="flex flex-col flex-1 min-h-0 h-full"
      >
        <!-- Tab 1: Amortization Schedule (Direct Table, No Pivot Tabs) -->
        <div
          v-if="activeView === 'amortization'"
          class="w-full flex-1 min-h-0 flex flex-col"
        >
          <data-table
            :title="amortizationTitle"
            :subtitle="amortizationSubtitle"
            :note="globalOptions.amortizationInflationNote"
            :headers="state.amortizationTableHeaders"
            :rows="tableRows"
            :totals="tableFooter"
            :state-hash="state.stateHash"
            class="flex-1 min-h-0 flex flex-col"
          />
        </div>

        <!-- Tab 2: Dynamic Crosstab Comparative Analysis (Budgets compared for selected vehicle) -->
        <div
          v-else-if="activeView === 'comparative'"
          class="w-full flex-1 min-h-0 flex flex-col"
        >
          <TabularAnalysis
            :title="`${state.getLoanName(viewedItemId || constants.TOTALS)} - Budget Comparison`"
            :subtitle="amortizationSubtitle"
            :note="globalOptions.comparativeInflationNote"
            :analysis="loanComparativeAnalysis"
            :items="state.monthlyBudgets"
            :get-item-name="state.getBudgetName"
            :baseline-id="currentBudget.id"
            :state-hash="state.stateHash"
            class="flex-1 min-h-0 flex flex-col"
            @select-baseline="onSelectBaseline"
          />
        </div>
      </div>
    </template>
    <template #actions>
      <div class="flex items-center justify-end w-full">
        <base-button
          class="btn-sm btn-primary"
          @click="state.unviewBudget"
        >
          Done
        </base-button>
      </div>
    </template>
  </base-modal>
</template>
