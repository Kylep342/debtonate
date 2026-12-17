import { createTestingPinia } from '@pinia/testing';
import { mount, VueWrapper } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OptionsForm from '@/apps/appreciate/components/forms/OptionsForm.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import { getAppHistoryRef, resetAllStateHistory } from '@/apps/shared/composables/useStateHistory';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('Appreciate OptionsForm Component', () => {
  beforeEach(() => {
    resetAllStateHistory();
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);
  });

  const globalConfig = {
    components: {
      BaseModal,
      BaseButton,
      BaseCard,
      BaseMenu,
    },
    stubs: {
      GlobalOptionsFormlet: true,
    },
  };

  const openTab = async (wrapper: VueWrapper, label: string) => {
    const tab = wrapper.findAll('.bg-base-300\\/40 button').find((b) => b.text() === label);
    expect(tab).toBeDefined();
    await tab!.trigger('click');
    return tab!;
  };

  it('defaults to the focused Growth tab and reveals all sections on the All tab', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    expect(wrapper.text()).toContain('Appreciate Options');
    const tabButtons = wrapper.findAll('.bg-base-300\\/40 button');
    expect(tabButtons.length).toBe(5);
    expect(tabButtons.map((b) => b.text())).toEqual(['Growth', 'Retirement', 'Display', 'Data', 'All']);
    expect(tabButtons[0].classes()).toContain('btn-primary');

    // Growth controls shown by default; Privacy/Data hidden until selected
    expect(wrapper.text()).toContain('Accrue Before Contribution');
    expect(wrapper.text()).not.toContain('Privacy & Data Ownership');

    // Switching to All shows every section with Privacy & Data Ownership at the top
    await openTab(wrapper, 'All');
    const bodyText = wrapper.text();
    expect(bodyText).toContain('Privacy & Data Ownership');
    expect(bodyText).toContain('Growth & Inflation');
    expect(bodyText).toContain('Retirement Horizon');
    expect(bodyText).toContain('Display & Regional');
    expect(bodyText).toContain('Data & Storage');
    expect(bodyText.indexOf('Privacy & Data Ownership')).toBeLessThan(bodyText.indexOf('Growth & Inflation'));
  });

  it('shows Privacy & Data Ownership on the Data tab while hiding Growth controls', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const dataTab = await openTab(wrapper, 'Data');
    expect(dataTab.classes()).toContain('btn-primary');
    expect(wrapper.text()).toContain('Privacy & Data Ownership');
    expect(wrapper.text()).toContain('All data and calculation activity remain strictly within your browser');
    expect(wrapper.text()).toContain('Saving, exporting, sharing, or deleting your data is at your discretion');
    expect(wrapper.text()).not.toContain('Accrue Before Contribution');
  });

  it('renders glossary section in Data tab and opens glossary on View click', async () => {
    const wrapper = mount(OptionsForm, { global: globalConfig });
    const globalOptions = useGlobalOptionsStore();
    await openTab(wrapper, 'Data');

    expect(wrapper.text()).toContain('Financial Glossary & Guide');
    expect(wrapper.text()).toContain('Browse definitions, calculation formulas, and strategies for all investment and retirement metrics.');

    const viewButton = wrapper.findAllComponents(BaseButton).find((btn) => btn.text() === 'View');
    expect(viewButton).toBeDefined();
    await viewButton!.trigger('click');
    expect(globalOptions.openGlossary).toHaveBeenCalled();
  });

  it('renders auto-load and auto-save toggles in Data tab and calls globalOptions toggles', async () => {
    const wrapper = mount(OptionsForm, { global: globalConfig });
    const globalOptions = useGlobalOptionsStore();
    await openTab(wrapper, 'Data');

    expect(wrapper.text()).toContain('Browser Local Storage & State');
    const autoLoad = wrapper.find('#optionsForm-auto-load');
    const autoSave = wrapper.find('#optionsForm-auto-save');
    expect(autoLoad.exists()).toBe(true);
    expect(autoSave.exists()).toBe(true);

    await autoLoad.trigger('change');
    expect(globalOptions.toggleAutoLoadState).toHaveBeenCalled();

    await autoSave.trigger('change');
    expect(globalOptions.toggleAutoSaveState).toHaveBeenCalled();
  });

  it('renders disabled Undo button when history is empty, and enables it when multiple snapshots exist', async () => {
    const history = getAppHistoryRef('appreciate');
    history.value = [];

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    const undoBtn = wrapper.find('#optionsForm-undo');
    expect(undoBtn.exists()).toBe(true);
    expect(undoBtn.attributes('disabled')).toBeDefined();

    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: '1 instrument ($10,000)', data: { 'appreciate.instruments': [] } },
      { id: '2', timestamp: Date.now() - 60000, hash: 'hash2', summary: '2 instruments ($20,000)', data: { 'appreciate.instruments': [] } },
    ];
    await wrapper.vm.$nextTick();

    expect(undoBtn.attributes('disabled')).toBeUndefined();
    await undoBtn.trigger('click');
    expect(history.value[0].summary).toBe('2 instruments ($20,000)');
  });

  it('renders snapshot history list and allows restoring a previous snapshot', async () => {
    const history = getAppHistoryRef('appreciate');
    const validInstrument = {
      id: 'i1',
      currentBalance: 1000,
      annualRate: 7,
      name: 'Test Equity',
      annualLimit: 0,
    };

    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: 'Current: 0 instruments', data: { 'appreciate.instruments': [] } },
      { id: '2', timestamp: Date.now() - 30000, hash: 'hash2', summary: 'Previous: 1 instrument', data: { 'appreciate.instruments': [validInstrument] } },
    ];

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    expect(wrapper.text()).toContain('State Memory (Last 2 of 10)');
    expect(wrapper.text()).toContain('Current: 0 instruments');
    expect(wrapper.text()).toContain('Previous: 1 instrument');

    expect(wrapper.find('#optionsForm-restore-0').attributes('disabled')).toBeDefined();
    const restore1 = wrapper.find('#optionsForm-restore-1');
    expect(restore1.attributes('disabled')).toBeUndefined();

    await restore1.trigger('click');
    expect(history.value[0].summary).toBe('Previous: 1 instrument');
  });

  it('clears state history when Clear history is clicked', async () => {
    const history = getAppHistoryRef('appreciate');
    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: 'Snapshot', data: {} },
    ];

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    const clearHistoryBtn = wrapper.find('#optionsForm-clear-history');
    expect(clearHistoryBtn.exists()).toBe(true);

    await clearHistoryBtn.trigger('click');
    expect(history.value).toEqual([]);
    expect(wrapper.find('#optionsForm-history').exists()).toBe(false);
  });

  it('toggles inflation-indexed career contributions, contribution limits, and retirement spending on Growth tab', async () => {
    const { useAppreciateCoreStore } = await import('@/apps/appreciate/stores/core');
    const store = useAppreciateCoreStore();
    const wrapper = mount(OptionsForm, { global: globalConfig });

    const contribToggle = wrapper.find('#optionsForm-inflate-contributions');
    const limitToggle = wrapper.find('#optionsForm-index-limits');
    const withdrawalToggle = wrapper.find('#optionsForm-inflate-withdrawals');

    expect(store.inflateContributions).toBe(false);
    await contribToggle.trigger('click');
    expect(store.inflateContributions).toBe(true);

    expect(store.indexLimitsToInflation).toBe(false);
    await limitToggle.trigger('click');
    expect(store.indexLimitsToInflation).toBe(true);

    expect(store.inflateWithdrawals).toBe(false);
    await withdrawalToggle.trigger('click');
    expect(store.inflateWithdrawals).toBe(true);
  });

  it('saves state with snapshot summary, copies JSON to clipboard, and updates horizon inputs', async () => {
    vi.useFakeTimers();
    const { useAppreciateCoreStore } = await import('@/apps/appreciate/stores/core');
    const store = useAppreciateCoreStore();
    store.instruments = [
      { id: 'i1', name: 'IRA', currentBalance: 25000, annualRate: 0.08, periodsPerYear: 12, annualLimit: 7000 } as any,
    ];
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      writable: true,
      configurable: true,
    });

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'All');

    const saveBtn = wrapper.findAllComponents(BaseButton).find((b) => b.text() === 'Save');
    await saveBtn!.trigger('click');
    expect(store.saveState).toHaveBeenCalled();
    const history = getAppHistoryRef('appreciate');
    expect(history.value[0].summary).toContain('1 instrument');

    const copyBtn = wrapper.findAllComponents(BaseButton).find((b) => b.text() === 'Copy');
    await copyBtn!.trigger('click');
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    await copyBtn!.trigger('click');
    await Promise.resolve();
    vi.advanceTimersByTime(2100);
    await wrapper.vm.$nextTick();

    const numberInputs = wrapper.findAll('input[type="number"]');
    expect(numberInputs.length).toBeGreaterThanOrEqual(4);
    await numberInputs[0].setValue(25);
    await numberInputs[1].setValue(30);
    await numberInputs[2].setValue(5500);
    await numberInputs[3].setValue(18);
    expect(store.yearsToContribute).toBe(25);
    expect(store.yearsToSpend).toBe(30);
    expect(store.desiredNetIncome).toBe(5500);
    expect(store.retirementTaxRate).toBe(18);

    vi.useRealTimers();
  });

  it('triggers Print / PDF from the Data section and exits options modal', async () => {
    const { useAppreciateCoreStore } = await import('@/apps/appreciate/stores/core');
    const store = useAppreciateCoreStore();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    const printBtn = wrapper.find('#btn-options-print');
    expect(printBtn.exists()).toBe(true);
    expect(printBtn.text()).toBe('Print / PDF');

    await printBtn.trigger('click');
    expect(store.exitOptionsForm).toHaveBeenCalledTimes(1);
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });
});
