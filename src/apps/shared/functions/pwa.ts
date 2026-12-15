export interface RegisterServiceWorkerOptions {
  swUrl?: string;
  isProd?: boolean;
}

/**
 * Registers the offline service worker in production browsers that support it.
 * Safe to invoke in SSR/test environments; silently skips when unsupported or in dev mode.
 */
export async function registerServiceWorker(
  options: RegisterServiceWorkerOptions = {},
): Promise<ServiceWorkerRegistration | null> {
  const isProd = options.isProd ?? import.meta.env.PROD;
  const swUrl = options.swUrl ?? '/sw.js';

  if (!isProd || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    return await navigator.serviceWorker.register(swUrl);
  } catch {
    return null;
  }
}
