import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import HoverTemplate from '@/apps/shared/components/HoverTemplate.vue';
import { TooltipConfig } from '@/apps/shared/types/graph';

describe('HoverTemplate Component', () => {
  const mockTooltipConfig: TooltipConfig = {
    color: vi.fn().mockReturnValue('#ff0000'),
    lineName: vi.fn().mockImplementation((id: string) => `Series ${id}`),
    lines: {
      l1: [
        { x: 1, y: 100 },
        { x: 2, y: 200 },
        { x: 3, y: 300 },
      ],
      l2: [
        { x: 0, y: 500 },
        { x: 10, y: 500 },
      ],
    },
    xLabel: 'Month',
    xFormat: vi.fn().mockImplementation((idx: number) => `M${idx}`),
    yFormat: vi.fn().mockImplementation((val: number) => `$${val}`),
    seriesLabel: 'Budget',
    valueLabel: 'Balance',
  };

  it('renders x-axis label, formatted index badge, headers, and series data', () => {
    const updateSizeSpy = vi.fn();

    const wrapper = mount(HoverTemplate, {
      props: {
        tooltipConfig: mockTooltipConfig,
        index: 2,
        updateTooltipSize: updateSizeSpy,
      },
    });

    expect(wrapper.text()).toContain('Month');
    expect(wrapper.text()).toContain('M2');
    expect(wrapper.text()).toContain('Budget');
    expect(wrapper.text()).toContain('Balance');

    expect(wrapper.text()).toContain('Series l1');
    expect(wrapper.text()).toContain('$200');

    // Default clean mode renders standard round dots when markerShape is omitted
    expect(wrapper.findAll('tbody svg[data-marker-shape]')).toHaveLength(0);
    expect(wrapper.findAll('tbody span.rounded-full')).toHaveLength(2);

    // Textured accessibility mode renders matching SVG marker shapes + dashes per row
    const texturedWrapper = mount(HoverTemplate, {
      props: {
        tooltipConfig: {
          ...mockTooltipConfig,
          markerShape: (id: string) => (id === 'l1' ? 'circle' : 'diamond'),
          strokeDasharray: (id: string) => (id === 'l2' ? '6,4' : undefined),
        },
        index: 2,
      },
    });
    const legendMarkers = texturedWrapper.findAll('tbody svg[data-marker-shape]');
    expect(legendMarkers).toHaveLength(2);
    expect(legendMarkers[0].attributes('data-marker-shape')).toBe('circle');
    expect(legendMarkers[1].attributes('data-marker-shape')).toBe('diamond');
    expect(legendMarkers[1].find('line').attributes('stroke-dasharray')).toBe('6,4');

    // Horizontal line l2: same y value everywhere
    expect(wrapper.text()).toContain('Series l2');
    expect(wrapper.text()).toContain('$500');

    expect(updateSizeSpy).toHaveBeenCalled();
  });

  it('handles empty line array gracefully', () => {
    const configWithEmpty: TooltipConfig = {
      ...mockTooltipConfig,
      lines: {
        l_empty: [],
      },
    };

    const wrapper = mount(HoverTemplate, {
      props: {
        tooltipConfig: configWithEmpty,
        index: 5,
      },
    });

    expect(wrapper.text()).toContain('Series l_empty');
    expect(wrapper.text()).toContain('$0');
  });

  it('passes point with nominalY and period to formatters, renders parenthetical segments and note', () => {
    const lineNameSpy = vi.fn((id: string, period?: number) => `$1,000.00/mo ($${period ? 800 : 1000}.00)`);
    const yFormatSpy = vi.fn((val: number, _id?: string, _period?: number, pt?: any) =>
      pt?.nominalY !== undefined
        ? `$${pt.nominalY} ($${val}) | $500 ($400)`
        : `$${val}`
    );
    const config: TooltipConfig = {
      ...mockTooltipConfig,
      lineName: lineNameSpy,
      yFormat: yFormatSpy,
      lines: {
        l1: [{ x: 12, y: 750, nominalY: 1000 }],
      },
      note: "Amounts show Nominal (Today's Dollars at 3% inflation).",
    };

    const wrapper = mount(HoverTemplate, {
      props: {
        tooltipConfig: config,
        index: 12,
      },
    });

    expect(lineNameSpy).toHaveBeenCalledWith('l1', 12);
    expect(yFormatSpy).toHaveBeenCalledWith(750, 'l1', 12, { x: 12, y: 750, nominalY: 1000 });
    expect(wrapper.text()).toContain('$1,000.00/mo');
    expect(wrapper.text()).toContain('($800.00)');
    expect(wrapper.text()).toContain('$1000');
    expect(wrapper.text()).toContain('($750)');
    expect(wrapper.text()).toContain("Today's Dollars");
  });

  it('uses content-fitting viewport-clamped container without overflow and wraps note to card width', () => {
    const dualConfig: TooltipConfig = {
      ...mockTooltipConfig,
      seriesLabel: 'Budget / Metric',
      valueLabel: 'Saved | Paid',
      lineName: () => '€ 1.042,94/month (€ 1.219,51)',
      yFormat: () => '€ 1.899,95 (€ 2.089,49) | € 2.394,06 (€ 2.482,82)',
      lines: {
        b1: [{ x: 12, y: 1899.95, nominalY: 2089.49 }],
      },
      note: 'Values reflect 4 %/yr inflation (unadjusted nominal in parentheses).',
    };

    const wrapper = mount(HoverTemplate, {
      props: {
        tooltipConfig: dualConfig,
        index: 12,
      },
    });

    const rootClasses = wrapper.element.className;
    expect(rootClasses).toContain('w-max');
    expect(rootClasses).toContain('max-w-[min(56rem,calc(100vw-2rem))]');
    expect(rootClasses).toContain('overflow-hidden');
    expect(rootClasses).not.toContain('max-w-lg');

    // Cells allow graceful wrapping under tight viewports instead of forcing cell-wide nowrap overflow
    const dataCells = wrapper.findAll('tbody td');
    expect(dataCells[1].classes()).not.toContain('whitespace-nowrap');
    expect(dataCells[2].classes()).not.toContain('whitespace-nowrap');

    // Secondary parenthetical spans remain unbroken atomic units
    const secondarySpans = wrapper.findAll('tbody td span.whitespace-nowrap');
    expect(secondarySpans.length).toBeGreaterThanOrEqual(3);

    // Note wraps strictly to resolved tooltip width without inflating narrow cards
    const noteEl = wrapper.find('p');
    expect(noteEl.exists()).toBe(true);
    expect(noteEl.classes()).toContain('w-0');
    expect(noteEl.classes()).toContain('min-w-full');
  });

  it('observes container resizes and disconnects ResizeObserver on unmount', () => {
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();
    let capturedCb: (() => void) | null = null;
    const origRO = (globalThis as any).ResizeObserver;

    (globalThis as any).ResizeObserver = class MockResizeObserver {
      constructor(cb: () => void) {
        capturedCb = cb;
      }
      observe = observeSpy;
      disconnect = disconnectSpy;
    };

    try {
      const updateSizeSpy = vi.fn();
      const wrapper = mount(HoverTemplate, {
        props: {
          tooltipConfig: mockTooltipConfig,
          index: 1,
          updateTooltipSize: updateSizeSpy,
        },
      });

      expect(observeSpy).toHaveBeenCalledTimes(1);
      const callsBefore = updateSizeSpy.mock.calls.length;
      if (capturedCb) (capturedCb as () => void)();
      expect(updateSizeSpy.mock.calls.length).toBe(callsBefore + 1);

      wrapper.unmount();
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as any).ResizeObserver = origRO;
    }
  });
});
