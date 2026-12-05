<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, Ref } from 'vue';

import { generateId } from '@/apps/shared/functions/id';
import { clampAnchorTooltipPosition, isElementClipped } from '@/apps/shared/functions/viewport';
import { TooltipPosition } from '@/apps/shared/types/graph';

defineOptions({
  inheritAttrs: false,
});

const props = withDefaults(
  defineProps<{
    tag?: string;
    text?: string;
    detail?: string;
    always?: boolean;
    disabled?: boolean;
  }>(),
  {
    tag: 'span',
    text: '',
    detail: '',
    always: false,
    disabled: false,
  }
);

const triggerRef: Ref<HTMLElement | null> = ref(null);
const tooltipRef: Ref<HTMLElement | null> = ref(null);
const isVisible: Ref<boolean> = ref(false);
const isPositioned: Ref<boolean> = ref(false);
const tooltipPos: Ref<TooltipPosition> = ref({ left: 0, top: 0 });
const teleportTarget: Ref<string | HTMLElement> = ref('body');

const tooltipId = `overflow-tooltip-${generateId()}`;

const resolvedText = computed<string>(() => {
  if (props.text) return props.text;
  return triggerRef.value?.textContent?.trim() || '';
});

const removeGlobalListeners = (): void => {
  if (typeof window === 'undefined') return;
  window.removeEventListener('scroll', hide, true);
  window.removeEventListener('resize', hide);
  window.removeEventListener('keydown', handleKeydown);
};

const hide = (): void => {
  if (!isVisible.value) return;
  isVisible.value = false;
  isPositioned.value = false;
  removeGlobalListeners();
};

const handleKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') {
    hide();
  }
};

const updatePosition = (): void => {
  if (!triggerRef.value || !tooltipRef.value) return;
  const anchorRect = triggerRef.value.getBoundingClientRect();
  const tipRect = tooltipRef.value.getBoundingClientRect();
  tooltipPos.value = clampAnchorTooltipPosition(anchorRect, {
    width: tipRect.width,
    height: tipRect.height,
  });
  isPositioned.value = true;
};

const show = (): void => {
  if (props.disabled) return;
  const content = resolvedText.value;
  if (!content) return;
  if (!props.always && !isElementClipped(triggerRef.value)) return;

  const parentDialog = triggerRef.value?.closest('dialog');
  teleportTarget.value = parentDialog || 'body';

  isPositioned.value = false;
  isVisible.value = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('keydown', handleKeydown);
  }

  nextTick(() => {
    if (isVisible.value) {
      updatePosition();
    }
  });
};

onUnmounted(() => {
  removeGlobalListeners();
});
</script>

<template>
  <component
    :is="tag"
    ref="triggerRef"
    v-bind="$attrs"
    :aria-describedby="isVisible ? tooltipId : undefined"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
  >
    <slot />
  </component>
  <Teleport :to="teleportTarget">
    <div
      v-if="isVisible"
      :id="tooltipId"
      ref="tooltipRef"
      role="tooltip"
      data-overflow-tooltip
      class="overflow-tooltip fixed z-[9999] pointer-events-none bg-base-200/95 backdrop-blur-md border border-base-content/15 shadow-xl rounded-lg px-2.5 py-1.5 text-xs text-base-content max-w-[min(28rem,calc(100vw-1.5rem))] whitespace-normal break-words leading-snug transition-opacity duration-100"
      :style="{
        left: `${tooltipPos.left}px`,
        top: `${tooltipPos.top}px`,
        opacity: isPositioned ? 1 : 0,
      }"
    >
      <div class="font-medium">
        {{ resolvedText }}
      </div>
      <div
        v-if="detail"
        class="text-[11px] font-mono text-base-content/70 mt-0.5"
      >
        {{ detail }}
      </div>
    </div>
  </Teleport>
</template>
