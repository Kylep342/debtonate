<script setup lang="ts">
import GraphsPanel from '@/apps/debtonate/components/GraphsPanel.vue';
</script>

<template>
  <div :class="['px-4', 'py-2', 'flex-1', 'flex', 'flex-col', 'items-center', 'min-h-0']">
    <div :class="['w-full', 'max-w-6xl', 'flex-1', 'flex', 'flex-col', 'min-h-0']">
      <div :class="['header', 'flex', 'justify-between', 'items-center', 'pr-4', 'shrink-0']">
        <h2>Refinancing Analysis</h2>
      </div>
      <GraphsPanel />
    </div>
  </div>
</template>
