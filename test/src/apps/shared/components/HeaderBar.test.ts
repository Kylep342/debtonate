import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HeaderBar from '@/apps/shared/components/HeaderBar.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import constants from '@/apps/shared/constants/constants';
import routes from '@/apps/shared/constants/routes';

const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe('HeaderBar Component (Shared)', () => {
  beforeEach(() => {
    pushMock.mockClear();
    window.innerWidth = 1200;
  });

  const globalConfig = {
    components: {
      BaseButton,
      BaseMenu,
    },
  };

  it('renders app and phase menus with matching selector styling on desktop', () => {
    const phaseButtons = [
      { text: constants.PT_CURRENT_DEBT, onClick: vi.fn() },
      { text: constants.PT_REFINANCING, onClick: vi.fn() },
    ];

    const wrapper = mount(HeaderBar, {
      props: {
        appName: constants.NAME_DEBTONATE,
        phaseLabel: constants.PT_CURRENT_DEBT,
        mobilePhaseLabel: 'Debt',
        phaseButtons,
      },
      global: globalConfig,
    });

    const logo = wrapper.find('img');
    expect(logo.attributes('alt')).toBe(`${constants.NAME_DEBTONATE} logo`);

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

    const actionButtons = wrapper.findAll('button:not([role="menuitem"])');
    expect(actionButtons.length).toBe(3);
    expect(actionButtons[0].text()).toBe(constants.NAME_DEBTONATE);
    expect(actionButtons[1].text()).toBe(constants.PT_CURRENT_DEBT);
    expect(actionButtons[2].text()).toBe(constants.BTN_OPTIONS);
  });

  it('adapts labels and hides divider on mobile viewports', async () => {
    window.innerWidth = 375;

    const wrapper = mount(HeaderBar, {
      props: {
        appName: constants.NAME_APPRECIATE,
        phaseLabel: constants.PT_RETIREMENT,
        mobilePhaseLabel: 'Retire',
        phaseButtons: [
          { text: constants.PT_CAREER, onClick: vi.fn() },
          { text: constants.PT_RETIREMENT, onClick: vi.fn() },
        ],
      },
      global: globalConfig,
    });

    expect(wrapper.find('span[aria-hidden="true"]').exists()).toBe(false);
    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus[0].props('text')).toBe(constants.NAME_APPRECIATE);
    expect(menus[1].props('text')).toBe('Retire');
    expect(wrapper.findAll('button:not([role="menuitem"])')[2].text()).toBe('Opts');

    // Falls back to phaseLabel when mobilePhaseLabel is not provided
    await wrapper.setProps({ mobilePhaseLabel: undefined });
    expect(menus[1].props('text')).toBe(constants.PT_RETIREMENT);

    // Switches back to desktop layout on resize
    window.innerWidth = 1280;
    window.dispatchEvent(new Event('resize'));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('span[aria-hidden="true"]').exists()).toBe(true);
    expect(wrapper.findAll('button:not([role="menuitem"])')[2].text()).toBe(constants.BTN_OPTIONS);
  });

  it('invokes phase callbacks and emits open-options on click', async () => {
    const onCurrentDebt = vi.fn();
    const onRefinancing = vi.fn();

    const wrapper = mount(HeaderBar, {
      props: {
        appName: constants.NAME_DEBTONATE,
        phaseLabel: constants.PT_CURRENT_DEBT,
        mobilePhaseLabel: 'Debt',
        phaseButtons: [
          { text: constants.PT_CURRENT_DEBT, onClick: onCurrentDebt },
          { text: constants.PT_REFINANCING, onClick: onRefinancing },
        ],
      },
      global: globalConfig,
    });

    const phaseMenu = wrapper.findAllComponents(BaseMenu)[1];
    const phaseItems = phaseMenu.findAll('[role="menuitem"]');
    await phaseItems.find((item) => item.text() === constants.PT_REFINANCING)?.trigger('click');
    expect(onRefinancing).toHaveBeenCalledTimes(1);

    await phaseItems.find((item) => item.text() === constants.PT_CURRENT_DEBT)?.trigger('click');
    expect(onCurrentDebt).toHaveBeenCalledTimes(1);

    const optionsButton = wrapper.findAll('button:not([role="menuitem"])').find((b) => b.text() === constants.BTN_OPTIONS);
    await optionsButton?.trigger('click');
    expect(wrapper.emitted('open-options')).toHaveLength(1);
  });

  it('navigates between Appreciate and Debtonate via app menu', async () => {
    const wrapper = mount(HeaderBar, {
      props: {
        appName: constants.NAME_DEBTONATE,
        phaseLabel: constants.PT_CURRENT_DEBT,
        phaseButtons: [],
      },
      global: globalConfig,
    });

    const appMenu = wrapper.findAllComponents(BaseMenu)[0];
    const menuItems = appMenu.findAll('[role="menuitem"]');

    await menuItems.find((item) => item.text() === constants.NAME_APPRECIATE)?.trigger('click');
    expect(pushMock).toHaveBeenCalledWith(routes.ROUTE_APPRECIATE);

    await menuItems.find((item) => item.text() === constants.NAME_DEBTONATE)?.trigger('click');
    expect(pushMock).toHaveBeenCalledWith(routes.ROUTE_DEBTONATE);
  });
});
