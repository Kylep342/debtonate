<script setup lang="ts">
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import debtonateKeys from '@/apps/debtonate/constants/keys';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import BaseOptionsModal, { OptionsTab } from '@/apps/shared/components/forms/BaseOptionsModal.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: DebtonateCoreStore = useDebtonateCoreStore();

const tabs: readonly OptionsTab[] = [
  { key: 'strategy', label: 'Strategy' },
  { key: 'display', label: 'Display' },
  { key: 'storage', label: 'Data' },
  { key: 'all', label: 'All' },
];

const getSnapshotSummary = (data: Record<string, any>): string => {
  const rawLoans = data[debtonateKeys.LS_LOANS] || [];
  const count = rawLoans.length;
  if (!count) return 'Empty portfolio';
  const total = rawLoans.reduce((acc: number, l: any) => acc + (Number(l.principal) || 0), 0);
  return `${count} ${count === 1 ? 'loan' : 'loans'} (${globalOptions.Money(total)})`;
};

const reducePaymentsExample: ComputedRef<string> = computed(
  () => (state.loans.length ? (`Paying off ${state.getLoanName(state.loans[0].id)} reduces future payments by ${globalOptions.Money(state.loans[0].minPayment)}`) : ''),
);

const refinancingUseHighestPaymentExample: ComputedRef<string> = computed(() => {
  if (state.loans.length) {
    const firstLoan = state.loans[0];
    const basePayment = firstLoan.minPayment;
    const hypotheticalPayment = Math.max(firstLoan.minPayment - (firstLoan.minPayment % 10), 100);
    const usedPayment = state.refinancingUseHighestPayment ? Math.max(basePayment, hypotheticalPayment) : hypotheticalPayment;
    return `A scenario for ${state.getLoanName(firstLoan.id)} [${globalOptions.Money(basePayment)}] with minimum ${globalOptions.Money(hypotheticalPayment)} uses ${globalOptions.Money(usedPayment)}`;
  }
  return '';
});

const repaymentPriorityExample: ComputedRef<string> = computed(
  () => (state.loans.length ? (`Priority: ${state.loans.map((l: any) => state.getLoanName(l.id)).join(', ')}`) : ''),
);

const buttonStyle = (flag: boolean): string => (flag ? 'btn-success' : 'btn-ghost border border-base-content/20');
const buttonText = (flag: boolean): string => (flag ? constants.BTN_ON : constants.BTN_OFF);
</script>

