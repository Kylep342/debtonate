import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import GraphsPanel from '@/apps/debtonate/components/GraphsPanel.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';

describe('GraphsPanel Component (Debtonate)', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  it('binds initial-item-id to selectedLoanId and updates store when event fires', async () => {
    const store = useDebtonateCoreStore();
    store.selectedLoanId = 'loan-custom';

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
    expect(graphsFrame.props('initialItemId')).toBe('loan-custom');
    expect(graphsFrame.props('pivotLabel')).toBe('Loan');

    // Trigger update:viewed-item-id
    graphsFrame.vm.$emit('update:viewed-item-id', 'loan-2');
    expect(store.setSelectedLoanId).toHaveBeenCalledWith('loan-2');
  });

  it('falls back to constants.TOTALS when selectedLoanId is null or empty', () => {
    const store = useDebtonateCoreStore();
    store.selectedLoanId = null;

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

  it('computes live Debtonate Time-Travel milestone stats and resets scrubber on phase switch', async () => {
    const { createPinia } = await import('pinia');
    setActivePinia(createPinia());
    const store = useDebtonateCoreStore();
    store.createLoan(10000, 12, 3, 'Credit Card', 10000, 0);
    store.createLoan(20000, 5, 5, 'Auto Loan', 20000, 0);
    store.createBudget(300);

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['scrubbedPeriod', 'scrubberStats', 'scrubberSeriesOptions', 'scrubberSeriesId'],
            emits: ['update:scrubbed-period', 'update:scrubber-series-id'],
          },
        },
      },
    });

    const graphsFrame = wrapper.findComponent({ name: 'GraphsFrame' });
    expect(graphsFrame.props('scrubberStats')).toEqual([]);
    expect(graphsFrame.props('scrubberSeriesOptions').length).toBe(2);

    // Updating scrubber series syncs selectedBudgetId in store
    const customBudgetId = store.budgets[0].id;
    graphsFrame.vm.$emit('update:scrubber-series-id', customBudgetId);
    await wrapper.vm.$nextTick();
    expect(store.selectedBudgetId).toBe(customBudgetId);

    // Scrub to month 12
    graphsFrame.vm.$emit('update:scrubbed-period', 12);
    await wrapper.vm.$nextTick();

    const stats = graphsFrame.props('scrubberStats') as Array<{ label: string; value: string }>;
    expect(stats.length).toBe(4);
    expect(stats[0].label).toContain('Remaining Balance');
    expect(stats[3].label).toBe('Loans Eliminated');

    // Switching phase resets scrubbedPeriod to null
    store.viewPhase = constants.PHASE_REPATRIATE;
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent({ name: 'GraphsFrame' }).props('scrubbedPeriod')).toBeNull();
  });

  it('builds headline takeaways for Debt and Refinancing phases and pivots to single loans', async () => {
    const { createPinia } = await import('pinia');
    setActivePinia(createPinia());
    const store = useDebtonateCoreStore();
    const loanId = store.createLoan(10000, 0.12, 3, 'Credit Card', 10000, 0);
    const customBudgetId = store.createBudget(250);
    store.createRefinanceScenario(loanId, 10000, 0.06, 3, 'Lower APR Refi', 0);

    const wrapper = mount(GraphsPanel, {
      global: {
        stubs: {
          GraphsFrame: {
            name: 'GraphsFrame',
            template: '<div class="graphs-frame" />',
            props: ['headlineTakeaway', 'scrubberStats', 'scrubberSeriesId', 'scrubberSeriesOptions'],
            emits: ['update:scrubbed-period', 'update:scrubber-series-id'],
          },
        },
      },
    });

    const frame = () => wrapper.findComponent({ name: 'GraphsFrame' });

    // Stale selectedBudgetId falls back to first available option
    store.selectedBudgetId = 'non-existent-budget';
    await wrapper.vm.$nextTick();
    expect(frame().props('scrubberSeriesId')).toBe(store.monthlyBudgets[0].id);

    // Default budget headline describes baseline payoff
    store.setSelectedBudgetId(constants.DEFAULT);
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway'))).toContain('debt-free');

    // Custom budget headline highlights interest/time savings
    store.setSelectedBudgetId(customBudgetId);
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway'))).toContain('interest');

    // Pivot to single loan and scrub Time-Travel
    store.setSelectedLoanId(loanId);
    frame().vm.$emit('update:scrubbed-period', 6);
    await wrapper.vm.$nextTick();
    const singleLoanStats = frame().props('scrubberStats') as Array<{ label: string }>;
    expect(singleLoanStats.length).toBe(4);
    expect(singleLoanStats[0].label).toContain('Remaining Balance');

    // Refinancing phase headline compares refinance offers against current loan and uses Scenario sub-pivot
    store.viewPhase = constants.PHASE_REPATRIATE;
    await wrapper.vm.$nextTick();
    expect(String(frame().props('headlineTakeaway'))).toContain('Lower APR Refi');

    const refiSeriesOptions = frame().props('scrubberSeriesOptions') as Array<{ id: string; label: string }>;
    expect(refiSeriesOptions.map((o) => o.label)).toEqual([constants.NAME_CURRENT_TERMS, 'Lower APR Refi']);
    expect(frame().props('scrubberSeriesId')).toBe(loanId);

    // Selecting a refi scenario updates store.selectedRefinancingScenarioId and Time-Travel stats
    const refiScenarioId = store.refinancingScenarios[loanId][0].id;
    frame().vm.$emit('update:scrubber-series-id', refiScenarioId);
    await wrapper.vm.$nextTick();
    expect(store.selectedRefinancingScenarioId).toBe(refiScenarioId);
    expect(frame().props('scrubberSeriesId')).toBe(refiScenarioId);

    // Selecting core loan clears selectedRefinancingScenarioId back to null
    frame().vm.$emit('update:scrubber-series-id', loanId);
    await wrapper.vm.$nextTick();
    expect(store.selectedRefinancingScenarioId).toBeNull();
  });
});
