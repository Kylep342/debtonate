import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import BudgetsPanel from '@/apps/appreciate/components/BudgetsPanel.vue';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import ManagementPanel from '@/apps/shared/components/ManagementPanel.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import constants from '@/apps/appreciate/constants/constants';

describe('BudgetsPanel Component (Appreciate)', () => {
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
        props: ['budget', 'viewedInstrumentId'],
      },
    },
  };

  it('renders career budgets without Pivot button and syncs viewedInstrumentId with store selection', async () => {
    const store = useAppreciateCoreStore();
    (store as any).instrumentsWithTotals = [
      { id: constants.TOTALS, name: 'Totals' },
      { id: 'inst-1', name: '401(k)' },
    ];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 500, absolute: 500 },
      { id: 'b1', relative: 1000, absolute: 1500 }
    ];
    (store as any).monthlyWithdrawalBudgets = [
      { id: constants.DEFAULT, relative: 2000, absolute: 2000 }
    ];
    store.viewPhase = constants.PHASE_CAREER as any;
    store.selectedInstrumentId = 'inst-1';

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.BUDGETS);
    expect(wrapper.text()).not.toContain('Pivot');

    const card = wrapper.findComponent({ name: 'BudgetCard' });
    expect(card.props('viewedInstrumentId')).toBe('inst-1');

    store.selectedInstrumentId = 'missing-inst';
    await wrapper.vm.$nextTick();
    expect(card.props('viewedInstrumentId')).toBe(constants.TOTALS);
  });

  it('renders correctly with withdrawal budgets in retirement phase', async () => {
    const store = useAppreciateCoreStore();
    (store as any).instrumentsWithTotals = [];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, relative: 500, absolute: 500 },
    ];
    (store as any).monthlyWithdrawalBudgets = [
      { id: constants.DEFAULT, relative: 2000, absolute: 2000 },
      { id: 'w1', relative: 3000, absolute: 3000 }
    ];
    store.viewPhase = constants.PHASE_RETIREMENT as any;

    const wrapper = mount(BudgetsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.WITHDRAWALS);
    expect(wrapper.text()).not.toContain('Pivot');
  });
});
