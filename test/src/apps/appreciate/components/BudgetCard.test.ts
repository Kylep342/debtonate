import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import BudgetCard from '@/apps/appreciate/components/BudgetCard.vue';
import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';
import ColorDot from '@/apps/shared/components/ColorDot.vue';

describe('BudgetCard Component (Appreciate)', () => {
  const mockBudget = { id: 'b1', relative: 1000, absolute: 1000 };
  const mockInstrumentId = 'inst1';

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
    header: vi.fn().mockReturnValue('Yield Header'),
    id: 'test',
    type: 'donut',
    color: vi.fn(),
    lineName: vi.fn(),
    subheader: vi.fn(),
    x: vi.fn(),
    xFormat: vi.fn(),
    xLabel: vi.fn(),
    xScale: vi.fn(),
    y: vi.fn(),
    yFormat: vi.fn(),
    yLabel: vi.fn(),
    yScale: vi.fn(),
  };

  it('renders Career phase correctly', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_CAREER;
    store.instruments = [{ id: 'inst1' }] as any;

    // Mock getters/state
    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 5000,
      lifetimeGrowth: 2000,
      amortizationSchedule: new Array(120).fill({})
    } as any);

    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockInstrumentId]: {
        [mockBudget.id]: [
          { label: 'Growth', value: 1000, color: 'green' },
          { label: 'Contribution', value: 2000, color: 'blue' }
        ]
      }
    };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Career Budget 1');
    expect(wrapper.text()).toContain('Retirement Balance');
    expect(wrapper.text()).toContain('Contributions');
  });

  it('renders appreciation delta badge when ahead of baseline', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_CAREER;
    store.instruments = [{ id: 'inst1' }] as any;

    vi.mocked(store.getBudgetName).mockReturnValue('Accelerated Savings');
    vi.mocked(store.getContributionSchedule).mockImplementation((instId: string, budgetId: string) => {
      if (budgetId === 'default') {
        return {
          lifetimeContribution: 10000,
          lifetimeGrowth: 5000,
          amortizationSchedule: [{ currentBalance: 15000 }]
        } as any;
      }
      return {
        lifetimeContribution: 20000,
        lifetimeGrowth: 15000,
        amortizationSchedule: [{ currentBalance: 35000 }]
      } as any;
    });

    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockInstrumentId]: {
        [mockBudget.id]: []
      }
    };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    // 35000 - 15000 = 20000 extra net worth
    expect(wrapper.text()).toContain('Extra Net Worth');
  });


  it('renders Retirement phase correctly', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_RETIREMENT;
    store.instruments = [{ id: 'inst1' }] as any;

    // Mock getters/state
    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Withdrawal Budget 1');
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 1000,
      lifetimeWithdrawal: 5000,
      amortizationSchedule: [{ currentBalance: 500 }]
    } as any);
    (store as any).budgetCardGraphConfig = mockGraphConfig;

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Withdrawal Budget 1');
    expect(wrapper.text()).toContain('Ending Balance');
    expect(wrapper.text()).toContain('Withdrawals');
  });

  it('renders Deplete on: never when plan gains more than user spends', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_RETIREMENT;
    store.instruments = [{ id: 'inst1' }] as any;

    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Perpetual Plan');
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 8000,
      lifetimeWithdrawal: 3000,
      amortizationSchedule: [
        { currentBalance: 100000, growth: 500, withdrawal: 200, period: 1 },
        { currentBalance: 105000, growth: 520, withdrawal: 200, period: 2 }
      ]
    } as any);
    (store as any).budgetCardGraphConfig = mockGraphConfig;

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Perpetual Plan');
    expect(wrapper.text()).toContain('Deplete on');
    expect(wrapper.text()).toContain('never');
  });

  it('renders steady-state monthly withdrawal for career savings budgets', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_CAREER;
    store.instruments = [{ id: 'inst1' }] as any;

    vi.mocked(store.getBudgetName).mockReturnValue('Retirement Savings');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 50000,
      lifetimeGrowth: 30000,
      amortizationSchedule: [{ currentBalance: 80000 }]
    } as any);
    vi.mocked(store.getSteadyStateMonthlyWithdrawal).mockReturnValue(3200);

    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockInstrumentId]: {
        [mockBudget.id]: []
      }
    };

    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((val: any) => `$${val}`);

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.text()).toContain('Steady-State Withdrawal');
    expect(wrapper.text()).toContain('$3200/mo');
  });

  it('renders crossover point row during career phase', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_CAREER;
    store.instruments = [{ id: 'inst1' }] as any;

    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 50000,
      lifetimeGrowth: 30000,
      amortizationSchedule: [{ currentBalance: 80000 }]
    } as any);
    vi.mocked(store.getCrossoverPoint).mockReturnValue({
      period: 142,
      formatted: 'Period 142',
      reached: true
    });

    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockInstrumentId]: {
        [mockBudget.id]: []
      }
    };

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.text()).toContain('Crossover Point');
    expect(wrapper.text()).toContain('Period 142');
  });

  it('renders safe withdrawal rate with tier badge during retirement phase', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = constants.PHASE_RETIREMENT;
    store.instruments = [{ id: 'inst1' }] as any;

    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Withdrawal Budget 1');
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 50000,
      lifetimeWithdrawal: 40000,
      amortizationSchedule: [{ currentBalance: 500000 }]
    } as any);
    vi.mocked(store.getSafeWithdrawalRate).mockReturnValue({
      rate: 3.8,
      formatted: '3.80%',
      tier: 'benchmark',
      label: '4% Rule',
      badgeClass: 'badge-info'
    });

    (store as any).budgetCardGraphConfig = mockGraphConfig;

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.text()).toContain('Withdrawal Rate');
    expect(wrapper.text()).toContain('3.80%');
    expect(wrapper.text()).toContain('4% Rule');
    const badge = wrapper.find('.badge-info');
    expect(badge.exists()).toBe(true);
    expect(wrapper.find('.cardHeaderTitle + .badge').text()).toBe('4% Rule (3.80%)');
  });

  it('protects default baseline budget with Details-only button in both phases', async () => {
    const store = useAppreciateCoreStore();
    const defaultBudget = { id: constants.DEFAULT, relative: 0, absolute: 0 };
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    store.instruments = [{ id: mockInstrumentId, currentBalance: 10000, annualRate: 0.07, periodsPerYear: 12 }] as any;

    (store as any).cardGraphs = {
      [mockInstrumentId]: {
        [defaultBudget.id]: [
          { label: 'Growth', value: 0, color: 'green' },
          { label: 'Contribution', value: 0, color: 'blue' }
        ]
      }
    };

    (store as any).withdrawalSchedules = {
      [mockInstrumentId]: {
        [defaultBudget.id]: {
          lifetimeGrowth: 0,
          lifetimeWithdrawal: 0,
        }
      }
    };

    // Career phase default budget
    store.viewPhase = constants.PHASE_CAREER;
    vi.mocked(store.getBudgetName).mockReturnValue('Baseline');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 0,
      lifetimeGrowth: 0,
      amortizationSchedule: []
    } as any);

    const careerWrapper = mount(BudgetCard, {
      props: {
        budget: defaultBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    const careerMenu = careerWrapper.findComponent(BaseMenu);
    expect(careerMenu.props('buttons').length).toBe(1);
    expect(careerMenu.props('buttons')[0].text).toBe(constants.BTN_DETAILS);

    // Retirement phase default budget
    store.viewPhase = constants.PHASE_RETIREMENT;
    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Target Income');
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 0,
      lifetimeWithdrawal: 0,
      amortizationSchedule: []
    } as any);
    vi.mocked(store.getSafeWithdrawalRate).mockReturnValue({
      rate: 4.0,
      formatted: '4.00%',
      tier: 'benchmark',
      label: '4% Rule',
      badgeClass: 'badge-info'
    });

    const retirementWrapper = mount(BudgetCard, {
      props: {
        budget: defaultBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    const retirementMenu = retirementWrapper.findComponent(BaseMenu);
    expect(retirementMenu.props('buttons').length).toBe(1);
    expect(retirementMenu.props('buttons')[0].text).toBe(constants.BTN_DETAILS);
  });

  it('executes career and retirement menu actions and renders vs Target comparisons', async () => {
    const store = useAppreciateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    store.instruments = [{ id: mockInstrumentId }] as any;
    store.desiredNetIncome = 1500;
    globalOptions.deflateAllMoney = true;
    globalOptions.inflationFactor = 3;

    // Career menu actions
    store.viewPhase = constants.PHASE_CAREER;
    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Withdrawal Budget 1');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 1000,
      lifetimeGrowth: 500,
      amortizationSchedule: [{ currentBalance: 1500 }]
    } as any);
    (store as any).cardGraphs = { [mockInstrumentId]: { [mockBudget.id]: [] } };

    const careerWrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    const careerButtons = careerWrapper.findComponent(BaseMenu).props('buttons');
    careerButtons[0].onClick();
    expect(store.viewBudget).toHaveBeenCalledWith('b1');
    careerButtons[1].onClick();
    expect(store.editBudget).toHaveBeenCalledWith('b1');
    careerButtons[2].onClick();
    expect(store.deleteBudget).toHaveBeenCalledWith('b1');

    // Retirement menu actions and vs Target below desiredNetIncome
    store.viewPhase = constants.PHASE_RETIREMENT;
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 100,
      lifetimeWithdrawal: 1000,
      amortizationSchedule: [{ currentBalance: 0, period: 18 }]
    } as any);

    const retirementWrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId
      },
      global: getGlobalConfig()
    });

    expect(retirementWrapper.text()).toContain('vs Target');
    expect(retirementWrapper.text()).toContain('Ending Balance (CYM)');
    const retButtons = retirementWrapper.findComponent(BaseMenu).props('buttons');
    retButtons[1].onClick();
    expect(store.editWithdrawalBudget).toHaveBeenCalledWith('b1');
    retButtons[2].onClick();
    expect(store.deleteWithdrawalBudget).toHaveBeenCalledWith('b1');
  });

  it('renders Effective Growth Rate across both Career and Retirement phases with CYM support', async () => {
    const store = useAppreciateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    store.viewPhase = constants.PHASE_CAREER;
    store.instruments = [{ id: 'inst1' }] as any;
    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Retirement Spend 1');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      lifetimeContribution: 10000,
      lifetimeGrowth: 5000,
      amortizationSchedule: [{ currentBalance: 15000, period: 120 }],
    } as any);
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeWithdrawal: 8000,
      lifetimeGrowth: 3000,
      amortizationSchedule: [{ currentBalance: 10000, period: 240 }],
    } as any);
    vi.mocked(store.getEffectiveGrowthRate).mockReturnValue(0.0715);
    vi.mocked(globalOptions.Percent).mockImplementation((v: any) => `${Number(v).toFixed(2)}%`);
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockInstrumentId]: { [mockBudget.id]: [] } };

    const careerWrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId,
      },
      global: getGlobalConfig(),
    });

    expect(careerWrapper.text()).toContain('Effective Growth Rate');
    expect(careerWrapper.text()).toContain('7.15%');

    const metricLabels = careerWrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(metricLabels[0]).toContain('Retirement Balance');
    expect(metricLabels[1]).toBe('Effective Growth Rate');

    // Switch to Retirement + CYM mode
    store.viewPhase = constants.PHASE_RETIREMENT;
    (globalOptions as any).cymSuffix = ' (CYM)';
    vi.mocked(store.getEffectiveGrowthRate).mockReturnValue(0.0412);
    await careerWrapper.vm.$nextTick();

    expect(careerWrapper.text()).toContain('Effective Growth Rate (CYM)');
    expect(careerWrapper.text()).toContain('4.12%');
  });

  it('anchors appreciate budget card at state.timeTravelPeriod across Career and Retirement phases', async () => {
    const store = useAppreciateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation(
      (v: any) => `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    );
    vi.mocked(globalOptions.Percent).mockImplementation((v: any) => `${Number(v).toFixed(2)}%`);
    store.instruments = [{ id: mockInstrumentId, currentBalance: 10000 }] as any;
    store.viewPhase = constants.PHASE_CAREER;
    (store as any).budgetCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockInstrumentId]: { [mockBudget.id]: [] } };
    vi.mocked(store.getInstrument).mockReturnValue({ id: mockInstrumentId, currentBalance: 10000 } as any);
    vi.mocked(store.getBudgetName).mockReturnValue('Career Budget 1');
    vi.mocked(store.getWithdrawalBudgetName).mockReturnValue('Withdrawal 1');
    vi.mocked(store.getContributionSchedule).mockImplementation((_id, budgetId) => (
      budgetId === constants.DEFAULT
        ? {
            lifetimeContribution: 0,
            lifetimeGrowth: 1000,
            amortizationSchedule: [{ period: 1, contribution: 0, growth: 1000, currentBalance: 11000 }],
          }
        : {
            lifetimeContribution: 1000,
            lifetimeGrowth: 1500,
            amortizationSchedule: [{ period: 1, contribution: 1000, growth: 1500, currentBalance: 12500 }],
          }
    ) as any);
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 300,
      lifetimeWithdrawal: 2000,
      amortizationSchedule: [{ period: 2, withdrawal: 2000, netAmount: 1700, growth: 300, currentBalance: 9300 }],
    } as any);

    store.timeTravelPeriod = 1;

    const wrapper = mount(BudgetCard, {
      props: {
        budget: mockBudget as any,
        viewedInstrumentId: mockInstrumentId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).toContain('$12,500.00');
    expect(wrapper.text()).toContain('Ahead of Base');
    expect(wrapper.text()).toContain('+$1,500.00');
    // Donut legend renders Starting / Contributions / Growth without duplicating them in metric rows
    const careerRowLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(careerRowLabels).toContain('Growth');
    expect(careerRowLabels).not.toContain('Compound Growth');
    expect(careerRowLabels.filter((l) => l === 'Contributions')).toHaveLength(1);

    // Retirement phase at period 2 (drawing down -> "left" badge, 2-slice non-double-counted donut)
    store.viewPhase = constants.PHASE_RETIREMENT;
    store.timeTravelPeriod = 2;
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('$9,300.00');
    expect(wrapper.text()).toContain('Withdrawn');
    expect(wrapper.text()).toContain('$1,700.00/mo');
    const retirementLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(retirementLabels.filter((l) => l === 'Withdrawn')).toHaveLength(1);
    expect(retirementLabels).not.toContain('Balance');
    expect(retirementLabels).not.toContain('Growth');
    const retirementGrowthRow = wrapper.findAll('tbody tr').find((row) => row.text().includes('Retirement Growth'));
    expect(retirementGrowthRow).toBeDefined();
    expect(retirementGrowthRow!.find('b').classes()).toContain('text-base-content');
    expect(retirementGrowthRow!.find('b').classes()).not.toContain('text-success');

    // Growing retirement portfolio (>100% of start) uses "of start" badge instead of ">100% left"
    vi.mocked(store.getWithdrawalSchedule).mockReturnValue({
      lifetimeGrowth: 5000,
      lifetimeWithdrawal: 1000,
      amortizationSchedule: [{ period: 2, withdrawal: 1000, netAmount: 850, growth: 5000, currentBalance: 16500 }],
    } as any);
    store.timeTravelPeriod = 3;
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('of start');
    expect(wrapper.text()).not.toContain('left');
  });
});

