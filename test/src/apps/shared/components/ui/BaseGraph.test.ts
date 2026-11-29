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
      tooltipLineName: (id: string, period?: number) =>
        globalOptions.deflateAllMoney && period
          ? `$1,000.00/mo (${globalOptions.Money(globalOptions.deflate(1000, period))})`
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
    expect(tooltipOff.text()).not.toContain("today's dollars");

    // Inflation ON: parenthetical Nominal (CYM) and note appear
    globalOptions.toggleDeflateAllMoney();
    await wrapper.vm.$nextTick();

    const tooltipOn = wrapper.find('#tooltip');
    expect(tooltipOn.text()).toContain('$1,000.00');
    expect(tooltipOn.text()).toMatch(/\(\$[\d,]+\.\d{2}\)/);
    expect(tooltipOn.text()).toContain("today's dollars");

    wrapper.unmount();
  });
});

