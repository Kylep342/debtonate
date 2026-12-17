/**
 *
 * *** Global Options Store ***
 *
 * Thin Pinia store orchestrator composing locale formatting, CYM inflation math,
 * theme appearance, UI modal toggles, and localStorage persistence slices.
 *
 */
import { inflation } from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, ComputedRef, Ref } from 'vue';

import { useTheme } from '@/apps/shared/composables/useTheme';
import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';
import {
  formatLocalIsoDate,
  formatMoney,
  formatMoneyWithParenthetical,
  formatPercent,
  formatPeriod,
  getCurrencySymbol,
  getTodayStartMs,
  parseBaseDateInput,
} from '@/apps/shared/stores/globalOptions/formatting';
import {
  deflateDollarAmount,
  inflateDollarAmount,
  toInflationRate,
  toInflationRateBigInt,
} from '@/apps/shared/stores/globalOptions/inflation';
import {
  createPersistedBooleanRef,
  hasAppSavedState,
  isPlanHashActive,
  readStoredGlobalOptions,
  writeBooleanStorage,
  writeStoredGlobalOptions,
} from '@/apps/shared/stores/globalOptions/persistence';
import {
  CurrencyCode,
  GlobalOptionsActions,
  GlobalOptionsGetters,
  GlobalOptionsState,
  LanguageCode,
} from '@/apps/shared/stores/globalOptions/types';
import { Locale } from '@/apps/shared/types/app';

export type {
  CurrencyCode,
  GlobalOptionsActions,
  GlobalOptionsGetters,
  GlobalOptionsState,
  LanguageCode,
};

