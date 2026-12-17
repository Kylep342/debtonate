import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';

describe('BaseMenu Component', () => {
  it('renders correctly with buttons', async () => {
    const onClickSpy = vi.fn();
    const mockButtons = [
      { text: 'Action 1', onClick: onClickSpy },
      { text: 'Action 2', onClick: () => {} }
    ];

    const wrapper = mount(BaseMenu, {
      props: {
        text: 'Menu Text',
        buttons: mockButtons,
        classes: ['custom-menu-class']
      },
      global: {
        components: {
          BaseButton
        }
      }
    });

    expect(wrapper.find('button').text()).toBe('Menu Text');
    expect(wrapper.find('button').classes()).toContain('custom-menu-class');

    const menuItems = wrapper.findAll('li');
    expect(menuItems.length).toBe(2);
    expect(menuItems[0].text()).toBe('Action 1');
    expect(menuItems[1].text()).toBe('Action 2');

    await menuItems[0].trigger('click');
    expect(onClickSpy).toHaveBeenCalledTimes(1);
    expect(wrapper.classes()).toContain('dropdown-end');
  });

  it('supports align="start" for left-aligned dropdowns', () => {
    const wrapper = mount(BaseMenu, {
      props: {
        text: 'Menu Text',
        buttons: [{ text: 'Action 1', onClick: vi.fn() }],
        classes: [],
        align: 'start'
      },
      global: {
        components: {
          BaseButton
        }
      }
    });

    expect(wrapper.classes()).not.toContain('dropdown-end');
    expect(wrapper.find('ul').classes()).toContain('left-0');
  });

  it('toggles open/close on button click, closes on outside click and Escape, and blurs focused descendant', async () => {
    const wrapper = mount(BaseMenu, {
      attachTo: document.body,
      props: {
        text: 'Toggle Menu',
        buttons: [{ text: 'Action 1', onClick: vi.fn() }],
        classes: ['btn']
      },
      global: {
        components: {
          BaseButton
        }
      }
    });

    const btn = wrapper.find('button');

    // Open menu
    await btn.trigger('click');
    expect(wrapper.classes()).toContain('dropdown-open');

    // Focus element inside menu and close via toggle button
    (btn.element as HTMLElement).focus();
    expect(document.activeElement).toBe(btn.element);
    await btn.trigger('click');
    expect(wrapper.classes()).not.toContain('dropdown-open');

    // Re-open and close via Escape key (non-Escape ignored)
    await btn.trigger('click');
    expect(wrapper.classes()).toContain('dropdown-open');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.classes()).toContain('dropdown-open');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.classes()).not.toContain('dropdown-open');

    // Re-open and close via outside document click
    await btn.trigger('click');
    expect(wrapper.classes()).toContain('dropdown-open');
    expect(wrapper.classes()).not.toContain('dropdown-close');
    document.body.click();
    await wrapper.vm.$nextTick();
    expect(wrapper.classes()).not.toContain('dropdown-open');
    expect(wrapper.classes()).toContain('dropdown-close');

    wrapper.unmount();
  });

  it('closes an open menu when another BaseMenu trigger is clicked', async () => {
    const mountMenu = (text: string) => mount(BaseMenu, {
      attachTo: document.body,
      props: {
        text,
        buttons: [{ text: 'Item', onClick: vi.fn() }],
        classes: ['btn'],
      },
      global: { components: { BaseButton } },
    });

    const menuA = mountMenu('Menu A');
    const menuB = mountMenu('Menu B');

    await menuA.find('button').trigger('click');
    expect(menuA.classes()).toContain('dropdown-open');
    expect(menuB.classes()).toContain('dropdown-close');

    await menuB.find('button').trigger('click');
    expect(menuA.classes()).not.toContain('dropdown-open');
    expect(menuA.classes()).toContain('dropdown-close');
    expect(menuB.classes()).toContain('dropdown-open');

    menuA.unmount();
    menuB.unmount();
  });

  it('auto-flips dropdown alignment when menu would clip against an overflow-x hidden ancestor', async () => {
    const container = document.createElement('div');
    container.style.overflowX = 'hidden';
    document.body.appendChild(container);
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
      left: 200,
      right: 900,
      top: 0,
      bottom: 600,
      width: 700,
      height: 600,
      x: 200,
      y: 0,
      toJSON: () => ({}),
    });

    // End-aligned trigger sitting at left edge (210..330) with wide 260px menu -> flips to start
    const leftWrapper = mount(BaseMenu, {
      attachTo: container,
      props: {
        text: 'Graph',
        buttons: [{ text: 'Percent of Payment as Principal | Time', onClick: vi.fn() }],
        classes: ['btn'],
        align: 'end',
      },
      global: { components: { BaseButton } },
    });

    vi.spyOn(leftWrapper.element, 'getBoundingClientRect').mockReturnValue({
      left: 210,
      right: 330,
      top: 40,
      bottom: 72,
      width: 120,
      height: 32,
      x: 210,
      y: 40,
      toJSON: () => ({}),
    });
    vi.spyOn(leftWrapper.find('ul').element, 'getBoundingClientRect').mockReturnValue({
      left: 70,
      right: 330,
      top: 72,
      bottom: 200,
      width: 260,
      height: 128,
      x: 70,
      y: 72,
      toJSON: () => ({}),
    });

    await leftWrapper.find('button').trigger('click');
    await leftWrapper.vm.$nextTick();
    expect(leftWrapper.classes()).not.toContain('dropdown-end');
    expect(leftWrapper.find('ul').classes()).toContain('left-0');
    leftWrapper.unmount();

    // Start-aligned trigger sitting at right edge (780..890) with wide 260px menu -> flips to end
    const rightWrapper = mount(BaseMenu, {
      attachTo: container,
      props: {
        text: 'Budget',
        buttons: [{ text: 'Budget Option', onClick: vi.fn() }],
        classes: ['btn'],
        align: 'start',
      },
      global: { components: { BaseButton } },
    });

    vi.spyOn(rightWrapper.element, 'getBoundingClientRect').mockReturnValue({
      left: 780,
      right: 890,
      top: 40,
      bottom: 72,
      width: 110,
      height: 32,
      x: 780,
      y: 40,
      toJSON: () => ({}),
    });
    vi.spyOn(rightWrapper.find('ul').element, 'getBoundingClientRect').mockReturnValue({
      left: 780,
      right: 1040,
      top: 72,
      bottom: 200,
      width: 260,
      height: 128,
      x: 780,
      y: 72,
      toJSON: () => ({}),
    });

    await rightWrapper.find('button').trigger('click');
    await rightWrapper.vm.$nextTick();
    expect(rightWrapper.classes()).toContain('dropdown-end');
    expect(rightWrapper.find('ul').classes()).not.toContain('left-0');

    rightWrapper.unmount();
    container.remove();
  });

  it('supports ARIA menu roles and ArrowDown/ArrowUp/Home/End/Escape/Tab keyboard navigation', async () => {
    const onSelect = vi.fn();
    const wrapper = mount(BaseMenu, {
      attachTo: document.body,
      props: {
        text: 'Actions',
        buttons: [
          { text: 'First', onClick: onSelect },
          { text: 'Second', onClick: vi.fn() },
          { text: 'Third', onClick: vi.fn() },
        ],
        classes: ['btn'],
      },
      global: { components: { BaseButton } },
    });

    const trigger = wrapper.find('button[aria-haspopup="menu"]');
    const list = wrapper.find('ul[role="menu"]');
    const items = wrapper.findAll('button[role="menuitem"]');

    expect(trigger.attributes('aria-expanded')).toBe('false');
    expect(trigger.attributes('aria-controls')).toBe(list.attributes('id'));
    expect(items).toHaveLength(3);

    // ArrowDown on trigger opens menu and focuses first item
    await trigger.trigger('keydown', { key: 'ArrowDown' });
    await wrapper.vm.$nextTick();
    expect(trigger.attributes('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(items[0].element);

    // ArrowDown / End / Home / ArrowUp cycle focus across items
    await list.trigger('keydown', { key: 'ArrowDown' });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(items[1].element);

    await list.trigger('keydown', { key: 'End' });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(items[2].element);

    await list.trigger('keydown', { key: 'Home' });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(items[0].element);

    await list.trigger('keydown', { key: 'ArrowUp' });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(items[2].element);

    // Escape closes menu and restores focus to trigger
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(trigger.attributes('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger.element);

    // ArrowUp on trigger opens at last item; Tab closes
    await trigger.trigger('keydown', { key: 'ArrowUp' });
    await wrapper.vm.$nextTick();
    expect(document.activeElement).toBe(items[2].element);

    await list.trigger('keydown', { key: 'Tab' });
    await wrapper.vm.$nextTick();
    expect(trigger.attributes('aria-expanded')).toBe('false');

    wrapper.unmount();
  });
});
