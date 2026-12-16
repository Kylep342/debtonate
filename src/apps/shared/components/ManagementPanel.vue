<script setup lang="ts">
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { Button } from '@/apps/shared/types/app';

const props = defineProps<{
  button: Button,
  title: string,
}>();
</script>

<template>
  <div :class="['navbar', 'min-h-0', 'py-2', 'px-3', 'w-full', 'max-w-full', 'overflow-visible', 'relative', 'z-20']">
    <div :class="['flex-1', 'min-w-0', 'overflow-hidden']">
      <OverflowTooltip
        tag="h2"
        :text="props.title"
        class="truncate font-semibold text-lg"
      >
        {{ props.title }}
      </OverflowTooltip>
    </div>
    <div :class="['flex-none', 'flex', 'gap-1', 'items-center']">
      <base-button
        :class="button.classes"
        @click="button.onClick"
      >
        {{ button.text }}
      </base-button>
    </div>
  </div>
</template>
