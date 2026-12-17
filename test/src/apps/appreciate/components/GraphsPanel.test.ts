import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import GraphsPanel from '@/apps/appreciate/components/GraphsPanel.vue';
import constants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';

describe('GraphsPanel Component (Appreciate)', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  it('binds initial-item-id to selectedInstrumentId and updates store when event fires', async () => {
    const store = useAppreciateCoreStore();
    store.selectedInstrumentId = 'inst-custom';

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['graphs', 'extraViewIds', 'pivotItems', 'watchedItems', 'getItemName', 'initialItemId', 'initialGraphId', 'pivotLabel'],
            emits: ['update:viewed-item-id'],
          },
        },
      },
    });

    const graphsFrame = wrapper.findComponent({ name: 'GraphsFrame' });
    expect(graphsFrame.exists()).toBe(true);
    expect(graphsFrame.props('initialItemId')).toBe('inst-custom');
    expect(graphsFrame.props('pivotLabel')).toBe('Instrument');

    // Trigger update:viewed-item-id
    graphsFrame.vm.$emit('update:viewed-item-id', 'inst-2');
    expect(store.setSelectedInstrumentId).toHaveBeenCalledWith('inst-2');
  });

  it('falls back to constants.TOTALS when selectedInstrumentId is null or empty', () => {
    const store = useAppreciateCoreStore();
    store.selectedInstrumentId = null;

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['initialItemId'],
          },
        },
      },
    });

    const graphsFrame = wrapper.findComponent({ name: 'GraphsFrame' });
    expect(graphsFrame.props('initialItemId')).toBe(constants.TOTALS);
  });

  it('forwards extraPivot and dynamic extraView slots to GraphsFrame', () => {
    const wrapper = mount(GraphsPanel, {
      props: {
        extraViewIds: ['custom-tab'],
      },
      slots: {
        extraPivot: '<div data-testid="extra-pivot-content">Pivot Slot</div>',
        'view-custom-tab': '<template #default="{ viewedItemId }"><div data-testid="custom-view-content">{{ viewedItemId }}</div></template>',
      },
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: `
              <div class="graphs-frame">
                <slot name="extraPivot" />
                <slot name="view-custom-tab" :viewed-item-id="'test-item-id'" />
              </div>
            `,
            props: ['extraViewIds'],
          },
        },
      },
    });

    expect(wrapper.find('[data-testid="extra-pivot-content"]').text()).toBe('Pivot Slot');
    expect(wrapper.find('[data-testid="custom-view-content"]').text()).toBe('test-item-id');
  });

  it('computes live Appreciate Time-Travel milestone stats in both Career and Retirement phases', async () => {
    const { createPinia } = await import('pinia');
    setActivePinia(createPinia());
    const store = useAppreciateCoreStore();
    store.createInstrument(50000, 7, '401(k)', 23500);
    store.createBudget(1000);
    store.yearsToContribute = 10;
    store.yearsToSpend = 20;

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['scrubbedPeriod', 'scrubberStats', 'scrubberSeriesOptions', 'scrubberSeriesLabel'],
            emits: ['update:scrubbed-period', 'update:scrubber-series-id'],
          },
        },
      },
    });

    let graphsFrame = wrapper.findComponent({ name: 'GraphsFrame' });
    expect(graphsFrame.props('scrubberSeriesLabel')).toBe('Budget');

    // Selecting a budget series updates selectedBudgetId in store
    const customBudgetId = store.budgets[0].id;
    graphsFrame.vm.$emit('update:scrubber-series-id', customBudgetId);
    await wrapper.vm.$nextTick();
    expect(store.selectedBudgetId).toBe(customBudgetId);

    // Scrub in Career phase to month 60
    graphsFrame.vm.$emit('update:scrubbed-period', 60);
    await wrapper.vm.$nextTick();

    const careerStats = graphsFrame.props('scrubberStats') as Array<{ label: string; value: string }>;
    expect(careerStats.length).toBe(4);
    expect(careerStats[0].label).toContain('Portfolio Balance');
    expect(careerStats[2].label).toContain('Compound Growth');
    expect(careerStats[3].label).toContain('Passive Income');

    // Switch to Retirement phase -> resets scrubber and computes drawdown stats
    const customWithdrawalId = store.createWithdrawalBudget(5000);
    store.setPhase(constants.PHASE_RETIREMENT);
    await wrapper.vm.$nextTick();
    graphsFrame = wrapper.findComponent({ name: 'GraphsFrame' });
    expect(graphsFrame.props('scrubbedPeriod')).toBeNull();
    expect(graphsFrame.props('scrubberSeriesLabel')).toBe('Withdrawal');

    graphsFrame.vm.$emit('update:scrubber-series-id', customWithdrawalId);
    await wrapper.vm.$nextTick();
    expect(store.selectedWithdrawalBudgetId).toBe(customWithdrawalId);

    graphsFrame.vm.$emit('update:scrubbed-period', 132);
    await wrapper.vm.$nextTick();
    const retirementStats = graphsFrame.props('scrubberStats') as Array<{ label: string; value: string }>;
    expect(retirementStats.length).toBe(4);
    expect(retirementStats[1].label).toContain('Cumulative Drawn');
    expect(retirementStats[3].label).toContain('Monthly Net Income');
  });

  it('builds Career and Retirement headline takeaways and handles single-instrument pivots and stale series IDs', async () => {
    const { createPinia } = await import('pinia');
    setActivePinia(createPinia());
    const store = useAppreciateCoreStore();
    const instId = store.createInstrument(50000, 0.07, '401(k)', 23500);
    const customBudgetId = store.createBudget(1200);
    store.yearsToContribute = 10;
    store.yearsToSpend = 20;

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['headlineTakeaway', 'scrubberStats', 'scrubberSeriesId'],
            emits: ['update:scrubbed-period'],
          },
        },
      },
    });

    const frame = () => wrapper.findComponent({ name: 'GraphsFrame' });

    // Stale budget ID falls back to first available option
    store.selectedBudgetId = 'stale-id';
    await wrapper.vm.$nextTick();
    expect(frame().props('scrubberSeriesId')).toBe(store.monthlyBudgets[0].id);

    // Default budget produces Career baseline headline
    store.setSelectedBudgetId(constants.DEFAULT);
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway')).length).toBeGreaterThan(0);

    // Custom budget + single-instrument pivot in Career phase
    store.setSelectedBudgetId(customBudgetId);
    store.setSelectedInstrumentId(instId);
    frame().vm.$emit('update:scrubbed-period', 24);
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway'))).toContain('over baseline');
    expect((frame().props('scrubberStats') as unknown[]).length).toBe(4);

    // Retirement phase with stale withdrawal ID and depleting high withdrawal
    const highDrawId = store.createWithdrawalBudget(25000);
    store.setPhase(constants.PHASE_RETIREMENT);
    store.selectedWithdrawalBudgetId = 'stale-withdrawal';
    await wrapper.vm.$nextTick();
    expect(frame().props('scrubberSeriesId')).toBe(store.monthlyWithdrawalBudgets[0].id);
    expect(String(frame().props('headlineTakeaway')).length).toBeGreaterThan(0);

    store.setSelectedWithdrawalBudgetId(highDrawId);
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway'))).toContain('short of your 20 yrs goal');
  });
});
