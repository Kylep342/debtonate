import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ListPanel from '@/apps/shared/components/ListPanel.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import ManagementPanel from '@/apps/shared/components/ManagementPanel.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';

describe('ListPanel Component', () => {
  const mockItems = [{ id: '1' }, { id: '2' }];
  const mockPivotMenu = {
    text: 'Pivot',
    buttons: [],
    classes: [] // Provided classes prop
  };

  const globalConfig = {
    components: {
      BaseCard,
      ManagementPanel,
      BaseButton,
      BaseMenu
    }
  };

  it('renders correctly with items and slots', () => {
    const createItem = vi.fn();
    const wrapper = mount(ListPanel, {
      props: {
        panelId: 'test-panel',
        title: 'My Panel',
        items: mockItems,
        createItem,
        pivotMenu: mockPivotMenu,
        createText: 'Create New'
      },
      slots: {
        item: '<template #item="{ item }"><div class="item">{{ item.id }}</div></template>'
      },
      global: globalConfig
    });

    expect(wrapper.find('h2').text()).toBe('My Panel');
    expect(wrapper.classes()).toContain('w-90');
    expect(wrapper.classes()).toContain('min-w-90');
    expect(wrapper.classes()).toContain('shrink-0');
    expect(wrapper.classes()).toContain('rounded-none');
    expect(wrapper.classes()).toContain('lg:border-r');
    expect(wrapper.classes()).toContain('lg:border-base-content/15');
    expect(wrapper.classes()).not.toContain('min-w-0');

    // Panel body uses zero outer padding while scroll container applies symmetric padding so cards stay centered between dividing lines
    const cardBody = wrapper.find('.card-body');
    expect(cardBody.classes()).toContain('p-0');
    expect(cardBody.classes()).not.toContain('p-4');

    const scrollContainer = cardBody.find('div.overflow-y-auto');
    expect(scrollContainer.exists()).toBe(true);
    expect(scrollContainer.classes()).toContain('p-2');
    expect(scrollContainer.classes()).toContain('md:p-3');
    expect(scrollContainer.classes()).not.toContain('border-r');
    expect(scrollContainer.classes()).not.toContain('pr-1');

    // Check buttons
    const buttons = wrapper.findAll('button');
    expect(buttons[0].text()).toBe('Pivot');
    expect(buttons[1].text()).toBe('Create New');

    // Check items slot
    const renderedItems = wrapper.findAll('.item');
    expect(renderedItems.length).toBe(2);
    expect(renderedItems[0].text()).toBe('1');
    expect(renderedItems[1].text()).toBe('2');
  });

  it('calls createItem when create button is clicked', async () => {
    const createItem = vi.fn();
    const wrapper = mount(ListPanel, {
      props: {
        panelId: 'test-panel',
        title: 'My Panel',
        items: mockItems,
        createItem,
        pivotMenu: mockPivotMenu,
        createText: 'Create New'
      },
      global: globalConfig
    });

    await wrapper.find('button.btn-success').trigger('click');
    expect(createItem).toHaveBeenCalledTimes(1);
  });
});
