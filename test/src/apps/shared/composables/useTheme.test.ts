import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '@/apps/shared/composables/useTheme';
import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';

describe('useTheme composable', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('toggles theme and updates #app data-theme when present', async () => {
    const appEl = document.createElement('div');
    appEl.id = 'app';
    document.body.appendChild(appEl);

    const { darkMode, colorPalette, toggleTheme } = useTheme();
    expect(darkMode.value).toBe(false);
    expect(colorPalette.value).toStrictEqual(constants.COLOR_PALETTE);

    toggleTheme();
    await Promise.resolve();
    expect(darkMode.value).toBe(true);
    expect(appEl.getAttribute('data-theme')).toBe(constants.THEME_DARK);

    toggleTheme();
    await Promise.resolve();
    expect(darkMode.value).toBe(false);
    expect(appEl.getAttribute('data-theme')).toBe(constants.THEME);
  });

  it('initializes from localStorage and matchMedia preference on module load', async () => {
    vi.resetModules();
    localStorage.setItem(keys.LS_THEME, constants.THEME_DARK);
    const modStored = await import('@/apps/shared/composables/useTheme');
    expect(modStored.useTheme().darkMode.value).toBe(true);

    vi.resetModules();
    localStorage.clear();
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });
    const modMedia = await import('@/apps/shared/composables/useTheme');
    expect(modMedia.useTheme().darkMode.value).toBe(true);
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it('supports setting and resetting any valid DaisyUI theme and persists to localStorage', async () => {
    const appEl = document.createElement('div');
    appEl.id = 'app';
    document.body.appendChild(appEl);

    const { activeTheme, darkMode, setTheme, resetTheme } = useTheme();
    setTheme('nord');
    await Promise.resolve();
    expect(activeTheme.value).toBe('nord');
    expect(darkMode.value).toBe(false);
    expect(localStorage.getItem(keys.LS_THEME)).toBe('nord');
    expect(appEl.getAttribute('data-theme')).toBe('nord');
    expect(document.documentElement.getAttribute('data-theme')).toBe('nord');

    setTheme('dracula');
    await Promise.resolve();
    expect(activeTheme.value).toBe('dracula');
    expect(darkMode.value).toBe(true);
    expect(localStorage.getItem(keys.LS_THEME)).toBe('dracula');

    // Unknown theme names are ignored
    setTheme('not-a-real-theme');
    expect(activeTheme.value).toBe('dracula');

    resetTheme();
    await Promise.resolve();
    expect(activeTheme.value).toBe(constants.THEME);
    expect(darkMode.value).toBe(false);
    expect(appEl.getAttribute('data-theme')).toBe(constants.THEME);
  });
});
