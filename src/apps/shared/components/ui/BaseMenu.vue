<script setup lang="ts">
import { nextTick, ref, useId, watch, onMounted, onUnmounted, PropType } from 'vue';

import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import { Button } from '@/apps/shared/types/app';

const props = defineProps({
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

const menuListId = `menu-${useId()}`;
const isOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
const resolvedAlign = ref<'start' | 'end'>(props.align);

watch(
  () => props.align,
  (nextAlign) => {
    resolvedAlign.value = nextAlign;
  }
);

const getTriggerElement = (): HTMLButtonElement | null =>
  menuRef.value?.querySelector('button[aria-haspopup="menu"]') ?? null;

const getMenuItems = (): HTMLButtonElement[] =>
  listRef.value
    ? Array.from(listRef.value.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
    : [];

const focusMenuItem = async (index: number): Promise<void> => {
  await nextTick();
  const items = getMenuItems();
  if (items.length === 0) return;
  const normalized = ((index % items.length) + items.length) % items.length;
  items[normalized]?.focus();
};

const getHorizontalBounds = (el: HTMLElement): { left: number; right: number } => {
  let boundsLeft = 0;
  let boundsRight = window.innerWidth;
  let parent = el.parentElement;

  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    if (['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX)) {
      const rect = parent.getBoundingClientRect();
      if (rect.width > 0) {
        boundsLeft = Math.max(boundsLeft, rect.left);
        boundsRight = Math.min(boundsRight, rect.right);
      }
    }
    parent = parent.parentElement;
  }

  return { left: boundsLeft, right: boundsRight };
};

const adjustMenuAlignment = async (): Promise<void> => {
  resolvedAlign.value = props.align;
  await nextTick();
  if (!isOpen.value || !menuRef.value || !listRef.value) return;

  const listRect = listRef.value.getBoundingClientRect();
  if (listRect.width <= 0) return;

  const triggerRect = menuRef.value.getBoundingClientRect();
  const { left: boundsLeft, right: boundsRight } = getHorizontalBounds(menuRef.value);
  const spaceRight = boundsRight - triggerRect.left;
  const spaceLeft = triggerRect.right - boundsLeft;

  if (resolvedAlign.value === 'end' && triggerRect.right - listRect.width < boundsLeft && spaceRight > spaceLeft) {
    resolvedAlign.value = 'start';
  } else if (resolvedAlign.value === 'start' && triggerRect.left + listRect.width > boundsRight && spaceLeft > spaceRight) {
    resolvedAlign.value = 'end';
  }
};

const openMenu = () => {
  isOpen.value = true;
  void adjustMenuAlignment();
};

const closeMenu = (restoreTriggerFocus = false) => {
  const wasInList = Boolean(listRef.value && listRef.value.contains(document.activeElement));
  isOpen.value = false;
  if (restoreTriggerFocus && wasInList) {
    getTriggerElement()?.focus();
    return;
  }
  if (menuRef.value && menuRef.value.contains(document.activeElement)) {
    (document.activeElement as HTMLElement)?.blur();
  }
};

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu();
  } else {
    openMenu();
  }
};

const handleTriggerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (!isOpen.value) openMenu();
    void focusMenuItem(0);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (!isOpen.value) openMenu();
    void focusMenuItem(-1);
  }
};

const handleListKeydown = (event: KeyboardEvent) => {
  const items = getMenuItems();
  if (items.length === 0) return;
  const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    void focusMenuItem(currentIdx + 1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    void focusMenuItem(currentIdx <= 0 ? items.length - 1 : currentIdx - 1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    void focusMenuItem(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    void focusMenuItem(items.length - 1);
  } else if (event.key === 'Tab') {
    closeMenu(false);
  }
};

const handleItemClick = (button: Button) => {
  closeMenu(true);
  button.onClick();
};

const handleDocumentClick = (event: MouseEvent) => {
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    closeMenu();
  }
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isOpen.value) {
    closeMenu(true);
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
      resolvedAlign === 'end' ? 'dropdown-end' : '',
      isOpen ? 'dropdown-open z-50' : 'dropdown-close'
    ]"
  >
    <base-button
      :class="classes"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="menuListId"
      @click="toggleMenu"
      @keydown="handleTriggerKeydown"
    >
      {{ text }}
    </base-button>
    <ul
      :id="menuListId"
      ref="listRef"
      role="menu"
      :aria-label="text"
      :class="[
        'dropdown-content',
        'menu',
        'bg-base-100',
        'rounded-box',
        'z-[60]',
        'w-max',
        'max-w-[calc(100vw-2rem)]',
        'min-w-[120px]',
        'p-2',
        'shadow-xl',
        'border',
        'border-base-content/10',
        resolvedAlign === 'start' ? 'left-0' : ''
      ]"
      @keydown="handleListKeydown"
    >
      <template
        v-for="(button, index) in buttons"
        :key="button.text"
      >
        <li
          v-if="button.section && (index === 0 || buttons[index - 1]?.section !== button.section)"
          role="presentation"
          class="menu-title px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider font-bold text-base-content/55 select-none pointer-events-none"
          :class="index > 0 ? 'mt-1 border-t border-base-content/10' : ''"
        >
          <span>{{ button.section }}</span>
        </li>
        <li
          role="none"
          @click.prevent="handleItemClick(button)"
        >
          <button
            type="button"
            role="menuitem"
            class="w-full text-left"
          >
            {{ button.text }}
          </button>
        </li>
      </template>
    </ul>
  </div>
</template>
