import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { nextTick } from 'vue';
import { setActivePinia } from 'pinia';

import BudgetDetailsPanel from '@/apps/debtonate/components/BudgetDetailsPanel.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseTabs from '@/apps/shared/components/ui/BaseTabs.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DataTable from '@/apps/shared/components/DataTable.vue';
import TabularAnalysis from '@/apps/shared/components/TabularAnalysis.vue';

describe('BudgetDetailsPanel Component (Debtonate)', () => {
  const mockLoan = {
    id: 'loan-1',
    name: 'Auto Loan',
    principal: 20000,
    currentBalance: 20000,
    annualRate: 0.06,
    periodsPerYear: 12,
    termInYears: 5,
    minPayment: 386.66,
    fees: 0,
  };

  const mockBudget = {
    id: 'b1',
    relative: 100,
    absolute: 500,
  };

  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
    const pinia = createTestingPinia({
      createSpy: vi.fn,
      stubActions: false,
      initialState: {
        debtonateCore: {
          currentBudgetId: 'b1',
          budgetDetailsPanelActive: true,
          loans: [mockLoan],
          budgets: [mockBudget],
        },
      },
    });
    setActivePinia(pinia);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
    const store = useDebtonateCoreStore();
    vi.mocked(store.getBudget).mockReturnValue(mockBudget as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Budget 1');
    vi.mocked(store.getLoan).mockReturnValue(mockLoan as any);
    vi.mocked(store.getLoanName).mockImplementation((id: string) => {
      if (id === 'loan-1') return 'Auto Loan';
      if (id === 'totals') return 'All Loans';
      return id;
    });
    vi.mocked(store.getPaymentSchedule).mockReturnValue({
      lifetimeInterest: 2000n,
      lifetimePrincipal: 20000n,
      amortizationSchedule: [],
    } as any);
    vi.mocked(store.getLoanComparativeAnalysis).mockReturnValue({
      'Total Interest': { b1: '$2,000' },
      'Periods to Payoff': { b1: '48' },
    });

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });

    await nextTick();

    // Verify title and stats
    expect(wrapper.text()).toContain('Budget Details - Budget 1');
    expect(wrapper.text()).toContain('$500.00/mo');

    // Vehicle dropdown exists
    const menu = wrapper.findComponent(BaseMenu);
    expect(menu.exists()).toBe(true);
    expect(menu.props('text')).toBe('All Loans');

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
    expect(amortizationSubtitle).toContain('$20,000.00');
    expect(amortizationSubtitle).toContain('$500.00/month');
    expect(amortizationSubtitle).toContain('Payments)');

    // Switch to Comparative Analysis
    await tabs[1].trigger('click');
    await nextTick();

    expect(tabs[1].classes()).toContain('tab-active');
    expect(wrapper.findComponent(TabularAnalysis).exists()).toBe(true);
    expect(wrapper.findComponent(DataTable).exists()).toBe(false);
    expect(wrapper.findComponent(TabularAnalysis).props('subtitle')).toBe(amortizationSubtitle);

    // Crosstab content compares budgets for the selected vehicle
    expect(wrapper.text()).toContain('All Loans - Budget Comparison');
    expect(wrapper.text()).toContain('Budget 1');
    expect(wrapper.text()).toContain('$2,000');

    // Selecting a new baseline updates currentBudget and store.currentBudgetId
    const tabular = wrapper.findComponent(TabularAnalysis);
    const mockBudget2 = { id: 'b2', relative: 200, absolute: 600 };
    vi.mocked(store.getBudget).mockReturnValue(mockBudget2 as any);
    tabular.vm.$emit('selectBaseline', 'b2');
    await nextTick();
    expect(store.currentBudgetId).toBe('b2');
  });

  it('includes refinancing scenarios in vehicle selector during Repatriate phase and resets when leaving Repatriate', async () => {
    const mockScenario = {
      id: 'scen-1',
      name: 'Refi Scenario 1',
      principal: 20000,
      currentBalance: 20000,
      annualRate: 0.04,
      periodsPerYear: 12,
      termInYears: 4,
      minPayment: 451.58,
      fees: 100,
    };

    const store = useDebtonateCoreStore();
    store.viewPhase = 'Repatriate';
    store.refinancingScenarios = {
      'loan-1': [mockScenario as any],
    };

    vi.mocked(store.getBudget).mockReturnValue(mockBudget as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Budget 1');
    vi.mocked(store.getLoan).mockImplementation((id: string) => {
      if (id === 'loan-1') return mockLoan as any;
      return undefined;
    });
    vi.mocked(store.getLoanName).mockImplementation((id: string) => {
      if (id === 'loan-1') return 'Auto Loan';
      if (id === 'scen-1') return 'Refi Scenario 1';
      if (id === 'totals') return 'All Loans';
      return id;
    });
    vi.mocked(store.getPaymentSchedule).mockReturnValue({
      lifetimeInterest: 1600n,
      lifetimePrincipal: 20000n,
      amortizationSchedule: [],
    } as any);
    vi.mocked(store.getLoanComparativeAnalysis).mockReturnValue({
      'Total Interest': { b1: '$1,600' },
      'Periods to Payoff': { b1: '40' },
    });

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });

    await nextTick();

    const menu = wrapper.findComponent(BaseMenu);
    const buttons = menu.props('buttons');
    expect(buttons.map((b: any) => b.text)).toContain('Refi Scenario 1');

    // Select the refinancing scenario
    const scenBtn = buttons.find((b: any) => b.text === 'Refi Scenario 1');
    expect(scenBtn).toBeDefined();
    scenBtn!.onClick();
    await nextTick();

    expect(menu.props('text')).toBe('Refi Scenario 1');

    // Switch to Comparative Analysis tab
    const tabs = wrapper.findAll('.tabs-box button');
    await tabs[1].trigger('click');
    await nextTick();
    expect(wrapper.text()).toContain('Refi Scenario 1 - Budget Comparison');

    // Leaving Repatriate phase resets viewed vehicle to All Loans
    store.viewPhase = 'Debtonate';
    await nextTick();
    expect(menu.props('text')).toBe('All Loans');
  });

  it('shows post-inflation payment worth in stat ribbon only when inflation is toggled on', async () => {
    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(store.getBudget).mockReturnValue(mockBudget as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Budget 1');
    vi.mocked(store.getLoan).mockReturnValue(mockLoan as any);
    vi.mocked(store.getLoanName).mockReturnValue('All Loans');
    vi.mocked(store.getPaymentSchedule).mockReturnValue({
      lifetimeInterest: 2000n,
      lifetimePrincipal: 20000n,
      amortizationSchedule: new Array(60).fill({
        period: 1,
        interest: 100,
        principal: 400,
        principalRemaining: 19600,
      }),
    } as any);

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });
    await nextTick();

    expect(wrapper.text()).not.toContain('at payoff (CYM)');

    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();
    await nextTick();

    const expected = globalOptions.Money(globalOptions.deflate(mockBudget.absolute, 60));
    expect(wrapper.text()).toContain(`Worth ${expected}/mo at payoff (CYM)`);
  });

  it('adapts Amortization Schedule and Comparative Analysis cleanly for short devtools and mobile landscape viewports', async () => {
    const store = useDebtonateCoreStore();
    vi.mocked(store.getBudget).mockReturnValue(mockBudget as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Budget 1');
    vi.mocked(store.getLoan).mockReturnValue(mockLoan as any);
    vi.mocked(store.getLoanName).mockReturnValue('All Loans');
    vi.mocked(store.getPaymentSchedule).mockReturnValue({
      lifetimeInterest: 2000n,
      lifetimePrincipal: 20000n,
      amortizationSchedule: [
        { period: 1, interest: 100, principal: 400, principalRemaining: 19600 },
      ],
    } as any);
    vi.mocked(store.getLoanComparativeAnalysis).mockReturnValue({
      'Total Interest': { b1: '$2,000' },
      'Periods to Payoff': { b1: '48' },
    });

    // Simulate mobile landscape / docked browser devtools short viewport (844x390)
    vi.stubGlobal('innerWidth', 844);
    vi.stubGlobal('innerHeight', 390);

    const wrapper = mount(BudgetDetailsPanel, {
      props: { id: 'budgetDetailsPanel' },
      global: globalConfig,
    });
    await nextTick();

    // Compact mode moves stat ribbon and tabs into the scrollable card-body
    expect(wrapper.find('.modal-box').classes()).toContain('modal-details-compact');
    expect(wrapper.find('.card-body .modal-scrollable-subheader .tabs-box').exists()).toBe(true);
    expect(wrapper.find('.modal-body-content').classes()).toContain('shrink-0');

    // Amortization Schedule DataTable renders semantic details-card & details-table-scroll hooks
    expect(wrapper.find('.details-card').exists()).toBe(true);
    expect(wrapper.find('.details-table-scroll').exists()).toBe(true);

    // Switch to Comparative Analysis tab inside compact mode
    const tabs = wrapper.findAll('.tabs-box button');
    await tabs[1].trigger('click');
    await nextTick();

    expect(wrapper.findComponent(TabularAnalysis).exists()).toBe(true);
    expect(wrapper.find('.details-card').exists()).toBe(true);
    expect(wrapper.find('.details-table-scroll').exists()).toBe(true);
    expect(wrapper.text()).toContain('All Loans - Budget Comparison');
  });
});