export const useGlobalOptionsStore = defineStore('globalOptions', () => {
  /** STATE */

  const baseDate: Ref<number> = ref(getTodayStartMs());
  const deflateAllMoney: Ref<boolean> = ref(false);
  const inflationCadence: Ref<inflation.InflationCadence> = ref(constants.INFLATION_CADENCE_PERIODIC);
  const inflationFactor: Ref<number> = ref(constants.DEFAULT_INFLATION_FACTOR);
  const periodsAsDates: Ref<boolean> = ref(false);
  const isGlossaryActive: Ref<boolean> = ref(false);
  const isShareExportActive: Ref<boolean> = ref(false);

  const locales: Locale[] = constants.LOCALES;
  const defaultLocale: Locale = locales.find((locale: Locale) => locale.code === navigator.language)
    || locales.find((locale: Locale) => locale.code === 'en-US')
    || locales[0];
  const currency: Ref<CurrencyCode> = ref(defaultLocale.currency);
  const language: Ref<LanguageCode> = ref(defaultLocale.code);

  const autoLoadState: Ref<boolean> = createPersistedBooleanRef(keys.LS_AUTO_LOAD_STATE);
  const autoSaveState: Ref<boolean> = createPersistedBooleanRef(keys.LS_AUTO_SAVE_STATE);
  const chartTexturesEnabled: Ref<boolean> = createPersistedBooleanRef(keys.LS_CHART_TEXTURES_ENABLED);

  /** COMPOSABLES */

  const { activeTheme, darkMode, colorPalette, setTheme, resetTheme, toggleTheme } = useTheme();

  /** GETTERS */

  const baseDateIso: ComputedRef<string> = computed(() => formatLocalIsoDate(baseDate.value));

  const isCustomBaseDate: ComputedRef<boolean> = computed(
    () => baseDateIso.value !== formatLocalIsoDate(getTodayStartMs()),
  );

  const inflationRate: ComputedRef<number> = computed(() => toInflationRate(inflationFactor.value));

  const inflationRateBigInt: ComputedRef<bigint> = computed(() =>
    toInflationRateBigInt(inflationFactor.value),
  );

  const inflationOptions: ComputedRef<inflation.InflationOptions> = computed(() => ({
    cadence: inflationCadence.value,
    basePeriod: 0,
  }));

  const isInflationActive: ComputedRef<boolean> = computed(
    () => deflateAllMoney.value && inflationRateBigInt.value > 0n,
  );

  const cymSuffix: ComputedRef<string> = computed(() => (isInflationActive.value ? ' (CYM)' : ''));

  const Time: ComputedRef<string> = computed(() =>
    periodsAsDates.value ? constants.DATE : constants.PERIOD,
  );

  /** FORMATTING ACTIONS */

  const Money = (amount: number | bigint): string =>
    formatMoney(amount, language.value, currency.value);

  const MoneyWithParenthetical = (
    primary: number | bigint,
    secondary?: number | bigint,
  ): string => formatMoneyWithParenthetical(primary, secondary, Money);

  const Percent = (amount: number | bigint): string =>
    formatPercent(amount, language.value);

  const Period = (period: number | Date, asStr: boolean = false): string | number | Date =>
    formatPeriod(period, asStr, periodsAsDates.value, baseDate.value, language.value);

  const CurrencySymbol = (curr: CurrencyCode, localeCode: LanguageCode): string =>
    getCurrencySymbol(curr, localeCode);

  const amortizationInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    return `Values reflect ${Percent(inflationFactor.value)}/yr inflation (unadjusted nominal in parentheses).`;
  });

  const comparativeInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    return `Values reflect ${Percent(inflationFactor.value)}/yr inflation (today's dollars / CYM).`;
  });

  const graphHoverInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    return `Values reflect ${Percent(inflationFactor.value)}/yr inflation (unadjusted nominal in parentheses).`;
  });

  /** SETTERS & TOGGLES */

  const setBaseDate = (newDate: number | string | Date): boolean => {
    const parsed = parseBaseDateInput(newDate);
    if (parsed === null) return false;
    baseDate.value = parsed;
    return true;
  };

  const resetBaseDate = (): void => {
    baseDate.value = getTodayStartMs();
  };

  const setCurrency = (newCurrency: CurrencyCode): void => {
    currency.value = newCurrency;
  };

  const setInflationFactor = (newFactor: number): void => {
    if (!Number.isNaN(newFactor) && newFactor >= 0 && newFactor < constants.MAX_DELTA_FACTOR) {
      inflationFactor.value = newFactor;
    }
  };

  const setInflationCadence = (cadence: inflation.InflationCadence): void => {
    if (cadence === 'periodic' || cadence === 'annual') {
      inflationCadence.value = cadence;
    }
  };

  const toggleDeflateAllMoney = (newFactor?: number): void => {
    deflateAllMoney.value = !deflateAllMoney.value;
    if (deflateAllMoney.value && newFactor !== undefined) {
      setInflationFactor(newFactor);
    }
  };

  const deflate = (amount: number, periods: number, basePeriod: number = 0): number =>
    deflateDollarAmount(amount, periods, inflationRateBigInt.value, inflationCadence.value, basePeriod);

  const inflate = (amount: number, periods: number, basePeriod: number = 0): number =>
    inflateDollarAmount(amount, periods, inflationRateBigInt.value, inflationCadence.value, basePeriod);

  const setLanguage = (newLanguage: LanguageCode): void => {
    language.value = newLanguage;
  };

  const togglePeriodsAsDates = (): void => {
    periodsAsDates.value = !periodsAsDates.value;
  };

  const openGlossary = (): void => {
    isGlossaryActive.value = true;
  };

  const closeGlossary = (): void => {
    isGlossaryActive.value = false;
  };

  const toggleGlossary = (): void => {
    isGlossaryActive.value = !isGlossaryActive.value;
  };

  const openShareExport = (): void => {
    isShareExportActive.value = true;
  };

  const closeShareExport = (): void => {
    isShareExportActive.value = false;
  };

  const toggleShareExport = (): void => {
    isShareExportActive.value = !isShareExportActive.value;
  };

  const setAutoLoadState = (value: boolean): void => {
    autoLoadState.value = value;
    writeBooleanStorage(keys.LS_AUTO_LOAD_STATE, value);
  };

  const toggleAutoLoadState = (): void => {
    setAutoLoadState(!autoLoadState.value);
  };

  const setAutoSaveState = (value: boolean): void => {
    autoSaveState.value = value;
    writeBooleanStorage(keys.LS_AUTO_SAVE_STATE, value);
  };

  const toggleAutoSaveState = (): void => {
    setAutoSaveState(!autoSaveState.value);
  };

  const setChartTexturesEnabled = (value: boolean): void => {
    chartTexturesEnabled.value = Boolean(value);
  };

  const toggleChartTextures = (): void => {
    setChartTexturesEnabled(!chartTexturesEnabled.value);
  };

  /** STATE MANAGEMENT & PERSISTENCE */

  const clearState = (): void => {
    baseDate.value = getTodayStartMs();
    currency.value = defaultLocale.currency;
    deflateAllMoney.value = false;
    inflationCadence.value = constants.INFLATION_CADENCE_PERIODIC;
    inflationFactor.value = constants.DEFAULT_INFLATION_FACTOR;
    language.value = defaultLocale.code;
    periodsAsDates.value = false;
    isGlossaryActive.value = false;
    isShareExportActive.value = false;
  };

  const importState = (data: Record<string, any>): void => {
    const importedBaseDate = data[keys.LS_BASE_DATE] ?? data['globalOptions.baseDate'] ?? data.baseDate;
    if (importedBaseDate !== undefined) setBaseDate(importedBaseDate);
    const importedCurrency = data[keys.LS_CURRENCY] ?? data['globalOptions.currency'] ?? data.currency;
    if (importedCurrency !== undefined) currency.value = importedCurrency;
    if (data[keys.LS_DEFLATE_ALL_MONEY] !== undefined) {
      deflateAllMoney.value = Boolean(data[keys.LS_DEFLATE_ALL_MONEY]);
    } else if (data['appreciate.deflateAllMoney'] !== undefined || data.deflateAllMoney !== undefined) {
      deflateAllMoney.value = Boolean(data['appreciate.deflateAllMoney'] ?? data.deflateAllMoney);
    }
    const importedCadence = data[keys.LS_INFLATION_CADENCE] ?? data.inflationCadence;
    if (importedCadence === 'periodic' || importedCadence === 'annual') {
      inflationCadence.value = importedCadence;
    }
    const importedInflation = data[keys.LS_INFLATION_FACTOR]
      ?? data['appreciate.inflationFactor']
      ?? data.inflationFactor;
    if (importedInflation !== undefined && !Number.isNaN(Number(importedInflation))) {
      setInflationFactor(Number(importedInflation));
    }
    const importedLanguage = data[keys.LS_LANGUAGE] ?? data['globalOptions.language'] ?? data.language;
    if (importedLanguage !== undefined) language.value = importedLanguage;
    const importedPeriodsAsDates = data[keys.LS_PERIODS_AS_DATES]
      ?? data['globalOptions.periodsAsDates']
      ?? data.periodsAsDates;
    if (importedPeriodsAsDates !== undefined) {
      periodsAsDates.value = Boolean(importedPeriodsAsDates);
    }
    if (data[keys.LS_AUTO_LOAD_STATE] !== undefined) {
      autoLoadState.value = Boolean(data[keys.LS_AUTO_LOAD_STATE]);
    }
    if (data[keys.LS_AUTO_SAVE_STATE] !== undefined) {
      autoSaveState.value = Boolean(data[keys.LS_AUTO_SAVE_STATE]);
    }
    if (data[keys.LS_CHART_TEXTURES_ENABLED] !== undefined) {
      chartTexturesEnabled.value = Boolean(data[keys.LS_CHART_TEXTURES_ENABLED]);
    }
  };

  const loadState = (): void => {
    const stored = readStoredGlobalOptions();
    if (stored.autoLoadState !== undefined) autoLoadState.value = stored.autoLoadState;
    if (stored.autoSaveState !== undefined) autoSaveState.value = stored.autoSaveState;
    importState(stored.data);
  };

  const saveState = (): void => {
    writeStoredGlobalOptions({
      baseDateIso: baseDateIso.value,
      currency: currency.value,
      deflateAllMoney: deflateAllMoney.value,
      inflationCadence: inflationCadence.value,
      inflationFactor: inflationFactor.value,
      language: language.value,
      periodsAsDates: periodsAsDates.value,
      autoLoadState: autoLoadState.value,
      autoSaveState: autoSaveState.value,
    });
  };

  const exportState = (): Record<string, any> => ({
    [keys.LS_BASE_DATE]: baseDateIso.value,
    [keys.LS_CURRENCY]: currency.value,
    [keys.LS_DEFLATE_ALL_MONEY]: deflateAllMoney.value,
    [keys.LS_INFLATION_CADENCE]: inflationCadence.value,
    [keys.LS_INFLATION_FACTOR]: inflationFactor.value,
    [keys.LS_LANGUAGE]: language.value,
    [keys.LS_PERIODS_AS_DATES]: periodsAsDates.value,
  });

  const autoSaveIfEnabled = (saveFn: () => void): boolean => {
    if (isPlanHashActive()) return false;
    if (autoSaveState.value) {
      saveFn();
      return true;
    }
    return false;
  };

  const hasSavedState = (appType: 'debtonate' | 'appreciate'): boolean =>
    hasAppSavedState(appType);

  const autoLoadedApps = new Set<string>();

  const resetAutoLoadTracking = (): void => {
    autoLoadedApps.clear();
  };

  const autoLoadIfEnabled = (
    appType: 'debtonate' | 'appreciate',
    loadFn: () => void,
  ): boolean => {
    if (autoLoadedApps.has(appType)) return false;
    autoLoadedApps.add(appType);

    if (isPlanHashActive()) return false;

    if (autoLoadState.value && hasSavedState(appType)) {
      loadFn();
      return true;
    }
    return false;
  };

  return {
    activeTheme,
    amortizationInflationNote,
    autoLoadIfEnabled,
    autoLoadState,
    autoSaveIfEnabled,
    autoSaveState,
    baseDate,
    baseDateIso,
    chartTexturesEnabled,
    clearState,
    closeGlossary,
    closeShareExport,
    colorPalette,
    comparativeInflationNote,
    currency,
    CurrencySymbol,
    cymSuffix,
    darkMode,
    deflate,
    deflateAllMoney,
    exportState,
    graphHoverInflationNote,
    hasSavedState,
    importState,
    inflate,
    inflationCadence,
    inflationFactor,
    inflationOptions,
    inflationRate,
    inflationRateBigInt,
    isCustomBaseDate,
    isGlossaryActive,
    isInflationActive,
    isShareExportActive,
    language,
    loadState,
    locales,
    Money,
    MoneyWithParenthetical,
    openGlossary,
    openShareExport,
    Percent,
    Period,
    periodsAsDates,
    resetAutoLoadTracking,
    resetBaseDate,
    resetTheme,
    saveState,
    setAutoLoadState,
    setAutoSaveState,
    setBaseDate,
    setChartTexturesEnabled,
    setCurrency,
    setInflationCadence,
    setInflationFactor,
    setLanguage,
    setTheme,
    Time,
    toggleAutoLoadState,
    toggleAutoSaveState,
    toggleChartTextures,
    toggleDeflateAllMoney,
    toggleGlossary,
    togglePeriodsAsDates,
    toggleShareExport,
    toggleTheme,
  };
});

export type GlobalOptionsStore = ReturnType<typeof useGlobalOptionsStore>;

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useGlobalOptionsStore, import.meta.hot));
}
