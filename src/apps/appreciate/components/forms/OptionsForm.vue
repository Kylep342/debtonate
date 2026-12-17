<script setup lang="ts">
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import appreciateKeys from '@/apps/appreciate/constants/keys';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import BaseOptionsModal, { OptionsTab } from '@/apps/shared/components/forms/BaseOptionsModal.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();

const tabs: readonly OptionsTab[] = [
  { key: 'growth', label: 'Growth' },
  { key: 'retirement', label: 'Retirement' },
  { key: 'display', label: 'Display' },
  { key: 'storage', label: 'Data' },
  { key: 'all', label: 'All' },
];

const getSnapshotSummary = (data: Record<string, any>): string => {
  const rawInst = data[appreciateKeys.LS_INSTRUMENTS] || [];
  const count = rawInst.length;
  if (!count) return 'Empty portfolio';
  const total = rawInst.reduce((acc: number, inst: any) => acc + (Number(inst.currentBalance) || 0), 0);
  return `${count} ${count === 1 ? 'instrument' : 'instruments'} (${globalOptions.Money(total)})`;
};

const inflationIndexingSummary: ComputedRef<string> = computed(
  () => `Using global inflation rate of ${globalOptions.Percent(globalOptions.inflationFactor)}/yr (${globalOptions.inflationCadence === 'annual' ? 'annual steps' : 'monthly compounding'}). Adjust rate & Today's Dollars (CYM) lens under Display.`
);

const buttonStyle = (flag: boolean): string => (flag ? 'btn-success' : 'btn-ghost border border-base-content/20');
const buttonText = (flag: boolean): string => (flag ? constants.BTN_ON : constants.BTN_OFF);
</script>

