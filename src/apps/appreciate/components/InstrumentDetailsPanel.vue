<script setup lang="ts">
import { contributionTypes, withdrawalTypes } from 'moneyfunx';
import { computed, ref, watch, ComputedRef, Ref } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import TabularAnalysis from '@/apps/shared/components/TabularAnalysis.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { usePivot } from '@/apps/shared/composables/usePivot';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { Button } from '@/apps/shared/types/app';
import { Budget } from '@/apps/shared/types/core';
import { UIInstrument } from '@/apps/appreciate/types/core';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();
const { isMobile } = useBreakpoint();

const currentInstrument: Ref<UIInstrument|null> = ref(null);

const { viewedItemId, setViewedItemId } = usePivot(constants.DEFAULT);

const isCareerPhase = computed(() => state.viewPhase === constants.PHASE_CAREER);

const currentBudget: ComputedRef<Budget|null> = computed(() => {
  if (!viewedItemId.value) return null;
  return isCareerPhase.value
    ? state.getBudget(viewedItemId.value)!
    : state.getWithdrawalBudget(viewedItemId.value)!;
});

const schedule: ComputedRef<contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule> = computed(() => {
  if (!currentInstrument.value || !viewedItemId.value) {
    return {
      lifetimeGrowth: 0n,
      lifetimeContribution: 0n,
      amortizationSchedule: [],
    };
  }
  return isCareerPhase.value
    ? state.getContributionSchedule(currentInstrument.value.id, viewedItemId.value)
    : state.getWithdrawalSchedule(currentInstrument.value.id, viewedItemId.value);
});

const amortizationTitle: ComputedRef<string> = computed(() => {
  if (!currentInstrument.value || !currentBudget.value) return '';
  return state.buildAmortizationTableTitle(currentInstrument.value, currentBudget.value);
});

const amortizationSubtitle: ComputedRef<string> = computed(() => {
  if (!currentInstrument.value || !currentBudget.value) return '';
  return state.buildAmortizationTableSubtitle(currentInstrument.value, currentBudget.value);
});

const nominalSchedule: ComputedRef<contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule | undefined> = computed(() => {
  if (!globalOptions.deflateAllMoney || !currentInstrument.value || !viewedItemId.value) {
    return undefined;
  }
  return isCareerPhase.value
    ? state.getNominalContributionSchedule?.(currentInstrument.value.id, viewedItemId.value)
    : state.getNominalWithdrawalSchedule?.(currentInstrument.value.id, viewedItemId.value);
});

const tableRows: ComputedRef<{}[]> = computed(() => {
  if (!schedule.value) return [];
  if (globalOptions.deflateAllMoney && nominalSchedule.value?.amortizationSchedule?.length) {
    return state.amortizationTableRows(schedule.value, nominalSchedule.value);
  }
  return state.amortizationTableRows(schedule.value);
});

const tableFooter: ComputedRef<{}> = computed(() => {
  if (!schedule.value) return {};
  if (globalOptions.deflateAllMoney && nominalSchedule.value?.amortizationSchedule?.length) {
    return state.amortizationTableTotals(schedule.value, nominalSchedule.value);
  }
  return state.amortizationTableTotals(schedule.value);
});

const panelTitle = computed(() => (
  currentInstrument.value
    ? `Instrument Details - ${state.getInstrumentName(currentInstrument.value.id)}`
    : constants.INSTRUMENT_DETAILS
));

const panelSubtitle = computed(() => (
  currentInstrument.value ? state.buildInstrumentSubtitle(currentInstrument.value) : ''
));

const activeView = ref<'amortization' | 'comparative'>('amortization');

const scheduleTabLabel = computed(() => (
  isMobile.value ? 'Schedule' : 'Amortization Schedule'
));

const comparativeTabLabel = computed(() => (
  isMobile.value ? 'Comparison' : 'Comparative Analysis'
));

const budgetDropdownLabel = computed(() => {
  if (!viewedItemId.value) return 'Select Budget';
  return isCareerPhase.value
    ? state.getBudgetName(viewedItemId.value)
    : state.getWithdrawalBudgetName(viewedItemId.value);
});

