import { ref, onMounted, onUnmounted, computed } from 'vue';

import { TooltipPosition, TooltipSize } from '@/apps/shared/types/graph';

export const fillHeight = (componentRef: any, bottomDelta: number=0) => {
  if (!componentRef.value) return 0;
  const containerTop = componentRef.value.getBoundingClientRect().top;
  const availableHeight = window.innerHeight - (containerTop + bottomDelta);
  return availableHeight;
};

export const fillWidth = (componentRef: any, rightDelta: number=0) => {
  if (!componentRef.value) return 0;
  const containerLeft = componentRef.value.getBoundingClientRect().left;
  const availableWidth = window.innerWidth - (containerLeft + rightDelta);
  return availableWidth;
};

/**
 * Calculates the optimal CSS transform to keep a tooltip within the viewport.
 */
export function smartTransform(
  tooltipSize: TooltipSize,
  cursorX: number,
  cursorY: number,
  offset: number = 15
) {
  let translateX = '0%';
  let translateY = '0%';

  if (cursorX + tooltipSize.width + offset > window.innerWidth) {
    translateX = '-100%';
  }

  if (cursorY + tooltipSize.height + offset > window.innerHeight) {
    translateY = '-100%';
  }

  return `translateX(${translateX}) translateY(${translateY})`;
}

/**
 * Calculates viewport-clamped (left, top) coordinates for a fixed tooltip
 * relative to the cursor, flipping to the opposite side when space is tight
 * and clamping within viewport margins so wide tooltips never clip off-screen.
 */
export function clampTooltipPosition(
  tooltipSize: TooltipSize,
  cursorX: number,
  cursorY: number,
  offset: number = 15,
  margin: number = 16
): TooltipPosition {
  const maxLeft = Math.max(margin, window.innerWidth - tooltipSize.width - margin);
  const maxTop = Math.max(margin, window.innerHeight - tooltipSize.height - margin);

  let left = cursorX + offset;
  if (left + tooltipSize.width > window.innerWidth - margin) {
    left = cursorX - offset - tooltipSize.width;
  }
  left = Math.max(margin, Math.min(left, maxLeft));

  let top = cursorY + offset;
  if (top + tooltipSize.height > window.innerHeight - margin) {
    top = cursorY - offset - tooltipSize.height;
  }
  top = Math.max(margin, Math.min(top, maxTop));

  return { left, top };
}

/**
 * Detects whether an element's content is visually clipped either by its own
 * overflow box (e.g. `truncate` / `line-clamp`) or by a close `overflow: hidden`
 * ancestor container.
 */
export function isElementClipped(
  el: HTMLElement | null | undefined,
  tolerance: number = 1
): boolean {
  if (!el) return false;

  const selfClipped =
    (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + tolerance) ||
    (el.clientHeight > 0 && el.scrollHeight > el.clientHeight + tolerance);

  if (selfClipped) return true;

  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }

  const elRect = el.getBoundingClientRect();
  if (elRect.width === 0 && elRect.height === 0) return false;

  let parent = el.parentElement;
  let depth = 0;
  while (parent && parent !== document.body && parent !== document.documentElement && depth < 6) {
    const style = window.getComputedStyle(parent);
    const clipsX = style.overflowX === 'hidden' || style.overflowX === 'clip';
    const clipsY = style.overflowY === 'hidden' || style.overflowY === 'clip';
    if (clipsX || clipsY) {
      const parentRect = parent.getBoundingClientRect();
      if (parentRect.width > 0 || parentRect.height > 0) {
        if (
          clipsX &&
          (elRect.right > parentRect.right + tolerance || elRect.left < parentRect.left - tolerance)
        ) {
          return true;
        }
        if (
          clipsY &&
          (elRect.bottom > parentRect.bottom + tolerance || elRect.top < parentRect.top - tolerance)
        ) {
          return true;
        }
      }
    }
    parent = parent.parentElement;
    depth += 1;
  }

  return false;
}

/**
 * Calculates viewport-clamped (left, top) coordinates for a fixed tooltip
 * anchored above (or below when near the top edge) a trigger element's rect.
 */
export function clampAnchorTooltipPosition(
  anchorRect: Pick<DOMRect, 'left' | 'top' | 'bottom' | 'width'>,
  tooltipSize: TooltipSize,
  gap: number = 6,
  margin: number = 12
): TooltipPosition {
  const maxLeft = Math.max(margin, window.innerWidth - tooltipSize.width - margin);
  const maxTop = Math.max(margin, window.innerHeight - tooltipSize.height - margin);

  const left = Math.max(margin, Math.min(anchorRect.left, maxLeft));

  let top = anchorRect.top - tooltipSize.height - gap;
  if (top < margin) {
    top = anchorRect.bottom + gap;
  }
  top = Math.max(margin, Math.min(top, maxTop));

  return { left, top };
}

export const COMPACT_MODAL_MAX_WIDTH = 640;
export const COMPACT_MODAL_MAX_HEIGHT = 760;

/**
 * Reactive breakpoint utility tracking both viewport width and height
 * (including visualViewport changes such as mobile toolbars, keyboards,
 * and docked browser developer tools).
 */
export function useBreakpoint() {
  const getViewportWidth = () => (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const getViewportHeight = () => {
    if (typeof window === 'undefined') return 768;
    const vvHeight = window.visualViewport?.height;
    return typeof vvHeight === 'number' && vvHeight > 0
      ? Math.min(window.innerHeight, Math.round(vvHeight))
      : window.innerHeight;
  };

  const width = ref(getViewportWidth());
  const height = ref(getViewportHeight());

  const updateViewport = () => {
    width.value = getViewportWidth();
    height.value = getViewportHeight();
  };

  onMounted(() => {
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
  });

  onUnmounted(() => {
    window.removeEventListener('resize', updateViewport);
    window.visualViewport?.removeEventListener('resize', updateViewport);
  });

  const isMobile = computed(() => width.value < 768);
  const isTablet = computed(() => width.value >= 768 && width.value < 1024);
  const isDesktop = computed(() => width.value >= 1024);
  const isShortViewport = computed(() => height.value < COMPACT_MODAL_MAX_HEIGHT);
  const isCompactModalViewport = computed(
    () => width.value < COMPACT_MODAL_MAX_WIDTH || height.value < COMPACT_MODAL_MAX_HEIGHT
  );

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isShortViewport,
    isCompactModalViewport,
  };
}
