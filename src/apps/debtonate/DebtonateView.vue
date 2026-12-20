<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import DebtonateApplet from '@/apps/debtonate/debtonate/DebtonateApplet.vue';
import RepatriateApplet from '@/apps/debtonate/repatriate/RepatriateApplet.vue';
import BudgetDetailsPanel from '@/apps/debtonate/components/BudgetDetailsPanel.vue';
import BudgetForm from '@/apps/debtonate/components/forms/BudgetForm.vue';
import BudgetsPanel from '@/apps/debtonate/components/BudgetsPanel.vue';
import FooterBar from '@/apps/shared/components/FooterBar.vue';
import HeaderBar from '@/apps/shared/components/HeaderBar.vue';
import LoanDetailsPanel from '@/apps/debtonate/components/LoanDetailsPanel.vue';
import LoanForm from '@/apps/debtonate/components/forms/LoanForm.vue';
import LoansPanel from '@/apps/debtonate/components/LoansPanel.vue';
import OptionsForm from '@/apps/debtonate/components/forms/OptionsForm.vue';
import RefinancingForm from '@/apps/debtonate/components/forms/RefinancingForm.vue';
import GlossaryModal from '@/apps/shared/components/GlossaryModal.vue';
import PrintableReport from '@/apps/shared/components/PrintableReport.vue';
import ShareExportModal from '@/apps/shared/components/ShareExportModal.vue';
import SiteIntro from '@/apps/shared/components/SiteIntro.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { useModal } from '@/apps/shared/composables/useModal';
import { usePlanSharing } from '@/apps/shared/composables/usePlanSharing';
import { useAutoSave } from '@/apps/shared/composables/useAutoSave';
import debtonateKeys from '@/apps/debtonate/constants/keys';
import { DEBTONATE_STARTER_SCENARIOS, StarterScenario } from '@/apps/shared/constants/starterScenarios';
import { createPortfolioSnapshotSummary, useStateHistory } from '@/apps/shared/composables/useStateHistory';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { Button } from '@/apps/shared/types/app';

const state: DebtonateCoreStore = useDebtonateCoreStore();
const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const { isDesktop } = useBreakpoint();

const { isPlanLoadedFromUrl, planLoadedMessage, dismissPlanAlert } = usePlanSharing({
  appType: 'debtonate',
  importState: state.importState,
});

const { pushSnapshot } = useStateHistory({
  appType: 'debtonate',
  exportState: state.exportState,
  importState: state.importState,
  getSummary: createPortfolioSnapshotSummary({
    collectionKey: debtonateKeys.LS_LOANS,
    amountKey: 'principal',
    singularLabel: 'loan',
    pluralLabel: 'loans',
    formatMoney: (amount) => globalOptions.Money(amount),
  }),
});

useAutoSave({
  saveFn: state.saveState,
  isPlanLoadedFromUrl,
  onSave: () => {
    pushSnapshot();
  },
  watchedSources: [
    () => state.budgets,
    () => state.loans,
    () => state.reducePayments,
    () => state.refinancingScenarios,
    () => state.refinancingUseHighestPayment,
    () => state.roundingEnabled,
    () => state.roundingScale,
    () => state.snowballSort,
    () => state.viewPhase,
    () => globalOptions.baseDate,
    () => globalOptions.currency,
    () => globalOptions.deflateAllMoney,
    () => globalOptions.inflationCadence,
    () => globalOptions.inflationFactor,
    () => globalOptions.language,
    () => globalOptions.periodsAsDates,
  ],
});

onMounted(() => {
  globalOptions.autoLoadIfEnabled('debtonate', state.loadState);
  if (state.loans.length > 0) {
    pushSnapshot();
  }
});

const activeTab = ref('analysis');

const totalDebtFormatted = computed<string>(() => {
  const balance = state.totalCurrentBalance || state.totalPrincipal;
  return globalOptions.Money(balance);
});

const payoffSummary = computed<{ debtFree: string | number | Date } | null>(() => {
  if (!state.loans.length) return null;
  const schedule = state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT);
  if (!schedule || !schedule.amortizationSchedule || !schedule.amortizationSchedule.length) return null;
  const periodStr = globalOptions.Period(schedule.amortizationSchedule.length, true);
  return {
    debtFree: periodStr,
  };
});

const isRepatriatePhase = computed<boolean>(() => state.viewPhase === constants.PHASE_REPATRIATE);

const headerPhaseButtons: Button[] = [
  { text: constants.PT_CURRENT_DEBT, onClick: () => state.setPhase(constants.PHASE_DEBTONATE) },
  { text: constants.PT_REFINANCING, onClick: () => state.setPhase(constants.PHASE_REPATRIATE) },
];

