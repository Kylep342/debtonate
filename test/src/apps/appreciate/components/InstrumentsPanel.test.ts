import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';

import InstrumentsPanel from '@/apps/appreciate/components/InstrumentsPanel.vue';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import ManagementPanel from '@/apps/shared/components/ManagementPanel.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import constants from '@/apps/appreciate/constants/constants';

describe('InstrumentsPanel Component (Appreciate)', () => {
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
      InstrumentCard: {
        name: 'InstrumentCard',
        template: '<div class="instrument-card-stub" />',
        props: ['instrument', 'viewedBudgetId'],
      },
    },
  };

  it('renders ListPanel without a Pivot button, syncs viewedBudgetId in career phase, and handles creation', async () => {
    const store = useAppreciateCoreStore();
    (store as any).instrumentsWithTotals = [{ id: 'inst-1', name: 'IRA' }];
    (store as any).monthlyBudgets = [
      { id: constants.DEFAULT, absolute: 0 },
      { id: 'b-1', absolute: 500 },
    ];
    store.viewPhase = constants.PHASE_CAREER as any;
    store.selectedBudgetId = 'b-1';

    const wrapper = mount(InstrumentsPanel, { global: globalConfig });
    expect(wrapper.text()).toContain(constants.INSTRUMENTS);
    expect(wrapper.text()).not.toContain('Pivot');

    const card = wrapper.findComponent({ name: 'InstrumentCard' });
    expect(card.exists()).toBe(true);
    expect(card.props('viewedBudgetId')).toBe('b-1');

    const listPanel = wrapper.findComponent(ListPanel);
    listPanel.props('createItem')();
    expect(store.openInstrumentForm).toHaveBeenCalled();
  });

  it('syncs viewedBudgetId with selectedWithdrawalBudgetId in retirement phase and falls back to DEFAULT', async () => {
    const store = useAppreciateCoreStore();
    (store as any).instrumentsWithTotals = [{ id: 'inst-1', name: 'IRA' }];
    (store as any).monthlyBudgets = [{ id: constants.DEFAULT, absolute: 0 }];
    (store as any).monthlyWithdrawalBudgets = [
      { id: constants.DEFAULT, absolute: 2000 },
      { id: 'w-1', absolute: 3000 },
    ];
    store.viewPhase = constants.PHASE_RETIREMENT as any;
    store.selectedWithdrawalBudgetId = 'w-1';

    const wrapper = mount(InstrumentsPanel, { global: globalConfig });
    const card = wrapper.findComponent({ name: 'InstrumentCard' });
    expect(card.props('viewedBudgetId')).toBe('w-1');

    // Switching back to career phase uses selectedBudgetId (falls back to DEFAULT)
    store.viewPhase = constants.PHASE_CAREER as any;
    await wrapper.vm.$nextTick();
    expect(card.props('viewedBudgetId')).toBe(constants.DEFAULT);
  });
});
