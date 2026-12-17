/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_THEME_LIBRARY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<{}, {}, any>;
  export default component;
}