const budgetDropdownButtons = computed<Button[]>(() => {
  const budgets = isCareerPhase.value ? state.monthlyBudgets : state.monthlyWithdrawalBudgets;
  const getName = isCareerPhase.value ? state.getBudgetName : state.getWithdrawalBudgetName;
  return budgets.map((budget) => ({
    text: getName(budget.id),
    onClick: () => setViewedItemId(budget.id),
  }));
});

const instrumentComparativeAnalysis = computed(() => {
  if (!currentInstrument.value) return {};
  return state.getInstrumentComparativeAnalysis(currentInstrument.value.id, isCareerPhase.value);
});

watch(
  () => state.currentInstrumentId,
  (newId) => {
    if (newId && state.instrumentDetailsPanelActive) {
      currentInstrument.value = state.getInstrument(newId) || null;
    }
  },
  { immediate: true },
);
</script>

<template>
  <base-modal
    :id="constants.INSTRUMENT_DETAILS_ID"
    :max-width="'5xl'"
    :body-classes="['p-2.5', 'sm:p-4', 'flex', 'flex-col']"
    composite-size="details"
    @exit="state.unviewInstrument"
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
        @click="state.unviewInstrument"
      >
        x
      </base-button>
    </template>
    <template #subHeader>
      <div
        v-if="currentInstrument"
        class="flex flex-col gap-2.5"
      >
        <!-- Compact Stat Ribbon -->
        <div class="bg-base-200/50 rounded-xl px-3.5 py-2.5 border border-base-content/10 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 text-xs">
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Current Balance</span>
            <span class="font-mono font-bold text-sm leading-snug text-base-content mt-0.5 block">
              {{ globalOptions.Money(currentInstrument.currentBalance) }}
            </span>
          </div>
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Expected Return</span>
            <span class="font-mono font-bold text-sm leading-snug text-base-content mt-0.5 block">
              {{ (currentInstrument.annualRate * 100).toFixed(2) }}%
            </span>
          </div>
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Annual Limit</span>
            <span class="font-mono font-bold text-sm leading-snug text-base-content mt-0.5 block">
              {{ currentInstrument.annualLimit ? globalOptions.Money(currentInstrument.annualLimit) : 'No Limit' }}
            </span>
          </div>
          <div>
            <span class="text-base-content/60 text-[11px] leading-tight block">Current Phase</span>
            <span class="badge badge-sm badge-primary uppercase text-[10px] mt-0.5 whitespace-nowrap tracking-wider font-semibold">
              {{ isCareerPhase ? 'Accumulation' : 'Retirement' }}
            </span>
          </div>
        </div>

        <!-- Paired Navigation Tabs & Budget Dropdown -->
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
            <span class="text-xs text-base-content/60 font-medium">Budget:</span>
            <base-menu
              :text="budgetDropdownLabel"
              :buttons="budgetDropdownButtons"
              :classes="['btn-xs', 'sm:btn-sm', 'btn-outline']"
              align="end"
            />
          </div>
        </div>
      </div>
    </template>
    <template #body>
      <div
        v-if="currentInstrument"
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

        <!-- Tab 2: Dynamic Crosstab Comparative Analysis -->
        <div
          v-else-if="activeView === 'comparative'"
          class="w-full flex-1 min-h-0 flex flex-col"
        >
          <TabularAnalysis
            :title="`${state.getInstrumentName(currentInstrument.id)} - Budget Comparison`"
            :subtitle="amortizationSubtitle"
            :note="globalOptions.comparativeInflationNote"
            :analysis="instrumentComparativeAnalysis"
            :items="isCareerPhase ? state.monthlyBudgets : state.monthlyWithdrawalBudgets"
            :get-item-name="isCareerPhase ? state.getBudgetName : state.getWithdrawalBudgetName"
            :baseline-id="viewedItemId"
            :state-hash="state.stateHash"
            class="flex-1 min-h-0 flex flex-col"
            @select-baseline="setViewedItemId"
          />
        </div>
      </div>
    </template>
    <template #actions>
      <div class="flex items-center justify-end w-full">
        <base-button
          class="btn-sm btn-primary"
          @click="state.unviewInstrument"
        >
          Done
        </base-button>
      </div>
    </template>
  </base-modal>
</template>
