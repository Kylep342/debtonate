import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';

import {
  COMPACT_MODAL_MAX_HEIGHT,
  COMPACT_MODAL_MAX_WIDTH,
  clampAnchorTooltipPosition,
  clampTooltipPosition,
  fillHeight,
  fillWidth,
  isElementClipped,
  smartTransform,
  useBreakpoint,
} from '@/apps/shared/functions/viewport';

describe('viewport module', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('fillHeight', () => {
    it('returns 0 when ref is null or empty', () => {
      const componentRef = ref(null);
      expect(fillHeight(componentRef)).toBe(0);
    });

    it('calculates available height based on getBoundingClientRect and delta', () => {
      const mockElement = {
        getBoundingClientRect: () => ({ top: 100 }),
      };
      const componentRef = ref(mockElement);

      expect(fillHeight(componentRef)).toBe(668); // 768 - 100
      expect(fillHeight(componentRef, 50)).toBe(618); // 768 - 150
    });
  });

  describe('fillWidth', () => {
    it('returns 0 when ref is null or empty', () => {
      const componentRef = ref(null);
      expect(fillWidth(componentRef)).toBe(0);
    });

    it('calculates available width based on getBoundingClientRect and delta', () => {
      const mockElement = {
        getBoundingClientRect: () => ({ left: 200 }),
      };
      const componentRef = ref(mockElement);

      expect(fillWidth(componentRef)).toBe(824); // 1024 - 200
      expect(fillWidth(componentRef, 24)).toBe(800); // 1024 - 224
    });
  });

  describe('smartTransform', () => {
    it('returns 0% translation when tooltip fits inside viewport', () => {
      const transform = smartTransform({ width: 100, height: 50 }, 100, 100);
      expect(transform).toBe('translateX(0%) translateY(0%)');
    });

    it('shifts tooltip left when near right edge', () => {
      const transform = smartTransform({ width: 100, height: 50 }, 950, 100);
      expect(transform).toBe('translateX(-100%) translateY(0%)');
    });

    it('shifts tooltip up when near bottom edge', () => {
      const transform = smartTransform({ width: 100, height: 50 }, 100, 750);
      expect(transform).toBe('translateX(0%) translateY(-100%)');
    });

    it('shifts tooltip both up and left when near bottom-right corner', () => {
      const transform = smartTransform({ width: 100, height: 50 }, 950, 750);
      expect(transform).toBe('translateX(-100%) translateY(-100%)');
    });
  });

  describe('clampTooltipPosition', () => {
    it('places tooltip right and below cursor when it fits in viewport', () => {
      const pos = clampTooltipPosition({ width: 300, height: 120 }, 100, 100);
      expect(pos).toEqual({ left: 115, top: 115 });
    });

    it('flips tooltip to the left of cursor with full offset when near right edge', () => {
      const pos = clampTooltipPosition({ width: 300, height: 120 }, 800, 100);
      expect(pos).toEqual({ left: 485, top: 115 });
    });

    it('flips tooltip above cursor with full offset when near bottom edge', () => {
      const pos = clampTooltipPosition({ width: 300, height: 120 }, 100, 700);
      expect(pos).toEqual({ left: 115, top: 565 });
    });

    it('clamps wide tooltip inside left viewport margin instead of overflowing left', () => {
      // Viewport is 1024px wide; tooltip is 640px wide; cursor at 450px overflows right (465 + 640 > 1008)
      // Flipping left gives 450 - 15 - 640 = -205px, so it must clamp to margin (16px)
      const pos = clampTooltipPosition({ width: 640, height: 180 }, 450, 200);
      expect(pos).toEqual({ left: 16, top: 215 });
    });

    it('clamps tooltip inside viewport margins on narrow mobile viewports', () => {
      vi.stubGlobal('innerWidth', 375);
      vi.stubGlobal('innerHeight', 667);
      const pos = clampTooltipPosition({ width: 343, height: 220 }, 200, 500);
      expect(pos).toEqual({ left: 16, top: 265 });
    });
  });

  describe('isElementClipped', () => {
    it('returns false for null or undefined elements', () => {
      expect(isElementClipped(null)).toBe(false);
      expect(isElementClipped(undefined)).toBe(false);
    });

    it('detects horizontal and vertical self-overflow beyond tolerance', () => {
      const el = document.createElement('div');
      Object.defineProperty(el, 'clientWidth', { value: 100, configurable: true });
      Object.defineProperty(el, 'scrollWidth', { value: 140, configurable: true });
      Object.defineProperty(el, 'clientHeight', { value: 20, configurable: true });
      Object.defineProperty(el, 'scrollHeight', { value: 20, configurable: true });
      expect(isElementClipped(el)).toBe(true);

      Object.defineProperty(el, 'scrollWidth', { value: 101, configurable: true });
      expect(isElementClipped(el)).toBe(false);

      Object.defineProperty(el, 'scrollHeight', { value: 40, configurable: true });
      expect(isElementClipped(el)).toBe(true);
    });

    it('detects clipping by an overflow-hidden ancestor container', () => {
      const parent = document.createElement('div');
      parent.style.overflowX = 'hidden';
      const child = document.createElement('span');
      parent.appendChild(child);
      document.body.appendChild(parent);

      try {
        Object.defineProperty(child, 'clientWidth', { value: 120, configurable: true });
        Object.defineProperty(child, 'scrollWidth', { value: 120, configurable: true });
        vi.spyOn(child, 'getBoundingClientRect').mockReturnValue({
          left: 10,
          right: 150,
          top: 10,
          bottom: 30,
          width: 140,
          height: 20,
          x: 10,
          y: 10,
          toJSON: () => ({}),
        });
        vi.spyOn(parent, 'getBoundingClientRect').mockReturnValue({
          left: 10,
          right: 110,
          top: 0,
          bottom: 40,
          width: 100,
          height: 40,
          x: 10,
          y: 0,
          toJSON: () => ({}),
        });

        expect(isElementClipped(child)).toBe(true);

        // When child fits inside parent bounds, not clipped
        vi.spyOn(child, 'getBoundingClientRect').mockReturnValue({
          left: 10,
          right: 100,
          top: 10,
          bottom: 30,
          width: 90,
          height: 20,
          x: 10,
          y: 10,
          toJSON: () => ({}),
        });
        expect(isElementClipped(child)).toBe(false);
      } finally {
        document.body.removeChild(parent);
      }
    });
  });

  describe('clampAnchorTooltipPosition', () => {
    it('places tooltip cleanly above anchor element when space permits', () => {
      const pos = clampAnchorTooltipPosition(
        { left: 40, top: 120, bottom: 144, width: 140 },
        { width: 240, height: 32 }
      );
      expect(pos).toEqual({ left: 40, top: 82 });
    });

    it('flips tooltip below anchor element when near top of viewport', () => {
      const pos = clampAnchorTooltipPosition(
        { left: 40, top: 20, bottom: 44, width: 140 },
        { width: 240, height: 32 }
      );
      expect(pos).toEqual({ left: 40, top: 50 });
    });

    it('clamps tooltip inside right and bottom viewport margins', () => {
      const pos = clampAnchorTooltipPosition(
        { left: 900, top: 750, bottom: 770, width: 120 },
        { width: 240, height: 40 }
      );
      expect(pos).toEqual({ left: 772, top: 704 });
    });
  });

  describe('useBreakpoint', () => {
    const createHost = () =>
      defineComponent({
        setup() {
          return useBreakpoint();
        },
        template: '<div />',
      });

    it('tracks width, height, and compact modal viewport across desktop, docked devtools, and mobile sizes', async () => {
      vi.stubGlobal('innerWidth', 1440);
      vi.stubGlobal('innerHeight', 900);

      const wrapper = mount(createHost());
      const vm = wrapper.vm as any;

      expect(vm.width).toBe(1440);
      expect(vm.height).toBe(900);
      expect(vm.isDesktop).toBe(true);
      expect(vm.isTablet).toBe(false);
      expect(vm.isMobile).toBe(false);
      expect(vm.isShortViewport).toBe(false);
      expect(vm.isCompactModalViewport).toBe(false);

      // Docked browser console at bottom: wide desktop width, short height
      vi.stubGlobal('innerHeight', 450);
      window.dispatchEvent(new Event('resize'));
      await nextTick();

      expect(vm.height).toBe(450);
      expect(vm.isDesktop).toBe(true);
      expect(vm.isShortViewport).toBe(true);
      expect(vm.isCompactModalViewport).toBe(true);

      // Mobile landscape projection
      vi.stubGlobal('innerWidth', 844);
      vi.stubGlobal('innerHeight', 390);
      window.dispatchEvent(new Event('resize'));
      await nextTick();

      expect(vm.isTablet).toBe(true);
      expect(vm.isShortViewport).toBe(true);
      expect(vm.isCompactModalViewport).toBe(true);

      // Mobile portrait: tall enough height, narrow width (< COMPACT_MODAL_MAX_WIDTH)
      vi.stubGlobal('innerWidth', COMPACT_MODAL_MAX_WIDTH - 1);
      vi.stubGlobal('innerHeight', COMPACT_MODAL_MAX_HEIGHT + 100);
      window.dispatchEvent(new Event('resize'));
      await nextTick();

      expect(vm.isMobile).toBe(true);
      expect(vm.isShortViewport).toBe(false);
      expect(vm.isCompactModalViewport).toBe(true);

      // Restore full desktop
      vi.stubGlobal('innerWidth', 1280);
      vi.stubGlobal('innerHeight', COMPACT_MODAL_MAX_HEIGHT);
      window.dispatchEvent(new Event('resize'));
      await nextTick();

      expect(vm.isShortViewport).toBe(false);
      expect(vm.isCompactModalViewport).toBe(false);

      wrapper.unmount();
    });

    it('respects visualViewport height updates and removes listeners on unmount', async () => {
      const listeners: Record<string, Set<() => void>> = {};
      const mockVisualViewport = {
        height: 410,
        addEventListener: vi.fn((evt: string, cb: () => void) => {
          listeners[evt] = listeners[evt] || new Set();
          listeners[evt].add(cb);
        }),
        removeEventListener: vi.fn((evt: string, cb: () => void) => {
          listeners[evt]?.delete(cb);
        }),
      };

      vi.stubGlobal('innerWidth', 1024);
      vi.stubGlobal('innerHeight', 800);
      vi.stubGlobal('visualViewport', mockVisualViewport);

      const wrapper = mount(createHost());
      const vm = wrapper.vm as any;

      expect(vm.height).toBe(410);
      expect(vm.isShortViewport).toBe(true);
      expect(vm.isCompactModalViewport).toBe(true);

      mockVisualViewport.height = 790;
      listeners.resize?.forEach((cb) => cb());
      await nextTick();

      expect(vm.height).toBe(790);
      expect(vm.isShortViewport).toBe(false);
      expect(vm.isCompactModalViewport).toBe(false);

      wrapper.unmount();
      expect(mockVisualViewport.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
    });
  });
});
