import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import SummaryCard from '@/apps/shared/components/SummaryCard.vue';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('SummaryCard Component', () => {
  let pinia: ReturnType<typeof createTestingPinia>;

  beforeEach(() => {
    pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  const getGlobalConfig = () => ({
    plugins: [pinia],
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  const baseProps = {
    anchorId: 'card-1',
    title: 'Primary Card',
    subtitle: '5.00% APR · $400/month',
    menuButtons: [
      { text: 'Details', onClick: vi.fn() },
      { text: 'Edit', onClick: vi.fn() },
    ],
  };

  it('renders header title, subtitle, badge, and metric rows', () => {
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((val: any) => `$${val}`);

    const wrapper = mount(SummaryCard, {
      props: {
        ...baseProps,
        badge: { text: 'Optimal', badgeClass: 'badge-success' },
        isBaseline: true,
        metrics: [
          { label: 'Principal', value: '$20,000', tooltip: 'Initial loan amount' },
          {
            label: 'Withdrawal Rate',
            value: '3.80%',
            badge: { text: '4% Rule', badgeClass: 'badge-info' },
          },
        ],
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.find('h2.cardHeaderTitle').text()).toBe('Primary Card');
    expect(wrapper.find('.cardHeaderTitle + .badge').text()).toBe('Optimal');
    expect(wrapper.find('.cardHeaderSubtitle').text()).toBe('5.00% APR · $400/month');
    expect(wrapper.classes()).toContain('border-primary/25');
    expect(wrapper.find('.card-body').classes()).toContain('p-3');
    expect(wrapper.find('.card-body').classes()).not.toContain('p-4');
    expect(wrapper.find('.card-body').classes()).not.toContain('md:px-6');
    expect(wrapper.text()).toContain('Principal');
    expect(wrapper.text()).toContain('$20,000');
    expect(wrapper.text()).toContain('4% Rule');
  });

  it('renders DonutGraph, composition bar, and slice percentages when showGraph is true', () => {
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((val: any) => `$${val}`);

    const wrapper = mount(SummaryCard, {
      props: {
        ...baseProps,
        showGraph: true,
        graphHeader: 'Cost Breakdown',
        graphConfig: { id: 'donut' },
        graphContent: [
          { label: 'Interest', value: 2500, color: '#ef4444' },
          { label: 'Principal', value: 7500, color: '#3b82f6' },
        ],
      },
      global: getGlobalConfig(),
    });

    expect(wrapper.find('h3').text()).toBe('Cost Breakdown');
    const donut = wrapper.findComponent(DonutGraph);
    expect(donut.exists()).toBe(true);
    expect(donut.props('centerLabel')).toBe('Interest');
    expect(donut.props('centerValue')).toBe('25%');

    expect(wrapper.find('.composition-bar').exists()).toBe(true);
    expect(wrapper.text()).toContain('25%');
    expect(wrapper.text()).toContain('75%');
  });

  it('toggles collapsed state via header button and exposed methods', async () => {
    const wrapper = mount(SummaryCard, {
      props: {
        ...baseProps,
        metrics: [{ label: 'Principal', value: '$10,000' }],
      },
      global: getGlobalConfig(),
    });

    const collapseBtn = wrapper.find(`#${elementIds.BTN_CARD_COLLAPSE_PREFIX}-card-1`);
    expect(collapseBtn.exists()).toBe(true);
    expect(collapseBtn.text()).toBe('-');
    expect(wrapper.text()).toContain('Principal');

    await collapseBtn.trigger('click');
    expect(collapseBtn.text()).toBe('+');
    expect(wrapper.text()).not.toContain('Principal');

    await (wrapper.vm as any).expand();
    expect(wrapper.text()).toContain('Principal');

    await (wrapper.vm as any).collapse();
    expect(wrapper.text()).not.toContain('Principal');
  });

  it('mounts cleanly in isolation without Pinia using fallback money formatting', () => {
    setActivePinia(undefined);

    const wrapper = mount(SummaryCard, {
      props: {
        ...baseProps,
        showGraph: true,
        graphContent: [
          { label: 'Slice A', value: 0, color: 'red' },
          { label: 'Slice B', value: 1000, color: 'blue' },
        ],
      },
    });

    expect(wrapper.text()).toContain('Slice A');
    expect(wrapper.text()).toContain('0%');
    expect(wrapper.text()).toContain('100%');
    expect(wrapper.text()).toContain('$1,000');
  });

  it('renders hover tooltip for clipped card title, subtitle, and explanatory metric tooltips', async () => {
    const globalOptions = useGlobalOptionsStore();
    vi.mocked(globalOptions.Money).mockImplementation((val: any) => `$${val}`);

    const wrapper = mount(SummaryCard, {
      props: {
        ...baseProps,
        title: 'Very Long Retirement Target Date Fund 2060',
        subtitle: '7.50% Return · $250,000.00 Current Balance',
        metrics: [
          {
            label: 'Crossover Point',
            value: 'Year 14',
            tooltip: 'Crossover Point (Growth >= Contribution)',
          },
          {
            label: 'Payment Worth at Payoff (CYM)',
            value: '$842.10/month',
          },
        ],
      },
      global: getGlobalConfig(),
    });

    const titleEl = wrapper.find('h2.cardHeaderTitle');
    Object.defineProperty(titleEl.element, 'clientWidth', { value: 90, configurable: true });
    Object.defineProperty(titleEl.element, 'scrollWidth', { value: 260, configurable: true });
    await titleEl.trigger('mouseenter');
    await nextTick();

    let tip = document.body.querySelector('[data-overflow-tooltip]');
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toContain('Very Long Retirement Target Date Fund 2060');

    await titleEl.trigger('mouseleave');
    await nextTick();
    expect(document.body.querySelector('[data-overflow-tooltip]')).toBeNull();

    // Explanatory metric tooltip renders on hover even when label is not clipped
    const cells = wrapper.findAll('tbody tr td:first-child');
    Object.defineProperty(cells[0].element, 'clientWidth', { value: 180, configurable: true });
    Object.defineProperty(cells[0].element, 'scrollWidth', { value: 180, configurable: true });
    await cells[0].trigger('mouseenter');
    await nextTick();

    tip = document.body.querySelector('[data-overflow-tooltip]');
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toContain('Crossover Point (Growth >= Contribution)');

    await cells[0].trigger('mouseleave');
    wrapper.unmount();
  });
});
