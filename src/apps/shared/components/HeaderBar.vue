<script setup lang="ts">
import { computed, ComputedRef } from 'vue';
import { useRouter, Router } from 'vue-router';

import constants from '@/apps/shared/constants/constants';
import routes from '@/apps/shared/constants/routes';
import { useBreakpoint } from '@/apps/shared/functions/viewport';
import { Button } from '@/apps/shared/types/app';

const props = defineProps<{
  appName: string;
  phaseLabel: string;
  mobilePhaseLabel?: string;
  phaseButtons: Button[];
}>();

const emit = defineEmits<{
  (e: 'open-options'): void;
}>();

const router: Router = useRouter();
const { isMobile } = useBreakpoint();

const appButtons: Button[] = [
  { text: constants.NAME_APPRECIATE, onClick: () => router.push(routes.ROUTE_APPRECIATE) },
  { text: constants.NAME_DEBTONATE, onClick: () => router.push(routes.ROUTE_DEBTONATE) },
];

const activePhaseLabel: ComputedRef<string> = computed(() =>
  isMobile.value && props.mobilePhaseLabel ? props.mobilePhaseLabel : props.phaseLabel
);
</script>

<template>
  <header
    id="header-bar"
    :class="['navbar', 'bg-secondary', 'px-2', 'md:px-3', 'sticky', 'top-0', 'z-30']"
  >
    <div :class="['flex-1', 'flex', 'items-center', 'min-w-0', 'gap-2', 'md:gap-3']">
      <img
        src="/icon.png"
        :alt="`${appName} logo`"
        class="shrink-0"
      >
      <nav
        aria-label="Application and phase navigation"
        :class="['flex', 'items-center', 'min-w-0', 'gap-1.5', 'md:gap-2.5']"
      >
        <base-menu
          :text="appName"
          :buttons="appButtons"
          :classes="['btn-secondary', 'btn-sm', 'px-2.5', 'brightness-90']"
          align="start"
        />
        <span
          v-if="!isMobile"
          aria-hidden="true"
          class="h-5 w-0.5 rounded-full bg-secondary-content/35 shrink-0"
        />
        <base-menu
          :text="activePhaseLabel"
          :buttons="phaseButtons"
          :classes="['btn-secondary', 'btn-sm', 'px-2.5', 'brightness-90']"
          align="start"
        />
      </nav>
    </div>
    <base-button
      :class="['btn-sm', 'shrink-0']"
      :aria-label="constants.BTN_OPTIONS"
      @click="emit('open-options')"
    >
      {{ isMobile ? 'Opts' : constants.BTN_OPTIONS }}
    </base-button>
  </header>
</template>