const headerPhaseLabel = computed<string>(() => (
  isRepatriatePhase.value ? constants.PT_REFINANCING : constants.PT_CURRENT_DEBT
));

const headerMobilePhaseLabel = computed<string>(() => (
  isRepatriatePhase.value ? 'Refi' : 'Debt'
));

const budgetsTabLabel = computed<string>(() => (
  isRepatriatePhase.value ? constants.SCENARIOS : constants.BUDGETS
));

useModal(computed<boolean>(() => state.budgetDetailsPanelActive), constants.BUDGET_DETAILS_ID);
useModal(computed<boolean>(() => state.budgetFormActive), constants.BUDGET_FORM_ID);
useModal(computed<boolean>(() => state.loanDetailsPanelActive), constants.LOAN_DETAILS_ID);
useModal(computed<boolean>(() => state.loanFormActive), constants.LOAN_FORM_ID);
useModal(computed<boolean>(() => state.optionsFormActive), constants.OPTIONS_FORM_ID);
useModal(computed<boolean>(() => state.refinancingFormActive), constants.REFINANCING_FORM_ID);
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
        {{ constants.NAME_DEBTONATE }} - {{ headerPhaseLabel }}
      </h1>
      <HeaderBar
        :app-name="constants.NAME_DEBTONATE"
        :phase-label="headerPhaseLabel"
        :mobile-phase-label="headerMobilePhaseLabel"
        :phase-buttons="headerPhaseButtons"
        :class="['flex-none']"
        @open-options="state.openOptionsForm"
      />
      <BudgetForm :id="constants.BUDGET_FORM_ID" />
      <LoanForm :id="constants.LOAN_FORM_ID" />
      <OptionsForm :id="constants.OPTIONS_FORM_ID" />
      <RefinancingForm :id="constants.REFINANCING_FORM_ID" />
      <GlossaryModal :id="constants.GLOSSARY_MODAL_ID" />
      <ShareExportModal
        :id="constants.SHARE_EXPORT_MODAL_ID"
        app-type="debtonate"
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
          :aria-selected="activeTab === 'loans'"
          :class="tabClass('loans')"
          @click="activeTab = 'loans'"
        >
          Loans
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
          <LoansPanel />
          <BudgetsPanel />
        </template>
        <template v-else>
          <LoansPanel
            v-if="activeTab === 'loans'"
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
            v-if="!state.loans.length"
            :class="['my-2.5', 'px-4', 'text-wrap', 'text-pretty', 'w-full', 'max-w-2xl', 'mx-auto']"
          >
            <SiteIntro
              app-name="Debtonate"
              app-description="analyzing debt"
              item-type="loans"
              budget-action="payments"
              :scenarios="DEBTONATE_STARTER_SCENARIOS"
              @select-scenario="handleSelectScenario"
            />
          </div>
          <div
            v-else
            :class="['w-full', 'flex-1', 'flex', 'flex-col', 'min-h-0']"
          >
            <RepatriateApplet v-if="isRepatriatePhase" />
            <DebtonateApplet v-else />
          </div>
        </div>

        <BudgetDetailsPanel :id="constants.BUDGET_DETAILS_ID" />
        <LoanDetailsPanel :id="constants.LOAN_DETAILS_ID" />
      </main>

      <!-- Floating Mobile Summary Pill -->
      <div
        v-if="!isDesktop && activeTab !== 'analysis' && state.loans.length && payoffSummary"
        class="fixed bottom-9 left-0 right-0 z-20 flex justify-center px-4 pointer-events-none"
      >
        <button
          type="button"
          class="pointer-events-auto btn btn-sm h-auto py-2 px-3.5 shadow-xl border border-primary/30 bg-base-100/95 backdrop-blur text-xs flex items-center justify-between gap-2.5 rounded-full max-w-sm w-full transition-transform active:scale-95"
          @click="activeTab = 'analysis'"
        >
          <div class="flex items-center gap-1.5 truncate">
            <span class="badge badge-primary badge-xs py-2 px-2 font-semibold">Payoff</span>
            <OverflowTooltip
              tag="span"
              :text="String(payoffSummary.debtFree)"
              class="font-medium truncate"
            >
              {{ payoffSummary.debtFree }}
            </OverflowTooltip>
          </div>
          <div class="flex items-center gap-1.5 text-base-content/70 font-mono text-[11px] shrink-0">
            <span>{{ totalDebtFormatted }}</span>
            <span class="text-primary font-bold text-xs">&rarr;</span>
          </div>
        </button>
      </div>

      <FooterBar :class="['flex-none']" />
    </div>
    <PrintableReport app-type="debtonate" />
  </div>
</template>
