import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import DataTable from '@/apps/shared/components/DataTable.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseTable from '@/apps/shared/components/ui/BaseTable.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import * as exportUtils from '@/apps/shared/functions/export';

describe('DataTable Component', () => {
  const mockHeaders = [
    { key: 'col1', label: 'Header 1' },
    { key: 'col2', label: 'Header 2', class: 'text-left' }
  ];

  const mockRows = [
    { col1: 'Val 1.1', col2: 'Val 1.2' },
    { col1: 'Val 2.1', col2: 'Val 2.2' }
  ];

  const mockTotals = {
    col1: 'Total 1',
    col2: 'Total 2'
  };

  it('renders correctly with props and export buttons', () => {
    const wrapper = mount(DataTable, {
      props: {
        title: 'Test Table',
        subtitle: 'Test Subtitle',
        headers: mockHeaders,
        rows: mockRows,
        totals: mockTotals
      },
      global: {
        components: {
          BaseButton,
          BaseTable
        }
      }
    });

    expect(wrapper.find('h3').text()).toBe('Test Table');
    expect(wrapper.find('p').text()).toBe('Test Subtitle');

    const headers = wrapper.findAll('th');
    expect(headers.length).toBe(2);
    expect(headers[0].text()).toBe('Header 1');
    expect(headers[1].text()).toBe('Header 2');
    expect(headers[1].classes()).toContain('text-left');

    const cells = wrapper.findAll('tbody td');
    expect(cells.length).toBe(4);
    expect(cells[0].text()).toBe('Val 1.1');
    expect(cells[1].text()).toBe('Val 1.2');

    const totalCells = wrapper.findAll('tfoot td');
    expect(totalCells.length).toBe(2);
    expect(totalCells[0].text()).toBe('Total 1');
    expect(totalCells[1].text()).toBe('Total 2');

    const buttons = wrapper.findAllComponents(BaseButton);
    expect(buttons.length).toBe(2);
    expect(buttons[0].text()).toBe('CSV');
    expect(buttons[1].text()).toBe('JSON');
  });

  it('triggers exportToCsv and exportToJson with stateHash suffix when buttons clicked', async () => {
    const csvSpy = vi.spyOn(exportUtils, 'exportToCsv').mockImplementation(() => {});
    const jsonSpy = vi.spyOn(exportUtils, 'exportToJson').mockImplementation(() => {});

    const wrapper = mount(DataTable, {
      props: {
        title: 'Mortgage Schedule',
        subtitle: '30 Year Fixed',
        headers: mockHeaders,
        rows: mockRows,
        totals: mockTotals,
        stateHash: 'fedcba98',
      },
      global: {
        components: {
          BaseButton,
          BaseTable
        }
      }
    });

    const csvBtn = wrapper.find(`#${elementIds.BTN_EXPORT_SCHEDULE_CSV}`);
    expect(csvBtn.exists()).toBe(true);
    await csvBtn.trigger('click');
    expect(csvSpy).toHaveBeenCalledWith('mortgage_schedule_fedcba98', mockHeaders, mockRows, mockTotals);

    const jsonBtn = wrapper.find(`#${elementIds.BTN_EXPORT_SCHEDULE_JSON}`);
    expect(jsonBtn.exists()).toBe(true);
    await jsonBtn.trigger('click');
    expect(jsonSpy).toHaveBeenCalledWith('mortgage_schedule_fedcba98', expect.any(Object));
  });

  it('auto-computes stateHash when stateHash prop is omitted', async () => {
    const csvSpy = vi.spyOn(exportUtils, 'exportToCsv').mockImplementation(() => {});

    const wrapper = mount(DataTable, {
      props: {
        title: 'Mortgage Schedule',
        subtitle: '30 Year Fixed',
        headers: mockHeaders,
        rows: mockRows,
        totals: mockTotals,
      },
      global: {
        components: {
          BaseButton,
          BaseTable
        }
      }
    });

    const csvBtn = wrapper.find(`#${elementIds.BTN_EXPORT_SCHEDULE_CSV}`);
    await csvBtn.trigger('click');
    expect(csvSpy).toHaveBeenCalledWith('mortgage_schedule_1591837f', mockHeaders, mockRows, mockTotals);
  });

  it('renders optional inflation note and styles parenthetical cell values cleanly', () => {
    const wrapper = mount(DataTable, {
      props: {
        title: 'Amortization Table',
        subtitle: '15 Year Fixed',
        note: "Values in parentheses show worth in today's dollars after 3%/yr inflation.",
        headers: mockHeaders,
        rows: [
          { col1: '1', col2: '$1,000.00 ($997.51)' },
        ],
        totals: { col1: 'Totals', col2: '$12,000.00 ($11,800.00)' },
      },
      global: {
        components: {
          BaseButton,
          BaseTable,
        },
      },
    });

    expect(wrapper.text()).toContain("Values in parentheses show worth in today's dollars after 3%/yr inflation.");
    const bodyCells = wrapper.findAll('tbody td');
    expect(bodyCells[1].text()).toBe('$1,000.00($997.51)');
    expect(bodyCells[1].findAll('span').length).toBe(2);
    expect(bodyCells[1].findAll('span')[0].text()).toBe('$1,000.00');
    expect(bodyCells[1].findAll('span')[1].text()).toBe('($997.51)');

    const footerCells = wrapper.findAll('tfoot td');
    expect(footerCells[1].find('b').text()).toBe('$12,000.00');
    expect(footerCells[1].find('span').text()).toBe('($11,800.00)');

    // First column (period/date) is pinned horizontally across header, body, and footer
    const headerCells = wrapper.findAll('thead th');
    expect(headerCells[0].classes()).toContain('sticky');
    expect(headerCells[0].classes()).toContain('left-0');
    expect(headerCells[1].classes()).not.toContain('sticky');

    expect(bodyCells[0].classes()).toContain('sticky');
    expect(bodyCells[0].classes()).toContain('left-0');
    expect(bodyCells[1].classes()).not.toContain('sticky');

    expect(footerCells[0].classes()).toContain('sticky');
    expect(footerCells[0].classes()).toContain('left-0');
    expect(footerCells[1].classes()).not.toContain('sticky');

    // Pinned thead and tfoot stack above sticky body column (z-10)
    expect(wrapper.find('thead').classes()).toContain('z-20');
    expect(wrapper.find('tfoot').classes()).toContain('z-20');

    // Header bar top-aligns action controls consistently with TabularAnalysis
    const headerBar = wrapper.find('.details-card > div');
    expect(headerBar.classes()).toContain('sm:items-start');
    expect(headerBar.classes()).not.toContain('sm:items-center');

    // Scroll container exposes .details-table-scroll for visible theme-aware scrollbars
    const scrollContainer = wrapper.find('.details-table-scroll');
    expect(scrollContainer.exists()).toBe(true);
    expect(scrollContainer.classes()).toContain('overflow-x-auto');
    expect(scrollContainer.classes()).toContain('overflow-y-auto');
  });
});
