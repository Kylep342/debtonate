<script setup lang="ts">
import { ref, onMounted, onUnmounted, PropType } from 'vue';

import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import { Button } from '@/apps/shared/types/app';

defineProps({
  text: {
    type: String,
    required: true
  },
  buttons: {
    type: Array as PropType<Array<Button>>,
    required: true
  },
  classes: {
    type: Array as PropType<Array<string>>,
    required: true
  },
  align: {
    type: String as PropType<'start' | 'end'>,
    default: 'end'
  }
});

const isOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu();
  } else {
    isOpen.value = true;
  }
};

const closeMenu = () => {
  isOpen.value = false;
  if (menuRef.value && menuRef.value.contains(document.activeElement)) {
    (document.activeElement as HTMLElement)?.blur();
  }
};

const handleItemClick = (button: Button) => {
  closeMenu();
  button.onClick();
};

const handleDocumentClick = (event: MouseEvent) => {
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    closeMenu();
  }
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    closeMenu();
  }
};

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div
    ref="menuRef"
    :class="[
      'dropdown',
      'dropdown-bottom',
      align === 'end' ? 'dropdown-end' : '',
      'focus-within:z-50',
      { 'dropdown-open z-50': isOpen }
    ]"
  >
    <base-button
      :class="classes"
      @click.stop="toggleMenu"
    >
      {{ text }}
    </base-button>
    <ul
      tabindex="0"
      :class="[
        'dropdown-content',
        'menu',
        'bg-base-100',
        'rounded-box',
        'z-[60]',
        'w-max',
        'min-w-[120px]',
        'p-2',
        'shadow-xl',
        'border',
        'border-base-content/10',
        align === 'start' ? 'left-0' : ''
      ]"
    >
      <li
        v-for="button in buttons"
        :key="button.text"
        @click.prevent="handleItemClick(button)"
      >
        <a>{{ button.text }}</a>
      </li>
    </ul>
  </div>
</template>
