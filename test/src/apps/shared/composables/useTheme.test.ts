import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '@/apps/shared/composables/useTheme';
import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';

describe('useTheme composable', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'false');
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = '';
    vi.unstubAllEnvs();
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

  it('restricts themes to retro and synthwave by default (prod) and unlocks full library when VITE_ENABLE_THEME_LIBRARY=true', async () => {
    const appEl = document.createElement('div');
    appEl.id = 'app';
    document.body.appendChild(appEl);

    // Default (prod): only retro & synthwave are permitted
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'false');
    const { activeTheme, availableThemes, themeLibraryEnabled, darkMode, setTheme, resetTheme } = useTheme();
    resetTheme();
    expect(themeLibraryEnabled.value).toBe(false);
    expect(availableThemes.value.map((t) => t.name)).toEqual([constants.THEME, constants.THEME_DARK]);

    setTheme('dracula');
    expect(activeTheme.value).toBe(constants.THEME);

    setTheme(constants.THEME_DARK);
    await Promise.resolve();
    expect(activeTheme.value).toBe(constants.THEME_DARK);
    expect(darkMode.value).toBe(true);

    // Non-prod stored theme is ignored on reload when library is disabled
    vi.resetModules();
    localStorage.setItem(keys.LS_THEME, 'dracula');
    const modProd = await import('@/apps/shared/composables/useTheme');
    expect([constants.THEME, constants.THEME_DARK]).toContain(modProd.useTheme().activeTheme.value);

    // With VITE_ENABLE_THEME_LIBRARY=true: any valid DaisyUI theme is accepted and persisted
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'true');
    const devTheme = modProd.useTheme();
    expect(devTheme.themeLibraryEnabled.value).toBe(true);
    expect(devTheme.availableThemes.value.length).toBe(constants.DAISYUI_THEMES.length);

    devTheme.setTheme('nord');
    await Promise.resolve();
    expect(devTheme.activeTheme.value).toBe('nord');
    expect(devTheme.darkMode.value).toBe(false);
    expect(localStorage.getItem(keys.LS_THEME)).toBe('nord');
    expect(appEl.getAttribute('data-theme')).toBe('nord');
    expect(document.documentElement.getAttribute('data-theme')).toBe('nord');

    devTheme.setTheme('dracula');
    await Promise.resolve();
    expect(devTheme.activeTheme.value).toBe('dracula');
    expect(devTheme.darkMode.value).toBe(true);
    expect(localStorage.getItem(keys.LS_THEME)).toBe('dracula');

    // Unknown theme names are still ignored
    devTheme.setTheme('not-a-real-theme');
    expect(devTheme.activeTheme.value).toBe('dracula');

    devTheme.resetTheme();
    await Promise.resolve();
    expect(devTheme.activeTheme.value).toBe(constants.THEME);
    expect(devTheme.darkMode.value).toBe(false);
    expect(appEl.getAttribute('data-theme')).toBe(constants.THEME);
  });
});
