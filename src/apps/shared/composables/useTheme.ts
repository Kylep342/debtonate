import { computed, ref, watch, ComputedRef, Ref, readonly } from 'vue';

import constants from '@/apps/shared/constants/constants';
import keys from '@/apps/shared/constants/keys';

const VALID_THEME_MAP = new Map(
  constants.DAISYUI_THEMES.map((theme) => [theme.name, theme.scheme]),
);

const isDarkTheme = (themeName: string): boolean => VALID_THEME_MAP.get(themeName) === 'dark';

const activeTheme: Ref<string> = ref(constants.THEME);
const darkMode: ComputedRef<boolean> = computed(() => isDarkTheme(activeTheme.value));
const colorPalette: ComputedRef<string[]> = computed(() => constants.COLOR_PALETTE);

const applyThemeToDom = (themeName: string): void => {
  if (typeof document === 'undefined') return;

  const root = document.querySelector('#app');
  if (root) {
    root.setAttribute('data-theme', themeName);
  }
  document.documentElement.setAttribute('data-theme', themeName);
};

// set initial theme on composable initialization
if (typeof window !== 'undefined') {
  const storedTheme = localStorage.getItem(keys.LS_THEME);

  if (storedTheme && VALID_THEME_MAP.has(storedTheme)) {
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
  const toggleTheme = () => {
    activeTheme.value = darkMode.value ? constants.THEME : constants.THEME_DARK;
  };

  const setTheme = (themeName: string) => {
    if (!VALID_THEME_MAP.has(themeName)) return;
    activeTheme.value = themeName;
  };

  const resetTheme = () => {
    activeTheme.value = constants.THEME;
  };

  return {
    activeTheme: readonly(activeTheme),
    darkMode,
    colorPalette,
    resetTheme,
    setTheme,
    toggleTheme,
  };
}
