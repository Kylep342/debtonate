import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

import { clampTooltipPosition, fillHeight, fillWidth, smartTransform } from '@/apps/shared/functions/viewport';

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
});
