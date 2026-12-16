import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setActivePinia } from 'pinia';
import AppreciateApplet from '@/apps/appreciate/appreciate/AppreciateApplet.vue';

describe('AppreciateApplet Component', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  it('passes Investment Analysis title to GraphsPanel', () => {
    const wrapper = mount(AppreciateApplet, {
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
    expect(panel.props('title')).toBe('Investment Analysis');
    expect(wrapper.find('h2').text()).toBe('Investment Analysis');
  });
});
