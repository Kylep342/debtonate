import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const enableThemeLibrary = process.env.VITE_ENABLE_THEME_LIBRARY === 'true';

const daisyThemeLibraryPlugin = () => ({
  name: 'daisy-theme-library',
  enforce: 'pre',
  transform(code, id) {
    if (!enableThemeLibrary) return null;
    if (!id.endsWith('/src/assets/main.css')) return null;
    return code.replace(
      'themes: retro --default, synthwave --prefersdark;',
      'themes: all;'
    );
  },
});

export default defineConfig({
  plugins: [daisyThemeLibraryPlugin(), vue(), tailwindcss()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    extensions: ['.js', '.ts', '.json'],
  },

  server: {
    host: true,
  },

  test: {
    coverage: {
      provider: 'v8',
      include: ['src'],
    },
    server: {
      deps: {
        inline: ['moneyfunx'],
      },
    },
    environment: 'jsdom',
    exclude: ['build', 'node_modules'],
    root: '.',
    execArgv: ['--no-webstorage'],
  },
});
