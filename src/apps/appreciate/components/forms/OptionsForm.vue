<script setup lang="ts">
import { computed, ref, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import appreciateKeys from '@/apps/appreciate/constants/keys';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import GlobalOptionsFormlet from '@/apps/shared/components/forms/GlobalOptionsFormlet.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { useStateHistory } from '@/apps/shared/composables/useStateHistory';
import elementIds from '@/apps/shared/constants/elementIds';
import { triggerPrintReport } from '@/apps/shared/functions/printReport';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const state: AppreciateCoreStore = useAppreciateCoreStore();

const {
  canUndo,
  clearHistory,
  formatTime,
  pushSnapshot,
  restoreSnapshot,
  snapshots,
  undo,
} = useStateHistory({
  appType: 'appreciate',
  exportState: state.exportState,
  importState: state.importState,
  getSummary: (data) => {
    const rawInst = data[appreciateKeys.LS_INSTRUMENTS] || [];
    const count = rawInst.length;
    if (!count) return 'Empty portfolio';
    const total = rawInst.reduce((acc: number, inst: any) => acc + (Number(inst.currentBalance) || 0), 0);
    return `${count} ${count === 1 ? 'instrument' : 'instruments'} (${globalOptions.Money(total)})`;
  },
});

const handleSaveState = (): void => {
  state.saveState();
  pushSnapshot();
};

const handlePrintReport = (): void => {
  triggerPrintReport(() => {
    state.exitOptionsForm();
  });
};

const tabs = [
  { key: 'all', label: 'All' },
  { key: 'growth', label: 'Growth' },
  { key: 'retirement', label: 'Retirement' },
  { key: 'display', label: 'Display' },
  { key: 'storage', label: 'Data' },
] as const;

type TabKey = typeof tabs[number]['key'];
const activeTab = ref<TabKey>('all');

const isCopied = ref<boolean>(false);
const copyTimeout = ref<any>(null);

const copyStateToClipboard = async (): Promise<void> => {
  const clipboard = (typeof navigator !== 'undefined' && navigator.clipboard)
    || (typeof window !== 'undefined' && window.navigator && window.navigator.clipboard);
  if (clipboard && clipboard.writeText) {
    await clipboard.writeText(JSON.stringify(state.exportState()));
    isCopied.value = true;
    if (copyTimeout.value) clearTimeout(copyTimeout.value);
    copyTimeout.value = setTimeout(() => {
      isCopied.value = false;
    }, 2000);
  }
};

const inflationIndexingSummary: ComputedRef<string> = computed(
  () => `Using global inflation rate of ${globalOptions.Percent(globalOptions.inflationFactor)}/yr (${globalOptions.inflationCadence === 'annual' ? 'annual steps' : 'monthly compounding'}). Adjust rate & Today's Dollars (CYM) lens under Display.`
);

const buttonStyle = (flag: boolean) => (flag ? 'btn-success' : 'btn-ghost border border-base-content/20');
const buttonText = (flag: boolean) => (flag ? constants.BTN_ON : constants.BTN_OFF);
</script>

<template>
  <base-modal
    :id="constants.OPTIONS_FORM_ID"
    :max-width="'2xl'"
    :body-classes="['p-3', 'sm:p-4']"
    @exit="state.exitOptionsForm"
  >
    <template #header>
      <div class="flex items-center gap-2 pl-2">
        <h2 class="text-lg md:text-xl font-bold tracking-tight text-base-content">
          Appreciate Options
        </h2>
      </div>
    </template>
    <template #headerActions>
      <base-button
        class="btn btn-circle btn-ghost btn-sm"
        aria-label="Close"
        @click="state.exitOptionsForm"
      >
        x
      </base-button>
    </template>
    <template #subHeader>
      <div
        role="tablist"
        aria-label="Options sections"
        class="flex gap-1 p-1 bg-base-300/40 rounded-xl w-full"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.key"
          class="btn btn-xs sm:btn-sm flex-1 text-center text-xs sm:text-sm font-medium px-1 sm:px-3 transition-all"
          :class="activeTab === tab.key ? 'btn-primary' : 'btn-ghost text-base-content/70 hover:text-base-content'"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </template>
    <template #body>
      <div class="flex flex-col gap-3 min-h-[480px] sm:min-h-[520px]">
        <!-- Privacy & Data Ownership Disclaimer -->
        <div
          v-if="activeTab === 'all' || activeTab === 'storage'"
          class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-1.5"
        >
          <div class="flex items-center gap-2">
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 text-primary shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            <span class="font-bold text-sm text-base-content">Privacy & Data Ownership</span>
          </div>
          <p class="text-xs text-base-content/70 leading-relaxed">
            All data and calculation activity remain strictly within your browser. No financial details are ever transmitted to or stored on an external server. Saving, exporting, sharing, or deleting your data is at your discretion.
          </p>
        </div>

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

        <!-- Tab 3: Display & Regional -->
        <div
          v-if="activeTab === 'all' || activeTab === 'display'"
          class="flex flex-col gap-3"
        >
          <div
            v-if="activeTab === 'all'"
            class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-3 border-t border-base-content/10"
          >
            Display & Regional
          </div>
          <global-options-formlet />
        </div>

        <!-- Tab 4: Data & Storage -->
        <div
          v-if="activeTab === 'all' || activeTab === 'storage'"
          class="flex flex-col gap-3"
        >
          <div
            v-if="activeTab === 'all'"
            class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-3 border-t border-base-content/10"
          >
            Data & Storage
          </div>
          <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span class="font-bold text-sm text-base-content">Browser Local Storage & State</span>
                <p class="text-xs text-base-content/70 mt-1">
                  Save your investment plan to this browser, reload saved data, or copy a snapshot to your clipboard.
                </p>
              </div>
              <div class="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0 self-start sm:self-auto">
                <label
                  :for="`${constants.OPTIONS_FORM_ID}-auto-load`"
                  class="label cursor-pointer flex items-center gap-2 py-0 shrink-0"
                >
                  <span class="label-text text-xs text-base-content/80 font-medium whitespace-nowrap">Auto-load state</span>
                  <input
                    :id="`${constants.OPTIONS_FORM_ID}-auto-load`"
                    type="checkbox"
                    class="toggle toggle-primary toggle-sm"
                    :checked="globalOptions.autoLoadState"
                    @change="globalOptions.toggleAutoLoadState"
                  >
                </label>
                <label
                  :for="`${constants.OPTIONS_FORM_ID}-auto-save`"
                  class="label cursor-pointer flex items-center gap-2 py-0 shrink-0"
                >
                  <span class="label-text text-xs text-base-content/80 font-medium whitespace-nowrap">Auto-save state</span>
                  <input
                    :id="`${constants.OPTIONS_FORM_ID}-auto-save`"
                    type="checkbox"
                    class="toggle toggle-primary toggle-sm"
                    :checked="globalOptions.autoSaveState"
                    @change="globalOptions.toggleAutoSaveState"
                  >
                </label>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <base-button
                class="btn-xs sm:btn-sm btn-info btn-outline"
                @click="state.loadState"
              >
                {{ constants.BTN_LOAD }}
              </base-button>
              <base-button
                class="btn-xs sm:btn-sm btn-primary"
                @click="handleSaveState"
              >
                {{ constants.BTN_SAVE }}
              </base-button>
              <base-button
                :id="`${constants.OPTIONS_FORM_ID}-undo`"
                class="btn-xs sm:btn-sm btn-secondary btn-outline"
                :disabled="!canUndo"
                @click="undo"
              >
                {{ constants.BTN_UNDO }}
              </base-button>
              <base-button
                class="btn-xs sm:btn-sm"
                :class="isCopied ? 'btn-success' : 'btn-neutral btn-outline'"
                @click="copyStateToClipboard"
              >
                {{ isCopied ? 'Copied!' : constants.BTN_COPY }}
              </base-button>
              <base-button
                class="btn-xs sm:btn-sm btn-error btn-outline"
                @click="state.clearState"
              >
                {{ constants.BTN_CLEAR }}
              </base-button>
            </div>

            <!-- Snapshot Memory Timeline -->
            <div
              v-if="snapshots.length > 0"
              :id="`${constants.OPTIONS_FORM_ID}-history`"
              class="mt-2 pt-3 border-t border-base-content/10 flex flex-col gap-2"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-base-content/80">
                  State Memory (Last {{ snapshots.length }} of 10)
                </span>
                <button
                  :id="`${constants.OPTIONS_FORM_ID}-clear-history`"
                  type="button"
                  class="text-[10px] text-error hover:underline cursor-pointer"
                  @click="clearHistory"
                >
                  Clear history
                </button>
              </div>
              <div class="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                <div
                  v-for="(snapshot, index) in snapshots"
                  :id="`${constants.OPTIONS_FORM_ID}-snapshot-${index}`"
                  :key="snapshot.id"
                  class="flex items-center justify-between gap-2 p-2 rounded-lg bg-base-100 text-xs border border-base-content/5 hover:border-base-content/20 transition-colors"
                >
                  <div class="flex flex-col min-w-0">
                    <div class="flex items-center gap-1.5">
                      <OverflowTooltip
                        tag="span"
                        :text="snapshot.summary || 'Saved state'"
                        class="font-medium text-base-content truncate"
                      >
                        {{ snapshot.summary || 'Saved state' }}
                      </OverflowTooltip>
                      <span
                        v-if="index === 0"
                        class="badge badge-xs badge-primary font-normal"
                      >
                        Latest
                      </span>
                    </div>
                    <span class="text-[10px] text-base-content/60">
                      {{ formatTime(snapshot.timestamp) }}
                    </span>
                  </div>
                  <base-button
                    :id="`${constants.OPTIONS_FORM_ID}-restore-${index}`"
                    class="btn-xs btn-outline btn-primary shrink-0"
                    :disabled="index === 0"
                    @click="restoreSnapshot(index)"
                  >
                    {{ constants.BTN_RESTORE }}
                  </base-button>
                </div>
              </div>
            </div>
          </div>

          <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="font-bold text-sm text-base-content">Share Plan & Export Schedules</span>
                <p class="text-xs text-base-content/70 mt-1">
                  Generate compressed URL links, download workspace backup JSON, or export accumulation tables.
                </p>
              </div>
              <base-button
                class="btn-xs sm:btn-sm btn-primary"
                @click="globalOptions.openShareExport"
              >
                {{ constants.BTN_SHARE_EXPORT }}
              </base-button>
            </div>
          </div>

          <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="font-bold text-sm text-base-content">Executive Report (Print / PDF)</span>
                <p class="text-xs text-base-content/70 mt-1">
                  Print or save a clean, presentation-ready PDF summary of your accounts, budgets, and annual growth or drawdown milestones.
                </p>
              </div>
              <base-button
                :id="elementIds.BTN_OPTIONS_PRINT"
                class="btn-xs sm:btn-sm btn-primary shrink-0"
                @click="handlePrintReport"
              >
                Print / PDF
              </base-button>
            </div>
          </div>

          <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="font-bold text-sm text-base-content">Financial Glossary & Guide</span>
                <p class="text-xs text-base-content/70 mt-1">
                  Browse definitions, calculation formulas, and strategies for all investment and retirement metrics.
                </p>
              </div>
              <base-button
                class="btn-xs sm:btn-sm btn-primary"
                @click="globalOptions.openGlossary"
              >
                {{ constants.BTN_VIEW }}
              </base-button>
            </div>
          </div>
        </div>
      </div>
    </template>
    <template #actions>
      <div class="flex items-center justify-end w-full">
        <base-button
          class="btn-sm btn-primary"
          @click="state.exitOptionsForm"
        >
          Done
        </base-button>
      </div>
    </template>
  </base-modal>
</template>
