import { ref, watch, Ref } from 'vue';

import keys from '@/apps/shared/constants/keys';

export const readBooleanStorage = (storageKey: string): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const stored = localStorage.getItem(storageKey);
    return stored !== null ? JSON.parse(stored) === true : false;
  } catch {
    return false;
  }
};

export const writeBooleanStorage = (storageKey: string, value: boolean): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
};

export const createPersistedBooleanRef = (storageKey: string): Ref<boolean> => {
  const flag = ref<boolean>(readBooleanStorage(storageKey));
  watch(
    () => flag.value,
    (newValue) => writeBooleanStorage(storageKey, newValue),
  );
  return flag;
};

export const isPlanHashActive = (): boolean => (
  typeof window !== 'undefined'
  && Boolean(window.location.hash)
  && window.location.hash.includes('plan=')
);

export const hasAppSavedState = (appType: 'debtonate' | 'appreciate'): boolean => {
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

export const readStoredGlobalOptions = (): {
  data: Record<string, any>;
  autoLoadState?: boolean;
  autoSaveState?: boolean;
} => {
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

  let autoLoadState: boolean | undefined;
  if (storedAutoLoadState !== null) {
    try {
      autoLoadState = JSON.parse(storedAutoLoadState) === true;
    } catch {
      // ignore
    }
  }

  let autoSaveState: boolean | undefined;
  if (storedAutoSaveState !== null) {
    try {
      autoSaveState = JSON.parse(storedAutoSaveState) === true;
    } catch {
      // ignore
    }
  }

  return { data, autoLoadState, autoSaveState };
};

export const writeStoredGlobalOptions = (payload: {
  baseDateIso: string;
  currency: string;
  deflateAllMoney: boolean;
  inflationCadence: string;
  inflationFactor: number;
  language: string;
  periodsAsDates: boolean;
  autoLoadState: boolean;
  autoSaveState: boolean;
}): void => {
  localStorage.setItem(keys.LS_BASE_DATE, JSON.stringify(payload.baseDateIso));
  localStorage.setItem(keys.LS_CURRENCY, JSON.stringify(payload.currency));
  localStorage.setItem(keys.LS_DEFLATE_ALL_MONEY, JSON.stringify(payload.deflateAllMoney));
  localStorage.setItem(keys.LS_INFLATION_CADENCE, JSON.stringify(payload.inflationCadence));
  localStorage.setItem(keys.LS_INFLATION_FACTOR, JSON.stringify(payload.inflationFactor));
  localStorage.setItem(keys.LS_LANGUAGE, JSON.stringify(payload.language));
  localStorage.setItem(keys.LS_PERIODS_AS_DATES, JSON.stringify(payload.periodsAsDates));
  localStorage.setItem(keys.LS_AUTO_LOAD_STATE, JSON.stringify(payload.autoLoadState));
  localStorage.setItem(keys.LS_AUTO_SAVE_STATE, JSON.stringify(payload.autoSaveState));
};
