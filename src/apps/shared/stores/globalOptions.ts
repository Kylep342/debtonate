/**
 *
 * *** Global Options Store ***
 *
 * shared store for user-modifiable settings
 *    locale options
 *      currency
 *      language
 *      period/date formatting
 *
 */
import { inflation } from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, watch, ComputedRef, Ref } from 'vue';

import { useTheme } from '@/apps/shared/composables/useTheme';
import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';
import { Locale } from '@/apps/shared/types/app';


// --- Types --- //

type CurrencyCode = (typeof constants.LOCALES)[number]['currency'];
type LanguageCode = (typeof constants.LOCALES)[number]['code'];

export interface GlobalOptionsState {
  activeTheme: Readonly<Ref<string>>;
  autoLoadState: Ref<boolean>;
  autoSaveState: Ref<boolean>;
  baseDate: Ref<number>;
  chartTexturesEnabled: Ref<boolean>;
  colorPalette: ComputedRef<string[]>;
  currency: Ref<CurrencyCode>;
  darkMode: ComputedRef<boolean>;
  deflateAllMoney: Ref<boolean>;
  inflationCadence: Ref<inflation.InflationCadence>;
  inflationFactor: Ref<number>;
  isGlossaryActive: Ref<boolean>;
  isShareExportActive: Ref<boolean>;
  language: Ref<LanguageCode>;
  locales: Locale[];
  periodsAsDates: Ref<boolean>;
}

export interface GlobalOptionsGetters {
  /** Legend explaining parenthetical inflation-adjusted values in amortization tables */
  amortizationInflationNote: ComputedRef<string>;
  /** Local ISO calendar date string (YYYY-MM-DD) for the current baseDate */
  baseDateIso: ComputedRef<string>;
  /** Legend explaining inflation-adjusted (CYM) values in comparative analysis tables */
  comparativeInflationNote: ComputedRef<string>;
  /** State-aware label suffix when the Today's Dollars (CYM) lens is active */
  cymSuffix: ComputedRef<string>;
  /** Legend explaining parenthetical unadjusted nominal values in graph hover tooltips */
  graphHoverInflationNote: ComputedRef<string>;
  /** True when baseDate differs from today's local calendar date */
  isCustomBaseDate: ComputedRef<boolean>;
  /** True when inflation adjustment is enabled with a non-zero annual rate */
  isInflationActive: ComputedRef<boolean>;
  /** Inflation options object passed to moneyfunx inflation primitives */
  inflationOptions: ComputedRef<inflation.InflationOptions>;
  /** Annual inflation rate as a decimal float (e.g. 0.03 for 3%) */
  inflationRate: ComputedRef<number>;
  /** Annual inflation rate scaled by moneyfunx RATE_SCALE (10^6, e.g. 30_000n for 3%) */
  inflationRateBigInt: ComputedRef<bigint>;
  /** State-aware label for periods in either period or date format */
  Time: ComputedRef<string>;
}

