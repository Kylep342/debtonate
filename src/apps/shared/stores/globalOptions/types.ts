import { inflation } from 'moneyfunx';
import { ComputedRef, Ref } from 'vue';

import constants from '@/apps/shared/constants/constants';
import { Locale } from '@/apps/shared/types/app';

export type CurrencyCode = (typeof constants.LOCALES)[number]['currency'];
export type LanguageCode = (typeof constants.LOCALES)[number]['code'];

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
