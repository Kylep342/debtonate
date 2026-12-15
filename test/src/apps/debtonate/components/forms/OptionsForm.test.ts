import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import OptionsForm from '@/apps/debtonate/components/forms/OptionsForm.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { getAppHistoryRef, resetAllStateHistory } from '@/apps/shared/composables/useStateHistory';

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

  it('renders all sections by default when on the All tab', () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    expect(wrapper.text()).toContain('Debtonate Options');
    const tabButtons = wrapper.findAll('.bg-base-300\\/40 button');
    expect(tabButtons.length).toBe(4);
    expect(tabButtons[0].text()).toBe('All');
    expect(tabButtons[0].classes()).toContain('btn-primary');

    // All sections are visible, with Privacy & Data Ownership at the top
    const bodyText = wrapper.text();
    expect(bodyText).toContain('Privacy & Data Ownership');
    expect(bodyText).toContain('Strategy & Priority');
    expect(bodyText).toContain('Display & Regional');
    expect(bodyText).toContain('Data & Storage');
    expect(bodyText.indexOf('Privacy & Data Ownership')).toBeLessThan(bodyText.indexOf('Strategy & Priority'));
  });

  it('hides Privacy & Data Ownership on the Strategy tab and shows it on the Data tab', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const tabButtons = wrapper.findAll('.bg-base-300\\/40 button');
    const strategyTab = tabButtons.find(b => b.text() === 'Strategy');
    expect(strategyTab).toBeDefined();
    await strategyTab!.trigger('click');
    expect(wrapper.text()).not.toContain('Privacy & Data Ownership');

    // Click on 'Data' tab button
    const dataTab = tabButtons.find(b => b.text() === 'Data');
    expect(dataTab).toBeDefined();
    await dataTab!.trigger('click');

    expect(dataTab!.classes()).toContain('btn-primary');
    // Verify privacy disclaimer is rendered and strategy is hidden
    expect(wrapper.text()).toContain('Privacy & Data Ownership');
    expect(wrapper.text()).toContain('All data and calculation activity remain strictly within your browser');
    expect(wrapper.text()).toContain('Saving, exporting, sharing, or deleting your data is at your discretion');
    expect(wrapper.text()).not.toContain('Repayment Priority Method');
  });

  it('renders glossary section in Data tab and opens glossary on View click', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const globalOptions = useGlobalOptionsStore();

    expect(wrapper.text()).toContain('Financial Glossary & Guide');
    expect(wrapper.text()).toContain('Browse definitions, calculation formulas, and strategies for all debt and repayment metrics.');

    const buttons = wrapper.findAllComponents(BaseButton);
    const viewButton = buttons.find((btn) => btn.text() === 'View');
    expect(viewButton).toBeDefined();

    await viewButton!.trigger('click');
    expect(globalOptions.openGlossary).toHaveBeenCalled();
  });

  it('renders auto-load toggle next to state controls and calls toggleAutoLoadState', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const globalOptions = useGlobalOptionsStore();

    expect(wrapper.text()).toContain('Browser Local Storage & State');
    expect(wrapper.text()).toContain('Auto-load state');

    const toggle = wrapper.find('#optionsForm-auto-load');
    expect(toggle.exists()).toBe(true);

    await toggle.trigger('change');
    expect(globalOptions.toggleAutoLoadState).toHaveBeenCalled();
  });

  it('renders auto-save toggle next to state controls and calls toggleAutoSaveState', async () => {
    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const globalOptions = useGlobalOptionsStore();

    expect(wrapper.text()).toContain('Auto-save state');

    const toggle = wrapper.find('#optionsForm-auto-save');
    expect(toggle.exists()).toBe(true);

    await toggle.trigger('change');
    expect(globalOptions.toggleAutoSaveState).toHaveBeenCalled();
  });

  it('renders disabled Undo button when history is empty, and enables it when multiple snapshots exist', async () => {
    const history = getAppHistoryRef('debtonate');
    history.value = [];

    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const undoBtn = wrapper.find('#optionsForm-undo');
    expect(undoBtn.exists()).toBe(true);
    expect(undoBtn.attributes('disabled')).toBeDefined();

    history.value = [
      { id: '1', timestamp: Date.now(), hash: 'hash1', summary: '1 loan ($10,000)', data: { 'debtonate.loans': [] } },
      { id: '2', timestamp: Date.now() - 60000, hash: 'hash2', summary: '2 loans ($20,000)', data: { 'debtonate.loans': [] } },
    ];
    await wrapper.vm.$nextTick();

    expect(undoBtn.attributes('disabled')).toBeUndefined();

    // Trigger undo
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

    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    expect(wrapper.text()).toContain('State Memory (Last 2 of 10)');
    expect(wrapper.text()).toContain('Current: 0 loans');
    expect(wrapper.text()).toContain('Previous: 1 loan');

    const restore0 = wrapper.find('#optionsForm-restore-0');
    expect(restore0.attributes('disabled')).toBeDefined();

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

    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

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

    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    // Save button pushes a snapshot with formatted loan summary
    const saveBtn = wrapper.findAllComponents(BaseButton).find((b) => b.text() === 'Save');
    expect(saveBtn).toBeDefined();
    await saveBtn!.trigger('click');
    expect(store.saveState).toHaveBeenCalled();
    const history = getAppHistoryRef('debtonate');
    expect(history.value.length).toBeGreaterThan(0);
    expect(history.value[0].summary).toContain('1 loan');

    // Copy JSON button writes to clipboard and resets after 2s
    const copyBtn = wrapper.findAllComponents(BaseButton).find((b) => b.text() === 'Copy');
    expect(copyBtn).toBeDefined();
    await copyBtn!.trigger('click');
    await Promise.resolve();
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    await copyBtn!.trigger('click');
    await Promise.resolve();
    vi.advanceTimersByTime(2100);
    await wrapper.vm.$nextTick();

    // Strategy sort buttons (Avalanche & Snowball)
    const buttons = wrapper.findAll('button');
    const avalancheBtn = buttons.find((b) => b.text().includes('Avalanche'));
    const snowballBtn = buttons.find((b) => b.text().includes('Snowball'));
    expect(avalancheBtn).toBeDefined();
    expect(snowballBtn).toBeDefined();
    await avalancheBtn!.trigger('click');
    expect(store.toggleAvalancheSort).toHaveBeenCalled();
    await snowballBtn!.trigger('click');
    expect(store.toggleSnowballSort).toHaveBeenCalled();

    // Rounding scale input & toggle
    const scaleInput = wrapper.find('input[type="number"]');
    expect(scaleInput.exists()).toBe(true);
    await scaleInput.setValue(50);
    expect(store.roundingScale).toBe(50);

    const roundingCheckbox = wrapper.findAll('input[type="checkbox"]').find((cb) => !cb.attributes('id')?.startsWith('optionsForm-auto'));
    if (roundingCheckbox) {
      await roundingCheckbox.trigger('click');
      expect(store.toggleRounding).toHaveBeenCalled();
    }

    vi.useRealTimers();
  });

  it('triggers Print / PDF from the Data section and exits options modal', async () => {
    const { useDebtonateCoreStore } = await import('@/apps/debtonate/stores/core');
    const store = useDebtonateCoreStore();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const wrapper = mount(OptionsForm, {
      global: globalConfig,
    });

    const dataTab = wrapper.findAll('button').find((b) => b.text() === 'Data');
    await dataTab?.trigger('click');

    const printBtn = wrapper.find('#btn-options-print');
    expect(printBtn.exists()).toBe(true);
    expect(printBtn.text()).toBe('Print / PDF');

    await printBtn.trigger('click');
    expect(store.exitOptionsForm).toHaveBeenCalledTimes(1);
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });
});
