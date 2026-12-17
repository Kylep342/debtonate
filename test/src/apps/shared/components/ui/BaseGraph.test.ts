import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import BaseGraph from '@/apps/shared/components/ui/BaseGraph.vue';
import * as d3 from 'd3';

import { createPinia, setActivePinia } from 'pinia';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('BaseGraph Component', () => {
  let resizeCallback: (entries: any[], observer: any) => void;

  beforeEach(() => {
    setActivePinia(createPinia());

    // Mock getBBox for JSDOM
    if (!(SVGElement.prototype as any).getBBox) {
      (SVGElement.prototype as any).getBBox = vi.fn().mockReturnValue({
        x: 0,
        y: 0,
        width: 20,
        height: 20,
      });
    }

    // Mock ResizeObserver
    (globalThis as any).ResizeObserver = class ResizeObserver {
      constructor(callback: (entries: any[], observer: any) => void) {
        resizeCallback = callback;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    };
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  const mockGraphConfig = {
    id: 'test-graph',
    type: 'line' as const,
    header: (id: string) => `Header ${id}`,
    subheader: (id: string) => `Subheader ${id}`,
    xScale: d3.scaleLinear,
    yScale: d3.scaleLinear,
    x: (v: any) => v,
    y: (v: any) => v,
    xLabel: () => 'X Axis',
    yLabel: () => 'Y Axis',
    xFormat: (x: any) => `${x}`,
    yFormat: (y: any) => `${y}`,
    color: () => 'red',
    lineName: () => 'Line 1',
    graphs: {
      'test-anchor': {
        config: { maxX: 100, maxY: 100 },
        lines: {
          'line1': [{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 100 }]
        }
      }
    }
  };

  it('renders correctly', async () => {
    const wrapper = mount(BaseGraph, {
      props: {
        graph: mockGraphConfig,
        anchorId: 'test-anchor'
      },
      attachTo: document.body
    });

    expect(wrapper.find('h2').text()).toBe('Header test-anchor');
    expect(wrapper.find('svg').exists()).toBe(true);
    expect(wrapper.find('svg').attributes('id')).toBe('graph-test-anchor');
    expect(wrapper.find('svg').attributes('role')).toBe('img');
    expect(wrapper.find('svg').attributes('aria-label')).toContain('Header test-anchor');

    // Simulate ResizeObserver callback to trigger chart initialization
    if (resizeCallback) {
      resizeCallback([
        {
          contentRect: { width: 800, height: 500 }
        } as ResizeObserverEntry
      ], {} as ResizeObserver);
    }

    // Wait for watchers/D3
    await wrapper.vm.$nextTick();

    // Check if D3 rendered something (e.g., axes, paths)
    // The svg should contain a group for margins
    const svg = wrapper.find('svg');
    expect(svg.findAll('g').length).toBeGreaterThan(0);

    // Check for the line path
    expect(svg.findAll('path').length).toBeGreaterThan(0);

    wrapper.unmount();
  });

  it('re-renders chart when currency changes', async () => {
    const globalOptions = useGlobalOptionsStore();
    const wrapper = mount(BaseGraph, {
      props: {
        graph: mockGraphConfig,
        anchorId: 'test-anchor'
      },
      attachTo: document.body
    });

    if (resizeCallback) {
      resizeCallback([
        {
          contentRect: { width: 800, height: 500 }
        } as ResizeObserverEntry
      ], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    const svg = wrapper.find('svg');
    expect(svg.findAll('g').length).toBeGreaterThan(0);

    // Change currency
    globalOptions.currency = 'EUR';
    await wrapper.vm.$nextTick();

    // Verify SVG still contains rendered chart elements
    expect(svg.findAll('g').length).toBeGreaterThan(0);
    expect(svg.findAll('path').length).toBeGreaterThan(0);

    wrapper.unmount();
  });

  it('shows parenthetical inflation amounts and note on hover only when inflation is toggled on', async () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setInflationFactor(3);

    const inflationGraph = {
      ...mockGraphConfig,
      tooltipLineName: (_id: string, period?: number) =>
        globalOptions.deflateAllMoney && period
          ? `${globalOptions.Money(globalOptions.deflate(1000, period))}/mo ($1,000.00)`
          : `$1,000.00/mo`,
      graphs: {
        'test-anchor': {
          config: { minX: 1, maxX: 120, maxY: 1000 },
          lines: {
            line1: [
              { x: 1, y: 997.5, nominalY: 1000 },
              { x: 120, y: 741.09, nominalY: 1000 },
            ],
          },
        },
      },
    };

    const wrapper = mount(BaseGraph, {
      props: {
        graph: inflationGraph,
        anchorId: 'test-anchor',
      },
      attachTo: document.body,
    });

    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 800, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    // Pin tooltip by clicking the overlay rect
    const overlay = wrapper.find('.chart-overlay');
    await overlay.trigger('click');
    await wrapper.vm.$nextTick();

    // Inflation OFF: no parenthetical or note
    const tooltipOff = wrapper.find('#tooltip');
    expect(tooltipOff.exists()).toBe(true);
    expect(tooltipOff.text()).not.toContain('(');
    expect(tooltipOff.text()).not.toContain('unadjusted nominal in parentheses');

    // Inflation ON: inflation-adjusted primary + (unadjusted nominal) parenthetical and note appear
    globalOptions.toggleDeflateAllMoney();
    await wrapper.vm.$nextTick();

    const tooltipOn = wrapper.find('#tooltip');
    expect(tooltipOn.text()).toContain('$997.50');
    expect(tooltipOn.text()).toContain('($1,000.00)');
    expect(tooltipOn.text()).toContain('unadjusted nominal in parentheses');

    wrapper.unmount();
  });

  it('handles pointerenter, pointermove, pointerleave, pinning, strokeDasharray, custom tooltipYFormat, and missing anchor', async () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setInflationFactor(3);
    globalOptions.deflateAllMoney = true;

    const customGraph = {
      ...mockGraphConfig,
      strokeWidth: (id: string) => (id === 'line1' ? 3 : 2),
      strokeDasharray: (id: string) => (id === 'line2' ? '4,4' : undefined),
      seriesLabel: () => 'Series',
      valueLabel: () => 'Value',
      tooltipNote: () => 'Custom Note',
      tooltipYFormat: (y: number, id?: string) => `${id}:${y}`,
      graphs: {
        'test-anchor': {
          config: { minX: 1, minY: 0, maxX: 100, maxY: 100 },
          lines: {
            line1: [
              { x: 1, y: 0, nominalY: 0 },
              { x: 50, y: 50, nominalY: 55 },
              { x: 100, y: 100, nominalY: 115 },
            ],
            line2: [
              { x: 1, y: 10 },
            ],
          },
        },
      },
    };

    const wrapper = mount(BaseGraph, {
      props: {
        graph: customGraph,
        anchorId: 'test-anchor',
      },
      attachTo: document.body,
    });

    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 900, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    const overlay = wrapper.find('.chart-overlay');

    // Hover flow: pointerenter -> pointermove -> pointerleave (unpinned)
    await overlay.trigger('pointerenter');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(true);
    expect(wrapper.find('#tooltip').text()).toContain('Custom Note');
    expect(wrapper.find('#tooltip').text()).toContain('line1:');

    await overlay.trigger('pointermove', { clientX: 400, clientY: 200 });
    await wrapper.vm.$nextTick();

    await overlay.trigger('pointerleave');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(false);

    // Pin via click -> pointermove/pointerleave should keep tooltip pinned
    await overlay.trigger('click', { clientX: 300, clientY: 150 });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').text()).toContain('Pinned');
    expect(wrapper.find('#tooltip').attributes('style')).toContain('translate3d(');
    expect(wrapper.find('#tooltip .badge-secondary').classes()).toContain('z-10');

    await overlay.trigger('pointermove', { clientX: 500, clientY: 250 });
    await overlay.trigger('pointerleave');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(true);

    // Trigger resize while pinned (hits if (isPinned.value) updateFocus branch)
    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 850, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    // Unpin via second click (not hovering -> tooltip closes)
    await overlay.trigger('click', { clientX: 300, clientY: 150 });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(false);

    // Test zero-value nominalY === 0 && y === 0 without custom tooltipYFormat
    await wrapper.setProps({
      graph: {
        ...customGraph,
        tooltipYFormat: undefined,
        tooltipNote: undefined,
      },
    });
    await wrapper.vm.$nextTick();
    await overlay.trigger('click', { clientX: 0, clientY: 0 });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(true);

    // Missing anchorId guard
    await wrapper.setProps({ anchorId: 'nonexistent-anchor' });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#tooltip').exists()).toBe(false);

    wrapper.unmount();
  });

  it('keeps hover tooltip pinned, clears stale config callbacks, and redraws for new graph and anchor', async () => {
    const graphA = {
      ...mockGraphConfig,
      id: 'graph-a',
      header: (id: string) => `Balance ${id}`,
      seriesLabel: () => 'Budget A',
      valueLabel: () => 'Balance',
      lineName: () => 'Series A',
      yFormat: (y: any) => `$${y}`,
      tooltipNote: () => 'Graph A Only Note',
      tooltipYFormat: (y: number) => `CustomA:${y}`,
      graphs: {
        'anchor-1': {
          config: { minX: 1, maxX: 60, maxY: 500 },
          lines: {
            a1: [
              { x: 1, y: 500 },
              { x: 30, y: 250 },
              { x: 60, y: 0 },
            ],
          },
        },
        'anchor-2': {
          config: { minX: 1, maxX: 20, maxY: 200 },
          lines: {
            a1: [
              { x: 1, y: 200 },
              { x: 20, y: 0 },
            ],
          },
        },
      },
    };

    const graphB = {
      ...mockGraphConfig,
      id: 'graph-b',
      header: (id: string) => `Interest ${id}`,
      seriesLabel: () => 'Budget B',
      valueLabel: () => 'Interest Paid',
      lineName: () => 'Series B',
      yFormat: (y: any) => `$${y}`,
      graphs: {
        'anchor-1': {
          config: { minX: 1, maxX: 60, maxY: 120 },
          lines: {
            b1: [
              { x: 1, y: 10 },
              { x: 30, y: 75 },
              { x: 60, y: 120 },
            ],
          },
        },
        'anchor-2': {
          config: { minX: 1, maxX: 20, maxY: 40 },
          lines: {
            b1: [
              { x: 1, y: 5 },
              { x: 20, y: 40 },
            ],
          },
        },
      },
    };

    const wrapper = mount(BaseGraph, {
      props: {
        graph: graphA,
        anchorId: 'anchor-1',
      },
      attachTo: document.body,
    });

    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 800, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    // Pin tooltip on Graph A
    const overlay = wrapper.find('.chart-overlay');
    await overlay.trigger('click', { clientX: 350, clientY: 200 });
    await wrapper.vm.$nextTick();

    expect(wrapper.find('#tooltip').exists()).toBe(true);
    expect(wrapper.find('#tooltip').text()).toContain('Pinned');
    expect(wrapper.find('#tooltip').text()).toContain('Series A');
    expect(wrapper.find('#tooltip').text()).toContain('CustomA:');
    expect(wrapper.find('#tooltip').text()).toContain('Graph A Only Note');

    // Switch to Graph B: tooltip stays pinned, stale callbacks from Graph A are cleared, and new data renders
    await wrapper.setProps({ graph: graphB });
    await wrapper.vm.$nextTick();

    const tipAfterGraphSwitch = wrapper.find('#tooltip');
    expect(tipAfterGraphSwitch.exists()).toBe(true);
    expect(tipAfterGraphSwitch.text()).toContain('Pinned');
    expect(tipAfterGraphSwitch.text()).toContain('Interest Paid');
    expect(tipAfterGraphSwitch.text()).toContain('Series B');
    expect(tipAfterGraphSwitch.text()).not.toContain('CustomA:');
    expect(tipAfterGraphSwitch.text()).not.toContain('Graph A Only Note');

    // Switch anchorId to a shorter x-domain (1..20): stays pinned and clamps to nearest period
    await wrapper.setProps({ anchorId: 'anchor-2' });
    await wrapper.vm.$nextTick();

    const tipAfterAnchorSwitch = wrapper.find('#tooltip');
    expect(tipAfterAnchorSwitch.exists()).toBe(true);
    expect(tipAfterAnchorSwitch.text()).toContain('Pinned');
    expect(wrapper.find('h2').text()).toBe('Interest anchor-2');

    wrapper.unmount();
  });

  it('adapts SVG width and height to compact laptop viewports without horizontal overflow', async () => {
    const wrapper = mount(BaseGraph, {
      props: {
        graph: mockGraphConfig,
        anchorId: 'test-anchor',
      },
      attachTo: document.body,
    });

    // Simulate a 14-inch laptop center column (680px wide, 370px remaining height)
    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 680.8, height: 370.4 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    const svg = wrapper.find('svg');
    expect(svg.attributes('width')).toBe('680');
    expect(svg.attributes('height')).toBe('370');

    // Clamp height at floor (240px) when viewport is very short
    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 680, height: 180 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();
    expect(svg.attributes('height')).toBe('240');

    // Cap height at 500px on large external displays
    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 1000, height: 720 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();
    expect(svg.attributes('width')).toBe('1000');
    expect(svg.attributes('height')).toBe('500');

    wrapper.unmount();
  });

  it('contextually dots unfocused adjacent lines, emphasizes focused line, and colors scrubber cursor', async () => {
    const multiSeriesGraph = {
      ...mockGraphConfig,
      color: (id: string) => {
        if (id === 'default_interest_ref') return '#a855f7';
        if (id === 'b1') return '#519903';
        return '#eab308';
      },
      strokeDasharray: (id: string) => (id === 'default_interest_ref' ? '5,5' : undefined),
      graphs: {
        'test-anchor': {
          config: { minX: 1, maxX: 12, maxY: 500 },
          lines: {
            b1: [{ x: 1, y: 100 }, { x: 12, y: 250 }],
            b2: [{ x: 1, y: 50 }, { x: 12, y: 120 }],
            default_interest_ref: [{ x: 1, y: 490 }, { x: 12, y: 490 }],
          },
        },
      },
    };

    const wrapper = mount(BaseGraph, {
      props: {
        graph: multiSeriesGraph,
        anchorId: 'test-anchor',
        focusedSeriesId: 'default',
        scrubbedPeriod: 1,
      },
      attachTo: document.body,
    });

    if (resizeCallback) {
      resizeCallback([{ contentRect: { width: 800, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver);
    }
    await wrapper.vm.$nextTick();

    // Focused on 'default' -> default_interest_ref is focused (painted last), b1 & b2 are dotted adjacent possibles
    const paths = wrapper.findAll('path.graph-line');
    expect(paths).toHaveLength(3);
    expect(paths[paths.length - 1].attributes('data-series-id')).toBe('default_interest_ref');
    expect(paths[paths.length - 1].classes()).toContain('graph-line-focused');
    expect(paths[paths.length - 1].attributes('stroke-dasharray')).toBe('5,5');

    // Default (Accessibility textures OFF): adjacent lines use uniform '2,4' dots and circle markers
    const b1Path = wrapper.find('path[data-series-id="b1"]');
    const b2Path = wrapper.find('path[data-series-id="b2"]');
    expect(b1Path.classes()).toContain('graph-line-adjacent');
    expect(b1Path.attributes('stroke-dasharray')).toBe('2,4');
    expect(b1Path.attributes('stroke-linecap')).toBe('round');
    expect(b1Path.attributes('data-marker-shape')).toBe('circle');
    expect(b2Path.attributes('stroke-dasharray')).toBe('2,4');
    expect(b2Path.attributes('data-marker-shape')).toBe('circle');
    expect(wrapper.find('.scrubber-line').attributes('stroke')).toBe('#a855f7');

    // Enabling Accessibility Chart Textures applies distinct dash rhythms and geometric marker shapes
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setChartTexturesEnabled(true);
    await wrapper.vm.$nextTick();

    expect(wrapper.find('path[data-series-id="b1"]').attributes('stroke-dasharray')).toBe('2,4');
    expect(wrapper.find('path[data-series-id="b2"]').attributes('stroke-dasharray')).toBe('6,4');
    expect(wrapper.find('.scrubber-dot[data-series-id="b1"]').attributes('data-marker-shape')).toBe('circle');
    expect(wrapper.find('.scrubber-dot[data-series-id="b2"]').attributes('data-marker-shape')).toBe('diamond');

    // Switch focus to 'b1' -> b1 is solid & focused, b2 keeps its distinct '6,4' dash, default_interest_ref keeps its '5,5' reference dash
    await wrapper.setProps({ focusedSeriesId: 'b1' });
    await wrapper.vm.$nextTick();

    const updatedPaths = wrapper.findAll('path.graph-line');
    expect(updatedPaths[updatedPaths.length - 1].attributes('data-series-id')).toBe('b1');
    expect(wrapper.find('path[data-series-id="b1"]').attributes('stroke-dasharray')).toBeUndefined();
    expect(wrapper.find('path[data-series-id="b1"]').classes()).toContain('graph-line-focused');
    expect(wrapper.find('path[data-series-id="b2"]').attributes('stroke-dasharray')).toBe('6,4');
    expect(wrapper.find('path[data-series-id="default_interest_ref"]').attributes('stroke-dasharray')).toBe('5,5');
    expect(wrapper.find('path[data-series-id="default_interest_ref"]').classes()).toContain('graph-line-adjacent');
    expect(wrapper.find('.scrubber-line').attributes('stroke')).toBe('#519903');

    wrapper.unmount();
  });
});

