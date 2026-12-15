import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('Global Options Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe('with global options', () => {
    it('styles currency', async () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setCurrency('USD');
      globalOptions.setLanguage('en-US');

      expect(globalOptions.currency).toBe('USD');
      expect(globalOptions.language).toBe('en-US');
      expect(globalOptions.CurrencySymbol(globalOptions.currency, globalOptions.language)).toBe('$');
      expect(globalOptions.Money(100)).toBe('$100.00');

      globalOptions.setLanguage('de-DE');
      globalOptions.setCurrency('EUR');

      expect(globalOptions.language).toBe('de-DE');
      expect(globalOptions.currency).toBe('EUR');
      expect(globalOptions.CurrencySymbol(globalOptions.currency, globalOptions.language)).toBe('€');
    });

    it('styles percentages', async () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setLanguage('en-US');

      expect(globalOptions.language).toBe('en-US');
      expect(globalOptions.Percent(40.23)).toBe('40.23%')

      globalOptions.setLanguage('es-MX');

      expect(globalOptions.Percent(40.23)).toBe('40.23%')
    });

    it('styles dates', async () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      const baseDate = new Date(globalOptions.baseDate)
      globalOptions.setLanguage('en-US');

      expect(globalOptions.periodsAsDates).toBe(false);
      expect(globalOptions.Time).toBe(constants.PERIOD);
      expect(globalOptions.Period(1, true)).toBe(1);
      expect(globalOptions.Period(1)).toBe(1);

      globalOptions.togglePeriodsAsDates();

      expect(globalOptions.periodsAsDates).toBe(true);
      expect(globalOptions.Time).toBe(constants.DATE);
      expect(globalOptions.Period(1, true)).toBe(new Date(
        baseDate.getFullYear(),
        baseDate.getMonth() + 1,
        baseDate.getDate(),
      ).toLocaleDateString());
      expect(globalOptions.Period(1)).toStrictEqual(new Date(
        baseDate.getFullYear(),
        baseDate.getMonth() + 1,
        baseDate.getDate(),
      ));
    });

    it('configures and resets custom baseDate cleanly without timezone drift', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setLanguage('en-US');
      globalOptions.togglePeriodsAsDates();

      expect(globalOptions.isCustomBaseDate).toBe(false);

      // Local YYYY-MM-DD parsing
      expect(globalOptions.setBaseDate('2028-03-10')).toBe(true);
      expect(globalOptions.baseDateIso).toBe('2028-03-10');
      expect(globalOptions.isCustomBaseDate).toBe(true);
      expect(globalOptions.Period(2)).toStrictEqual(new Date(2028, 4, 10));

      // Date instance and timestamp inputs
      expect(globalOptions.setBaseDate(new Date(2030, 0, 15, 14, 30))).toBe(true);
      expect(globalOptions.baseDateIso).toBe('2030-01-15');
      expect(globalOptions.setBaseDate(new Date(2031, 6, 4).getTime())).toBe(true);
      expect(globalOptions.baseDateIso).toBe('2031-07-04');
      expect(globalOptions.setBaseDate('2032-08-20T12:00:00Z')).toBe(true);
      expect(globalOptions.baseDateIso).toBe('2032-08-20');

      // Rejects invalid inputs without mutating state
      expect(globalOptions.setBaseDate('2026-02-31')).toBe(false);
      expect(globalOptions.setBaseDate('not-a-date')).toBe(false);
      expect(globalOptions.setBaseDate(Number.NaN)).toBe(false);
      expect(globalOptions.setBaseDate(new Date('invalid'))).toBe(false);
      expect(globalOptions.baseDateIso).toBe('2032-08-20');

      // Import & reset
      globalOptions.importState({ baseDate: '2029-11-05' });
      expect(globalOptions.baseDateIso).toBe('2029-11-05');

      globalOptions.resetBaseDate();
      expect(globalOptions.isCustomBaseDate).toBe(false);
    });
  });

  it('handles internal globalOptions', async () => {
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
    const initialState = globalOptions.exportState();

    expect(Object.keys(initialState)).toStrictEqual([
      keys.LS_BASE_DATE,
      keys.LS_CURRENCY,
      keys.LS_DEFLATE_ALL_MONEY,
      keys.LS_INFLATION_CADENCE,
      keys.LS_INFLATION_FACTOR,
      keys.LS_LANGUAGE,
      keys.LS_PERIODS_AS_DATES,
    ]);

    globalOptions.setBaseDate('2028-06-15');
    globalOptions.togglePeriodsAsDates();
    globalOptions.setCurrency('JPY');
    globalOptions.setLanguage('en-GB');
    globalOptions.setInflationFactor(4.25);
    globalOptions.setInflationCadence('annual');
    globalOptions.toggleDeflateAllMoney();
    const changedState = globalOptions.exportState();

    globalOptions.saveState();
    globalOptions.clearState();

    expect(globalOptions.baseDateIso).toBe(initialState[keys.LS_BASE_DATE]);
    expect(globalOptions.currency).toBe(initialState[keys.LS_CURRENCY]);
    expect(globalOptions.deflateAllMoney).toBe(initialState[keys.LS_DEFLATE_ALL_MONEY]);
    expect(globalOptions.inflationCadence).toBe(initialState[keys.LS_INFLATION_CADENCE]);
    expect(globalOptions.inflationFactor).toBe(initialState[keys.LS_INFLATION_FACTOR]);
    expect(globalOptions.language).toBe(initialState[keys.LS_LANGUAGE]);
    expect(globalOptions.periodsAsDates).toBe(initialState[keys.LS_PERIODS_AS_DATES]);

    globalOptions.loadState();

    expect(globalOptions.baseDateIso).toBe(changedState[keys.LS_BASE_DATE]);
    expect(globalOptions.currency).toBe(changedState[keys.LS_CURRENCY]);
    expect(globalOptions.deflateAllMoney).toBe(changedState[keys.LS_DEFLATE_ALL_MONEY]);
    expect(globalOptions.inflationCadence).toBe(changedState[keys.LS_INFLATION_CADENCE]);
    expect(globalOptions.inflationFactor).toBe(changedState[keys.LS_INFLATION_FACTOR]);
    expect(globalOptions.language).toBe(changedState[keys.LS_LANGUAGE]);
    expect(globalOptions.periodsAsDates).toBe(changedState[keys.LS_PERIODS_AS_DATES]);
  });

  it('uses default currency and language when navigator.language is unrecognized', () => {
    // Mock the 'language' property on the global navigator object
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('');

    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    expect(globalOptions.language).toBe('en-US');
    expect(globalOptions.currency).toBe('USD');

    globalOptions.setLanguage('de-DE');
    globalOptions.setCurrency('EUR');

    expect(globalOptions.language).toBe('de-DE');
    expect(globalOptions.currency).toBe('EUR');

    globalOptions.clearState();

    expect(globalOptions.language).toBe('en-US');
    expect(globalOptions.currency).toBe('USD');
  });

  it('uses a default currency symbol when the symbol cannot be determined', () => {
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    globalOptions.setCurrency('WTF');

    expect(globalOptions.CurrencySymbol('WTF', globalOptions.language)).toBe('$');
  });

  it('manages glossary modal state', () => {
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    expect(globalOptions.isGlossaryActive).toBe(false);
    globalOptions.openGlossary();
    expect(globalOptions.isGlossaryActive).toBe(true);
    globalOptions.closeGlossary();
    expect(globalOptions.isGlossaryActive).toBe(false);
    globalOptions.toggleGlossary();
    expect(globalOptions.isGlossaryActive).toBe(true);
    globalOptions.clearState();
    expect(globalOptions.isGlossaryActive).toBe(false);
  });

  it('manages share & export modal state and importState', () => {
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    expect(globalOptions.isShareExportActive).toBe(false);
    globalOptions.openShareExport();
    expect(globalOptions.isShareExportActive).toBe(true);
    globalOptions.closeShareExport();
    expect(globalOptions.isShareExportActive).toBe(false);
    globalOptions.toggleShareExport();
    expect(globalOptions.isShareExportActive).toBe(true);
    globalOptions.clearState();
    expect(globalOptions.isShareExportActive).toBe(false);

    globalOptions.importState({
      [keys.LS_CURRENCY]: 'EUR',
      [keys.LS_LANGUAGE]: 'de-DE',
      [keys.LS_PERIODS_AS_DATES]: true,
    });
    expect(globalOptions.currency).toBe('EUR');
    expect(globalOptions.language).toBe('de-DE');
    expect(globalOptions.periodsAsDates).toBe(true);
  });

  describe('auto-load state persistence and triggers', () => {
    beforeEach(() => {
      localStorage.clear();
      window.location.hash = '';
    });

    it('defaults autoLoadState to false and toggles correctly', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.resetAutoLoadTracking();
      globalOptions.setAutoLoadState(false);

      expect(globalOptions.autoLoadState).toBe(false);

      globalOptions.toggleAutoLoadState();
      expect(globalOptions.autoLoadState).toBe(true);
      expect(localStorage.getItem(keys.LS_AUTO_LOAD_STATE)).toBe('true');

      globalOptions.toggleAutoLoadState();
      expect(globalOptions.autoLoadState).toBe(false);
      expect(localStorage.getItem(keys.LS_AUTO_LOAD_STATE)).toBe('false');

      globalOptions.setAutoLoadState(true);
      expect(globalOptions.autoLoadState).toBe(true);
      expect(localStorage.getItem(keys.LS_AUTO_LOAD_STATE)).toBe('true');
    });

    it('detects whether saved state exists for debtonate and appreciate', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

      expect(globalOptions.hasSavedState('debtonate')).toBe(false);
      expect(globalOptions.hasSavedState('appreciate')).toBe(false);

      localStorage.setItem('debtonate.loans', JSON.stringify([{ id: 'loan-1' }]));
      expect(globalOptions.hasSavedState('debtonate')).toBe(true);
      expect(globalOptions.hasSavedState('appreciate')).toBe(false);

      localStorage.removeItem('debtonate.loans');
      localStorage.setItem('appreciate.instruments', JSON.stringify([{ id: 'inst-1' }]));
      expect(globalOptions.hasSavedState('debtonate')).toBe(false);
      expect(globalOptions.hasSavedState('appreciate')).toBe(true);
    });

    it('autoLoadIfEnabled respects autoLoadState toggle and saved state existence', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.resetAutoLoadTracking();
      globalOptions.setAutoLoadState(false);

      const loadSpy = vi.fn();

      // Disabled toggle: should not load even if state exists
      localStorage.setItem('debtonate.loans', JSON.stringify([{ id: 'loan-1' }]));
      let loaded = globalOptions.autoLoadIfEnabled('debtonate', loadSpy);
      expect(loaded).toBe(false);
      expect(loadSpy).not.toHaveBeenCalled();

      // Reset tracking and enable toggle
      globalOptions.resetAutoLoadTracking();
      globalOptions.setAutoLoadState(true);

      loaded = globalOptions.autoLoadIfEnabled('debtonate', loadSpy);
      expect(loaded).toBe(true);
      expect(loadSpy).toHaveBeenCalledTimes(1);

      // Subsequent call in the same session does not re-trigger
      loaded = globalOptions.autoLoadIfEnabled('debtonate', loadSpy);
      expect(loaded).toBe(false);
      expect(loadSpy).toHaveBeenCalledTimes(1);
    });

    it('autoLoadIfEnabled does not auto-load if plan hash is in the URL', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.resetAutoLoadTracking();
      globalOptions.setAutoLoadState(true);
      localStorage.setItem('debtonate.loans', JSON.stringify([{ id: 'loan-1' }]));

      window.location.hash = '#plan=test123';
      const loadSpy = vi.fn();

      const loaded = globalOptions.autoLoadIfEnabled('debtonate', loadSpy);
      expect(loaded).toBe(false);
      expect(loadSpy).not.toHaveBeenCalled();

      window.location.hash = '';
    });
  });

  describe('auto-save state persistence and triggers', () => {
    beforeEach(() => {
      localStorage.clear();
      window.location.hash = '';
    });

    it('defaults autoSaveState to false and toggles correctly', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setAutoSaveState(false);

      expect(globalOptions.autoSaveState).toBe(false);

      globalOptions.toggleAutoSaveState();
      expect(globalOptions.autoSaveState).toBe(true);
      expect(localStorage.getItem(keys.LS_AUTO_SAVE_STATE)).toBe('true');

      globalOptions.toggleAutoSaveState();
      expect(globalOptions.autoSaveState).toBe(false);
      expect(localStorage.getItem(keys.LS_AUTO_SAVE_STATE)).toBe('false');

      globalOptions.setAutoSaveState(true);
      expect(globalOptions.autoSaveState).toBe(true);
      expect(localStorage.getItem(keys.LS_AUTO_SAVE_STATE)).toBe('true');
    });

    it('autoSaveIfEnabled executes callback only when autoSaveState is true', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setAutoSaveState(false);

      const saveSpy = vi.fn();
      let result = globalOptions.autoSaveIfEnabled(saveSpy);
      expect(result).toBe(false);
      expect(saveSpy).not.toHaveBeenCalled();

      globalOptions.setAutoSaveState(true);
      result = globalOptions.autoSaveIfEnabled(saveSpy);
      expect(result).toBe(true);
      expect(saveSpy).toHaveBeenCalledTimes(1);
    });

    it('autoSaveIfEnabled does not save when URL contains plan hash', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setAutoSaveState(true);
      window.location.hash = '#plan=xyz789';

      const saveSpy = vi.fn();
      const result = globalOptions.autoSaveIfEnabled(saveSpy);
      expect(result).toBe(false);
      expect(saveSpy).not.toHaveBeenCalled();

      window.location.hash = '';
    });

    it('persists and hydrates autoSaveState through saveState, loadState, and importState', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setAutoSaveState(true);
      globalOptions.saveState();

      expect(localStorage.getItem(keys.LS_AUTO_SAVE_STATE)).toBe('true');

      localStorage.setItem(keys.LS_AUTO_SAVE_STATE, 'false');
      globalOptions.loadState();
      expect(globalOptions.autoSaveState).toBe(false);

      localStorage.setItem(keys.LS_AUTO_SAVE_STATE, 'true');
      globalOptions.loadState();
      expect(globalOptions.autoSaveState).toBe(true);

      globalOptions.importState({ [keys.LS_AUTO_SAVE_STATE]: false });
      expect(globalOptions.autoSaveState).toBe(false);

      globalOptions.importState({ [keys.LS_AUTO_SAVE_STATE]: true });
      expect(globalOptions.autoSaveState).toBe(true);
    });
  });

  describe('unified moneyfunx inflation lens', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('computes pure BigInt deflate and inflate consistently across periodic and annual cadences', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      expect(globalOptions.inflationFactor).toBe(constants.DEFAULT_INFLATION_FACTOR);
      expect(globalOptions.inflationRate).toBeCloseTo(0.03, 6);
      expect(globalOptions.inflationRateBigInt).toBe(30_000n);
      expect(globalOptions.deflateAllMoney).toBe(false);
      expect(globalOptions.cymSuffix).toBe('');

      // Base period identity
      expect(globalOptions.deflate(1000, 0)).toBe(1000);
      expect(globalOptions.inflate(1000, 0)).toBe(1000);

      // Periodic compounding over 10 years at 3%
      const deflatedPeriodic = globalOptions.deflate(1000, 120);
      const inflatedPeriodic = globalOptions.inflate(1000, 120);
      expect(deflatedPeriodic).toBeLessThan(1000);
      expect(deflatedPeriodic).toBeGreaterThan(730);
      expect(inflatedPeriodic).toBeGreaterThan(1340);
      expect(globalOptions.deflate(inflatedPeriodic, 120)).toBeCloseTo(1000, 1);

      // Annual cadence steps once per year boundary
      globalOptions.setInflationCadence('annual');
      expect(globalOptions.inflationOptions.cadence).toBe('annual');
      expect(globalOptions.deflate(1000, 6)).toBe(1000);
      expect(globalOptions.deflate(1000, 13)).toBeLessThan(1000);

      // Toggle CYM lens and override factor
      expect(globalOptions.graphHoverInflationNote).toBe('');
      globalOptions.toggleDeflateAllMoney(4.5);
      expect(globalOptions.deflateAllMoney).toBe(true);
      expect(globalOptions.inflationFactor).toBe(4.5);
      expect(globalOptions.inflationRateBigInt).toBe(45_000n);
      expect(globalOptions.cymSuffix).toBe(' (CYM)');
      expect(globalOptions.graphHoverInflationNote).toContain('4.5%/yr');
      expect(globalOptions.graphHoverInflationNote).toContain('unadjusted nominal in parentheses');
      expect(globalOptions.comparativeInflationNote).toContain('4.5%/yr');
      expect(globalOptions.comparativeInflationNote).toContain('CYM');

      // Zero inflation disables isInflationActive, cymSuffix, and hover/table notes
      globalOptions.setInflationFactor(0);
      expect(globalOptions.isInflationActive).toBe(false);
      expect(globalOptions.cymSuffix).toBe('');
      expect(globalOptions.graphHoverInflationNote).toBe('');
      expect(globalOptions.amortizationInflationNote).toBe('');
      expect(globalOptions.comparativeInflationNote).toBe('');
      expect(globalOptions.inflationRateBigInt).toBe(0n);
      expect(globalOptions.deflate(1000, 120)).toBe(1000);
      expect(globalOptions.inflate(1000, 120)).toBe(1000);

      // Rejects invalid bounds
      globalOptions.setInflationFactor(-1);
      expect(globalOptions.inflationFactor).toBe(0);
      globalOptions.setInflationFactor(constants.MAX_DELTA_FACTOR + 5);
      expect(globalOptions.inflationFactor).toBe(0);
    });

    it('hydrates legacy appreciate inflation keys via importState and loadState', () => {
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.importState({
        'appreciate.deflateAllMoney': true,
        'appreciate.inflationFactor': 3.75,
      });
      expect(globalOptions.deflateAllMoney).toBe(true);
      expect(globalOptions.inflationFactor).toBe(3.75);

      globalOptions.clearState();
      expect(globalOptions.deflateAllMoney).toBe(false);
      expect(globalOptions.inflationFactor).toBe(constants.DEFAULT_INFLATION_FACTOR);

      localStorage.setItem('appreciate.deflateAllMoney', 'true');
      localStorage.setItem('appreciate.inflationFactor', '2.25');
      globalOptions.loadState();
      expect(globalOptions.deflateAllMoney).toBe(true);
      expect(globalOptions.inflationFactor).toBe(2.25);
    });
  });
});
