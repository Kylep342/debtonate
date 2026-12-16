import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import LoansPanel from '@/apps/debtonate/components/LoansPanel.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import ManagementPanel from '@/apps/shared/components/ManagementPanel.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import constants from '@/apps/debtonate/constants/constants';

describe('LoansPanel Component (Debtonate)', () => {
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
      LoanCard: {
        name: 'LoanCard',
        template: '<div class="loan-card-stub" />',
        props: ['loan', 'viewedBudgetId'],
      },
    },
  };

  it('renders ListPanel without a Pivot button, syncs viewedBudgetId with store selection, and handles creation', async () => {
    const store = useDebtonateCoreStore();
    (store as any).loansWithTotals = [{ id: 'loan-1', name: 'Loan 1' }];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, absolute: 500 },
      { id: 'b-1', absolute: 800 },
    ];
    store.selectedBudgetId = 'b-1';

    const wrapper = mount(LoansPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.LOANS);
    expect(wrapper.text()).not.toContain('Pivot');

    const loanCard = wrapper.findComponent({ name: 'LoanCard' });
    expect(loanCard.exists()).toBe(true);
    expect(loanCard.props('viewedBudgetId')).toBe('b-1');

    // Falls back to DEFAULT if selectedBudgetId is removed or invalid
    store.selectedBudgetId = 'deleted-budget';
    await wrapper.vm.$nextTick();
    expect(loanCard.props('viewedBudgetId')).toBe(constants.DEFAULT);

    // Verify createItem calls openLoanForm
    const listPanel = wrapper.findComponent(ListPanel);
    listPanel.props('createItem')();
    expect(store.openLoanForm).toHaveBeenCalled();
  });
});
