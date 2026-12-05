import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';

const mockClippedDimensions = (el: HTMLElement, clipped: boolean) => {
  Object.defineProperty(el, 'clientWidth', { value: 100, configurable: true });
  Object.defineProperty(el, 'scrollWidth', { value: clipped ? 220 : 100, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: 20, configurable: true });
  Object.defineProperty(el, 'scrollHeight', { value: 20, configurable: true });
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left: 48,
    right: 148,
    top: 120,
    bottom: 140,
    width: 100,
    height: 20,
    x: 48,
    y: 120,
    toJSON: () => ({}),
  });
};

describe('OverflowTooltip Component', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('does not render tooltip when hovered element is not clipped', async () => {
    const wrapper = mount(OverflowTooltip, {
      props: { tag: 'h2', text: 'Short Title' },
      attrs: { class: 'cardHeaderTitle truncate' },
      slots: { default: 'Short Title' },
    });

    const trigger = wrapper.find('h2.cardHeaderTitle');
    expect(trigger.exists()).toBe(true);
    mockClippedDimensions(trigger.element as HTMLElement, false);

    await trigger.trigger('mouseenter');
    await nextTick();

    expect(document.body.querySelector('[data-overflow-tooltip]')).toBeNull();
    expect(trigger.attributes('aria-describedby')).toBeUndefined();
    wrapper.unmount();
  });

  it('renders full text and optional detail in teleported hover tooltip when clipped', async () => {
    const wrapper = mount(OverflowTooltip, {
      props: {
        tag: 'h2',
        text: 'Vanguard Target Retirement 2055 Fund',
        detail: '7.00% Return · $125,000.00',
      },
      attrs: { class: 'cardHeaderTitle truncate' },
      slots: { default: 'Vanguard Target Retirement 2055 Fund' },
    });

    const trigger = wrapper.find('h2.cardHeaderTitle');
    mockClippedDimensions(trigger.element as HTMLElement, true);

    await trigger.trigger('mouseenter');
    await nextTick();

    const tip = document.body.querySelector('[data-overflow-tooltip]') as HTMLElement | null;
    expect(tip).not.toBeNull();
    expect(tip?.getAttribute('role')).toBe('tooltip');
    expect(tip?.textContent).toContain('Vanguard Target Retirement 2055 Fund');
    expect(tip?.textContent).toContain('7.00% Return · $125,000.00');
    expect(trigger.attributes('aria-describedby')).toBe(tip?.id);

    await trigger.trigger('mouseleave');
    await nextTick();
    expect(document.body.querySelector('[data-overflow-tooltip]')).toBeNull();
    wrapper.unmount();
  });

  it('falls back to slot textContent when text prop is omitted and supports always/disabled props', async () => {
    const wrapper = mount(OverflowTooltip, {
      props: { tag: 'span', always: true },
      slots: { default: 'Crossover Point (Growth >= Contribution)' },
    });

    const trigger = wrapper.find('span');
    mockClippedDimensions(trigger.element as HTMLElement, false);

    await trigger.trigger('mouseenter');
    await nextTick();

    const tip = document.body.querySelector('[data-overflow-tooltip]');
    expect(tip?.textContent).toContain('Crossover Point (Growth >= Contribution)');

    await trigger.trigger('mouseleave');
    await wrapper.setProps({ disabled: true });
    await trigger.trigger('mouseenter');
    await nextTick();
    expect(document.body.querySelector('[data-overflow-tooltip]')).toBeNull();
    wrapper.unmount();
  });

  it('teleports inside ancestor dialog so tooltips stay above native modal top-layer', async () => {
    const dialog = document.createElement('dialog');
    const mountHost = document.createElement('div');
    dialog.appendChild(mountHost);
    document.body.appendChild(dialog);

    const wrapper = mount(OverflowTooltip, {
      attachTo: mountHost,
      props: { tag: 'h2', text: 'Long Modal Header Title' },
      slots: { default: 'Long Modal Header Title' },
    });

    const trigger = wrapper.find('h2');
    mockClippedDimensions(trigger.element as HTMLElement, true);

    await trigger.trigger('focus');
    await nextTick();

    const tipInDialog = dialog.querySelector('[data-overflow-tooltip]');
    expect(tipInDialog).not.toBeNull();
    expect(tipInDialog?.textContent).toContain('Long Modal Header Title');

    // Escape key dismisses active tooltip
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(dialog.querySelector('[data-overflow-tooltip]')).toBeNull();

    // Scroll also dismisses active tooltip
    await trigger.trigger('focus');
    await nextTick();
    expect(dialog.querySelector('[data-overflow-tooltip]')).not.toBeNull();
    window.dispatchEvent(new Event('scroll'));
    await nextTick();
    expect(dialog.querySelector('[data-overflow-tooltip]')).toBeNull();

    wrapper.unmount();
  });
});
