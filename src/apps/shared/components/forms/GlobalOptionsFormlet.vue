<script setup lang="ts">
import { computed, ComputedRef, watch } from 'vue';

import ThemePicker from '@/apps/shared/components/ThemePicker.vue';
import { isThemeLibraryEnabled } from '@/apps/shared/composables/useTheme';
import htmlid from '@/apps/shared/constants/elementIds';
import constants from '@/apps/shared/constants/constants';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Locale } from '@/apps/shared/types/app';

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
const showThemeLibrary = computed<boolean>(() => isThemeLibraryEnabled());

type Option = {
  option: string,
  label: string
}

const activeLocale = computed<Locale>(() => {
  return globalOptions.locales.find((locale: Locale) => locale.code === globalOptions.language)
    || globalOptions.locales[0];
});

const getCurrencyFlag = (currencyCode: string): string => {
  if (activeLocale.value && activeLocale.value.currency === currencyCode) {
    return activeLocale.value.flag;
  }
  if (currencyCode === 'EUR') {
    return '🇪🇺';
  }
  const match = globalOptions.locales.find((l: Locale) => l.currency === currencyCode);
  return match?.flag || '';
};

const sortedCurrencies: ComputedRef<Option[]> = computed(() => {
  const uniqueCurrencies = Array.from(
    new Set(globalOptions.locales.map((locale: Locale) => locale.currency)),
  ).sort((a, b) => a.localeCompare(b));

  return uniqueCurrencies.map((curr: string) => {
    const flag = getCurrencyFlag(curr);
    return <Option>{
      option: curr,
      label: flag ? `${curr} (${flag})` : curr,
    };
  });
});

const sortedLanguages: ComputedRef<Option[]> = computed(() => {
  const options = globalOptions.locales.map((locale: Locale) => {
    return <Option>{
      option: locale.code,
      label: `${locale.code} (${locale.flag})`,
    };
  });
  return options.sort((a: Option, b: Option) => a.option.localeCompare(b.option));
});

// Sync currency when locale/language changes
watch(() => globalOptions.language, (newLanguage) => {
  const match = globalOptions.locales.find((l: Locale) => l.code === newLanguage);
  if (match) {
    globalOptions.setCurrency(match.currency);
  }
});

const inflationLensPreview = computed<string>(() => {
  const tenYearReal = globalOptions.deflate(1000, 10 * constants.PERIODS_PER_YEAR);
  const cadenceLabel = globalOptions.inflationCadence === 'annual' ? 'annual steps' : 'monthly compounding';
  return `At ${globalOptions.Percent(globalOptions.inflationFactor)}/yr (${cadenceLabel}), ${globalOptions.Money(1000)} in 10 yrs = ${globalOptions.Money(tenYearReal)} today (CYM).`;
});

const onBaseDateInput = (event: Event): void => {
  const target = event.target as HTMLInputElement | null;
  if (target?.value) {
    globalOptions.setBaseDate(target.value);
  }
};

