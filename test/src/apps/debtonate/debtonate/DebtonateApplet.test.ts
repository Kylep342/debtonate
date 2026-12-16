import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setActivePinia } from 'pinia';
import DebtonateApplet from '@/apps/debtonate/debtonate/DebtonateApplet.vue';

describe('DebtonateApplet Component', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  it('passes Repayment Analysis title to GraphsPanel', () => {
    const wrapper = mount(DebtonateApplet, {
      global: {
        stubs: {
          GraphsPanel: {
            name: 'GraphsPanel',
            props: ['title'],
            template: '<div class="graphs-panel-stub"><h2>{{ title }}</h2></div>',
          },
        },
      },
    });

    const panel = wrapper.findComponent({ name: 'GraphsPanel' });
    expect(panel.props('title')).toBe('Repayment Analysis');
    expect(wrapper.find('h2').text()).toBe('Repayment Analysis');
  });
});
