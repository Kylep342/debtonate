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
    },
  };

  it('renders correctly with budgets and no Pivot button', async () => {
    const store = useDebtonateCoreStore();
    (store as any).loansWithTotals = [];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 500, absolute: 500 },
      { id: 'b1', relative: 1000, absolute: 1500 }
    ];

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.BUDGETS);
    expect(wrapper.text()).not.toContain('Pivot');
  });

  it('syncs viewedLoanId with store selectedLoanId and falls back to TOTALS when switching phases', async () => {
    const store = useDebtonateCoreStore();
    const loanItem = { id: 'loan-1', name: 'Auto Loan' };
    const scenItem = { id: 'scen-1', name: 'Refi 1' };
    (store as any).loansWithTotals = [{ id: constants.TOTALS, name: 'All Loans' }, loanItem];
    (store as any).loansWithScenarios = [{ id: constants.TOTALS, name: 'All Loans' }, loanItem, scenItem];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 0, absolute: 500 },
    ];
    store.viewPhase = constants.PHASE_REPATRIATE;
    store.selectedLoanId = 'scen-1';

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    const budgetCard = wrapper.findComponent({ name: 'BudgetCard' });
    expect(budgetCard.props('viewedLoanId')).toBe('scen-1');

    // Switch back to Debtonate phase where scen-1 is not in loansWithTotals -> falls back to TOTALS
    store.viewPhase = constants.PHASE_DEBTONATE;
    await wrapper.vm.$nextTick();
    expect(budgetCard.props('viewedLoanId')).toBe(constants.TOTALS);

    // Selecting a valid loan syncs to BudgetCard
    store.selectedLoanId = 'loan-1';
    await wrapper.vm.$nextTick();
    expect(budgetCard.props('viewedLoanId')).toBe('loan-1');
  });
});
