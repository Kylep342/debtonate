<template>
  <span
    aria-hidden="true"
    :class="['color-dot', texture !== 'solid' ? 'color-dot-textured' : '']"
    :data-texture="texture"
    :style="swatchStyle"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  getTextureSwatchStyle,
  type DonutTexture,
} from '@/apps/shared/functions/chartTextures';

const props = withDefaults(
  defineProps<{
    color: string;
    texture?: DonutTexture;
  }>(),
  {
    texture: 'solid',
  }
);

const swatchStyle = computed(() => getTextureSwatchStyle(props.color, props.texture));
</script>

<style scoped>
.color-dot {
  display: inline-block;
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 50%;
  margin-right: 0.4rem;
  vertical-align: middle;
  position: relative;
  top: -0.05rem;
}

.color-dot-textured {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 0.2rem;
  border: 1px solid color-mix(in oklab, var(--color-base-content) 18%, transparent);
}
</style>