export interface GlobalOptionsActions {
  autoLoadIfEnabled: (appType: 'debtonate' | 'appreciate', loadFn: () => void) => boolean;
  autoSaveIfEnabled: (saveFn: () => void) => boolean;
  clearState: () => void;
  closeGlossary: () => void;
  closeShareExport: () => void;
  CurrencySymbol: (currency: CurrencyCode, localeCode: LanguageCode) => string;
  deflate: (amount: number, periods: number, basePeriod?: number) => number;
  exportState: () => Record<string, any>;
  hasSavedState: (appType: 'debtonate' | 'appreciate') => boolean;
  importState: (data: Record<string, any>) => void;
  inflate: (amount: number, periods: number, basePeriod?: number) => number;
  loadState: () => void;
  Money: (amount: number | bigint) => string;
  MoneyWithParenthetical: (primary: number | bigint, secondary?: number | bigint) => string;
  openGlossary: () => void;
  openShareExport: () => void;
  Percent: (amount: number | bigint) => string;
  Period: (period: number | Date, asStr?: boolean) => string | number | Date;
  resetAutoLoadTracking: () => void;
  resetBaseDate: () => void;
  saveState: () => void;
  setAutoLoadState: (value: boolean) => void;
  setAutoSaveState: (value: boolean) => void;
  setBaseDate: (newDate: number | string | Date) => boolean;
  setChartTexturesEnabled: (value: boolean) => void;
  setCurrency: (newCurrency: CurrencyCode) => void;
  setInflationCadence: (cadence: inflation.InflationCadence) => void;
  setInflationFactor: (newFactor: number) => void;
  setLanguage: (newLanguage: LanguageCode) => void;
  setTheme: (themeName: string) => void;
  resetTheme: () => void;
  toggleAutoLoadState: () => void;
  toggleAutoSaveState: () => void;
  toggleChartTextures: () => void;
  toggleDeflateAllMoney: (newFactor?: number) => void;
  toggleGlossary: () => void;
  togglePeriodsAsDates: () => void;
  toggleShareExport: () => void;
  toggleTheme: () => void;
}

const getTodayStartMs = (): number => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

const formatLocalIsoDate = (timestamp: number): string => {
  const d = new Date(timestamp);
  const year = String(d.getFullYear()).padStart(4, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseBaseDateInput = (input: number | string | Date): number | null => {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(input.getFullYear(), input.getMonth(), input.getDate()).getTime();
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]);
      const day = Number(isoMatch[3]);
      const candidate = new Date(year, month - 1, day);
      if (
        candidate.getFullYear() === year
        && candidate.getMonth() === month - 1
        && candidate.getDate() === day
      ) {
        return candidate.getTime();
      }
      return null;
    }
    const parsedMs = Date.parse(trimmed);
    if (Number.isNaN(parsedMs)) return null;
    const d = new Date(parsedMs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  return null;
};

