<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import AppreciateApplet from '@/apps/appreciate/appreciate/AppreciateApplet.vue';
import InvestigateApplet from '@/apps/appreciate/investigate/InvestigateApplet.vue';
import BudgetDetailsPanel from '@/apps/appreciate/components/BudgetDetailsPanel.vue';
import BudgetsPanel from '@/apps/appreciate/components/BudgetsPanel.vue';
import BudgetForm from '@/apps/appreciate/components/forms/BudgetForm.vue';
import constants from '@/apps/appreciate/constants/constants';
import FooterBar from '@/apps/shared/components/FooterBar.vue';
import HeaderBar from '@/apps/shared/components/HeaderBar.vue';
import InstrumentDetailsPanel from '@/apps/appreciate/components/InstrumentDetailsPanel.vue';
import InstrumentForm from '@/apps/appreciate/components/forms/InstrumentForm.vue';
import InstrumentsPanel from '@/apps/appreciate/components/InstrumentsPanel.vue';
import OptionsForm from '@/apps/appreciate/components/forms/OptionsForm.vue';
import GlossaryModal from '@/apps/shared/components/GlossaryModal.vue';
import PrintableReport from '@/apps/shared/components/PrintableReport.vue';
import ShareExportModal from '@/apps/shared/components/ShareExportModal.vue';
import SiteIntro from '@/apps/shared/components/SiteIntro.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { useModal } from '@/apps/shared/composables/useModal';
import { usePlanSharing } from '@/apps/shared/composables/usePlanSharing';
import { useAutoSave } from '@/apps/shared/composables/useAutoSave';
import appreciateKeys from '@/apps/appreciate/constants/keys';
import { APPRECIATE_STARTER_SCENARIOS, StarterScenario } from '@/apps/shared/constants/starterScenarios';
import { useStateHistory } from '@/apps/shared/composables/useStateHistory';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { Button } from '@/apps/shared/types/app';

const state: AppreciateCoreStore = useAppreciateCoreStore();
const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const { isDesktop } = useBreakpoint();

const { isPlanLoadedFromUrl, planLoadedMessage, dismissPlanAlert } = usePlanSharing({
  appType: 'appreciate',
  importState: state.importState,
});

