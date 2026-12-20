import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import BudgetsPanel from '@/apps/debtonate/components/BudgetsPanel.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import ManagementPanel from '@/apps/shared/components/ManagementPanel.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import constants from '@/apps/debtonate/constants/constants';

describe('BudgetsPanel Component (Debtonate)', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  const globalConfig = {
    components: {
      ListPanel,
      BaseCard,
      ManagementPanel,
      BaseButton,
    },
    stubs: {
      BudgetCard: {
        name: 'BudgetCard',
        template: '<div class="budget-card-stub" />',
        props: ['budget', 'viewedLoanId'],
      },
      RefinancingScenarioCard: {
        name: 'RefinancingScenarioCard',
        template: '<div class="refi-scenario-card-stub" />',
        props: ['scenario', 'parentLoan', 'viewedBudgetId', 'isCoreLoan'],
      },
    },
  };

  it('renders budgets in Current Debt phase and syncs viewedLoanId with store selectedLoanId', async () => {
    const store = useDebtonateCoreStore();
    const loanItem = { id: 'loan-1', name: 'Auto Loan' };
    (store as any).loansWithTotals = [{ id: constants.TOTALS, name: 'All Loans' }, loanItem];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 0, absolute: 500 },
      { id: 'b1', relative: 200, absolute: 700 },
    ];
    store.viewPhase = constants.PHASE_DEBTONATE;
    store.selectedLoanId = 'loan-1';

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.BUDGETS);
    expect(wrapper.text()).not.toContain('Pivot');

    const cards = wrapper.findAllComponents({ name: 'BudgetCard' });
    expect(cards).toHaveLength(2);
    expect(cards[0].props('viewedLoanId')).toBe('loan-1');

    // Invalid selectedLoanId falls back to TOTALS
    store.selectedLoanId = 'missing-loan';
    await wrapper.vm.$nextTick();
    expect(wrapper.findAllComponents({ name: 'BudgetCard' })[0].props('viewedLoanId')).toBe(constants.TOTALS);

    // Create button opens budget form
    await wrapper.findComponent(BaseButton).trigger('click');
    expect(store.openBudgetForm).toHaveBeenCalled();
  });

  it('swaps to Scenarios panel in Refinancing phase showing core loan on top and refi offers beneath', async () => {
    const store = useDebtonateCoreStore();
    const mortgage = { id: 'starter-mortgage', name: '30-Year Mortgage', minPayment: 2724.12 };
    const refi20 = { id: 'refi-20', name: '20-Yr Refi', minPayment: 2827.68 };
    const refi15 = { id: 'refi-15', name: '15-Yr Refi', minPayment: 3259.36 };
    store.loans = [mortgage] as any;
    (store as any).loansWithTotals = [{ id: constants.TOTALS, name: 'All Loans' }, mortgage];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 0, absolute: 2724.12 },
      { id: 'b-200', relative: 200, absolute: 2924.12 },
    ];
    store.refinancingScenarios = { 'starter-mortgage': [refi20, refi15] } as any;
    store.selectedLoanId = 'starter-mortgage';
    store.selectedBudgetId = 'b-200';
    store.viewPhase = constants.PHASE_REPATRIATE;

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.SCENARIOS);

    const scenarioCards = wrapper.findAllComponents({ name: 'RefinancingScenarioCard' });
    expect(scenarioCards).toHaveLength(3);
    expect(scenarioCards[0].props('isCoreLoan')).toBe(true);
    expect(scenarioCards[0].props('scenario')).toEqual(mortgage);
    expect(scenarioCards[0].props('viewedBudgetId')).toBe('b-200');
    expect(scenarioCards[1].props('isCoreLoan')).toBe(false);
    expect(scenarioCards[1].props('scenario')).toEqual(refi20);
    expect(scenarioCards[2].props('scenario')).toEqual(refi15);

    // Create button opens refinancing form for the focused loan
    await wrapper.findComponent(BaseButton).trigger('click');
    expect(store.refinanceLoan).toHaveBeenCalledWith('starter-mortgage');

    // Empty loans guards Create button with alert
    store.loans = [] as any;
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    await wrapper.findComponent(BaseButton).trigger('click');
    expect(alertSpy).toHaveBeenCalled();
    alertSpy.mockRestore();
  });
});
