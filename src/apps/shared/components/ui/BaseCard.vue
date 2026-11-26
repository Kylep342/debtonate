<script setup lang="ts">
import { computed, useAttrs } from 'vue';

const props = defineProps<{ bodyClasses?: string[] }>();
const attrs = useAttrs();

const hasCustomPadding = computed(() =>
  (props.bodyClasses || []).some((cls) =>
    /^(?:!?(?:p|px|py|pt|pb|pl|pr)-|(?:sm|md|lg|xl):!?(?:p|px|py|pt|pb|pl|pr)-)/.test(cls)
  )
);

const hasCustomMinWidth = computed(() => {
  const rawClass = attrs.class;
  const classList = Array.isArray(rawClass)
    ? rawClass.flat().filter((c): c is string => typeof c === 'string')
    : typeof rawClass === 'string'
      ? rawClass.split(/\s+/)
      : [];
  return classList.some((cls) => /^(?:!?min-w-|(?:sm|md|lg|xl):!?min-w-)/.test(cls));
});
</script>

<template>
  <div :class="['card', ...(hasCustomMinWidth ? [] : ['min-w-0']), 'max-w-full']">
    <slot name="cardTitle" />
    <div
      :class="[
        'card-body',
        ...(hasCustomPadding ? [] : ['p-4', 'md:px-6']),
        'min-w-0',
        'max-w-full',
        bodyClasses,
      ]"
    >
      <slot name="cardBody" />
    </div>
    <slot name="cardActions" />
  </div>
</template>
