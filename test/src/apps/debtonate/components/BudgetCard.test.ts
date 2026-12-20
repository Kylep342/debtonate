import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import BudgetCard from '@/apps/debtonate/components/BudgetCard.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import constants from '@/apps/shared/constants/constants';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';
import ColorDot from '@/apps/shared/components/ColorDot.vue';

describe('BudgetCard Component (Debtonate)', () => {
  const mockBudget = { id: 'b1', relative: 1000, absolute: 4000 };
  const mockLoanId = 'loan1';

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
    header: vi.fn().mockReturnValue('Cost Header'),
    id: 'test',
    type: 'donut'
  };

  it('renders correctly', async () => {
    const store = useDebtonateCoreStore();
    store.loans = [{ id: 'loan1' }] as any;

    // Mock getters/state
    vi.mocked(store.getBudgetName).mockReturnValue('Debt Budget 1');
    vi.mocked(store.getPaymentSchedule).mockReturnValue({
      lifetimePrincipal: 5000,
      lifetimeInterest: 2000,
      amortizationSchedule: new Array(60).fill({})
    } as any);
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockLoanId]: {
        [mockBudget.id]: [
          { label: 'Interest', value: 1000, color: 'red' },
          { label: 'Principal', value: 2000, color: 'blue' }
        ]
      }
    };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Debt Budget 1');
    expect(wrapper.text()).toContain('Amount');
    expect(wrapper.text()).toContain('Over Minimum');
    expect(wrapper.text()).toContain('Payments');
    expect(wrapper.text()).toContain('Total Paid');
  });

  it('renders payoff delta badge and savings when schedule is ahead of baseline', async () => {
    const store = useDebtonateCoreStore();
    store.loans = [{ id: 'loan1' }] as any;

    vi.mocked(store.getBudgetName).mockReturnValue('Accelerated Budget');
    vi.mocked(store.getPaymentSchedule).mockImplementation((loanId: string, budgetId: string) => {
      if (budgetId === 'default') {
        return {
          lifetimePrincipal: 5000,
          lifetimeInterest: 2000,
          amortizationSchedule: new Array(60).fill({})
        } as any;
      }
      return {
        lifetimePrincipal: 5000,
        lifetimeInterest: 1200,
        amortizationSchedule: new Array(44).fill({})
      } as any;
    });

    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockLoanId]: {
        [mockBudget.id]: []
      }
    };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId
      },
      global: getGlobalConfig()
    });

    // 60 - 44 = 16 months = 1y 4m sooner
    expect(wrapper.text()).toContain('1y 4m sooner');
    expect(wrapper.text()).toContain('Interest Saved');
    expect(wrapper.text()).toContain('Time Saved');

    // Trigger Edit and Delete menu buttons on non-default budget
    const menu = wrapper.findComponent(BaseMenu);
    expect(menu.props('buttons').length).toBe(3);
    menu.props('buttons')[0].onClick();
    expect(store.viewBudget).toHaveBeenCalledWith('b1');
    menu.props('buttons')[1].onClick();
    expect(store.editBudget).toHaveBeenCalledWith('b1');
    menu.props('buttons')[2].onClick();
    expect(store.deleteBudget).toHaveBeenCalledWith('b1');
  });

  it('handles baseline default budget, exact-year and month-only deltas, and empty loans alert', async () => {
    const store = useDebtonateCoreStore();
    store.loans = [] as any;

    vi.mocked(store.getBudgetName).mockReturnValue('Minimum');
    vi.mocked(store.getPaymentSchedule).mockImplementation((loanId: string, budgetId: string) => {
      if (budgetId === 'default') {
        return {
          lifetimePrincipal: 5000,
          lifetimeInterest: 2000,
          amortizationSchedule: new Array(24).fill({})
        } as any;
      }
      return {
        lifetimePrincipal: 5000,
        lifetimeInterest: 1500,
        amortizationSchedule: new Array(12).fill({})
      } as any;
    });
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {};

    const defaultWrapper = mount(BudgetCard, {
      props: {
        budget: { id: 'default', relative: 0, absolute: 500 } as any,
        viewedLoanId: mockLoanId
      },
      global: getGlobalConfig()
    });

    expect(defaultWrapper.find('.cardHeaderTitle + .badge').text()).toBe('Baseline');
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    defaultWrapper.findComponent(BaseMenu).props('buttons')[0].onClick();
    expect(alertSpy).toHaveBeenCalled();
    alertSpy.mockRestore();

    // Exact 1y sooner (24 - 12 = 12 months)
    const yearWrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId
      },
      global: getGlobalConfig()
    });
    expect(yearWrapper.text()).toContain('1y sooner');
  });

  it('shows Payment Worth at Payoff (CYM) only when inflation is toggled on', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.loans = [{ id: 'loan1' }] as any;
    vi.spyOn(store, 'getBudgetName').mockReturnValue('Debt Budget 1');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 5000,
      lifetimeInterest: 2000,
      amortizationSchedule: new Array(120).fill({}),
    } as any);
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoanId]: { [mockBudget.id]: [] } };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).not.toContain('Payment Worth at Payoff (CYM)');

    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Payment Worth at Payoff (CYM)');
    const expectedReal = globalOptions.Money(globalOptions.deflate(mockBudget.absolute, 120));
    expect(wrapper.text()).toContain(`${expectedReal}/month`);
  });

  it('renders Effective Interest Rate in nominal and CYM modes when available', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.loans = [{ id: 'loan1' }] as any;
    vi.spyOn(store, 'getBudgetName').mockReturnValue('Debt Budget 1');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 10000,
      lifetimeInterest: 1600,
      amortizationSchedule: new Array(60).fill({}),
    } as any);
    vi.spyOn(store, 'getEffectiveInterestRate').mockReturnValue(0.0625);
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoanId]: { [mockBudget.id]: [] } };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).toContain('Effective Interest Rate');
    expect(wrapper.text()).toContain('6.25%');

    const metricLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(metricLabels[0]).toContain('Total Paid');
    expect(metricLabels[1]).toBe('Effective Interest Rate');

    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Effective Interest Rate (CYM)');
  });

  it('orders baseline metric rows to align with LoanCard and adapts payment worth label on mobile', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.loans = [{ id: 'loan1' }] as any;
    vi.spyOn(store, 'getBudgetName').mockReturnValue('Minimum Budget');
    vi.spyOn(store, 'getPaymentSchedule').mockReturnValue({
      lifetimePrincipal: 20000,
      lifetimeInterest: 5000,
      amortizationSchedule: new Array(240).fill({}),
    } as any);
    vi.spyOn(store, 'getEffectiveInterestRate').mockReturnValue(0.0243);
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoanId]: { default: [] } };

    globalOptions.periodsAsDates = true;
    globalOptions.setInflationFactor(3);
    globalOptions.toggleDeflateAllMoney();

    const wrapper = mount(BudgetCard, {
      props: {
        budget: { id: 'default', relative: 0, absolute: 5041.56 } as any,
        viewedLoanId: mockLoanId,
      },
      global: getGlobalConfig(),
    });

    const desktopLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(desktopLabels).toEqual([
      'Total Paid (CYM)',
      'Effective Interest Rate (CYM)',
      'Amount',
      'Payment Worth at Payoff (CYM)',
      'Debt Free',
    ]);

    const originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 375 });
    window.dispatchEvent(new Event('resize'));
    await wrapper.vm.$nextTick();

    const mobileLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(mobileLabels[3]).toBe('Final Pmt (CYM)');

    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: originalInnerWidth });
    window.dispatchEvent(new Event('resize'));
    wrapper.unmount();
  });

  it('anchors budget card metrics and ahead-of-minimum delta at state.timeTravelPeriod', async () => {
    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation(
      (v: any) => `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    );
    store.loans = [{ id: mockLoanId, currentBalance: 10000 }] as any;
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockLoanId]: { [mockBudget.id]: [] } };
    vi.mocked(store.getBudgetName).mockReturnValue('Accelerated');
    vi.mocked(store.getLoan).mockReturnValue({ id: mockLoanId, currentBalance: 10000 } as any);
    vi.mocked(store.getPaymentSchedule).mockImplementation((_loanId, budgetId) => (
      budgetId === constants.DEFAULT
        ? {
            lifetimePrincipal: 10000,
            lifetimeInterest: 1500,
            amortizationSchedule: [
              { period: 1, principal: 150, interest: 50, principalRemaining: 9850 },
              { period: 2, principal: 151, interest: 49, principalRemaining: 9699 },
              { period: 3, principal: 9699, interest: 48, principalRemaining: 0 },
            ],
          }
        : {
            lifetimePrincipal: 10000,
            lifetimeInterest: 90,
            amortizationSchedule: [
              { period: 1, principal: 350, interest: 45, principalRemaining: 9650 },
              { period: 2, principal: 9650, interest: 45, principalRemaining: 0 },
            ],
          }
    ) as any);

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedLoanId: mockLoanId,
      },
      global: getGlobalConfig(),
    });

    // Baseline (full timeline) displays Total Paid & Payments
    expect(wrapper.text()).toContain('Total Paid');
    expect(wrapper.text()).toContain('Payments');

    // Anchor at Month 1
    store.timeTravelPeriod = 1;
    await wrapper.vm.$nextTick();

    const labels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(labels).toContain('Remaining');
    expect(labels).toContain('Paid to Date');
    expect(labels).toContain('Interest Paid');
    expect(labels).toContain('Interest Saved');
    expect(labels).toContain('Status');
    expect(wrapper.text()).toContain('$9,650.00');
    expect(wrapper.text()).toContain('$5.00 saved');
    expect(wrapper.text()).toContain('1 mo left');

    // Anchor at Month 2 (paid off) -> Debt-Free status and growing Interest Saved ($9.00)
    store.timeTravelPeriod = 2;
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Debt-Free');
    expect(wrapper.text()).toContain('$9.00 saved');

    // Anchor at Month 3 (baseline also paid off) -> Interest Saved continues growing to $57.00
    store.timeTravelPeriod = 3;
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Debt-Free');
    expect(wrapper.text()).toContain('$57.00 saved');

    // Reset back to full timeline
    store.timeTravelPeriod = null;
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Total Paid');

    wrapper.unmount();
  });
});

