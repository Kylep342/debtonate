import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LoanCard from '@/apps/debtonate/components/LoanCard.vue';
import RefinancingScenarioCard from '@/apps/debtonate/components/RefinancingScenarioCard.vue';
import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import ColorDot from '@/apps/shared/components/ColorDot.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';

describe('RefinancingScenarioCard Component (Debtonate)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const globalConfig = {
    components: {
      BaseCard,
      BaseMenu,
      BaseButton,
      BaseTable,
      DonutGraph,
      ColorDot,
    },
  };

  it('renders core loan and refinancing scenario cards with budget and Use Highest Payment updates', async () => {
    const store = useDebtonateCoreStore();
    const loanId = store.createLoan(420000, 0.0675, 30, '30-Year Mortgage', 395000, 0);
    const budgetId = store.createBudget(200);
    const refiId = store.createRefinanceScenario(loanId, 395000, 0.055, 30, '30-Yr Refi (5.5%)', 4000);

    const parentLoan = store.getLoan(loanId)!;
    const scenario = store.refinancingScenarios[loanId][0];

    const coreWrapper = mount(RefinancingScenarioCard, {
      props: {
        scenario: parentLoan,
        parentLoan,
        viewedBudgetId: constants.DEFAULT,
        isCoreLoan: true,
      },
      global: globalConfig,
    });
    expect(coreWrapper.text()).toContain(constants.NAME_CURRENT_TERMS);
    expect(coreWrapper.text()).toContain('Baseline');
    expect(coreWrapper.text()).toContain('30-Year Mortgage');
    expect(coreWrapper.findComponent(BaseMenu).props('buttons')).toHaveLength(2);

    const refiWrapper = mount(RefinancingScenarioCard, {
      props: {
        scenario,
        parentLoan,
        viewedBudgetId: budgetId,
        isCoreLoan: false,
      },
      global: globalConfig,
    });
    expect(refiWrapper.text()).toContain('30-Yr Refi (5.5%)');
    expect(refiWrapper.text()).not.toContain('Matched');

    // Enabling Use Highest Payment matches the lower refi payment to the core mortgage payment
    store.toggleRefinancingUseHighestPayment();
    await refiWrapper.vm.$nextTick();
    expect(refiWrapper.text()).toContain('Matched');

    // Menu actions: Focus on Chart, Details, Delete
    const menuButtons = refiWrapper.findComponent(BaseMenu).props('buttons') as Array<{ text: string; onClick: () => void }>;
    expect(menuButtons.map((b) => b.text)).toEqual(['Focus on Chart', constants.BTN_DETAILS, constants.BTN_DELETE]);

    menuButtons[0].onClick();
    expect(store.selectedRefinancingScenarioId).toBe(refiId);

    const viewSpy = vi.spyOn(store, 'viewLoan');
    menuButtons[1].onClick();
    expect(viewSpy).toHaveBeenCalledWith(loanId, refiId);

    menuButtons[2].onClick();
    expect(store.refinancingScenarios[loanId]).toHaveLength(0);
    expect(store.selectedRefinancingScenarioId).toBeNull();
  });

  it('uses distinct DOM anchor ids and renders donut arcs alongside the matching LoanCard', async () => {
    const store = useDebtonateCoreStore();
    store.createLoan(420000, 0.0675, 30, '30-Year Mortgage', 395000, 0);
    const totalsLoan = store.totalsAsALoan;

    const loanWrapper = mount(LoanCard, {
      props: { loan: totalsLoan, viewedBudgetId: constants.DEFAULT },
      global: globalConfig,
      attachTo: document.body,
    });
    const scenarioWrapper = mount(RefinancingScenarioCard, {
      props: {
        scenario: totalsLoan,
        parentLoan: totalsLoan,
        viewedBudgetId: constants.DEFAULT,
        isCoreLoan: true,
      },
      global: globalConfig,
      attachTo: document.body,
    });

    await loanWrapper.vm.$nextTick();
    await scenarioWrapper.vm.$nextTick();

    const loanSvg = loanWrapper.find('svg[role="img"]');
    const scenarioSvg = scenarioWrapper.find('svg[role="img"]');
    expect(loanSvg.attributes('id')).toBe(`donut-graph-${constants.TOTALS}`);
    expect(scenarioSvg.attributes('id')).toBe(`donut-graph-scenario-${constants.TOTALS}`);
    expect(loanSvg.findAll('path')).toHaveLength(2);
    expect(scenarioSvg.findAll('path')).toHaveLength(2);

    loanWrapper.unmount();
    scenarioWrapper.unmount();
  });
});