const { pushSnapshot } = useStateHistory({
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

useAutoSave({
  saveFn: state.saveState,
  isPlanLoadedFromUrl,
  onSave: () => {
    pushSnapshot();
  },
  watchedSources: [
    () => state.accrueBeforeContribution,
    () => state.budgets,
    () => state.deflateAllMoney,
    () => state.desiredNetIncome,
    () => state.indexLimitsToInflation,
    () => state.inflateContributions,
    () => state.inflateWithdrawals,
    () => state.inflationFactor,
    () => state.instruments,
    () => state.retirementTaxRate,
    () => state.selectedCareerBudgetId,
    () => state.viewPhase,
    () => state.withdrawalBudgets,
    () => state.yearsToContribute,
    () => state.yearsToSpend,
    () => globalOptions.baseDate,
    () => globalOptions.currency,
    () => globalOptions.inflationCadence,
    () => globalOptions.language,
    () => globalOptions.periodsAsDates,
  ],
});

onMounted(() => {
  globalOptions.autoLoadIfEnabled('appreciate', state.loadState);
  if (state.instruments.length > 0) {
    pushSnapshot();
  }
});

const activeTab = ref('analysis');

const totalInvestedFormatted = computed<string>(() => {
  return globalOptions.Money(state.totalCurrentBalance);
});

const isRetirementPhase = computed<boolean>(() => state.viewPhase === constants.PHASE_RETIREMENT);

const headerPhaseButtons: Button[] = [
  { text: constants.PT_CAREER, onClick: () => state.setPhase(constants.PHASE_CAREER) },
  { text: constants.PT_RETIREMENT, onClick: () => state.setPhase(constants.PHASE_RETIREMENT) },
];

const headerPhaseLabel = computed<string>(() => (
  isRetirementPhase.value ? constants.PT_RETIREMENT : constants.PT_CAREER
));

const headerMobilePhaseLabel = computed<string>(() => (
  isRetirementPhase.value ? 'Retire' : 'Career'
));
const budgetsTabLabel = computed(() => isRetirementPhase.value ? 'Withdrawals' : 'Budgets');

const portfolioSummary = computed<{ badge: string; metric: string; detail: string } | null>(() => {
  if (!state.instruments.length) return null;
  if (isRetirementPhase.value) {
    const schedule = state.getWithdrawalSchedule(constants.TOTALS, constants.DEFAULT);
    const finalRecord = schedule?.amortizationSchedule?.slice(-1)[0];
    const finalBalance = Number(finalRecord?.currentBalance || 0);
    return {
      badge: 'Horizon',
      metric: `${state.yearsToSpend} yrs (${globalOptions.Money(finalBalance)})`,
      detail: `${globalOptions.Money(state.desiredNetIncome)}/mo`,
    };
  } else {
    const schedule = state.getContributionSchedule(constants.TOTALS, constants.DEFAULT);
    const finalRecord = schedule?.amortizationSchedule?.slice(-1)[0];
    const nestEgg = Number(finalRecord?.currentBalance || 0);
    return {
      badge: 'Nest Egg',
      metric: globalOptions.Money(nestEgg),
      detail: totalInvestedFormatted.value,
    };
  }
});

useModal(computed<boolean>(() => state.budgetDetailsPanelActive), constants.BUDGET_DETAILS_ID);
useModal(computed<boolean>(() => state.budgetFormActive), constants.BUDGET_FORM_ID);
useModal(computed<boolean>(() => state.instrumentDetailsPanelActive), constants.INSTRUMENT_DETAILS_ID);
useModal(computed<boolean>(() => state.instrumentFormActive), constants.INSTRUMENT_FORM_ID);
useModal(computed<boolean>(() => state.optionsFormActive), constants.OPTIONS_FORM_ID);
useModal(computed<boolean>(() => globalOptions.isGlossaryActive), constants.GLOSSARY_MODAL_ID);
useModal(computed<boolean>(() => globalOptions.isShareExportActive), constants.SHARE_EXPORT_MODAL_ID);

const handleSelectScenario = (scenario: StarterScenario): void => {
  state.importState(scenario.state);
  pushSnapshot();
};

const tabClass = (tab: string) => [
  'tab',
  'flex-1',
  { 'tab-active': activeTab.value === tab }
];
</script>

<template>
  <div>
    <div
      :class="['screen-only', 'h-screen', 'flex', 'flex-col', 'print:hidden']"
    >
      <a
        href="#main-content"
        class="skip-to-main"
      >Skip to main content</a>
      <h1 class="sr-only">
        {{ constants.NAME_APPRECIATE }} - {{ headerPhaseLabel }}
      </h1>
      <HeaderBar
        :app-name="constants.NAME_APPRECIATE"
        :phase-label="headerPhaseLabel"
        :mobile-phase-label="headerMobilePhaseLabel"
        :phase-buttons="headerPhaseButtons"
        @open-options="state.openOptionsForm"
      />
      <BudgetForm :id="constants.BUDGET_FORM_ID" />
      <InstrumentForm :id="constants.INSTRUMENT_FORM_ID" />
      <OptionsForm :id="constants.OPTIONS_FORM_ID" />
      <GlossaryModal :id="constants.GLOSSARY_MODAL_ID" />
      <ShareExportModal
        :id="constants.SHARE_EXPORT_MODAL_ID"
        app-type="appreciate"
      />

      <!-- Shared Plan Notification Alert -->
      <div
        v-if="isPlanLoadedFromUrl"
        role="button"
        tabindex="0"
        aria-label="Dismiss shared plan notification"
        class="fixed top-14 right-4 z-50 max-w-sm cursor-pointer"
        @click="dismissPlanAlert"
        @keydown.enter.prevent="dismissPlanAlert"
        @keydown.space.prevent="dismissPlanAlert"
      >
        <base-alert
          id="url-plan-alert"
          :message="planLoadedMessage"
          class="alert-success shadow-lg"
        />
      </div>

      <!-- Mobile/Tablet Tabs -->
      <nav
        v-if="!isDesktop"
        aria-label="Workspace sections"
        role="tablist"
        class="tabs tabs-box bg-base-100 flex-none rounded-none border-b"
      >
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'instruments'"
          :class="tabClass('instruments')"
          @click="activeTab = 'instruments'"
        >
          Instruments
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'budgets'"
          :class="tabClass('budgets')"
          @click="activeTab = 'budgets'"
        >
          {{ budgetsTabLabel }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'analysis'"
          :class="tabClass('analysis')"
          @click="activeTab = 'analysis'"
        >
          Graphs
        </button>
      </nav>

      <main
        id="main-content"
        tabindex="-1"
        :class="['flex-1', 'flex', 'bg-base-100', 'overflow-hidden', 'w-full', 'max-w-full', 'min-w-0', 'min-h-0', { 'flex-col': !isDesktop }]"
      >
        <template v-if="isDesktop">
          <InstrumentsPanel />
          <BudgetsPanel />
        </template>
        <template v-else>
          <InstrumentsPanel
            v-if="activeTab === 'instruments'"
            :class="['!w-full', '!min-w-0']"
            :active-tab="ref(activeTab)"
          />
          <BudgetsPanel
            v-if="activeTab === 'budgets'"
            :class="['!w-full', '!min-w-0']"
            :active-tab="ref(activeTab)"
          />
        </template>

        <div
          v-if="isDesktop || activeTab === 'analysis'"
          :class="['flex-1', 'flex', 'flex-col', 'items-center', 'overflow-y-auto', 'overflow-x-hidden', 'min-w-0', 'min-h-0', 'h-full']"
          style="-webkit-overflow-scrolling: touch;"
        >
          <div
            v-if="!state.instruments.length"
            :class="['my-2.5', 'px-4', 'text-wrap', 'text-pretty', 'w-full', 'max-w-2xl', 'mx-auto']"
          >
            <SiteIntro
              app-name="Appreciate"
              app-description="analyzing investments"
              item-type="instruments (investments)"
              budget-action="contributions"
              :scenarios="APPRECIATE_STARTER_SCENARIOS"
              @select-scenario="handleSelectScenario"
            />
          </div>
          <div
            v-else
            :class="['w-full', 'flex-1', 'flex', 'flex-col', 'min-h-0']"
          >
            <InvestigateApplet v-if="isRetirementPhase" />
            <AppreciateApplet v-else />
          </div>
        </div>

        <BudgetDetailsPanel :id="constants.BUDGET_DETAILS_ID" />
        <InstrumentDetailsPanel :id="constants.INSTRUMENT_DETAILS_ID" />
      </main>

      <!-- Floating Mobile Summary Pill -->
      <div
        v-if="!isDesktop && activeTab !== 'analysis' && state.instruments.length && portfolioSummary"
        class="fixed bottom-9 left-0 right-0 z-20 flex justify-center px-4 pointer-events-none"
      >
        <button
          type="button"
          class="pointer-events-auto btn btn-sm h-auto py-2 px-3.5 shadow-xl border border-primary/30 bg-base-100/95 backdrop-blur text-xs flex items-center justify-between gap-2.5 rounded-full max-w-sm w-full transition-transform active:scale-95"
          @click="activeTab = 'analysis'"
        >
          <div class="flex items-center gap-1.5 truncate">
            <span class="badge badge-primary badge-xs py-2 px-2 font-semibold">{{ portfolioSummary.badge }}</span>
            <OverflowTooltip
              tag="span"
              :text="String(portfolioSummary.metric)"
              class="font-medium truncate"
            >
              {{ portfolioSummary.metric }}
            </OverflowTooltip>
          </div>
          <div class="flex items-center gap-1.5 text-base-content/70 font-mono text-[11px] shrink-0">
            <span>{{ portfolioSummary.detail }}</span>
            <span class="text-primary font-bold text-xs">&rarr;</span>
          </div>
        </button>
      </div>

      <FooterBar :class="['flex-none']" />
    </div>
    <PrintableReport app-type="appreciate" />
  </div>
</template>