// --- Store --- //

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

  const getInitialAutoLoadState = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
      const stored = localStorage.getItem(keys.LS_AUTO_LOAD_STATE);
      return stored !== null ? JSON.parse(stored) === true : false;
    } catch {
      return false;
    }
  };

  const autoLoadState: Ref<boolean> = ref(getInitialAutoLoadState());

  watch(
    () => autoLoadState.value,
    (newValue) => {
      if (typeof window === 'undefined') return;
      try {
        localStorage.setItem(keys.LS_AUTO_LOAD_STATE, JSON.stringify(newValue));
      } catch {
        // ignore
      }
    },
  );

  const getInitialAutoSaveState = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
      const stored = localStorage.getItem(keys.LS_AUTO_SAVE_STATE);
      return stored !== null ? JSON.parse(stored) === true : false;
    } catch {
      return false;
    }
  };

  const autoSaveState: Ref<boolean> = ref(getInitialAutoSaveState());

  watch(
    () => autoSaveState.value,
    (newValue) => {
      if (typeof window === 'undefined') return;
      try {
        localStorage.setItem(keys.LS_AUTO_SAVE_STATE, JSON.stringify(newValue));
      } catch {
        // ignore
      }
    },
  );

  const getInitialChartTexturesEnabled = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
      const stored = localStorage.getItem(keys.LS_CHART_TEXTURES_ENABLED);
      return stored !== null ? JSON.parse(stored) === true : false;
    } catch {
      return false;
    }
  };

  const chartTexturesEnabled: Ref<boolean> = ref(getInitialChartTexturesEnabled());

  watch(
    () => chartTexturesEnabled.value,
    (newValue) => {
      if (typeof window === 'undefined') return;
      try {
        localStorage.setItem(keys.LS_CHART_TEXTURES_ENABLED, JSON.stringify(newValue));
      } catch {
        // ignore
      }
    },
  );


  /** COMPOSABLES */

  const { activeTheme, darkMode, colorPalette, setTheme, resetTheme, toggleTheme } = useTheme();

  /** ACTIONS */

  // state management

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

  /**
   * Imports state from an object (e.g. from local storage, URL hash, or file)
   */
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

  /**
   * Loads state from browser Local Storage
   * See keys.ts for naming structure
   */
  const loadState = (): void => {
    const data: Record<string, any> = {};
    const storedBaseDate = localStorage.getItem(keys.LS_BASE_DATE);
    const storedCurrency = localStorage.getItem(keys.LS_CURRENCY);
    const storedDeflateAllMoney = localStorage.getItem(keys.LS_DEFLATE_ALL_MONEY)
      ?? localStorage.getItem('appreciate.deflateAllMoney');
    const storedInflationCadence = localStorage.getItem(keys.LS_INFLATION_CADENCE);
    const storedInflationFactor = localStorage.getItem(keys.LS_INFLATION_FACTOR)
      ?? localStorage.getItem('appreciate.inflationFactor');
    const storedLanguage = localStorage.getItem(keys.LS_LANGUAGE);
    const storedPeriodsAsDates = localStorage.getItem(keys.LS_PERIODS_AS_DATES);
    const storedAutoLoadState = localStorage.getItem(keys.LS_AUTO_LOAD_STATE);
    const storedAutoSaveState = localStorage.getItem(keys.LS_AUTO_SAVE_STATE);

    if (storedBaseDate) data[keys.LS_BASE_DATE] = JSON.parse(storedBaseDate);
    if (storedCurrency) data[keys.LS_CURRENCY] = JSON.parse(storedCurrency);
    if (storedDeflateAllMoney) data[keys.LS_DEFLATE_ALL_MONEY] = JSON.parse(storedDeflateAllMoney);
    if (storedInflationCadence) data[keys.LS_INFLATION_CADENCE] = JSON.parse(storedInflationCadence);
    if (storedInflationFactor) data[keys.LS_INFLATION_FACTOR] = JSON.parse(storedInflationFactor);
    if (storedLanguage) data[keys.LS_LANGUAGE] = JSON.parse(storedLanguage);
    if (storedPeriodsAsDates) data[keys.LS_PERIODS_AS_DATES] = JSON.parse(storedPeriodsAsDates);
    if (storedAutoLoadState !== null) {
      try {
        autoLoadState.value = JSON.parse(storedAutoLoadState) === true;
      } catch {
        // ignore
      }
    }
    if (storedAutoSaveState !== null) {
      try {
        autoSaveState.value = JSON.parse(storedAutoSaveState) === true;
      } catch {
        // ignore
      }
    }

    importState(data);
  };

  /**
   * Saves state to browser Local Storage
   * see keys.ts for naming structure
   */
  const saveState = (): void => {
    localStorage.setItem(keys.LS_BASE_DATE, JSON.stringify(baseDateIso.value));
    localStorage.setItem(keys.LS_CURRENCY, JSON.stringify(currency.value));
    localStorage.setItem(keys.LS_DEFLATE_ALL_MONEY, JSON.stringify(deflateAllMoney.value));
    localStorage.setItem(keys.LS_INFLATION_CADENCE, JSON.stringify(inflationCadence.value));
    localStorage.setItem(keys.LS_INFLATION_FACTOR, JSON.stringify(inflationFactor.value));
    // localStorage.setItem(keys.LS_THEME, JSON.stringify(darkMode.value));
    localStorage.setItem(keys.LS_LANGUAGE, JSON.stringify(language.value));
    localStorage.setItem(
      keys.LS_PERIODS_AS_DATES,
      JSON.stringify(periodsAsDates.value),
    );
    localStorage.setItem(
      keys.LS_AUTO_LOAD_STATE,
      JSON.stringify(autoLoadState.value),
    );
    localStorage.setItem(
      keys.LS_AUTO_SAVE_STATE,
      JSON.stringify(autoSaveState.value),
    );
  };

  const setAutoLoadState = (value: boolean): void => {
    autoLoadState.value = value;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(keys.LS_AUTO_LOAD_STATE, JSON.stringify(value));
      } catch {
        // ignore
      }
    }
  };

  const toggleAutoLoadState = (): void => {
    setAutoLoadState(!autoLoadState.value);
  };

  const setAutoSaveState = (value: boolean): void => {
    autoSaveState.value = value;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(keys.LS_AUTO_SAVE_STATE, JSON.stringify(value));
      } catch {
        // ignore
      }
    }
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

  const autoSaveIfEnabled = (saveFn: () => void): boolean => {
    if (
      typeof window !== 'undefined'
      && window.location.hash
      && window.location.hash.includes('plan=')
    ) {
      return false;
    }

    if (autoSaveState.value) {
      saveFn();
      return true;
    }
    return false;
  };

  const hasSavedState = (appType: 'debtonate' | 'appreciate'): boolean => {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    try {
      if (appType === 'debtonate') {
        return localStorage.getItem('debtonate.loans') !== null
          || localStorage.getItem('debtonate.budgets') !== null;
      }
      if (appType === 'appreciate') {
        return localStorage.getItem('appreciate.instruments') !== null
          || localStorage.getItem('appreciate.budgets') !== null;
      }
    } catch {
      return false;
    }
    return false;
  };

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

    if (
      typeof window !== 'undefined'
      && window.location.hash
      && window.location.hash.includes('plan=')
    ) {
      return false;
    }

    if (autoLoadState.value && hasSavedState(appType)) {
      loadFn();
      return true;
    }
    return false;
  };

  /**
   * Exports state as an in-memory Object
   * @returns {Object} The current user-modifiable state
   */
  const exportState = (): Record<string, any> => ({
    [keys.LS_BASE_DATE]: baseDateIso.value,
    [keys.LS_CURRENCY]: currency.value,
    [keys.LS_DEFLATE_ALL_MONEY]: deflateAllMoney.value,
    [keys.LS_INFLATION_CADENCE]: inflationCadence.value,
    [keys.LS_INFLATION_FACTOR]: inflationFactor.value,
    // [keys.LS_THEME]: darkMode.value,
    [keys.LS_LANGUAGE]: language.value,
    [keys.LS_PERIODS_AS_DATES]: periodsAsDates.value,
  });

  // Formatting functions

  /**
   * Formats a number as locale-aware currency
   * @param {number | bigint} amount The amount to display
   * @returns {string} The formatted currency of `amount`
   */
  const Money = (amount: number | bigint): string => (
    Intl.NumberFormat(
      language.value,
      {
        style: 'currency',
        currency: currency.value,
      },
    ).format(amount)
  );

  /**
   * Formats a primary monetary value with an optional parenthetical counterpart
   * (e.g. nominal dollars alongside inflation-devalued purchasing power).
   */
  const MoneyWithParenthetical = (
    primary: number | bigint,
    secondary?: number | bigint,
  ): string => {
    const primaryStr = Money(primary);
    if (secondary === undefined) return primaryStr;
    return `${primaryStr} (${Money(secondary)})`;
  };

  /**
   * Formats a number as locale-aware percent
   * @param {number | bigint} amount The amount to display
   * @returns {string} the formatted percent of `amount`
   */
  const Percent = (amount: number | bigint): string => (
    Intl.NumberFormat(
      language.value,
      {
        style: 'unit',
        unit: 'percent',
        maximumFractionDigits: 2,
      },
    ).format(amount)
  );

  /**
   * Converts an integer period number to a date or formats an existing date
   * @param {number | Date} period The period to convert or the date to format
   * @param {boolean} asStr Flag to return as a locale-aware string (default=false)
   * @returns {Date | string | number} The date or period converted from `period`
   */
  const Period = (period: number | Date, asStr: boolean = false): string | number | Date => {
    if (period instanceof Date) {
      return asStr ? period.toLocaleDateString(language.value) : period;
    }

    if (periodsAsDates.value) {
      const anchorDate = new Date(baseDate.value);
      const relativeDate = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth() + period,
        anchorDate.getDate(),
      );
      return asStr ? relativeDate.toLocaleDateString(language.value) : relativeDate;
    }
    return period;
  };

