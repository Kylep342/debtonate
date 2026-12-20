import { mount } from '@vue/test-utils';
import * as d3 from 'd3';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import GraphsFrame from '@/apps/shared/components/GraphsFrame.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import BaseMenu from '@/apps/shared/components/ui/BaseMenu.vue';
import BaseTabs from '@/apps/shared/components/ui/BaseTabs.vue';
import BaseGraph from '@/apps/shared/components/ui/BaseGraph.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';

import { createPinia, setActivePinia } from 'pinia';

describe('GraphsFrame Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    (globalThis as any).ResizeObserver = class ResizeObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    };
  });

  const mockGraphs = {
    'Graph 1': {
      id: 'g1',
      header: (id: string) => `Header ${id}`,
      subheader: (id: string) => `Subheader ${id}`,
      xScale: () => {},
      yScale: () => {},
      x: (v: any) => v,
      y: (v: any) => v,
      graphs: { item1: { lines: [], config: {} } }
    } as any,
    'Graph 2': {
      id: 'g2',
      header: (id: string) => `Header ${id}`,
      subheader: (id: string) => `Subheader ${id}`,
      xScale: () => {},
      yScale: () => {},
      x: (v: any) => v,
      y: (v: any) => v,
      graphs: { item1: { lines: [], config: {} } }
    } as any,
  };

  const mockPivotItems = [{ id: 'item1' }, { id: 'item2' }];
  const mockWatchedItems = [{ id: 'item1' }, { id: 'item2' }];
  const mockGetItemName = (id: string) => `Name ${id}`;

  const globalConfig = {
    components: {
      BaseMenu,
      BaseTabs,
      BaseGraph,
      BaseButton
    }
  };

  it('renders hoisted analysis title matching panel font and budget menu button justified space-between', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        title: 'Graphs',
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1',
        pivotLabel: 'Loan',
        scrubberSeriesLabel: 'Budget',
        scrubberSeriesId: 'default',
        scrubberSeriesOptions: [
          { id: 'default', label: 'Minimum' },
          { id: 'b1', label: '+$500/mo' },
        ],
      },
      global: globalConfig
    });

    const heading = wrapper.find('h2');
    expect(heading.text()).toBe('Graphs');
    expect(heading.classes()).toContain('font-semibold');
    expect(heading.classes()).toContain('text-lg');
    expect(heading.classes()).not.toContain('sr-only');

    const headerRow = wrapper.find('.card-actions > div');
    expect(headerRow.classes()).toContain('justify-between');

    const graphMenu = wrapper.find(`#${elementIds.MENU_ANALYSIS_GRAPH}`);
    const entityMenu = wrapper.find(`#${elementIds.MENU_ANALYSIS_ENTITY}`);
    const seriesMenu = wrapper.find(`#${elementIds.MENU_ANALYSIS_SERIES}`);
    expect(graphMenu.exists()).toBe(true);
    expect(graphMenu.classes()).not.toContain('dropdown-end');
    expect(graphMenu.find('ul').classes()).toContain('left-0');
    expect(entityMenu.exists()).toBe(true);
    expect(seriesMenu.exists()).toBe(true);
    expect(seriesMenu.find('button').text()).toBe('Minimum');

    // Clicking an option in the budget menu emits update:scrubber-series-id
    const budgetOption = seriesMenu.findAll('li').find((li) => li.text() === '+$500/mo');
    await budgetOption?.trigger('click');
    expect(wrapper.emitted('update:scrubber-series-id')![0]).toEqual(['b1']);

    // Updating prop updates button text
    await wrapper.setProps({ scrubberSeriesId: 'b1' });
    expect(seriesMenu.find('button').text()).toBe('+$500/mo');

    // External initialItemId change syncs entity menu label
    await wrapper.setProps({ initialItemId: 'item2' });
    expect(entityMenu.find('button').text()).toBe('Name item2');
  });

  it('renders initial graph correctly', () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1',
        pivotLabel: 'Loan'
      },
      global: globalConfig
    });

    expect(wrapper.find('h2').text()).toBe('Graph 1');
    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus.length).toBe(2);
    expect(menus[0].props('text')).toBe('Graph 1');
    expect(menus[1].props('text')).toBe('Name item1');
    expect(wrapper.findComponent(BaseGraph).exists()).toBe(true);
  });

  it('switches between graphs via menu', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1'
      },
      global: globalConfig
    });

    // Find the menu and trigger the "Graph 2" click
    const menuItems = wrapper.findAll('li');
    const graph2Btn = menuItems.find(li => li.text() === 'Graph 2');
    await graph2Btn?.trigger('click');

    expect(wrapper.find('h2').text()).toBe('Graph 2');
  });

  it('updates the dropdown button label when graph switches', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1'
      },
      global: globalConfig
    });

    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus[0].props('text')).toBe('Graph 1');

    const menuItems = wrapper.findAll('li');
    const graph2Btn = menuItems.find(li => li.text() === 'Graph 2');
    await graph2Btn?.trigger('click');

    expect(menus[0].props('text')).toBe('Graph 2');
    expect(wrapper.find('h2').text()).toBe('Graph 2');
  });

  it('renders extra views correctly', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        extraViewIds: ['Extra View'],
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1'
      },
      slots: {
        'view-Extra View': '<div class="extra">Extra Content</div>'
      },
      global: globalConfig
    });

    // Switch to Extra View
    const menuItems = wrapper.findAll('li');
    const extraBtn = menuItems.find(li => li.text() === 'Extra View');
    await extraBtn?.trigger('click');

    expect(wrapper.find('h2').text()).toBe('Extra View');
    expect(wrapper.find('.extra').exists()).toBe(true);
    // Entity pivot menu is hidden on extra views
    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus.length).toBe(1);
    expect(menus[0].props('text')).toBe('Extra View');
  });

  it('emits update:viewed-item-id when an item is selected from the pivot menu', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1',
        pivotLabel: 'Loan'
      },
      global: globalConfig
    });

    const menus = wrapper.findAllComponents(BaseMenu);
    expect(menus[1].props('text')).toBe('Name item1');

    // Click the item2 option in the pivot menu
    const menuItems = wrapper.findAll('li');
    const item2Btn = menuItems.find(li => li.text() === 'Name item2');
    await item2Btn?.trigger('click');

    expect(wrapper.emitted('update:viewed-item-id')).toBeTruthy();
    expect(wrapper.emitted('update:viewed-item-id')![0]).toEqual(['item2']);
    expect(menus[1].props('text')).toBe('Name item2');
  });

  it('falls back to initialGraphId when the active graph is removed from props.graphs', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: mockGraphs,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1',
      },
      global: globalConfig,
    });

    const graph2Btn = wrapper.findAll('li').find((li) => li.text() === 'Graph 2');
    await graph2Btn?.trigger('click');
    expect(wrapper.find('h2').text()).toBe('Graph 2');

    // Remove Graph 2 from available graphs (e.g. toggling inflation off while viewing Payment Value)
    await wrapper.setProps({
      graphs: { 'Graph 1': mockGraphs['Graph 1'] },
    });
    expect(wrapper.find('h2').text()).toBe('Graph 1');
  });

  it('keeps HoverTemplate pinned and redrawn when switching graphs and pivots', async () => {
    let resizeCb: ((entries: any[], observer: any) => void) | null = null;
    if (!(SVGElement.prototype as any).getBBox) {
      (SVGElement.prototype as any).getBBox = vi.fn().mockReturnValue({ x: 0, y: 0, width: 20, height: 20 });
    }
    (globalThis as any).ResizeObserver = class ResizeObserver {
      constructor(cb: (entries: any[], observer: any) => void) {
        resizeCb = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    };

    const makeGraph = (id: string, valueLabel: string, seriesLabel: string, yVal: number) => ({
      id,
      type: 'line' as const,
      header: (anchor: string) => `${id} ${anchor}`,
      subheader: () => '',
      xScale: d3.scaleLinear,
      yScale: d3.scaleLinear,
      x: (v: any) => v,
      y: (v: any) => v,
      xLabel: () => 'Month',
      yLabel: () => valueLabel,
      xFormat: (x: any) => `M${x}`,
      yFormat: (y: any) => `$${y}`,
      color: () => '#3b82f6',
      lineName: () => seriesLabel,
      graphs: {
        item1: {
          config: { minX: 1, maxX: 12, maxY: Math.max(yVal, 100) },
          lines: {
            s1: [
              { x: 1, y: yVal },
              { x: 12, y: yVal * 2 },
            ],
          },
        },
        item2: {
          config: { minX: 1, maxX: 12, maxY: Math.max(yVal * 3, 100) },
          lines: {
            s1: [
              { x: 1, y: yVal * 3 },
              { x: 12, y: yVal * 4 },
            ],
          },
        },
      },
    });

    const realGraphs = {
      'Balance Graph': makeGraph('g1', 'Balance', 'Balance Series', 100),
      'Interest Graph': makeGraph('g2', 'Interest', 'Interest Series', 25),
    };

    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: realGraphs as any,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Balance Graph',
      },
      global: globalConfig,
      attachTo: document.body,
    });

    if (resizeCb) {
      (resizeCb as any)([{ contentRect: { width: 800, height: 500 } }], {});
    }
    await wrapper.vm.$nextTick();

    // Pin the hover template on Balance Graph
    await wrapper.find('.chart-overlay').trigger('click', { clientX: 250, clientY: 180 });
    await wrapper.vm.$nextTick();

    expect(wrapper.find('#tooltip').exists()).toBe(true);
    expect(wrapper.find('#tooltip').text()).toContain('Pinned');
    expect(wrapper.find('#tooltip').text()).toContain('Balance Series');
    expect(wrapper.find('#tooltip').text()).toContain('$100');

    // Switch to Interest Graph via dropdown menu: remains pinned and redrawn for Interest Graph
    const interestMenuItem = wrapper.findAll('li').find((li) => li.text() === 'Interest Graph');
    await interestMenuItem?.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('#tooltip').exists()).toBe(true);
    expect(wrapper.find('#tooltip').text()).toContain('Pinned');
    expect(wrapper.find('#tooltip').text()).toContain('Interest Series');
    expect(wrapper.find('#tooltip').text()).toContain('$25');
    expect(wrapper.find('#tooltip').text()).not.toContain('Balance Series');

    // Switch pivot entity to item2: remains pinned and updates values to item2
    const item2MenuItem = wrapper.findAll('li').find((li) => li.text() === 'Name item2');
    await item2MenuItem?.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('#tooltip').exists()).toBe(true);
    expect(wrapper.find('#tooltip').text()).toContain('Pinned');
    expect(wrapper.find('#tooltip').text()).toContain('$75');

    wrapper.unmount();
  });

  it('renders Time-Travel scrubber, updates D3 vertical cursor on scrub, and hides scrubber on extra views', async () => {
    let resizeCb: ((entries: any[], observer: any) => void) | null = null;
    if (!(SVGElement.prototype as any).getBBox) {
      (SVGElement.prototype as any).getBBox = vi.fn().mockReturnValue({ x: 0, y: 0, width: 20, height: 20 });
    }
    (globalThis as any).ResizeObserver = class ResizeObserver {
      constructor(cb: (entries: any[], observer: any) => void) {
        resizeCb = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    };

    const scrubGraph = {
      'Balance Graph': {
        id: 'g1',
        type: 'line' as const,
        header: (anchor: string) => `Balances ${anchor}`,
        subheader: () => '',
        xScale: d3.scaleLinear,
        yScale: d3.scaleLinear,
        x: (v: any) => v,
        y: (v: any) => v,
        xLabel: () => 'Month',
        yLabel: () => 'Balance',
        xFormat: (x: any) => `M${x}`,
        yFormat: (y: any) => `$${y}`,
        color: () => '#3b82f6',
        lineName: () => 'Budget 1',
        graphs: {
          item1: {
            config: { minX: 1, maxX: 12, maxY: 1000 },
            lines: {
              s1: [
                { x: 1, y: 900 },
                { x: 6, y: 500 },
                { x: 12, y: 0 },
              ],
            },
          },
        },
      },
    };

    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: scrubGraph as any,
        extraViewIds: ['Table View'],
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Balance Graph',
      },
      slots: {
        'view-Table View': '<div class="extra">Table</div>',
      },
      global: globalConfig,
      attachTo: document.body,
    });

    if (resizeCb) {
      (resizeCb as any)([{ contentRect: { width: 800, height: 500 } }], {});
    }
    await wrapper.vm.$nextTick();

    expect(wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).exists()).toBe(true);
    // Scrubber min aligns to graph data start (minX = 1) rather than forcing a dotless Month 0
    expect(wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`).attributes('min')).toBe('1');
    const scrubberLine = wrapper.find('.scrubber-line');
    expect(scrubberLine.exists()).toBe(true);
    expect(scrubberLine.attributes('style')).toContain('display: none');

    // Scrub to period 6 -> vertical cursor becomes visible and update:scrubbed-period emitted
    await wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`).setValue('6');
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('update:scrubbed-period')![0]).toEqual([6]);
    expect(wrapper.find('.scrubber-line').attributes('style') || '').not.toContain('display: none');
    expect(wrapper.find('.scrubber-dot').attributes('style') || '').not.toContain('display: none');

    // Reset hides vertical cursor
    await wrapper.find(`#${elementIds.BTN_SCRUBBER_RESET}`).trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.scrubber-line').attributes('style')).toContain('display: none');

    // Scrub again and switch to extra view -> resets Time-Travel period to null and hides scrubber
    await wrapper.find(`#${elementIds.INPUT_SCRUBBER_RANGE}`).setValue('6');
    await wrapper.vm.$nextTick();
    const tableMenuItem = wrapper.findAll('li').find((li) => li.text() === 'Table View');
    await tableMenuItem?.trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).exists()).toBe(false);
    const emittedPeriods = wrapper.emitted('update:scrubbed-period')!;
    expect(emittedPeriods[emittedPeriods.length - 1]).toEqual([null]);

    wrapper.unmount();
  });

  it('matches Time-Travel summary card font color to the focused budget and active graph', async () => {
    const budgetColors: Record<string, string> = {
      default: 'var(--color-accent)',
      b1: 'var(--color-primary)',
    };
    const makeLineGraph = (
      id: string,
      colorFn: (key: string) => string,
      lines: Record<string, Array<{ x: number; y: number }>>
    ) => ({
      id,
      type: 'line' as const,
      header: () => id,
      subheader: () => '',
      xScale: d3.scaleLinear,
      yScale: d3.scaleLinear,
      x: (v: any) => v,
      y: (v: any) => v,
      xLabel: () => 'Month',
      yLabel: () => 'Amount',
      xFormat: (x: any) => `M${x}`,
      yFormat: (y: any) => `$${y}`,
      color: colorFn,
      lineName: (key: string) => key,
      graphs: {
        item1: {
          config: { minX: 1, maxX: 12, maxY: 1000 },
          lines,
        },
      },
    });

    const colorGraphs = {
      Balances: makeLineGraph('Balances', (id) => budgetColors[id], {
        default: [{ x: 1, y: 1000 }, { x: 12, y: 0 }],
        b1: [{ x: 1, y: 900 }, { x: 12, y: 0 }],
      }),
      'Interest Saved': makeLineGraph(
        'InterestSaved',
        (id) => (id === 'default_interest_ref' ? '#a855f7' : budgetColors[id]),
        {
          b1: [{ x: 1, y: 100 }, { x: 12, y: 400 }],
          default_interest_ref: [{ x: 1, y: 500 }, { x: 12, y: 500 }],
        }
      ),
    };

    const wrapper = mount(GraphsFrame, {
      props: {
        graphs: colorGraphs as any,
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Balances',
        scrubbedPeriod: 6,
        scrubberSeriesId: 'default',
        scrubberSeriesOptions: [
          { id: 'default', label: 'Minimum' },
          { id: 'b1', label: 'Budget 1' },
        ],
        scrubberStats: [
          { label: 'Remaining', value: '$500', tone: 'default' },
          { label: 'Principal Paid', value: '$500', tone: 'primary' },
        ],
      },
      global: globalConfig,
    });

    const getStatCards = () =>
      wrapper.find(`#${elementIds.TIME_TRAVEL_SCRUBBER}`).findAll('.time-travel-stat-card');

    // Balances + default budget -> var(--color-accent)
    expect(getStatCards()).toHaveLength(2);
    getStatCards().forEach((el) => {
      expect(el.attributes('style')).toContain('--tt-accent: var(--color-accent)');
    });

    // Switch focused budget to b1 -> var(--color-primary)
    await wrapper.setProps({ scrubberSeriesId: 'b1' });
    getStatCards().forEach((el) => {
      expect(el.attributes('style')).toContain('--tt-accent: var(--color-primary)');
    });

    // Switch to Interest Saved while focused on default -> #a855f7
    await wrapper.setProps({ scrubberSeriesId: 'default' });
    const interestSavedBtn = wrapper.findAll('li').find((li) => li.text() === 'Interest Saved');
    await interestSavedBtn?.trigger('click');
    getStatCards().forEach((el) => {
      expect(el.attributes('style')).toContain('--tt-accent: #a855f7');
    });
  });

  it('groups graph menu into Core Views and Deep Dive sections and toggles headline takeaway on scrub', async () => {
    const wrapper = mount(GraphsFrame, {
      props: {
        title: 'Graphs',
        graphs: mockGraphs,
        deepDiveGraphIds: ['Graph 2'],
        headlineTakeaway: 'Adding $200/mo saves $4,820 in interest.',
        pivotItems: mockPivotItems,
        watchedItems: mockWatchedItems,
        getItemName: mockGetItemName,
        initialItemId: 'item1',
        initialGraphId: 'Graph 1',
        scrubbedPeriod: null,
      },
      global: globalConfig,
    });

    const graphMenu = wrapper.find(`#${elementIds.MENU_ANALYSIS_GRAPH}`);
    const sectionTitles = graphMenu.findAll('li.menu-title').map((el) => el.text());
    expect(sectionTitles).toEqual(['Core Views', 'Deep Dive']);

    const headline = wrapper.find(`#${elementIds.ANALYSIS_HEADLINE_TAKEAWAY}`);
    expect(headline.exists()).toBe(true);
    expect(headline.text()).toBe('Adding $200/mo saves $4,820 in interest.');

    await wrapper.setProps({ scrubbedPeriod: 12 });
    expect(wrapper.find(`#${elementIds.ANALYSIS_HEADLINE_TAKEAWAY}`).exists()).toBe(false);
  });
});
