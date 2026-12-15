<script setup lang="ts">
import { ref } from 'vue';

withDefaults(
  defineProps<{
    modelValue: string;
    id: string;
    clearButtonId?: string;
    placeholder?: string;
    inputClass?: string;
  }>(),
  {
    clearButtonId: undefined,
    placeholder: 'Search...',
    inputClass: 'input-sm',
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const inputRef = ref<HTMLInputElement | null>(null);

const onInput = (event: Event): void => {
  const target = event.target as HTMLInputElement | null;
  emit('update:modelValue', target?.value ?? '');
};

const clearSearch = (): void => {
  emit('update:modelValue', '');
  inputRef.value?.focus();
};
</script>

<template>
  <div class="relative flex-1 min-w-0">
    <input
      :id="id"
      ref="inputRef"
      :value="modelValue"
      type="text"
      :placeholder="placeholder"
      :class="['input w-full pr-7', inputClass]"
      @input="onInput"
    >
    <button
      v-if="modelValue.length > 0"
      :id="clearButtonId"
      type="button"
      aria-label="Clear search"
      class="absolute right-1.5 top-1/2 -translate-y-1/2 z-10 btn btn-ghost btn-circle btn-xs h-5 min-h-0 w-5 text-base-content/60 hover:text-base-content"
      @click="clearSearch"
    >
      x
    </button>
  </div>
</template>
