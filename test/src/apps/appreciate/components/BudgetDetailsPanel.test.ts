import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { nextTick } from 'vue';
import { setActivePinia } from 'pinia';

import BudgetDetailsPanel from '@/apps/appreciate/components/BudgetDetailsPanel.vue';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseTabs from '@/apps/shared/components/ui/BaseTabs.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DataTable from '@/apps/shared/components/DataTable.vue';
import TabularAnalysis from '@/apps/shared/components/TabularAnalysis.vue';
import constants from '@/apps/appreciate/constants/constants';

describe('BudgetDetailsPanel Component (Appreciate)', () => {
  const mockInstrument = {
    id: 'inst-1',
    name: 'Pension Plan',
    currentBalance: 50000,
    annualRate: 0.07,
    periodsPerYear: 12,
    annualLimit: 20000,
  };

  const mockBudget = {
    id: 'b1',
    relative: 200,
    absolute: 600,
  };

  beforeEach(() => {
    const pinia = createTestingPinia({
      createSpy: vi.fn,
      stubActions: false,
      initialState: {
        appreciateCore: {
          currentBudgetId: 'b1',
          budgetDetailsPanelActive: true,
          instruments: [mockInstrument],
          budgets: [mockBudget],
          viewPhase: constants.PHASE_CAREER,
        },
      },
    });
    setActivePinia(pinia);
  });

  const globalConfig = {
    components: {
      BaseModal,
      BaseCard,
      BaseButton,
      BaseMenu,
      BaseTabs,
      BaseTable,
      DataTable,
      TabularAnalysis,
    },
  };

  it('renders correctly and switches between Amortization Schedule and Comparative Analysis tabs', async () => {
    const store = useAppreciateCoreStore();
    vi.mocked(store.getBudget).mockReturnValue(mockBudget as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getInstrument).mockReturnValue(mockInstrument as any);
    vi.mocked(store.getInstrumentName).mockImplementation((id: string) => {
      if (id === 'inst-1') return 'Pension Plan';
      if (id === 'totals') return 'All Instruments';
      return id;
    });
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeGrowth: 150000n,
      lifetimeContribution: 100000n,
      amortizationSchedule: [],
    } as any);
    vi.mocked(store.getInstrumentComparativeAnalysis).mockReturnValue({
      'Final Balance': { b1: '$300,000' },
      'Interest Growth': { b1: '$180,000' },
    });

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });

    await nextTick();

    // Verify title and stats
    expect(wrapper.text()).toContain('Career Budget 1');
    expect(wrapper.text()).toContain('$600.00/mo');
    expect(wrapper.text()).toContain('Planning Phase');
    expect(wrapper.text()).toContain('Career Accumulation');

    // Instrument dropdown exists
    const menu = wrapper.findComponent(BaseMenu);
    expect(menu.exists()).toBe(true);
    expect(menu.props('text')).toBe('All Instruments');

    // Paired navigation tabs
    const tabs = wrapper.findAll('.tabs-box button');
    expect(tabs.length).toBe(2);
    expect(tabs[0].text()).toBe('Amortization Schedule');
    expect(tabs[1].text()).toBe('Comparative Analysis');

    // Default tab is Amortization Schedule
    expect(tabs[0].classes()).toContain('tab-active');
    expect(wrapper.findComponent(DataTable).exists()).toBe(true);
    expect(wrapper.findComponent(TabularAnalysis).exists()).toBe(false);
    const amortizationSubtitle = wrapper.findComponent(DataTable).props('subtitle');
    expect(amortizationSubtitle).toContain('$50,000.00');
    expect(amortizationSubtitle).toContain('$600.00/month');
    expect(amortizationSubtitle).toContain('Contributions)');

    // Switch to Comparative Analysis
    await tabs[1].trigger('click');
    await nextTick();

    expect(tabs[1].classes()).toContain('tab-active');
    expect(wrapper.findComponent(TabularAnalysis).exists()).toBe(true);
    expect(wrapper.findComponent(DataTable).exists()).toBe(false);
    expect(wrapper.findComponent(TabularAnalysis).props('subtitle')).toBe(amortizationSubtitle);

    // Crosstab content compares budgets for the selected instrument
    expect(wrapper.text()).toContain('All Instruments - Budget Comparison');
    expect(wrapper.text()).toContain('Career Budget 1');
    expect(wrapper.text()).toContain('$300,000');

    // Selecting a new baseline updates currentBudget and store.currentBudgetId
    const tabular = wrapper.findComponent(TabularAnalysis);
    const mockBudget2 = { id: 'b2', relative: 300, absolute: 700 };
    vi.mocked(store.getBudget).mockReturnValue(mockBudget2 as any);
    tabular.vm.$emit('selectBaseline', 'b2');
    await nextTick();
    expect(store.currentBudgetId).toBe('b2');

    // Switch back to Amortization Schedule and select instrument from dropdown
    await tabs[0].trigger('click');
    await nextTick();
    expect(wrapper.findComponent(DataTable).exists()).toBe(true);
    const menuButtons = wrapper.findComponent(BaseMenu).props('buttons');
    const instBtn = menuButtons.find((b: any) => b.text === 'Pension Plan');
    instBtn?.onClick();
    await nextTick();
    expect(wrapper.findComponent(BaseMenu).props('text')).toBe('Pension Plan');
  });

  it('renders Retirement phase with target diffs, CYM dual schedule, and handles inactive state', async () => {
    const store = useAppreciateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.viewPhase = constants.PHASE_RETIREMENT;
    store.desiredNetIncome = 4000;
    store.withdrawalBudgets = [
      { id: 'wAbove', relative: 4500 },
      { id: 'wBelow', relative: 3500 },
      { id: 'wMatch', relative: 4000 },
    ] as any;
    store.currentBudgetId = 'wAbove';

    const wAbove = { id: 'wAbove', relative: 4500, absolute: 4500 };
    const wBelow = { id: 'wBelow', relative: 3500, absolute: 3500 };
    const wMatch = { id: 'wMatch', relative: 4000, absolute: 4000 };

    vi.mocked(store.getWithdrawalBudget).mockImplementation((id: string) => {
      if (id === 'wAbove') return wAbove as any;
      if (id === 'wBelow') return wBelow as any;
      if (id === 'wMatch') return wMatch as any;
      return undefined;
    });
    vi.mocked(store.getWithdrawalBudgetName).mockImplementation((id: string) => `Withdrawal ${id}`);
    vi.mocked(store.getInstrument).mockReturnValue(mockInstrument as any);
    vi.mocked(store.getInstrumentName).mockReturnValue('All Instruments');
    const sampleSchedule = {
      lifetimeGrowth: 10000n,
      lifetimeWithdrawal: 50000n,
      amortizationSchedule: [{ period: 1, growth: 100, withdrawal: 500, netAmount: 425, currentBalance: 90000 }],
    } as any;
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue(sampleSchedule);
    vi.mocked(store.getNominalWithdrawalSchedule).mockReturnValue(sampleSchedule);
    vi.mocked(store.getInstrumentComparativeAnalysis).mockReturnValue({
      'Final Balance': { wAbove: '$100,000' },
    });

    globalOptions.setInflationFactor(3);
    globalOptions.deflateAllMoney = true;

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });
    await nextTick();

    expect(wrapper.text()).toContain('Withdrawal Details - Withdrawal wAbove');
    expect(wrapper.text()).toContain('Retirement Drawdown');
    expect(wrapper.text()).toContain('+$500.00/mo vs target');

    // Switch baseline via TabularAnalysis to below target & matching target
    await wrapper.findAll('.tabs-box button')[1].trigger('click');
    await nextTick();
    wrapper.findComponent(TabularAnalysis).vm.$emit('selectBaseline', 'wBelow');
    await nextTick();
    expect(wrapper.text()).toContain('-$500.00/mo vs target');

    wrapper.findComponent(TabularAnalysis).vm.$emit('selectBaseline', 'wMatch');
    await nextTick();
    expect(wrapper.text()).toContain('(matches target)');

    // Inactive / no currentBudget fallback
    store.budgetDetailsPanelActive = false;
    store.currentBudgetId = null;
    const emptyWrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });
    await nextTick();
    expect(emptyWrapper.text()).toContain(constants.BUDGET_DETAILS);
  });
});
