import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TimeTravelScrubber from '@/apps/shared/components/TimeTravelScrubber.vue';
import elementIds from '@/apps/shared/constants/elementIds';

describe('TimeTravelScrubber Component', () => {
  const periodLabel = (p: number) => `Month ${p}`;

  it('renders inactive scrubber bar without a select dropdown, steps forward/backward, scrubs via range input, and resets', async () => {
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
      },
    });

    expect(wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).exists()).toBe(true);
    expect(wrapper.text()).toContain('Full Timeline');
    expect(wrapper.text().toLowerCase()).not.toContain('scrub');
    // Budget/series selector has been hoisted out of the scrubber into the analysis header
    expect(wrapper.find('select').exists()).toBe(false);
    // Reset and -1 disabled while inactive; stat ribbon hidden
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_PREV}`).attributes('disabled')).toBeDefined();
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).attributes('disabled')).toBeDefined();
    expect(wrapper.text()).not.toContain('Remaining');

    // Step forward from inactive activates at minPeriod + 1
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_NEXT}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([1]);

    // Update modelValue to 12 -> stat ribbon becomes visible with polite live region and valuetext
    await wrapper.setProps({ modelValue: 12 });
    expect(wrapper.text()).toContain('Month 12');
    expect(wrapper.text()).toContain('Remaining');
    expect(wrapper.text()).toContain('$10,000');
    expect(wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`).attributes('aria-valuetext')).toBe('Month 12');
    expect(wrapper.find('[aria-live="polite"]').exists()).toBe(true);
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_PREV}`).attributes('aria-label')).toBe('Previous period');
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_NEXT}`).attributes('aria-label')).toBe('Next period');
    expect(wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).attributes('aria-label')).toBe('Reset to full timeline');

    // Step backward from 12 -> 11
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_PREV}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![1]).toEqual([11]);

    // Scrub slider directly to 20
    const range = wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`);
    await range.setValue('20');
    expect(wrapper.emitted('update:modelValue')![2]).toEqual([20]);

    // Reset returns null
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![3]).toEqual([null]);

    // When minPeriod >= 1, stepping forward from inactive enters at minPeriod, then increments
    await wrapper.setProps({ minPeriod: 1, modelValue: null });
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_NEXT}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![4]).toEqual([1]);
    await wrapper.setProps({ modelValue: 1 });
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_NEXT}`).trigger('click');
    expect(wrapper.emitted('update:modelValue')![5]).toEqual([2]);
  });

  it('applies accentColor via contrast-safe CSS token and left accent border, falling back to stat tones when unset', async () => {
    const wrapper = mount(TimeTravelScrubber, {
      props: {
        minPeriod: 0,
        maxPeriod: 24,
        modelValue: 12,
        periodLabel,
        accentColor: 'var(--color-secondary)',
        stats: [
          { label: 'Remaining', value: '$10,000', sub: '50% paid', tone: 'primary' },
          { label: 'Growth', value: '$2,500', tone: 'success' },
          { label: 'Alert', value: '$0', tone: 'warning' },
          { label: 'Other', value: '12 mo', tone: 'default' },
        ],
      },
    });

    const cards = wrapper.findAll('.time-travel-stat-card');
    const values = wrapper.findAll('.font-mono.font-bold');
    expect(cards).toHaveLength(4);
    expect(values).toHaveLength(4);
    cards.forEach((card) => {
      expect(card.attributes('style')).toContain('--tt-accent: var(--color-secondary)');
    });
    values.forEach((el) => {
      expect(el.classes()).toContain('time-travel-stat-value');
      expect(el.classes()).not.toContain('text-primary');
      expect(el.classes()).not.toContain('text-success');
      expect(el.classes()).not.toContain('text-warning');
      expect(el.classes()).not.toContain('text-base-content');
    });

    // Updating accentColor updates CSS custom property reactively (e.g. hex color on special graphs)
    await wrapper.setProps({ accentColor: '#a855f7' });
    cards.forEach((card) => {
      expect(card.attributes('style')).toContain('--tt-accent: #a855f7');
    });

    // Clearing accentColor falls back to toneClass and removes accent card styling
    await wrapper.setProps({ accentColor: null });
    expect(wrapper.findAll('.time-travel-stat-card')).toHaveLength(0);
    expect(values[0].classes()).toContain('text-primary');
    expect(values[1].classes()).toContain('text-success');
    expect(values[2].classes()).toContain('text-warning');
    expect(values[3].classes()).toContain('text-base-content');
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
