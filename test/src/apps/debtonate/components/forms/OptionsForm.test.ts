import { createTestingPinia } from '@pinia/testing';
import { mount, VueWrapper } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OptionsForm from '@/apps/debtonate/components/forms/OptionsForm.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import { getAppHistoryRef, resetAllStateHistory } from '@/apps/shared/composables/useStateHistory';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('Debtonate OptionsForm Component', () => {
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

  it('defaults to the focused Strategy tab and reveals all sections on the All tab', async () => {
    const wrapper = mount(OptionsForm, { global: globalConfig });

    expect(wrapper.text()).toContain('Debtonate Options');
    const tabButtons = wrapper.findAll('.bg-base-300\\/40 button');
    expect(tabButtons.length).toBe(4);
    expect(tabButtons.map((b) => b.text())).toEqual(['Strategy', 'Display', 'Data', 'All']);
    expect(tabButtons[0].classes()).toContain('btn-primary');

    // Strategy shown by default; Privacy/Data hidden until selected
    expect(wrapper.text()).toContain('Repayment Priority Method');
    expect(wrapper.text()).not.toContain('Privacy & Data Ownership');

    await openTab(wrapper, 'All');
    const bodyText = wrapper.text();
    expect(bodyText).toContain('Privacy & Data Ownership');
    expect(bodyText).toContain('Strategy & Priority');
    expect(bodyText).toContain('Display & Regional');
    expect(bodyText).toContain('Data & Storage');
    expect(bodyText.indexOf('Privacy & Data Ownership')).toBeLessThan(bodyText.indexOf('Strategy & Priority'));
  });

  it('shows Privacy & Data Ownership on the Data tab while hiding Strategy controls', async () => {
    const wrapper = mount(OptionsForm, { global: globalConfig });

    const dataTab = await openTab(wrapper, 'Data');
    expect(dataTab.classes()).toContain('btn-primary');
    expect(wrapper.text()).toContain('Privacy & Data Ownership');
    expect(wrapper.text()).toContain('All data and calculation activity remain strictly within your browser');
    expect(wrapper.text()).toContain('Saving, exporting, sharing, or deleting your data is at your discretion');
    expect(wrapper.text()).not.toContain('Repayment Priority Method');
  });

  it('renders glossary section in Data tab and opens glossary on View click', async () => {
    const wrapper = mount(OptionsForm, { global: globalConfig });
    const globalOptions = useGlobalOptionsStore();
    await openTab(wrapper, 'Data');

    expect(wrapper.text()).toContain('Financial Glossary & Guide');
    expect(wrapper.text()).toContain('Browse definitions, calculation formulas, and strategies for all debt and repayment metrics.');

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
    const history = getAppHistoryRef('debtonate');
    history.value = [];

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    const undoBtn = wrapper.find('#optionsForm-undo');
    expect(undoBtn.exists()).toBe(true);
    expect(undoBtn.attributes('disabled')).toBeDefined();

    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: '1 loan ($10,000)', data: { 'debtonate.loans': [] } },
      { id: '2', timestamp: Date.now() - 60000, hash: 'hash2', summary: '2 loans ($20,000)', data: { 'debtonate.loans': [] } },
    ];
    await wrapper.vm.$nextTick();

    expect(undoBtn.attributes('disabled')).toBeUndefined();
    await undoBtn.trigger('click');
    expect(history.value[0].summary).toBe('2 loans ($20,000)');
  });

  it('renders snapshot history list and allows restoring a previous snapshot', async () => {
    const history = getAppHistoryRef('debtonate');
    const validLoan = {
      id: 'l1',
      principal: 1000,
      annualRate: 5,
      termInYears: 1,
      name: 'Test Loan',
      currentBalance: 1000,
      fees: 0,
      extraPayment: 0,
    };

    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: 'Current: 0 loans', data: { 'debtonate.loans': [] } },
      { id: '2', timestamp: Date.now() - 30000, hash: 'hash2', summary: 'Previous: 1 loan', data: { 'debtonate.loans': [validLoan] } },
    ];

    const wrapper = mount(OptionsForm, { global: globalConfig });
    await openTab(wrapper, 'Data');

    expect(wrapper.text()).toContain('State Memory (Last 2 of 10)');
    expect(wrapper.text()).toContain('Current: 0 loans');
    expect(wrapper.text()).toContain('Previous: 1 loan');

    expect(wrapper.find('#optionsForm-restore-0').attributes('disabled')).toBeDefined();
    const restore1 = wrapper.find('#optionsForm-restore-1');
    expect(restore1.attributes('disabled')).toBeUndefined();

    await restore1.trigger('click');
    expect(history.value[0].summary).toBe('Previous: 1 loan');
  });

  it('clears state history when Clear history is clicked', async () => {
    const history = getAppHistoryRef('debtonate');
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

  it('saves state with loan summary, copies JSON, toggles sort strategy, and updates rounding controls', async () => {
    vi.useFakeTimers();
    const { useDebtonateCoreStore } = await import('@/apps/debtonate/stores/core');
    const store = useDebtonateCoreStore();
    store.loans = [
      { id: 'l1', name: 'Auto', principal: 15000, currentBalance: 15000, annualRate: 0.05, termInYears: 5, periodsPerYear: 12, minPayment: 283, fees: 0 } as any,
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
    const history = getAppHistoryRef('debtonate');
    expect(history.value[0].summary).toContain('1 loan');

    const copyBtn = wrapper.findAllComponents(BaseButton).find((b) => b.text() === 'Copy');
    await copyBtn!.trigger('click');
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    await copyBtn!.trigger('click');
    await Promise.resolve();
    vi.advanceTimersByTime(2100);
    await wrapper.vm.$nextTick();

    const buttons = wrapper.findAll('button');
    const avalancheBtn = buttons.find((b) => b.text().includes('Avalanche'));
    const snowballBtn = buttons.find((b) => b.text().includes('Snowball'));
    await avalancheBtn!.trigger('click');
    expect(store.toggleAvalancheSort).toHaveBeenCalled();
    await snowballBtn!.trigger('click');
    expect(store.toggleSnowballSort).toHaveBeenCalled();

    const scaleInput = wrapper.find('input[type="number"]');
    await scaleInput.setValue(50);
    expect(store.roundingScale).toBe(50);

    vi.useRealTimers();
  });

  it('triggers Print / PDF from the Data section and exits options modal', async () => {
    const { useDebtonateCoreStore } = await import('@/apps/debtonate/stores/core');
    const store = useDebtonateCoreStore();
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
