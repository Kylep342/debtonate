import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import LoanCard from '@/apps/debtonate/components/LoanCard.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';
import ColorDot from '@/apps/shared/components/ColorDot.vue';

describe('LoanCard Component (Debtonate)', () => {
  const mockLoan = {
    id: 'loan1',
    name: 'Car Loan',
    principal: 20000,
    currentBalance: 18000,
    annualRate: 0.05,
    termInYears: 5,
    minPayment: 380,
    fees: 0
  };
  const mockBudgetId = 'budget1';

  let pinia: ReturnType<typeof createTestingPinia>;

  beforeEach(() => {
    pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  const getGlobalConfig = () => ({
    plugins: [pinia],
    components: {
      BaseCard,
      BaseMenu,
      BaseButton,
      BaseTable,
      DonutGraph,
      ColorDot
    }
  });

  const mockGraphConfig = {
    header: vi.fn().mockReturnValue('Loan Cost Header'),
    id: 'loanDonut',
    type: 'donut'
  };

  it('renders correctly', async () => {
    const store = useDebtonateCoreStore();
    store.loans = [mockLoan] as any;

    vi.mocked(store.getLoanName).mockReturnValue('Car Loan');
    (store as any).loanCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockLoan.id]: {
        [mockBudgetId]: [
          { label: 'Lifetime Interest', value: 2500, color: 'red' },
          { label: 'Lifetime Principal', value: 18000, color: 'blue' }
        ]
      }
    };

    const wrapper = mount(LoanCard, {
      props: {
        loan: mockLoan as any,
        viewedBudgetId: mockBudgetId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Car Loan');
    expect(wrapper.findComponent(DonutGraph).exists()).toBe(true);
    expect(wrapper.text()).toContain('Total Paid');
    expect(wrapper.text()).toContain('Original Principal');

    const interestRateRow = wrapper.findAll('tbody tr').find((row) => row.text().includes('Interest Rate'));
    expect(interestRateRow).toBeDefined();
    const interestRateValue = interestRateRow!.find('b');
    expect(interestRateValue.classes()).toContain('text-base-content');
    expect(interestRateValue.classes()).not.toContain('text-secondary');
  });

  it('renders Totals card with Aggregate badge, fees, and executes menu actions', async () => {
    const store = useDebtonateCoreStore();
    const totalsLoan = {
      ...mockLoan,
      id: 'totals',
      currentBalance: 20000,
      fees: 250,
    };
    store.loans = [mockLoan] as any;
    vi.mocked(store.getLoanName).mockReturnValue('Totals');
    (store as any).loanCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      totals: {
        [mockBudgetId]: []
      }
    };

    const totalsWrapper = mount(LoanCard, {
      props: {
        loan: totalsLoan as any,
        viewedBudgetId: mockBudgetId
      },
      global: getGlobalConfig()
    });

    expect(totalsWrapper.find('.cardHeaderTitle + .badge').text()).toBe('Aggregate');
    expect(totalsWrapper.text()).toContain('Fees');
    const totalsMetrics = totalsWrapper.findComponent(SummaryCard).props('metrics') as Array<{ label: string; tooltip?: string }>;
    const totalsRateMetric = totalsMetrics.find((m) => m.label === 'Interest Rate');
    expect(totalsRateMetric?.tooltip).toContain('Equivalent fixed APR over the baseline payoff term');

    const totalsMenu = totalsWrapper.findComponent(BaseMenu);
    expect(totalsMenu.props('buttons').length).toBe(2);
    totalsMenu.props('buttons')[0].onClick();
    expect(store.viewLoan).toHaveBeenCalledWith('totals');
    totalsMenu.props('buttons')[1].onClick();
    expect(store.refinanceLoan).toHaveBeenCalledWith('totals');

    // Individual loan menu actions (Details, Refinance, Edit, Delete)
    const itemWrapper = mount(LoanCard, {
      props: {
        loan: mockLoan as any,
        viewedBudgetId: mockBudgetId
      },
      global: getGlobalConfig()
    });
    const itemMenu = itemWrapper.findComponent(BaseMenu);
    expect(itemMenu.props('buttons').length).toBe(4);
    itemMenu.props('buttons')[2].onClick();
    expect(store.editLoan).toHaveBeenCalledWith('loan1');
    itemMenu.props('buttons')[3].onClick();
    expect(store.deleteLoan).toHaveBeenCalledWith('loan1');

    // Empty loans alert guard
    store.loans = [] as any;
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    totalsMenu.props('buttons')[0].onClick();
    totalsMenu.props('buttons')[1].onClick();
    expect(alertSpy).toHaveBeenCalledTimes(2);
    alertSpy.mockRestore();
  });

  it('shows Payment Worth at Payoff (CYM) only when inflation is toggled on', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.loans = [mockLoan] as any;
    vi.spyOn(store, 'getLoanName').mockReturnValue('Car Loan');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 18000,
      lifetimeInterest: 2500,
      amortizationSchedule: new Array(60).fill({}),
    } as any);
    (store as any).loanCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoan.id]: { [mockBudgetId]: [] } };

    const wrapper = mount(LoanCard, {
      props: {
        loan: mockLoan as any,
        viewedBudgetId: mockBudgetId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).not.toContain('Payment Worth at Payoff (CYM)');

    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Payment Worth at Payoff (CYM)');
    const expectedReal = globalOptions.Money(globalOptions.deflate(mockLoan.minPayment, 60));
    expect(wrapper.text()).toContain(`${expectedReal}/month`);

    // Includes extra budget when viewing a non-default budget
    store.budgets = [{ id: 'extra1', relative: 200 }] as any;
    await wrapper.setProps({ viewedBudgetId: 'extra1' });
    await wrapper.vm.$nextTick();
    const expectedWithExtra = globalOptions.Money(globalOptions.deflate(mockLoan.minPayment + 200, 60));
    expect(wrapper.text()).toContain(`${expectedWithExtra}/month`);
  });

  it('orders metric rows to align with BudgetCard with Term at the bottom', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    const totalsLoan = {
      ...mockLoan,
      id: 'totals',
      principal: 20000,
      currentBalance: 20000,
      fees: 0,
    };
    store.loans = [mockLoan] as any;
    vi.spyOn(store, 'getLoanName').mockReturnValue('All Loans');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 20000,
      lifetimeInterest: 5000,
      amortizationSchedule: new Array(240).fill({}),
    } as any);
    (store as any).loanCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { totals: { [mockBudgetId]: [] } };

    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();

    const wrapper = mount(LoanCard, {
      props: {
        loan: totalsLoan as any,
        viewedBudgetId: mockBudgetId,
      },
      global: getGlobalConfig(),
    });

    const metricLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(metricLabels).toEqual([
      'Total Paid (CYM)',
      'Interest Rate',
      'Minimum Payment',
      'Payment Worth at Payoff (CYM)',
      'Term',
    ]);

    // Even when Original Principal and Fees are shown, Term remains at the very bottom
    await wrapper.setProps({
      loan: {
        ...totalsLoan,
        id: 'loan1',
        currentBalance: 18000,
        fees: 250,
      } as any,
    });
    await wrapper.vm.$nextTick();

    const labelsWithExtras = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(labelsWithExtras).toEqual([
      'Total Paid (CYM)',
      'Interest Rate',
      'Minimum Payment',
      'Payment Worth at Payoff (CYM)',
      'Original Principal',
      'Fees',
      'Term',
    ]);
  });

  it('anchors card donut, badge, and metrics at state.timeTravelPeriod when active', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    store.loans = [mockLoan] as any;
    vi.spyOn(store, 'getLoanName').mockReturnValue('Car Loan');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 18000,
      lifetimeInterest: 2000,
      amortizationSchedule: [
        { period: 1, principal: 9000, interest: 1000, principalRemaining: 9000 },
        { period: 2, principal: 9000, interest: 1000, principalRemaining: 0 },
      ],
    } as any);
    (store as any).loanCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoan.id]: { [mockBudgetId]: [] } };

    store.setTimeTravelPeriod(1);

    const wrapper = mount(LoanCard, {
      props: {
        loan: mockLoan as any,
        viewedBudgetId: mockBudgetId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).toContain('50% Paid');
    expect(wrapper.text()).toContain('Remaining');
    expect(wrapper.text()).toContain('$9,000.00');
    expect(wrapper.text()).toContain('1 mo left');

    // Advance past payoff period -> Paid Off state
    store.setTimeTravelPeriod(2);
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Paid Off');
    expect(wrapper.text()).toContain('$0.00');

    // Clear Time-Travel and attach refinancing offers -> shows offer-count badge
    store.setTimeTravelPeriod(null);
    store.refinancingScenarios = {
      [mockLoan.id]: [{ ...mockLoan, id: 'offer-1', name: 'Offer 1' }],
    } as any;
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('1 Offer');
  });
});

