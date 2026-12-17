import { computed, ref, watch, ComputedRef, Ref, readonly } from 'vue';

import constants, { type DaisyThemeOption } from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';

export const isThemeLibraryEnabled = (): boolean =>
  import.meta.env.VITE_ENABLE_THEME_LIBRARY === 'true';

const getAvailableThemes = (): readonly DaisyThemeOption[] =>
  (isThemeLibraryEnabled() ? constants.DAISYUI_THEMES : constants.PROD_THEMES);

const getThemeScheme = (themeName: string): 'light' | 'dark' | undefined =>
  getAvailableThemes().find((theme) => theme.name === themeName)?.scheme;

const isDarkTheme = (themeName: string): boolean => getThemeScheme(themeName) === 'dark';

const activeTheme: Ref<string> = ref(constants.THEME);
const darkMode: ComputedRef<boolean> = computed(() => isDarkTheme(activeTheme.value));
const colorPalette: ComputedRef<string[]> = computed(() => constants.COLOR_PALETTE);

const applyThemeToDom = (themeName: string): void => {
  if (typeof document === 'undefined') return;

  const scheme = isDarkTheme(themeName) ? 'dark' : 'light';
  const root = document.querySelector('#app');
  if (root) {
    root.setAttribute('data-theme', themeName);
    root.setAttribute('data-theme-scheme', scheme);
  }
  document.documentElement.setAttribute('data-theme', themeName);
  document.documentElement.setAttribute('data-theme-scheme', scheme);
};

// set initial theme on composable initialization
if (typeof window !== 'undefined') {
  const storedTheme = localStorage.getItem(keys.LS_THEME);

  if (storedTheme && getThemeScheme(storedTheme)) {
    activeTheme.value = storedTheme;
  } else if (window.matchMedia) {
    const prefersDark = !!window.matchMedia('(prefers-color-scheme: dark)').matches;
    activeTheme.value = prefersDark ? constants.THEME_DARK : constants.THEME;
  }
} else {
  activeTheme.value = constants.THEME;
}

// persist and apply active theme whenever it changes
watch(
  () => activeTheme.value,
  (themeName) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(keys.LS_THEME, themeName);
    }
    applyThemeToDom(themeName);
  },
  {
    immediate: true,
  },
);

export function useTheme() {
  const themeLibraryEnabled = computed<boolean>(() => isThemeLibraryEnabled());
  const availableThemes = computed<readonly DaisyThemeOption[]>(() => getAvailableThemes());

  const toggleTheme = () => {
    activeTheme.value = darkMode.value ? constants.THEME : constants.THEME_DARK;
  };

  const setTheme = (themeName: string) => {
    if (!getThemeScheme(themeName)) return;
    activeTheme.value = themeName;
  };

  const resetTheme = () => {
    activeTheme.value = constants.THEME;
  };

  return {
    activeTheme: readonly(activeTheme),
    availableThemes,
    themeLibraryEnabled,
    darkMode,
    colorPalette,
    resetTheme,
    setTheme,
    toggleTheme,
  };
}
