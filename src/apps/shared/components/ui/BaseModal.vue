<script setup lang="ts">
import { computed } from 'vue';
import { useBreakpoint } from '@/apps/shared/functions/viewport';

const props = withDefaults(
  defineProps<{
    id: string;
    bodyClasses?: string[];
    boxClasses?: string[];
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | 'fit';
    compositeSize?: 'auto' | 'details' | 'share';
  }>(),
  {
    bodyClasses: () => [],
    boxClasses: () => [],
    maxWidth: 'xl',
    compositeSize: 'auto',
  }
);

defineEmits<{
  (e: 'exit'): void;
}>();

const { isCompactModalViewport, isShortViewport } = useBreakpoint();

const maxWidthClass = computed(() => {
  switch (props.maxWidth) {
    case 'sm':
      return 'max-w-sm';
    case 'md':
      return 'max-w-md';
    case 'lg':
      return 'max-w-lg';
    case 'xl':
      return 'max-w-xl';
    case '2xl':
      return 'max-w-2xl';
    case '3xl':
      return 'max-w-3xl';
    case '4xl':
      return 'max-w-4xl';
    case '5xl':
      return 'max-w-5xl';
    case '6xl':
      return 'max-w-6xl';
    case 'fit':
      return 'max-w-fit';
    default:
      return 'max-w-xl';
  }
});

const compositeSizeClass = computed(() => {
  switch (props.compositeSize) {
    case 'details':
      return 'modal-composite-details';
    case 'share':
      return 'modal-composite-share';
    default:
      return '';
  }
});

const hasCustomBodyPadding = computed(() =>
  (props.bodyClasses || []).some((cls) =>
    /^(?:!?(?:p|px|py|pt|pb|pl|pr)-|(?:sm|md|lg|xl):!?(?:p|px|py|pt|pb|pl|pr)-)/.test(cls)
  )
);

const isFlexFillBody = computed(() =>
  props.compositeSize === 'details'
  && (props.bodyClasses || []).includes('flex')
);

const isCompactDetailsLayout = computed(() =>
  isFlexFillBody.value && isCompactModalViewport.value
);

const useFlexFillLayout = computed(() =>
  isFlexFillBody.value && !isCompactDetailsLayout.value
);
</script>

<template>
  <dialog
    :id="id"
    :aria-labelledby="`${id}-title`"
    :class="['modal', 'modal-bottom', 'sm:modal-middle', 'backdrop-blur-sm']"
    @close="$emit('exit')"
  >
    <div
      :class="[
        'modal-box',
        'p-0',
        'mx-auto',
        'flex',
        'flex-col',
        'w-11/12',
        'sm:w-full',
        maxWidthClass,
        compositeSizeClass,
        ...(isFlexFillBody ? ['modal-details-flex'] : []),
        ...(isCompactDetailsLayout ? ['modal-details-compact'] : []),
        'max-h-[94vh]',
        'min-w-0',
        'overflow-hidden',
        'rounded-2xl',
        'border',
        'border-base-content/10',
        'shadow-2xl',
        'bg-base-100',
        'translate-y-0',
        ...(boxClasses || []),
      ]"
    >
      <base-card
        :class="['overflow-hidden', 'flex-1', 'flex', 'flex-col', 'min-h-0', 'h-full', 'w-full', 'max-w-full', 'bg-transparent', 'shadow-none']"
        :body-classes="[
          'p-0',
          useFlexFillLayout ? 'overflow-y-hidden' : 'overflow-y-auto',
          'overflow-x-hidden',
          'overscroll-y-contain',
          'flex-1',
          'min-h-0',
          'w-full',
          'max-w-full',
        ]"
      >
        <template #cardTitle>
          <header
            :class="[
              'navbar bg-secondary px-4 sm:px-6 border-b border-base-content/10 min-h-0 shrink-0',
              isShortViewport ? 'py-1.5 sm:py-2' : 'py-2.5 sm:py-3',
            ]"
          >
            <div
              :id="`${id}-title`"
              class="flex-1 min-w-0"
            >
              <slot name="header" />
            </div>
            <div class="modal-action flex-none mt-0">
              <menu class="flex items-center m-0 p-0">
                <slot name="headerActions" />
              </menu>
            </div>
          </header>
          <div
            v-if="$slots.subHeader && !isCompactDetailsLayout"
            class="px-3 sm:px-5 py-2.5 bg-base-100 border-b border-base-content/10 shrink-0"
          >
            <slot name="subHeader" />
          </div>
        </template>
        <template #cardBody>
          <div
            v-if="$slots.subHeader && isCompactDetailsLayout"
            class="modal-scrollable-subheader relative z-40 px-3 sm:px-5 py-2 bg-base-100 border-b border-base-content/10 shrink-0"
          >
            <slot name="subHeader" />
          </div>
          <div
            :class="[
              'modal-body-content',
              'w-full',
              'max-w-full',
              'min-w-0',
              ...(hasCustomBodyPadding ? [] : ['p-4', 'md:px-6']),
              ...(useFlexFillLayout ? ['flex-1', 'min-h-0'] : ['shrink-0']),
              ...(bodyClasses || []),
            ]"
          >
            <slot name="body" />
          </div>
        </template>
        <template #cardActions>
          <div
            v-if="$slots.actions"
            :class="[
              'card-actions justify-end px-4 sm:px-6 bg-base-200/30 border-t border-base-content/10 shrink-0',
              isShortViewport ? 'py-1.5 sm:py-2' : 'py-2.5',
            ]"
          >
            <menu class="flex items-center gap-2 m-0 p-0">
              <slot name="actions" />
            </menu>
          </div>
        </template>
      </base-card>
    </div>
  </dialog>
</template>
