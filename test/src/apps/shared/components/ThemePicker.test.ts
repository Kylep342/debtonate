import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ThemePicker from '@/apps/shared/components/ThemePicker.vue';
import { useTheme } from '@/apps/shared/composables/useTheme';
import elementIds from '@/apps/shared/constants/elementIds';

describe('ThemePicker Component', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'true');
    localStorage.clear();
    const appEl = document.createElement('div');
    appEl.id = 'app';
    document.body.appendChild(appEl);
    useTheme().resetTheme();
  });

  afterEach(() => {
    useTheme().resetTheme();
    vi.unstubAllEnvs();
    document.body.innerHTML = '';
  });

  it('hides ThemePicker when VITE_ENABLE_THEME_LIBRARY is not true', () => {
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'false');
    const wrapper = mount(ThemePicker);
    expect(wrapper.find(`#${elementIds.THEME_PICKER}`).exists()).toBe(false);
  });

  it('expands the theme grid, filters by scheme and search, and applies selected theme', async () => {
    const { activeTheme, darkMode } = useTheme();
    const wrapper = mount(ThemePicker);

    const toggleBtn = wrapper.find(`#${elementIds.BTN_THEME_PICKER_TOGGLE}`);
    expect(toggleBtn.exists()).toBe(true);
    expect(toggleBtn.text()).toContain('Browse');

    // Expand grid
    await toggleBtn.trigger('click');
    expect(toggleBtn.text()).toBe('Hide Themes');
    const searchInput = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_THEME_SEARCH}`);
    expect(searchInput.exists()).toBe(true);

    // Filter to dark themes
    const darkBtn = wrapper.findAll('button').find((b) => b.text() === 'Dark');
    await darkBtn?.trigger('click');
    const darkSwatches = wrapper.findAll('button[data-theme]');
    expect(darkSwatches.some((b) => b.attributes('data-theme') === 'dracula')).toBe(true);
    expect(darkSwatches.some((b) => b.attributes('data-theme') === 'retro')).toBe(false);

    // Filter to light themes, then back to All
    const lightBtn = wrapper.findAll('button').find((b) => b.text() === 'Light');
    await lightBtn?.trigger('click');
    expect(wrapper.findAll('button[data-theme]').some((b) => b.attributes('data-theme') === 'nord')).toBe(true);

    const allBtn = wrapper.findAll('button').find((b) => b.text().startsWith('All'));
    await allBtn?.trigger('click');

    // Search and select dracula
    expect(wrapper.find(`#${elementIds.BTN_CLEAR_THEME_SEARCH}`).exists()).toBe(false);
    await searchInput.setValue('drac');
    const clearBtn = wrapper.find(`#${elementIds.BTN_CLEAR_THEME_SEARCH}`);
    expect(clearBtn.exists()).toBe(true);
    const matching = wrapper.findAll('button[data-theme]');
    expect(matching).toHaveLength(1);
    await matching[0].trigger('click');

    expect(activeTheme.value).toBe('dracula');
    expect(darkMode.value).toBe(true);
    expect(document.querySelector('#app')?.getAttribute('data-theme')).toBe('dracula');

    // Clear search restores full list
    await clearBtn.trigger('click');
    expect(searchInput.element.value).toBe('');
    expect(wrapper.find(`#${elementIds.BTN_CLEAR_THEME_SEARCH}`).exists()).toBe(false);
    expect(wrapper.findAll('button[data-theme]').length).toBeGreaterThan(10);
  });

  it('cycles forward and backward through themes via prev/next buttons', async () => {
    const { activeTheme } = useTheme();
    const wrapper = mount(ThemePicker);
    const initial = activeTheme.value;

    await wrapper.find(`#${elementIds.BTN_THEME_NEXT}`).trigger('click');
    expect(activeTheme.value).not.toBe(initial);

    await wrapper.find(`#${elementIds.BTN_THEME_PREV}`).trigger('click');
    expect(activeTheme.value).toBe(initial);
  });
});
