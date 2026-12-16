import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { setActivePinia } from 'pinia';
import SiteIntro from '@/apps/shared/components/SiteIntro.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { DEBTONATE_STARTER_SCENARIOS, StarterScenario } from '@/apps/shared/constants/starterScenarios';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('SiteIntro Component', () => {
  it('renders correctly with props and hides starter scenarios when none are provided', () => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
    const globalOptions = useGlobalOptionsStore();

    // Mock the Money helper
    vi.mocked(globalOptions.Money).mockImplementation((amount) => `$${amount}`);

    const wrapper = mount(SiteIntro, {
      props: {
        appName: 'TestApp',
        appDescription: 'doing cool stuff',
        itemType: 'widgets',
        budgetAction: 'payments'
      },
      global: {
        plugins: [pinia]
      }
    });

    expect(wrapper.text()).toContain('Welcome to TestApp!');
    expect(wrapper.text()).toContain('financial calculator for doing cool stuff');
    expect(wrapper.text()).toContain('towards my debt'); // budgetAction='payments' -> 'debt'
    expect(wrapper.text()).toContain('add some widgets');
    expect(wrapper.text()).toContain('additional payments');
    expect(wrapper.text()).not.toContain('Or try a starter scenario');
  });

  it('renders correct text for contributions action', () => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((amount) => `$${amount}`);

    const wrapper = mount(SiteIntro, {
      props: {
        appName: 'TestApp',
        appDescription: 'stuff',
        itemType: 'stuff',
        budgetAction: 'contributions'
      },
      global: {
        plugins: [pinia]
      }
    });

    expect(wrapper.text()).toContain('towards my retirement'); // budgetAction='contributions' -> 'retirement'
    expect(wrapper.text()).toContain('additional contributions');
  });

  it('renders starter scenario cards with formatted metrics and emits selectScenario on click', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((amount) => `$${Number(amount).toLocaleString('en-US')}`);
    vi.mocked(globalOptions.Percent).mockImplementation((val) => `${val}%`);

    const customScenarios: StarterScenario[] = [
      ...DEBTONATE_STARTER_SCENARIOS,
      {
        id: 'custom-horizon',
        app: 'appreciate',
        title: 'Custom Horizon',
        badge: 'Test',
        description: 'Tests years and unitless count metrics.',
        metrics: [
          { label: 'Horizon', kind: 'years', value: 20 },
          { label: 'Items', kind: 'count', value: 4 },
        ],
        state: {},
      },
    ];

    const wrapper = mount(SiteIntro, {
      props: {
        appName: 'Debtonate',
        appDescription: 'analyzing debt',
        itemType: 'loans',
        budgetAction: 'payments',
        scenarios: customScenarios,
      },
      global: {
        plugins: [pinia],
      },
    });

    expect(wrapper.text()).toContain('Or try a starter scenario');
    expect(wrapper.text()).toContain('Multi-Debt Payoff Mix');
    expect(wrapper.text()).toContain('$55,000');
    expect(wrapper.text()).toContain('$600/mo');
    expect(wrapper.text()).toContain('6.75%');
    expect(wrapper.text()).toContain('20 yrs');
    expect(wrapper.text()).toContain('Items: 4');

    const firstBtn = wrapper.find(`#${elementIds.BTN_STARTER_SCENARIO_PREFIX}-${DEBTONATE_STARTER_SCENARIOS[0].id}`);
    expect(firstBtn.exists()).toBe(true);
    await firstBtn.trigger('click');

    expect(wrapper.emitted('selectScenario')).toBeTruthy();
    expect(wrapper.emitted('selectScenario')![0]).toEqual([DEBTONATE_STARTER_SCENARIOS[0]]);
  });
});
