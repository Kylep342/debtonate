<script setup lang="ts">
import { ref } from 'vue';

import GlobalOptionsFormlet from '@/apps/shared/components/forms/GlobalOptionsFormlet.vue';
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { useStateHistory } from '@/apps/shared/composables/useStateHistory';
import constants from '@/apps/shared/constants/constants';
import elementIds from '@/apps/shared/constants/elementIds';
import { triggerPrintReport } from '@/apps/shared/functions/printReport';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export interface OptionsTab {
  readonly key: string;
  readonly label: string;
}

const props = withDefaults(
  defineProps<{
    appType: 'appreciate' | 'debtonate';
    modalId: string;
    title: string;
    tabs: readonly OptionsTab[];
    exportState: () => Record<string, any>;
    importState: (data: Record<string, any>) => void;
    loadState: () => void;
    saveState: () => void;
    clearState: () => void;
    getSnapshotSummary: (data: Record<string, any>) => string;
    storageDescription: string;
    shareDescription: string;
    printDescription: string;
    glossaryDescription: string;
    initialTab?: string;
    bodyMinHeightClass?: string;
    tabPaddingClass?: string;
    dataSectionFlex?: boolean;
  }>(),
  {
    initialTab: undefined,
    bodyMinHeightClass: 'min-h-[480px] sm:min-h-[520px]',
    tabPaddingClass: 'px-1 sm:px-3',
    dataSectionFlex: false,
  }
);

const emit = defineEmits<{
  (e: 'exit'): void;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

const {
  canUndo,
  clearHistory,
  formatTime,
  pushSnapshot,
  restoreSnapshot,
  snapshots,
  undo,
} = useStateHistory({
  appType: props.appType,
  exportState: props.exportState,
  importState: props.importState,
  getSummary: props.getSnapshotSummary,
});

const activeTab = ref<string>(props.initialTab || props.tabs[0]?.key || 'all');
const isCopied = ref<boolean>(false);
const copyTimeout = ref<ReturnType<typeof setTimeout> | null>(null);

const handleSaveState = (): void => {
  props.saveState();
  pushSnapshot();
};

const handlePrintReport = (): void => {
  triggerPrintReport(() => {
    emit('exit');
  });
};

const copyStateToClipboard = async (): Promise<void> => {
  const clipboard = (typeof navigator !== 'undefined' && navigator.clipboard)
    || (typeof window !== 'undefined' && window.navigator && window.navigator.clipboard);
  if (clipboard && clipboard.writeText) {
    await clipboard.writeText(JSON.stringify(props.exportState()));
    isCopied.value = true;
    if (copyTimeout.value) clearTimeout(copyTimeout.value);
    copyTimeout.value = setTimeout(() => {
      isCopied.value = false;
    }, 2000);
  }
};
</script>

<template>
  <base-modal
    :id="modalId"
    :max-width="'2xl'"
    :body-classes="['p-3', 'sm:p-4']"
    @exit="emit('exit')"
  >
    <template #header>
      <div class="flex items-center gap-2 pl-2">
        <h2 class="text-lg md:text-xl font-bold tracking-tight text-base-content">
          {{ title }}
        </h2>
      </div>
    </template>
    <template #headerActions>
      <base-button
        class="btn btn-circle btn-ghost btn-sm"
        aria-label="Close"
        @click="emit('exit')"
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
          class="btn btn-xs sm:btn-sm flex-1 text-center text-xs sm:text-sm font-medium transition-all"
          :class="[tabPaddingClass, activeTab === tab.key ? 'btn-primary' : 'btn-ghost text-base-content/70 hover:text-base-content']"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </template>
    <template #body>
      <div
        class="flex flex-col gap-3"
        :class="bodyMinHeightClass"
      >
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

        <!-- App-specific option sections -->
        <slot :active-tab="activeTab" />

        <!-- Display & Regional -->
        <div
          v-if="activeTab === 'all' || activeTab === 'display'"
          class="flex flex-col gap-3"
          :class="dataSectionFlex ? 'flex-1' : ''"
        >
          <div
            v-if="activeTab === 'all'"
            class="text-xs uppercase tracking-wider font-bold opacity-60 px-1 pt-3 border-t border-base-content/10"
          >
            Display & Regional
          </div>
          <global-options-formlet />
        </div>

        <!-- Data & Storage -->
        <div
          v-if="activeTab === 'all' || activeTab === 'storage'"
          class="flex flex-col gap-3"
          :class="dataSectionFlex ? 'flex-1' : ''"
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
                  {{ storageDescription }}
                </p>
              </div>
              <div class="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0 self-start sm:self-auto">
                <label
                  :for="`${modalId}-auto-load`"
                  class="label cursor-pointer flex items-center gap-2 py-0 shrink-0"
                >
                  <span class="label-text text-xs text-base-content/80 font-medium whitespace-nowrap">Auto-load state</span>
                  <input
                    :id="`${modalId}-auto-load`"
                    type="checkbox"
                    class="toggle toggle-primary toggle-sm"
                    :checked="globalOptions.autoLoadState"
                    @change="globalOptions.toggleAutoLoadState"
                  >
                </label>
                <label
                  :for="`${modalId}-auto-save`"
                  class="label cursor-pointer flex items-center gap-2 py-0 shrink-0"
                >
                  <span class="label-text text-xs text-base-content/80 font-medium whitespace-nowrap">Auto-save state</span>
                  <input
                    :id="`${modalId}-auto-save`"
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
                @click="loadState"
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
                :id="`${modalId}-undo`"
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
                @click="clearState"
              >
                {{ constants.BTN_CLEAR }}
              </base-button>
            </div>

            <!-- Snapshot Memory Timeline -->
            <div
              v-if="snapshots.length > 0"
              :id="`${modalId}-history`"
              class="mt-2 pt-3 border-t border-base-content/10 flex flex-col gap-2"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-base-content/80">
                  State Memory (Last {{ snapshots.length }} of 10)
                </span>
                <button
                  :id="`${modalId}-clear-history`"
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
                  :id="`${modalId}-snapshot-${index}`"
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
                    :id="`${modalId}-restore-${index}`"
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
                  {{ shareDescription }}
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
                  {{ printDescription }}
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
                  {{ glossaryDescription }}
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
          @click="emit('exit')"
        >
          Done
        </base-button>
      </div>
    </template>
  </base-modal>
</template>
