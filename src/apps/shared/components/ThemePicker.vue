<script setup lang="ts">
import { computed, ref } from 'vue';

import SearchInput from '@/apps/shared/components/ui/SearchInput.vue';
import { type DaisyThemeOption } from '@/apps/shared/constants/constants';
import elementIds from '@/apps/shared/constants/elementIds';
import { useTheme } from '@/apps/shared/composables/useTheme';

const { activeTheme, availableThemes, themeLibraryEnabled, setTheme } = useTheme();

const isExpanded = ref(false);
const schemeFilter = ref<'all' | 'light' | 'dark'>('all');
const searchQuery = ref('');

const themes = availableThemes;

const filteredThemes = computed<DaisyThemeOption[]>(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return themes.value.filter((t) => {
    if (schemeFilter.value !== 'all' && t.scheme !== schemeFilter.value) return false;
    if (q && !t.name.includes(q)) return false;
    return true;
  });
});

const stepTheme = (delta: number): void => {
  const list = filteredThemes.value.length > 0 ? filteredThemes.value : themes.value;
  const currentIdx = list.findIndex((t) => t.name === activeTheme.value);
  const nextIdx = currentIdx === -1
    ? 0
    : (currentIdx + delta + list.length) % list.length;
  setTheme(list[nextIdx].name);
};

const selectTheme = (name: string): void => {
  setTheme(name);
};
</script>

<template>
  <div
    v-if="themeLibraryEnabled"
    :id="elementIds.THEME_PICKER"
    class="flex flex-col gap-2.5 pt-2 border-t border-base-content/10"
  >
    <!-- Compact Active Theme Bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-xs font-semibold text-base-content/80">Color Palette</span>
        <span
          :data-theme="activeTheme"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-base-content/20 bg-base-100 text-base-content text-[11px] font-mono font-semibold"
        >
          <span class="h-2.5 w-2.5 rounded-full bg-primary border border-base-content/15" />
          <span class="h-2.5 w-2.5 rounded-full bg-secondary border border-base-content/15" />
          <span class="h-2.5 w-2.5 rounded-full bg-accent border border-base-content/15" />
          <span>{{ activeTheme }}</span>
        </span>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <div class="join">
          <button
            :id="elementIds.BTN_THEME_PREV"
            type="button"
            class="join-item btn btn-xs btn-ghost border border-base-content/20 px-2"
            title="Previous theme"
            @click="stepTheme(-1)"
          >
            &lt;
          </button>
          <button
            :id="elementIds.BTN_THEME_NEXT"
            type="button"
            class="join-item btn btn-xs btn-ghost border border-base-content/20 px-2"
            title="Next theme"
            @click="stepTheme(1)"
          >
            &gt;
          </button>
        </div>
        <button
          :id="elementIds.BTN_THEME_PICKER_TOGGLE"
          type="button"
          class="btn btn-xs btn-outline"
          @click="isExpanded = !isExpanded"
        >
          {{ isExpanded ? 'Hide Themes' : `Browse (${themes.length})` }}
        </button>
      </div>
    </div>

    <!-- Expandable Swatch Grid -->
    <div
      v-if="isExpanded"
      class="flex flex-col gap-2 pt-2 border-t border-base-content/10"
    >
      <div class="flex flex-col sm:flex-row gap-2">
        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            class="btn btn-xs"
            :class="schemeFilter === 'all' ? 'btn-primary' : 'btn-ghost border border-base-content/15'"
            @click="schemeFilter = 'all'"
          >
            All ({{ themes.length }})
          </button>
          <button
            type="button"
            class="btn btn-xs"
            :class="schemeFilter === 'light' ? 'btn-primary' : 'btn-ghost border border-base-content/15'"
            @click="schemeFilter = 'light'"
          >
            Light
          </button>
          <button
            type="button"
            class="btn btn-xs"
            :class="schemeFilter === 'dark' ? 'btn-primary' : 'btn-ghost border border-base-content/15'"
            @click="schemeFilter = 'dark'"
          >
            Dark
          </button>
        </div>
        <SearchInput
          :id="elementIds.INPUT_THEME_SEARCH"
          v-model="searchQuery"
          :clear-button-id="elementIds.BTN_CLEAR_THEME_SEARCH"
          placeholder="Search themes..."
          input-class="input-xs bg-base-100/80"
        />
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-0.5">
        <button
          v-for="theme in filteredThemes"
          :key="theme.name"
          type="button"
          :data-theme="theme.name"
          :class="[
            'rounded-lg border p-2 text-left transition-all cursor-pointer bg-base-100 text-base-content',
            activeTheme === theme.name
              ? 'border-primary ring-2 ring-primary/50'
              : 'border-base-content/20 hover:border-base-content/50',
          ]"
          @click="selectTheme(theme.name)"
        >
          <div class="flex items-center justify-between gap-1 mb-1.5">
            <span class="text-xs font-bold truncate">{{ theme.name }}</span>
            <span class="text-[9px] uppercase text-base-content/60 shrink-0">{{ theme.scheme }}</span>
          </div>
          <div class="flex items-center gap-1">
            <span class="h-3 w-3 rounded-full bg-primary border border-base-content/15" />
            <span class="h-3 w-3 rounded-full bg-secondary border border-base-content/15" />
            <span class="h-3 w-3 rounded-full bg-accent border border-base-content/15" />
            <span class="h-3 w-3 rounded-full bg-neutral border border-base-content/15" />
          </div>
        </button>
      </div>
    </div>
  </div>
</template>
