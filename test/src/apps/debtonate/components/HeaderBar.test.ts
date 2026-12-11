import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { setActivePinia } from 'pinia';
import HeaderBar from '@/apps/debtonate/components/HeaderBar.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import constants from '@/apps/debtonate/constants/constants';

// Mock vue-router
const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock
  })
}));

describe('HeaderBar Component (Debtonate)', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);

    const store = useDebtonateCoreStore();
    (store as any).menuButtons = [
      { text: 'Options', onClick: vi.fn(), classes: [] },
      { text: 'Load', onClick: vi.fn(), classes: [] },
      { text: 'Save', onClick: vi.fn(), classes: [] },
      { text: 'Clear', onClick: vi.fn(), classes: [] },
      { text: 'Copy', onClick: vi.fn(), classes: [] },
    ];

    pushMock.mockClear();
  });

  const globalConfig = {
    components: {
      BaseButton,
      BaseMenu
    }
  };

  it('renders app and phase menus with matching selector styling', () => {
    const wrapper = mount(HeaderBar, { global: globalConfig });
    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus.length).toBe(2);

    const [appMenu, phaseMenu] = menus;
    expect(appMenu.props('text')).toBe(constants.NAME_DEBTONATE);
    expect(phaseMenu.props('text')).toBe(constants.PT_CURRENT_DEBT);
    expect(phaseMenu.props('classes')).toEqual(appMenu.props('classes'));
    expect(phaseMenu.props('align')).toBe(appMenu.props('align'));

    const divider = wrapper.find('span[aria-hidden="true"]');
    expect(divider.exists()).toBe(true);
    expect(divider.classes()).toContain('w-0.5');
    expect(divider.classes()).toContain('h-5');
    expect(divider.text()).toBe('');

    const buttons = wrapper.findAll('button');
    expect(buttons.length).toBe(3);
    expect(buttons[0].text()).toBe(constants.NAME_DEBTONATE);
    expect(buttons[1].text()).toBe(constants.PT_CURRENT_DEBT);
    expect(buttons[2].text()).toBe(constants.BTN_OPTIONS);
  });

  it('toggles phase when phase menu items are clicked and reflects active phase label', async () => {
    const store = useDebtonateCoreStore();
    const wrapper = mount(HeaderBar, { global: globalConfig });

    const phaseMenu = wrapper.findAllComponents(BaseMenu)[1];
    const phaseItems = phaseMenu.findAll('li a');
    const refinancingItem = phaseItems.find((item) => item.text() === constants.PT_REFINANCING);
    const currentDebtItem = phaseItems.find((item) => item.text() === constants.PT_CURRENT_DEBT);

    expect(refinancingItem?.exists()).toBe(true);
    expect(currentDebtItem?.exists()).toBe(true);

    await refinancingItem?.trigger('click');
    expect(store.setPhase).toHaveBeenCalledWith(constants.PHASE_REPATRIATE);

    store.viewPhase = constants.PHASE_REPATRIATE;
    await wrapper.vm.$nextTick();
    expect(phaseMenu.props('text')).toBe(constants.PT_REFINANCING);

    await currentDebtItem?.trigger('click');
    expect(store.setPhase).toHaveBeenCalledWith(constants.PHASE_DEBTONATE);
  });

  it('opens options modal via options button', async () => {
    const store = useDebtonateCoreStore();
    const wrapper = mount(HeaderBar, { global: globalConfig });

    const buttons = wrapper.findAll('button');
    const optionsButton = buttons.find(b => b.text() === constants.BTN_OPTIONS);

    await optionsButton?.trigger('click');
    expect(store.openOptionsForm).toHaveBeenCalled();
  });

  it('navigates to Appreciate via app menu', async () => {
    const wrapper = mount(HeaderBar, { global: globalConfig });

    const appMenu = wrapper.findAllComponents(BaseMenu)[0];
    const menuItems = appMenu.findAll('li a');
    const appreciateItem = menuItems.find(item => item.text() === constants.NAME_APPRECIATE);

    expect(appreciateItem?.exists()).toBe(true);
    await appreciateItem?.trigger('click');

    expect(pushMock).toHaveBeenCalled();
  });
});
