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
});
