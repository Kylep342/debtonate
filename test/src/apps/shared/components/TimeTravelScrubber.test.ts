import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TimeTravelScrubber from '@/apps/shared/components/TimeTravelScrubber.vue';
import elementIds from '@/apps/shared/constants/elementIds';

describe('TimeTravelScrubber Component', () => {
  const periodLabel = (p: number) => `Month ${p}`;

  it('renders inactive scrubber bar, steps forward/backward, scrubs via range input, and resets', async () => {
    const wrapper = mount(TimeTravelScrubber, {
      props: {
        minPeriod: 0,
        maxPeriod: 24,
        modelValue: null,
        periodLabel,
        stats: [
          { label: 'Remaining', value: '$10,000', sub: '50% paid', tone: 'primary' },
          { label: 'Growth', value: '$2,500', tone: 'success' },
          { label: 'Alert', value: '$0', tone: 'warning' },
          { label: 'Other', value: '12 mo', tone: 'default' },
        ],
        seriesOptions: [
          { id: 'b1', label: 'Budget 1' },
          { id: 'default', label: 'Minimum' },
        ],
        selectedSeriesId: 'b1',
      },
    });

    expect(wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).exists()).toBe(true);
    expect(wrapper.text()).toContain('Full Timeline');
    expect(wrapper.text().toLowerCase()).not.toContain('scrub');
    // Series selector stays mounted when inactive so the range track never shifts geometry
    expect(wrapper.find(`#${elementIds.SELECT_SCRUBBER_SERIES}`).exists()).toBe(true);
    // Reset and -1 disabled while inactive; stat ribbon hidden
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_PREV}`).attributes('disabled')).toBeDefined();
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).attributes('disabled')).toBeDefined();
    expect(wrapper.text()).not.toContain('Remaining');

    // Step forward from inactive activates at minPeriod + 1
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_NEXT}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([1]);

    // Update modelValue to 12 -> stat ribbon becomes visible
    await wrapper.setProps({ modelValue: 12 });
    expect(wrapper.text()).toContain('Month 12');
    expect(wrapper.text()).toContain('Remaining');
    expect(wrapper.text()).toContain('$10,000');

    // Step backward from 12 -> 11
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_PREV}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![1]).toEqual([11]);

    // Scrub slider directly to 20
    const range = wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`);
    await range.setValue('20');
    expect(wrapper.emitted('update:modelValue')![2]).toEqual([20]);

    // Change series option
    const select = wrapper.find(`#${elementIds.SELECT_SCRUBBER_SERIES}`);
    await select.setValue('default');
    expect(wrapper.emitted('update:selectedSeriesId')![0]).toEqual(['default']);

    // Reset returns null
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![3]).toEqual([null]);
  });

  it('hides itself when maxPeriod <= minPeriod', () => {
    const wrapper = mount(TimeTravelScrubber, {
      props: {
        minPeriod: 0,
        maxPeriod: 0,
        modelValue: null,
        periodLabel,
      },
    });
    expect(wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).exists()).toBe(false);
  });
});
