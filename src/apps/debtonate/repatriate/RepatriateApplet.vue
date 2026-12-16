<script setup lang="ts">
import GraphsPanel from '@/apps/debtonate/components/GraphsPanel.vue';
</script>

<template>
  <div :class="['px-3', 'sm:px-4', 'pb-2', 'flex-1', 'flex', 'flex-col', 'items-center', 'min-h-0']">
    <div :class="['w-full', 'max-w-6xl', 'flex-1', 'flex', 'flex-col', 'min-h-0']">
      <GraphsPanel title="Refinancing Analysis" />
    </div>
  </div>
</template>
