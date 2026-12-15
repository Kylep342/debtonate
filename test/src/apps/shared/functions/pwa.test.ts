import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from '@/apps/shared/functions/pwa';

describe('PWA service worker registration', () => {
  const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');

  afterEach(() => {
    if (originalServiceWorker) {
      Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker);
    } else {
      delete (navigator as any).serviceWorker;
    }
    vi.restoreAllMocks();
  });

  it('skips registration when not in production mode', async () => {
    const registerMock = vi.fn();
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registerMock },
    });

    const result = await registerServiceWorker({ isProd: false });
    expect(result).toBeNull();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('skips registration when serviceWorker API is unavailable', async () => {
    delete (navigator as any).serviceWorker;
    const result = await registerServiceWorker({ isProd: true });
    expect(result).toBeNull();
  });

  it('registers /sw.js in production mode and returns registration', async () => {
    const fakeRegistration = { scope: '/' } as ServiceWorkerRegistration;
    const registerMock = vi.fn().mockResolvedValue(fakeRegistration);
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registerMock },
    });

    const result = await registerServiceWorker({ isProd: true });
    expect(registerMock).toHaveBeenCalledWith('/sw.js');
    expect(result).toBe(fakeRegistration);
  });

  it('supports custom service worker path and handles registration errors gracefully', async () => {
    const registerMock = vi.fn().mockRejectedValue(new Error('Registration failed'));
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registerMock },
    });

    const result = await registerServiceWorker({ isProd: true, swUrl: '/custom-sw.js' });
    expect(registerMock).toHaveBeenCalledWith('/custom-sw.js');
    expect(result).toBeNull();
  });
});
