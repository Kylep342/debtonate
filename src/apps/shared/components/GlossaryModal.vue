<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, ComputedRef } from 'vue';

import SearchInput from '@/apps/shared/components/ui/SearchInput.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import {
  GLOSSARY_ENTRIES,
  filterGlossary,
  parseGlossaryText,
  GlossaryEntry,
} from '@/apps/shared/constants/glossary';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Button } from '@/apps/shared/types/app';

defineProps<{
  id: string;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

const searchQuery = ref('');
const selectedCategory = ref<'all' | 'debt' | 'investing' | 'shared'>('all');
const highlightedEntryId = ref<string | null>(null);
let highlightTimer: ReturnType<typeof setTimeout> | null = null;

const filteredEntries: ComputedRef<GlossaryEntry[]> = computed(() =>
  filterGlossary(GLOSSARY_ENTRIES, searchQuery.value, selectedCategory.value)
);

const jumpToEntry = async (targetId: string): Promise<void> => {
  const target = GLOSSARY_ENTRIES.find((entry) => entry.id === targetId);
  if (!target) return;

  if (searchQuery.value.trim()) {
    searchQuery.value = '';
  }
  if (selectedCategory.value !== 'all' && selectedCategory.value !== target.category) {
    selectedCategory.value = 'all';
  }

  highlightedEntryId.value = targetId;
  if (highlightTimer) clearTimeout(highlightTimer);
  highlightTimer = setTimeout(() => {
    if (highlightedEntryId.value === targetId) {
      highlightedEntryId.value = null;
    }
  }, 2000);

  await nextTick();
  const targetEl = document.getElementById(`glossary-entry-${targetId}`);
  if (targetEl && typeof targetEl.scrollIntoView === 'function') {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
};

onUnmounted(() => {
  if (highlightTimer) {
    clearTimeout(highlightTimer);
    highlightTimer = null;
  }
});

const categoryBadgeClass = (category: string) => {
  switch (category) {
    case 'debt':
      return 'badge-secondary';
    case 'investing':
      return 'badge-primary';
    default:
      return 'badge-neutral';
  }
};

const categoryLabel = (category: string) => {
  switch (category) {
    case 'debt':
      return 'Debt';
    case 'investing':
      return 'Investing';
    default:
      return 'Shared';
  }
};

const categories = [
  { key: 'all', label: 'All Terms' },
  { key: 'debt', label: 'Debtonate (Debt)' },
  { key: 'investing', label: 'Appreciate (Investing)' },
  { key: 'shared', label: 'Shared' },
] as const;

const currentCategoryLabel = computed<string>(() => {
  const current = categories.find((cat) => cat.key === selectedCategory.value);
  return current ? current.label : 'All Terms';
});

const categoryButtons = computed<Button[]>(() =>
  categories.map((cat) => ({
    text: cat.label,
    onClick: () => {
      selectedCategory.value = cat.key;
    },
  }))
);
</script>

<template>
  <base-modal
    :id="id"
    :max-width="'3xl'"
    :body-classes="['p-3', 'sm:p-4']"
    composite-size="details"
    @exit="globalOptions.closeGlossary"
  >
    <template #header>
      <h3 class="text-base sm:text-lg font-bold">
        Financial Glossary & Guide
      </h3>
    </template>

    <template #headerActions>
      <base-button
        :id="elementIds.BTN_GLOSSARY_CLOSE"
        :class="['btn btn-circle btn-ghost btn-sm']"
        aria-label="Close"
        @click="globalOptions.closeGlossary"
      >
        x
      </base-button>
    </template>

    <template #subHeader>
      <div class="flex flex-col sm:flex-row sm:items-center gap-2">
        <!-- Search Bar -->
        <SearchInput
          :id="elementIds.INPUT_GLOSSARY_SEARCH"
          v-model="searchQuery"
          :clear-button-id="elementIds.BTN_CLEAR_GLOSSARY_SEARCH"
          placeholder="Search financial terms, metrics, formulas..."
          input-class="input-sm"
        />

        <!-- Category Filter Dropdown -->
        <div class="flex items-center shrink-0">
          <base-menu
            :text="currentCategoryLabel"
            :buttons="categoryButtons"
            :classes="['btn-secondary', 'btn-sm', 'brightness-90']"
            align="end"
          />
        </div>
      </div>
    </template>

    <template #body>
      <!-- Entries List -->
      <div
        v-if="filteredEntries.length > 0"
        class="flex flex-col gap-3"
      >
        <div
          v-for="entry in filteredEntries"
          :id="`glossary-entry-${entry.id}`"
          :key="entry.id"
          :class="[
            'rounded-xl p-3.5 border transition-all duration-300',
            highlightedEntryId === entry.id
              ? 'bg-primary/10 border-primary ring-2 ring-primary/40'
              : 'bg-base-200/50 border-base-content/10',
          ]"
        >
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="font-bold text-sm md:text-base text-base-content">
              {{ entry.title }}
            </span>
            <span
              class="badge badge-sm uppercase text-[10px]"
              :class="categoryBadgeClass(entry.category)"
            >
              {{ categoryLabel(entry.category) }}
            </span>
          </div>

          <p class="text-xs md:text-sm text-base-content/80 mb-2">
            <template
              v-for="(seg, idx) in parseGlossaryText(entry.definition)"
              :key="idx"
            >
              <button
                v-if="seg.targetId"
                type="button"
                class="link link-primary underline-offset-2 font-medium inline p-0 align-baseline text-left"
                :data-glossary-ref="seg.targetId"
                @click="jumpToEntry(seg.targetId)"
              >
                {{ seg.text }}
              </button>
              <template v-else>
                {{ seg.text }}
              </template>
            </template>
          </p>

          <div
            v-if="entry.formula"
            class="font-mono text-xs bg-base-300/60 px-2 py-1 rounded text-primary border border-base-content/10 inline-block mb-1"
          >
            {{ entry.formula }}
          </div>

          <div
            v-if="entry.strategyTip"
            class="mt-2 text-xs bg-primary/15 text-base-content px-2 py-1.5 rounded border border-primary/20"
          >
            <span class="font-semibold text-primary">Strategy Tip:</span>{{ ' ' }}<template
              v-for="(seg, idx) in parseGlossaryText(entry.strategyTip)"
              :key="idx"
            >
              <button
                v-if="seg.targetId"
                type="button"
                class="link link-primary underline-offset-2 font-medium inline p-0 align-baseline text-left"
                :data-glossary-ref="seg.targetId"
                @click="jumpToEntry(seg.targetId)"
              >
                {{ seg.text }}
              </button>
              <template v-else>
                {{ seg.text }}
              </template>
            </template>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-else
        class="text-center py-8 text-base-content/60"
      >
        <p class="text-base font-semibold">
          No terms found matching "{{ searchQuery }}"
        </p>
        <p class="text-xs mt-1">
          Try searching for another term or selecting "All Terms".
        </p>
      </div>
    </template>

    <template #actions>
      <base-button
        :id="elementIds.BTN_GLOSSARY_DONE"
        class="btn-sm btn-primary"
        @click="globalOptions.closeGlossary"
      >
        Done
      </base-button>
    </template>
  </base-modal>
</template>