<template>
  <BaseOptionsModal
    app-type="debtonate"
    :modal-id="constants.OPTIONS_FORM_ID"
    title="Debtonate Options"
    :tabs="tabs"
    initial-tab="strategy"
    :export-state="state.exportState"
    :import-state="state.importState"
    :load-state="state.loadState"
    :save-state="state.saveState"
    :clear-state="state.clearState"
    :get-snapshot-summary="getSnapshotSummary"
    storage-description="Save your current loan portfolio to this browser, reload saved data, or copy a snapshot to your clipboard."
    share-description="Generate compressed URL links, download workspace backup JSON, or export amortization tables."
    print-description="Print or save a clean, presentation-ready PDF summary of your loans, budgets, and annual payoff milestones."
    glossary-description="Browse definitions, calculation formulas, and strategies for all debt and repayment metrics."
    body-min-height-class="min-h-[480px] sm:min-h-[540px]"
    tab-padding-class="px-1.5 sm:px-4"
    :data-section-flex="true"
    @exit="state.exitOptionsForm"
  >
    <template #default="{ activeTab }">
      <!-- Tab 1: Strategy & Priority -->
      <div
        v-if="activeTab === 'all' || activeTab === 'strategy'"
        class="flex flex-col gap-3 flex-1"
      >
        <div
          v-if="activeTab === 'all'"
          class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-1"
        >
          Strategy & Priority
        </div>
        <!-- Repayment Priority -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span class="font-bold text-sm text-base-content">Repayment Priority Method</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Choose how extra budget is directed across your debts.
              </p>
            </div>
            <div class="join w-full sm:w-auto shrink-0">
              <button
                type="button"
                class="join-item btn btn-xs sm:btn-sm flex-1 sm:flex-initial flex flex-col sm:flex-row sm:flex-nowrap h-auto min-h-[2.25rem] sm:min-h-[2rem] py-1.5 sm:py-1 px-2.5 sm:px-3 items-center justify-center leading-normal"
                :class="!state.snowballSort ? 'btn-primary' : 'btn-ghost border border-base-content/20'"
                @click="state.toggleAvalancheSort"
              >
                <span class="font-semibold whitespace-nowrap">Avalanche</span>
                <span class="text-[10px] sm:text-xs opacity-75 font-normal whitespace-nowrap sm:ml-1.5">(High APR)</span>
              </button>
              <button
                type="button"
                class="join-item btn btn-xs sm:btn-sm flex-1 sm:flex-initial flex flex-col sm:flex-row sm:flex-nowrap h-auto min-h-[2.25rem] sm:min-h-[2rem] py-1.5 sm:py-1 px-2.5 sm:px-3 items-center justify-center leading-normal"
                :class="state.snowballSort ? 'btn-primary' : 'btn-ghost border border-base-content/20'"
                @click="state.toggleSnowballSort"
              >
                <span class="font-semibold whitespace-nowrap">Snowball</span>
                <span class="text-[10px] sm:text-xs opacity-75 font-normal whitespace-nowrap sm:ml-1.5">(Low Balance)</span>
              </button>
            </div>
          </div>
          <div
            v-if="repaymentPriorityExample"
            class="font-mono text-xs bg-base-300/60 px-2.5 py-1.5 rounded-lg text-primary border border-base-content/10 mt-1 break-words"
          >
            {{ repaymentPriorityExample }}
          </div>
        </div>

        <!-- Reduce Payments -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Reduce Minimum Payments</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Lower your baseline monthly commitment as individual loans are paid off.
              </p>
            </div>
            <base-button
              :class="buttonStyle(state.reducePayments)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleReducePayments"
            >
              {{ buttonText(state.reducePayments) }}
            </base-button>
          </div>
          <div
            v-if="reducePaymentsExample"
            class="font-mono text-xs bg-base-300/60 px-2.5 py-1.5 rounded-lg text-primary border border-base-content/10 mt-1 break-words"
          >
            {{ reducePaymentsExample }}
          </div>
        </div>

        <!-- Refinancing - Use Highest Payment -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Refinancing - Use Highest Payment</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Maintain the original monthly payment amount after refinancing to accelerate payoff.
              </p>
            </div>
            <base-button
              :class="buttonStyle(state.refinancingUseHighestPayment)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleRefinancingUseHighestPayment"
            >
              {{ buttonText(state.refinancingUseHighestPayment) }}
            </base-button>
          </div>
          <div
            v-if="refinancingUseHighestPaymentExample"
            class="font-mono text-xs bg-base-300/60 px-2.5 py-1.5 rounded-lg text-primary border border-base-content/10 mt-1 break-words"
          >
            {{ refinancingUseHighestPaymentExample }}
          </div>
        </div>

        <!-- Contribution Rounding -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="font-bold text-sm text-base-content">Round Minimum Contribution</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Round your monthly payment up to the next multiple of your chosen scale.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <input
                :id="`${constants.OPTIONS_FORM_ID}-rounding-scale`"
                v-model.number="state.roundingScale"
                type="number"
                inputmode="numeric"
                step="1"
                min="1"
                class="input input-xs sm:input-sm w-20 font-mono text-right bg-base-100/80"
              >
              <base-button
                :class="buttonStyle(state.roundingEnabled)"
                class="btn-xs sm:btn-sm"
                @click="state.toggleRounding(state.roundingScale)"
              >
                {{ buttonText(state.roundingEnabled) }}
              </base-button>
            </div>
          </div>
          <div class="text-xs text-base-content/60 mt-1">
            Current total minimum payment: <span class="font-mono font-semibold text-base-content">{{ globalOptions.Money(state.totalMinPayment) }}</span>
          </div>
        </div>
      </div>
    </template>
  </BaseOptionsModal>
</template>