<template>
  <BaseOptionsModal
    app-type="appreciate"
    :modal-id="constants.OPTIONS_FORM_ID"
    title="Appreciate Options"
    :tabs="tabs"
    initial-tab="growth"
    :export-state="state.exportState"
    :import-state="state.importState"
    :load-state="state.loadState"
    :save-state="state.saveState"
    :clear-state="state.clearState"
    :get-snapshot-summary="getSnapshotSummary"
    storage-description="Save your investment plan to this browser, reload saved data, or copy a snapshot to your clipboard."
    share-description="Generate compressed URL links, download workspace backup JSON, or export accumulation tables."
    print-description="Print or save a clean, presentation-ready PDF summary of your accounts, budgets, and annual growth or drawdown milestones."
    glossary-description="Browse definitions, calculation formulas, and strategies for all investment and retirement metrics."
    body-min-height-class="min-h-[480px] sm:min-h-[520px]"
    tab-padding-class="px-1 sm:px-3"
    @exit="state.exitOptionsForm"
  >
    <template #default="{ activeTab }">
      <!-- Tab 1: Growth & Inflation -->
      <div
        v-if="activeTab === 'all' || activeTab === 'growth'"
        class="flex flex-col gap-3 flex-1"
      >
        <div
          v-if="activeTab === 'all'"
          class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-1"
        >
          Growth & Inflation
        </div>
        <!-- Accrue Before Contribution -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Accrue Before Contribution</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                When enabled, growth accrues on the existing balance before adding each period's contribution.
              </p>
            </div>
            <base-button
              :class="buttonStyle(state.accrueBeforeContribution)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleAccrueBeforeContribution"
            >
              {{ buttonText(state.accrueBeforeContribution) }}
            </base-button>
          </div>
        </div>

        <!-- Inflation-Indexed Cashflows & Limits -->
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Escalate Career Contributions with Inflation</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Increase nominal monthly contributions over time to preserve constant real savings power.
              </p>
            </div>
            <base-button
              :id="`${constants.OPTIONS_FORM_ID}-inflate-contributions`"
              :class="buttonStyle(state.inflateContributions)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleInflateContributions"
            >
              {{ buttonText(state.inflateContributions) }}
            </base-button>
          </div>

          <div class="divider my-0 opacity-50" />

          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Index Contribution Limits to Inflation</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Step up annual tax-advantaged contribution caps (e.g. 401k, IRA) each year with inflation.
              </p>
            </div>
            <base-button
              :id="`${constants.OPTIONS_FORM_ID}-index-limits`"
              :class="buttonStyle(state.indexLimitsToInflation)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleIndexLimitsToInflation"
            >
              {{ buttonText(state.indexLimitsToInflation) }}
            </base-button>
          </div>

          <div class="divider my-0 opacity-50" />

          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-sm text-base-content">Escalate Retirement Spending with Inflation</span>
              <p class="text-xs text-base-content/70 mt-0.5">
                Treat target retirement income in today's dollars and escalate nominal withdrawals with inflation.
              </p>
            </div>
            <base-button
              :id="`${constants.OPTIONS_FORM_ID}-inflate-withdrawals`"
              :class="buttonStyle(state.inflateWithdrawals)"
              class="btn-xs sm:btn-sm"
              @click="state.toggleInflateWithdrawals"
            >
              {{ buttonText(state.inflateWithdrawals) }}
            </base-button>
          </div>

          <div class="font-mono text-xs bg-base-300/60 px-2.5 py-1.5 rounded-lg text-primary border border-base-content/10 mt-1">
            {{ inflationIndexingSummary }}
          </div>
        </div>
      </div>

      <!-- Tab 2: Retirement Horizon -->
      <div
        v-if="activeTab === 'all' || activeTab === 'retirement'"
        class="flex flex-col gap-3"
      >
        <div
          v-if="activeTab === 'all'"
          class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-3 border-t border-base-content/10"
        >
          Retirement Horizon
        </div>
        <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <!-- Years to Contribute -->
            <div class="form-control w-full">
              <label class="label py-1">
                <span class="label-text font-semibold text-xs sm:text-sm text-base-content">
                  Years to Accumulate / Save
                </span>
              </label>
              <div class="relative">
                <input
                  :id="`${constants.OPTIONS_FORM_ID}-years-to-contribute`"
                  v-model.number="state.yearsToContribute"
                  type="number"
                  inputmode="decimal"
                  step="1"
                  min="1"
                  class="input input-sm w-full pr-10 font-mono text-sm bg-base-100/80"
                >
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-base-content/60 pointer-events-none select-none uppercase font-semibold">
                  yrs
                </span>
              </div>
              <span class="text-[11px] text-base-content/60 mt-1">Duration of active saving phase</span>
            </div>

            <!-- Years to Spend -->
            <div class="form-control w-full">
              <label class="label py-1">
                <span class="label-text font-semibold text-xs sm:text-sm text-base-content">
                  Years to Spend / Draw Down
                </span>
              </label>
              <div class="relative">
                <input
                  :id="`${constants.OPTIONS_FORM_ID}-years-to-spend`"
                  v-model.number="state.yearsToSpend"
                  type="number"
                  inputmode="decimal"
                  step="1"
                  min="1"
                  class="input input-sm w-full pr-10 font-mono text-sm bg-base-100/80"
                >
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-base-content/60 pointer-events-none select-none uppercase font-semibold">
                  yrs
                </span>
              </div>
              <span class="text-[11px] text-base-content/60 mt-1">Duration of retirement spending</span>
            </div>

            <!-- Desired Net Income -->
            <div class="form-control w-full">
              <label class="label py-1">
                <span class="label-text font-semibold text-xs sm:text-sm text-base-content">
                  Target Monthly Net Income
                </span>
              </label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-base-content/60 pointer-events-none select-none">
                  {{ globalOptions.CurrencySymbol(globalOptions.currency, globalOptions.language) }}
                </span>
                <input
                  :id="`${constants.OPTIONS_FORM_ID}-desired-net-income`"
                  v-model.number="state.desiredNetIncome"
                  type="number"
                  inputmode="decimal"
                  step="100"
                  min="0"
                  class="input input-sm w-full pl-7 font-mono text-sm bg-base-100/80"
                >
              </div>
              <span class="text-[11px] text-base-content/60 mt-1">After-tax monthly goal in retirement</span>
            </div>

            <!-- Retirement Tax Rate -->
            <div class="form-control w-full">
              <label class="label py-1">
                <span class="label-text font-semibold text-xs sm:text-sm text-base-content">
                  Estimated Retirement Tax Rate
                </span>
              </label>
              <div class="relative">
                <input
                  :id="`${constants.OPTIONS_FORM_ID}-retirement-tax-rate`"
                  v-model.number="state.retirementTaxRate"
                  type="number"
                  inputmode="decimal"
                  step="0.1"
                  min="0"
                  max="100"
                  class="input input-sm w-full pr-8 font-mono text-sm bg-base-100/80"
                >
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-base-content/60 pointer-events-none select-none font-semibold">%</span>
              </div>
              <span class="text-[11px] text-base-content/60 mt-1">Effective tax rate on withdrawals</span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseOptionsModal>
</template>