const buttonStyle = (flag: boolean): string => (flag ? 'btn-success' : 'btn-error');
const lensButtonStyle = (flag: boolean): string => (flag ? 'btn-success' : 'btn-ghost border border-base-content/20');
const buttonText = (flag: boolean): string => (flag ? constants.BTN_ON : constants.BTN_OFF);
const inflationToggleText = (flag: boolean): string => (flag ? 'Inflation: On' : 'Inflation: Off');
const themeButtonText = (isDark: boolean): string => (isDark ? 'Light' : 'Dark');
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Theme & Display Toggles -->
    <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <span class="font-bold text-sm text-base-content">Theme Appearance</span>
          <p class="text-xs text-base-content/70 mt-0.5">
            {{
              showThemeLibrary
                ? 'Quick-toggle light/dark mode or browse all built-in color palettes.'
                : 'Switch between light and dark color schemes.'
            }}
          </p>
        </div>
        <base-button
          :class="buttonStyle(globalOptions.darkMode)"
          class="btn-xs sm:btn-sm"
          @click="globalOptions.toggleTheme"
        >
          {{ themeButtonText(globalOptions.darkMode) }}
        </base-button>
      </div>

      <ThemePicker v-if="showThemeLibrary" />

      <div class="divider my-0 opacity-50" />

      <div class="flex items-center justify-between gap-2">
        <div>
          <span class="font-bold text-sm text-base-content">Periods as Dates</span>
          <p class="text-xs text-base-content/70 mt-0.5">
            Display timeline periods as calendar dates instead of numeric period indices.
          </p>
        </div>
        <base-button
          :class="buttonStyle(globalOptions.periodsAsDates)"
          class="btn-xs sm:btn-sm"
          @click="globalOptions.togglePeriodsAsDates"
        >
          {{ buttonText(globalOptions.periodsAsDates) }}
        </base-button>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-base-content/10">
        <div>
          <label
            :for="htmlid.INPUT_BASE_DATE"
            class="font-semibold text-xs text-base-content"
          >
            Start Date (Period 0)
          </label>
          <p class="text-[11px] text-base-content/70">
            Anchor date used when displaying timeline periods as calendar dates.
          </p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <input
            :id="htmlid.INPUT_BASE_DATE"
            :value="globalOptions.baseDateIso"
            type="date"
            aria-label="Start Date"
            class="input input-xs sm:input-sm font-mono bg-base-100/80"
            @input="onBaseDateInput"
            @change="onBaseDateInput"
          >
          <button
            v-if="globalOptions.isCustomBaseDate"
            :id="htmlid.BTN_RESET_BASE_DATE"
            type="button"
            class="btn btn-ghost btn-xs sm:btn-sm border border-base-content/20"
            @click="globalOptions.resetBaseDate"
          >
            Today
          </button>
        </div>
      </div>
    </div>

    <!-- Unified Inflation Adjustment (CYM) -->
    <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="font-bold text-sm text-base-content">Adjust for Inflation (Today's Dollars / CYM)</span>
          <p class="text-xs text-base-content/70 mt-0.5">
            Adjust debt paydown, career savings, and retirement spending for inflation so all figures reflect today's purchasing power.
          </p>
        </div>
        <div class="flex items-end gap-2">
          <div class="form-control">
            <label
              :for="`${htmlid.GLOBAL_OPTIONS_ID}-inflation-factor`"
              class="label py-0 pb-1"
            >
              <span class="label-text text-[11px] font-semibold text-base-content/70">Annual Inflation Rate</span>
            </label>
            <div class="relative">
              <input
                :id="`${htmlid.GLOBAL_OPTIONS_ID}-inflation-factor`"
                v-model.number="globalOptions.inflationFactor"
                type="number"
                inputmode="decimal"
                step="0.1"
                min="0"
                :max="constants.MAX_DELTA_FACTOR - 0.1"
                class="input input-xs sm:input-sm w-24 pr-6 font-mono text-right bg-base-100/80"
              >
              <span class="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono text-base-content/60 pointer-events-none select-none">%</span>
            </div>
          </div>
          <base-button
            :id="`${htmlid.GLOBAL_OPTIONS_ID}-inflation-lens`"
            :class="lensButtonStyle(globalOptions.deflateAllMoney)"
            class="btn-xs sm:btn-sm whitespace-nowrap"
            @click="globalOptions.toggleDeflateAllMoney(globalOptions.inflationFactor)"
          >
            {{ inflationToggleText(globalOptions.deflateAllMoney) }}
          </base-button>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-base-content/10">
        <div>
          <span class="font-semibold text-xs text-base-content">Inflation Cadence</span>
          <p class="text-[11px] text-base-content/70">
            Choose between continuous monthly compounding or once-per-year step adjustments.
          </p>
        </div>
        <div class="join w-full sm:w-auto shrink-0">
          <button
            :id="`${htmlid.GLOBAL_OPTIONS_ID}-inflation-cadence-periodic`"
            type="button"
            class="join-item btn btn-xs flex-1 sm:flex-initial"
            :class="globalOptions.inflationCadence === 'periodic' ? 'btn-primary' : 'btn-ghost border border-base-content/20'"
            @click="globalOptions.setInflationCadence('periodic')"
          >
            Monthly
          </button>
          <button
            :id="`${htmlid.GLOBAL_OPTIONS_ID}-inflation-cadence-annual`"
            type="button"
            class="join-item btn btn-xs flex-1 sm:flex-initial"
            :class="globalOptions.inflationCadence === 'annual' ? 'btn-primary' : 'btn-ghost border border-base-content/20'"
            @click="globalOptions.setInflationCadence('annual')"
          >
            Annual
          </button>
        </div>
      </div>

      <div class="font-mono text-xs bg-base-300/60 px-2.5 py-1.5 rounded-lg text-primary border border-base-content/10">
        {{ inflationLensPreview }}
      </div>
    </div>

    <!-- Currency & Language Localization -->
    <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
      <span class="font-bold text-sm text-base-content">Localization & Formatting</span>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <!-- Currency -->
        <div class="form-control w-full">
          <label class="label py-1">
            <span class="label-text font-semibold text-xs text-base-content">Currency</span>
          </label>
          <select
            :id="`${htmlid.GLOBAL_OPTIONS_ID}-currency`"
            v-model="globalOptions.currency"
            class="select select-sm w-full font-mono text-sm bg-base-100/80"
          >
            <option
              v-for="currency in sortedCurrencies"
              :key="currency.option"
              :value="currency.option"
            >
              {{ currency.label }}
            </option>
          </select>
        </div>

        <!-- Language / Locale -->
        <div class="form-control w-full">
          <label class="label py-1">
            <span class="label-text font-semibold text-xs text-base-content">Language & Region</span>
          </label>
          <select
            :id="`${htmlid.GLOBAL_OPTIONS_ID}-language`"
            v-model="globalOptions.language"
            class="select select-sm w-full font-mono text-sm bg-base-100/80"
          >
            <option
              v-for="language in sortedLanguages"
              :key="language.option"
              :value="language.option"
            >
              {{ language.label }}
            </option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 text-[11px] font-mono text-base-content/60 pt-1">
        <span>Sample: {{ globalOptions.Money(100) }}</span>
        <span>|</span>
        <span>{{ globalOptions.Percent(3.42) }}</span>
        <span>|</span>
        <span>Next: {{ globalOptions.Period(1, true) }}</span>
      </div>
    </div>

    <!-- Accessibility -->
    <div class="bg-base-200/50 rounded-xl p-4 border border-base-content/10 shadow-sm flex flex-col gap-3">
      <span class="font-bold text-sm text-base-content">Accessibility</span>
      <div class="flex items-center justify-between gap-2">
        <div>
          <span class="font-semibold text-xs text-base-content">Chart Textures &amp; Shapes (Colorblind Mode)</span>
          <p class="text-xs text-base-content/70 mt-0.5">
            Add distinct hatch/dot patterns to donuts and unique dash rhythms and marker shapes to line graphs.
          </p>
        </div>
        <base-button
          :id="htmlid.BTN_TOGGLE_CHART_TEXTURES"
          :class="lensButtonStyle(globalOptions.chartTexturesEnabled)"
          class="btn-xs sm:btn-sm whitespace-nowrap shrink-0"
          :aria-pressed="globalOptions.chartTexturesEnabled"
          @click="globalOptions.toggleChartTextures"
        >
          {{ buttonText(globalOptions.chartTexturesEnabled) }}
        </base-button>
      </div>
    </div>
  </div>
</template>