/**
 * Returns the symbol for a provided currency and locale code
 * @param {CurrencyCode} currency browser-standard currency name
 * @param {LanguageCode} localeCode browser-standard language name
 * @returns {string} the formatted currency symbol or '$'
 */
  const CurrencySymbol = (currency: CurrencyCode, localeCode: LanguageCode): string => {
       const formatted = new Intl.NumberFormat(localeCode, {
      style: 'currency',
      currency: currency,
    }).format(1);

    // Capture only the currency symbol
    const match = formatted.match(/[\p{Sc}]+/u);

    return match ? match[0] : '$';
  }

  // setters

  /**
   * Sets the timeline anchor start date (Period 0) normalized to local midnight.
   * Accepts a YYYY-MM-DD string, Date instance, or epoch millisecond timestamp.
   */
  const setBaseDate = (newDate: number | string | Date): boolean => {
    const parsed = parseBaseDateInput(newDate);
    if (parsed === null) return false;
    baseDate.value = parsed;
    return true;
  };

  /**
   * Resets the timeline anchor start date back to today's local calendar date.
   */
  const resetBaseDate = (): void => {
    baseDate.value = getTodayStartMs();
  };

  /**
   * Sets the current currency
   * @param {CurrencyCode} newCurrency browser-standard currency name
   */
  const setCurrency = (newCurrency: CurrencyCode): void => {
    currency.value = newCurrency;
  };

  /**
   * Sets the annual inflation percentage factor (e.g. 3 for 3%)
   */
  const setInflationFactor = (newFactor: number): void => {
    if (!Number.isNaN(newFactor) && newFactor >= 0 && newFactor < constants.MAX_DELTA_FACTOR) {
      inflationFactor.value = newFactor;
    }
  };

  /**
   * Sets the inflation compounding cadence ('periodic' | 'annual')
   */
  const setInflationCadence = (cadence: inflation.InflationCadence): void => {
    if (cadence === 'periodic' || cadence === 'annual') {
      inflationCadence.value = cadence;
    }
  };

  /**
   * Toggles the Today's Dollars (CYM) inflation lens globally across all stages
   */
  const toggleDeflateAllMoney = (newFactor?: number): void => {
    deflateAllMoney.value = !deflateAllMoney.value;
    if (deflateAllMoney.value && newFactor !== undefined) {
      setInflationFactor(newFactor);
    }
  };

  /**
   * Deflates a nominal dollar amount at `periods` back into `basePeriod` (today's) dollars
   * using pure BigInt price-index math from moneyfunx.
   */
  const deflate = (amount: number, periods: number, basePeriod: number = 0): number => {
    if (!Number.isFinite(amount)) return 0;
    const cents = BigInt(Math.round(amount * 100));
    const priceIndex = inflation.computePriceIndex(
      periods,
      inflationRateBigInt.value,
      constants.PERIODS_PER_YEAR,
      { cadence: inflationCadence.value, basePeriod },
    );
    return Number(inflation.deflateAmount(cents, priceIndex)) / 100;
  };

  /**
   * Inflates a base-period (today's) dollar amount forward to `periods` nominal dollars
   * using pure BigInt price-index math from moneyfunx.
   */
  const inflate = (amount: number, periods: number, basePeriod: number = 0): number => {
    if (!Number.isFinite(amount)) return 0;
    const cents = BigInt(Math.round(amount * 100));
    const priceIndex = inflation.computePriceIndex(
      periods,
      inflationRateBigInt.value,
      constants.PERIODS_PER_YEAR,
      { cadence: inflationCadence.value, basePeriod },
    );
    return Number(inflation.inflateAmount(cents, priceIndex)) / 100;
  };

  /**
   * Sets the current language
   * @param {LanguageCode} newLanguage browser-standard language name
   */
  const setLanguage = (newLanguage: LanguageCode): void => {
    language.value = newLanguage;
  };

  /**
   * Toggles displaying periods as dates or integers
   */
  const togglePeriodsAsDates = (): void => {
    periodsAsDates.value = !periodsAsDates.value;
  };

  /**
   * Opens the financial glossary modal
   */
  const openGlossary = (): void => {
    isGlossaryActive.value = true;
  };

  /**
   * Closes the financial glossary modal
   */
  const closeGlossary = (): void => {
    isGlossaryActive.value = false;
  };

  /**
   * Toggles the financial glossary modal
   */
  const toggleGlossary = (): void => {
    isGlossaryActive.value = !isGlossaryActive.value;
  };

  /**
   * Opens the share & export modal
   */
  const openShareExport = (): void => {
    isShareExportActive.value = true;
  };

  /**
   * Closes the share & export modal
   */
  const closeShareExport = (): void => {
    isShareExportActive.value = false;
  };

  /**
   * Toggles the share & export modal
   */
  const toggleShareExport = (): void => {
    isShareExportActive.value = !isShareExportActive.value;
  };

  /** GETTERS */

  /** Local ISO calendar date string (YYYY-MM-DD) for the current baseDate */
  const baseDateIso: ComputedRef<string> = computed(() => formatLocalIsoDate(baseDate.value));

  /** True when baseDate differs from today's local calendar date */
  const isCustomBaseDate: ComputedRef<boolean> = computed(
    () => baseDateIso.value !== formatLocalIsoDate(getTodayStartMs())
  );

  /** Annual inflation rate as a decimal float (e.g. 0.03 for 3%) */
  const inflationRate: ComputedRef<number> = computed(() => {
    const val = Number(inflationFactor.value);
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.min(val, constants.MAX_DELTA_FACTOR) / 100;
  });

  /** Annual inflation rate scaled by moneyfunx RATE_SCALE (10^6, e.g. 30_000n for 3%) */
  const inflationRateBigInt: ComputedRef<bigint> = computed(() => {
    const val = Number(inflationFactor.value);
    const safeFactor = Number.isFinite(val) && val >= 0
      ? Math.min(val, constants.MAX_DELTA_FACTOR)
      : 0;
    return BigInt(Math.round(safeFactor * 10_000));
  });

  /** Options object passed consistently to moneyfunx inflation primitives */
  const inflationOptions: ComputedRef<inflation.InflationOptions> = computed(() => ({
    cadence: inflationCadence.value,
    basePeriod: 0,
  }));

  /** True when inflation adjustment is enabled with a non-zero annual rate */
  const isInflationActive: ComputedRef<boolean> = computed(
    () => deflateAllMoney.value && inflationRateBigInt.value > 0n
  );

  /** Display suffix when viewing values through the Today's Dollars (CYM) lens */
  const cymSuffix: ComputedRef<string> = computed(() => (isInflationActive.value ? ' (CYM)' : ''));

  /** Legend explaining parenthetical unadjusted nominal values in amortization tables */
  const amortizationInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    const rateLabel = Percent(inflationFactor.value);
    return `Values reflect ${rateLabel}/yr inflation (unadjusted nominal in parentheses).`;
  });

  /** Legend explaining inflation-adjusted (CYM) values in comparative analysis tables */
  const comparativeInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    const rateLabel = Percent(inflationFactor.value);
    return `Values reflect ${rateLabel}/yr inflation (today's dollars / CYM).`;
  });

  /** Legend explaining parenthetical unadjusted nominal values in graph hover tooltips */
  const graphHoverInflationNote: ComputedRef<string> = computed(() => {
    if (!isInflationActive.value) return '';
    const rateLabel = Percent(inflationFactor.value);
    return `Values reflect ${rateLabel}/yr inflation (unadjusted nominal in parentheses).`;
  });

  /** state-aware label for periods in either period or date format */
  const Time: ComputedRef<string> = computed(() => periodsAsDates.value ? constants.DATE : constants.PERIOD)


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
