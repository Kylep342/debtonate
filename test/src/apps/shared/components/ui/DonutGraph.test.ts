import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DonutGraph from '@/apps/shared/components/ui/DonutGraph.vue';

describe('DonutGraph Component', () => {
  const mockGraph = [
    { label: 'A', value: 10, color: 'red' },
    { label: 'B', value: 20, color: 'blue' }
  ];

  it('renders svg with correct id', () => {
    const wrapper = mount(DonutGraph, {
      props: {
        config: {},
        graph: mockGraph,
        anchorId: 'test-anchor'
      }
    });

    const svg = wrapper.find('svg');
    expect(svg.exists()).toBe(true);
    expect(svg.attributes('id')).toBe('donut-graph-test-anchor');
    expect(svg.attributes('role')).toBe('img');
    expect(svg.attributes('aria-label')).toBe('Breakdown chart: A 33%, B 67%');
    expect(svg.attributes('width')).toBe('220');
    expect(svg.attributes('height')).toBe('220');
    expect(svg.classes()).toContain('aspect-square');
  });

  it('scales center value typography inside the donut inner ring for long currency figures', async () => {
    const wrapper = mount(DonutGraph, {
      props: {
        config: {},
        graph: mockGraph,
        anchorId: 'test-center-fit',
        centerLabel: 'Remaining',
        centerValue: '$420,013.20',
      },
    });

    const val = wrapper.find('.donut-center-value');
    expect(val.exists()).toBe(true);
    expect(val.classes()).toContain('text-[10px]');
    expect(val.classes()).toContain('max-w-[78px]');

    await wrapper.setProps({ centerValue: '$42,000' });
    expect(val.classes()).toContain('text-xs');

    await wrapper.setProps({ centerValue: '$420,000' });
    expect(val.classes()).toContain('text-[11px]');
  });

  it('renders paths for data points', async () => {
    // We attach to document body because d3.select searches the document
    const wrapper = mount(DonutGraph, {
      props: {
        config: {},
        graph: mockGraph,
        anchorId: 'test-paths'
      },
      attachTo: document.body
    });

    // D3 operations happen in onMounted/watch.
    // We need to wait for DOM updates.
    await wrapper.vm.$nextTick();

    const paths = wrapper.findAll('path');
    // D3 should have added 2 arc paths inside the group
    expect(paths.length).toBe(2);

    // By default (Accessibility textures OFF), all slices use clean solid fills
    expect(paths[0].attributes('fill')).toBe('red');
    expect(paths[0].attributes('data-texture')).toBe('solid');
    expect(paths[1].attributes('fill')).toBe('blue');
    expect(paths[1].attributes('data-texture')).toBe('solid');
    expect(wrapper.find('defs pattern').exists()).toBe(false);

    // When Accessibility textures are enabled, non-primary slices use SVG hatch/dot/crosshatch patterns
    await wrapper.setProps({
      textured: true,
      graph: [
        { label: 'A', value: 10, color: 'red' },
        { label: 'B', value: 20, color: 'blue' },
        { label: 'C', value: 30, color: 'green' },
        { label: 'D', value: 40, color: 'orange' },
      ],
    });
    await wrapper.vm.$nextTick();
    const texturedPaths = wrapper.findAll('path');
    expect(texturedPaths[0].attributes('fill')).toBe('red');
    expect(texturedPaths[0].attributes('data-texture')).toBe('solid');
    expect(texturedPaths[1].attributes('fill')).toBe('url(#donut-tex-test-paths-1)');
    expect(texturedPaths[1].attributes('data-base-color')).toBe('blue');
    expect(texturedPaths[1].attributes('data-texture')).toBe('diagonal');
    expect(wrapper.find('defs pattern#donut-tex-test-paths-1 rect').attributes('fill')).toBe('blue');
    expect(wrapper.find('defs pattern#donut-tex-test-paths-2 circle').exists()).toBe(true);
    expect(wrapper.findAll('defs pattern#donut-tex-test-paths-3 line').length).toBe(2);

    wrapper.unmount();
  });

  it('updates when graph prop changes', async () => {
    const wrapper = mount(DonutGraph, {
      props: {
        config: {},
        graph: mockGraph,
        anchorId: 'test-update'
      },
      attachTo: document.body
    });

    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('path').length).toBe(2);

    await wrapper.setProps({
      graph: [
        { label: 'A', value: 10, color: 'red' },
        { label: 'B', value: 20, color: 'blue' },
        { label: 'C', value: 30, color: 'green' }
      ]
    });

    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('path').length).toBe(3);

    wrapper.unmount();
  });

  it('renders centerLabel, centerValue, and non-compact size when provided', () => {
    const wrapper = mount(DonutGraph, {
      props: {
        config: {},
        graph: [{ label: 'Only Slice', value: 100, color: 'purple' }],
        anchorId: 'test-center',
        centerLabel: 'Total Paid',
        centerValue: '$10,000',
        compact: false
      }
    });

    expect(wrapper.find('.donut-center-label').text()).toBe('Total Paid');
    expect(wrapper.find('.donut-center-value').text()).toBe('$10,000');
    expect(wrapper.find('svg').classes()).toContain('max-w-[180px]');
  });

  it('renders into each component svg ref independently and reacts to anchorId changes', async () => {
    const first = mount(DonutGraph, {
      props: { config: {}, graph: mockGraph, anchorId: 'shared-anchor', textured: true },
      attachTo: document.body,
    });
    const second = mount(DonutGraph, {
      props: { config: {}, graph: mockGraph, anchorId: 'shared-anchor', textured: true },
      attachTo: document.body,
    });

    await first.vm.$nextTick();
    await second.vm.$nextTick();

    expect(first.findAll('path')).toHaveLength(2);
    expect(second.findAll('path')).toHaveLength(2);

    await second.setProps({ anchorId: 'unique-anchor' });
    await second.vm.$nextTick();

    expect(second.find('svg').attributes('id')).toBe('donut-graph-unique-anchor');
    expect(second.findAll('path')[1].attributes('fill')).toBe('url(#donut-tex-unique-anchor-1)');

    first.unmount();
    second.unmount();
  });
});

