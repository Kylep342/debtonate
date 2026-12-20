import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import RepatriateApplet from '@/apps/debtonate/repatriate/RepatriateApplet.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import elementIds from '@/apps/shared/constants/elementIds';

describe('RepatriateApplet Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('wires GraphsPanel with Budget extraPivot and inline Comparison view', async () => {
    const store = useDebtonateCoreStore();
    const loanId = store.createLoan(420000, 0.0675, 30, '30-Year Mortgage', 395000, 0);
    const budgetId = store.createBudget(200);
    const refiId = store.createRefinanceScenario(loanId, 395000, 0.0585, 20, '20-Yr Refi', 4500);
    store.setSelectedLoanId(loanId);
    store.setPhase(constants.PHASE_REPATRIATE);

    const wrapper = mount(RepatriateApplet, {
      global: {
        stubs: {
          GraphsPanel: {
            name: 'GraphsPanel',
            props: ['title', 'extraViewIds'],
            template: `
              <div class="graphs-panel-stub">
                <h2>{{ title }}</h2>
                <slot name="extraPivot" />
                <slot name="view-Comparison" />
              </div>
            `,
          },
          BaseMenu: {
            name: 'BaseMenu',
            props: ['id', 'text', 'buttons'],
            template: '<div class="base-menu-stub" :id="id">{{ text }}</div>',
          },
          TabularAnalysis: {
            name: 'TabularAnalysis',
            props: ['title', 'subtitle', 'items', 'baselineId', 'getItemName'],
            emits: ['selectBaseline'],
            template: '<div class="tabular-analysis-stub">{{ title }} | {{ subtitle }}</div>',
          },
        },
      },
    });

    const panel = wrapper.findComponent({ name: 'GraphsPanel' });
    expect(panel.props('title')).toBe('Graphs');
    expect(panel.props('extraViewIds')).toEqual([constants.VIEW_REFINANCING_COMPARISON]);

    // Budget pivot menu updates store.selectedBudgetId
    const budgetMenu = wrapper.findComponent({ name: 'BaseMenu' });
    expect(budgetMenu.props('id')).toBe(elementIds.MENU_ANALYSIS_REFINANCING_BUDGET);
    expect(budgetMenu.text()).toContain(constants.NAME_MIN_BUDGET);

    const buttons = budgetMenu.props('buttons') as Array<{ text: string; onClick: () => void }>;
    const extraBtn = buttons.find((b) => b.text !== constants.NAME_MIN_BUDGET)!;
    extraBtn.onClick();
    await wrapper.vm.$nextTick();
    expect(store.selectedBudgetId).toBe(budgetId);

    // Inline Comparison table wires baseline selection (scenario deletion is handled by scenario cards)
    const tabular = wrapper.findComponent({ name: 'TabularAnalysis' });
    expect(tabular.props('items')).toHaveLength(2);
    expect(tabular.props('baselineId')).toBe(loanId);
    expect((tabular.props('getItemName') as (id: string) => string)(loanId)).toBe(constants.NAME_CURRENT_TERMS);
    expect((tabular.props('getItemName') as (id: string) => string)(refiId)).toBe('20-Yr Refi');

    store.toggleRefinancingUseHighestPayment();
    await wrapper.vm.$nextTick();
    expect(tabular.props('subtitle')).toContain('Use Highest Payment');

    tabular.vm.$emit('selectBaseline', refiId);
    await wrapper.vm.$nextTick();
    expect(store.selectedRefinancingScenarioId).toBe(refiId);
    expect(tabular.props('baselineId')).toBe(refiId);

    tabular.vm.$emit('selectBaseline', loanId);
    expect(store.selectedRefinancingScenarioId).toBeNull();
  });
});
