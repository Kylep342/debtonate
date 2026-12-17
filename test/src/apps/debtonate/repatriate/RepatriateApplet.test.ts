import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setActivePinia } from 'pinia';
import RepatriateApplet from '@/apps/debtonate/repatriate/RepatriateApplet.vue';

describe('RepatriateApplet Component', () => {
  beforeEach(() => {
    const pinia = createTestingPinia({ createSpy: vi.fn });
    setActivePinia(pinia);
  });

  it('passes Graphs title to GraphsPanel', () => {
    const wrapper = mount(RepatriateApplet, {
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
    expect(panel.props('title')).toBe('Graphs');
    expect(wrapper.find('h2').text()).toBe('Graphs');
  });
});
