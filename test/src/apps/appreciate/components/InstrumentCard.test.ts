import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import InstrumentCard from '@/apps/appreciate/components/InstrumentCard.vue';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';
import ColorDot from '@/apps/shared/components/ColorDot.vue';

describe('InstrumentCard Component (Appreciate)', () => {
  const mockInstrument = {
    id: 'inst1',
    name: 'Index Fund',
    currentBalance: 10000,
    annualRate: 0.08,
    annualLimit: 23000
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
    header: vi.fn().mockReturnValue('Investment Cost Header'),
    id: 'instrumentDonut',
    type: 'donut'
  };

  it('renders correctly', async () => {
    const store = useAppreciateCoreStore();
    store.instruments = [mockInstrument] as any;

    vi.mocked(store.getInstrumentName).mockReturnValue('Index Fund');
    (store as any).instrumentCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = {
      [mockInstrument.id]: {
        [mockBudgetId]: [
          { label: 'Lifetime Growth', value: 80000, color: 'green' },
          { label: 'Lifetime Contribution', value: 50000, color: 'blue' }
        ]
      }
    };

    const wrapper = mount(InstrumentCard, {
      props: {
        instrument: mockInstrument as any,
        viewedBudgetId: mockBudgetId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('h2').text()).toBe('Index Fund');
    expect(wrapper.findComponent(DonutGraph).exists()).toBe(true);
    expect(wrapper.text()).toContain('Expected Return');
    expect(wrapper.text()).toContain('Annual Limit');

    const expectedReturnRow = wrapper.findAll('tbody tr').find((row) => row.text().includes('Expected Return'));
    expect(expectedReturnRow).toBeDefined();
    const expectedReturnValue = expectedReturnRow!.find('b');
    expect(expectedReturnValue.classes()).toContain('text-base-content');
    expect(expectedReturnValue.classes()).not.toContain('text-primary');

    const menu = wrapper.findComponent(BaseMenu);
    expect(menu.props('buttons').length).toBe(3);
    menu.props('buttons')[0].onClick();
    expect(store.viewInstrument).toHaveBeenCalledWith('inst1');
    menu.props('buttons')[1].onClick();
    expect(store.editInstrument).toHaveBeenCalledWith('inst1');
    menu.props('buttons')[2].onClick();
    expect(store.deleteInstrument).toHaveBeenCalledWith('inst1');
  });

  it('renders Retirement phase and Totals aggregate card correctly', async () => {
    const store = useAppreciateCoreStore();
    store.viewPhase = 'retirement' as any;
    store.instruments = [mockInstrument] as any;

    vi.mocked(store.getInstrumentName).mockReturnValue('Totals');
    vi.mocked(store.getContributionSchedule).mockReturnValue({
      amortizationSchedule: [{ currentBalance: 250000 }]
    } as any);
    (store as any).instrumentCardGraphConfig = mockGraphConfig;
    (store as any).withdrawalSchedules = {
      totals: {
        [mockBudgetId]: {
          lifetimeGrowth: 120000,
          lifetimeWithdrawal: 180000,
        }
      }
    };

    const wrapper = mount(InstrumentCard, {
      props: {
        instrument: { ...mockInstrument, id: 'totals' } as any,
        viewedBudgetId: mockBudgetId
      },
      global: getGlobalConfig()
    });

    expect(wrapper.find('.cardHeaderTitle + .badge').text()).toBe('Aggregate');
    expect(wrapper.text()).toContain('Starting Balance');
    expect(wrapper.findComponent(BaseMenu).props('buttons').length).toBe(1);

    // Empty instruments alert guard
    store.instruments = [] as any;
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    wrapper.findComponent(BaseMenu).props('buttons')[0].onClick();
    expect(alertSpy).toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it('orders Career and Retirement metric rows to align with Appreciate BudgetCard', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useAppreciateCoreStore();
    const realInstrument = {
      ...mockInstrument,
      periodsPerYear: 12,
      periodicRate: mockInstrument.annualRate / 12,
    };
    store.instruments = [realInstrument] as any;
    vi.spyOn(store, 'getInstrumentName').mockReturnValue('Index Fund');
    (store as any).instrumentCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [realInstrument.id]: { [mockBudgetId]: [] } };

    const wrapper = mount(InstrumentCard, {
      props: {
        instrument: realInstrument as any,
        viewedBudgetId: mockBudgetId,
      },
      global: getGlobalConfig(),
    });

    const careerLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(careerLabels).toEqual([
      'Retirement Balance',
      'Expected Return',
      'Max Contribution',
      'Annual Limit',
      'Current Balance',
    ]);

    // Without annualLimit, Retirement Balance and Expected Return still lead
    await wrapper.setProps({
      instrument: { ...realInstrument, annualLimit: 0 } as any,
    });
    await wrapper.vm.$nextTick();

    const unlimitedLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(unlimitedLabels).toEqual([
      'Retirement Balance',
      'Expected Return',
      'Current Balance',
    ]);

    // Retirement phase leads with Starting Balance and Expected Return
    store.viewPhase = 'retirement' as any;
    await wrapper.vm.$nextTick();

    const retirementLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(retirementLabels).toEqual([
      'Starting Balance',
      'Expected Return',
    ]);
  });

  it('anchors instrument card donut and metrics at state.timeTravelPeriod in Career and Retirement phases', async () => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    setActivePinia(pinia);

    const store = useAppreciateCoreStore();
    store.viewPhase = 'Career';
    store.instruments = [mockInstrument] as any;
    vi.spyOn(store, 'getInstrumentName').mockReturnValue('Vanguard VOO');
    vi.spyOn(store, 'getContributionSchedule').mockReturnValue({
      lifetimeContribution: 2000,
      lifetimeGrowth: 5000,
      amortizationSchedule: [
        { period: 1, contribution: 1000, growth: 2000, currentBalance: 13000 },
        { period: 2, contribution: 1000, growth: 3000, currentBalance: 17000 },
      ],
    } as any);
    vi.spyOn(store, 'getWithdrawalSchedule').mockReturnValue({
      lifetimeGrowth: 500,
      lifetimeWithdrawal: 17500,
      amortizationSchedule: [
        { period: 3, withdrawal: 17500, netAmount: 14875, growth: 500, currentBalance: 0 },
      ],
    } as any);
    (store as any).instrumentCardGraphConfig = mockGraphConfig;
    (store as any).cardGraphs = { [mockInstrument.id]: { [mockBudgetId]: [] } };

    store.setTimeTravelPeriod(1);

    const wrapper = mount(InstrumentCard, {
      props: {
        instrument: mockInstrument as any,
        viewedBudgetId: mockBudgetId,
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.text()).toContain('$13,000.00');
    expect(wrapper.text()).toContain('Passive (4% SWR)');
    const careerLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(careerLabels).toContain('Growth');
    expect(careerLabels).not.toContain('Compound Growth');
    expect(careerLabels.filter((l) => l === 'Contributions')).toHaveLength(1);

    // Retirement phase depleted at period 3 (2-slice donut: Remaining & Withdrawn, no duplicate Balance/Withdrawn rows)
    store.viewPhase = 'Retirement';
    store.setTimeTravelPeriod(3);
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Depleted');
    expect(wrapper.text()).toContain('Withdrawn');
    expect(wrapper.text()).toContain('$17,500.00');
    const retirementLabels = wrapper.findAll('tbody tr td:first-child').map((td) => td.text());
    expect(retirementLabels.filter((l) => l === 'Withdrawn')).toHaveLength(1);
    expect(retirementLabels).not.toContain('Balance');
    expect(retirementLabels).not.toContain('Growth');
    const retirementGrowthRow = wrapper.findAll('tbody tr').find((row) => row.text().includes('Retirement Growth'));
    expect(retirementGrowthRow).toBeDefined();
    expect(retirementGrowthRow!.find('b').classes()).toContain('text-base-content');
    expect(retirementGrowthRow!.find('b').classes()).not.toContain('text-success');
  });
});

