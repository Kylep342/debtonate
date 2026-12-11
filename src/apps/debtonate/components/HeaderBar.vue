<script setup lang="ts">
import { computed, ComputedRef } from 'vue';
import { useRouter, Router } from 'vue-router';

import constants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { Button } from '@/apps/shared/types/app';
import routes from '@/apps/shared/constants/routes';
import { useBreakpoint } from '@/apps/shared/functions/viewport';

const router: Router = useRouter();
const state: DebtonateCoreStore = useDebtonateCoreStore();
const { isMobile } = useBreakpoint();

const isRepatriate = computed(() => state.viewPhase === constants.PHASE_REPATRIATE);

const appButtons: Button[] = [
  { text: constants.NAME_APPRECIATE, onClick: () => router.push(routes.ROUTE_APPRECIATE) },
  { text: constants.NAME_DEBTONATE, onClick: () => router.push(routes.ROUTE_DEBTONATE) },
];

const phaseButtons: Button[] = [
  { text: constants.PT_CURRENT_DEBT, onClick: () => state.setPhase(constants.PHASE_DEBTONATE) },
  { text: constants.PT_REFINANCING, onClick: () => state.setPhase(constants.PHASE_REPATRIATE) },
];

const activePhaseLabel: ComputedRef<string> = computed(() =>
  isRepatriate.value
    ? (isMobile.value ? 'Refi' : constants.PT_REFINANCING)
    : (isMobile.value ? 'Debt' : constants.PT_CURRENT_DEBT)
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
        alt="Debtonate logo"
        class="shrink-0"
      >
      <div :class="['flex', 'items-center', 'min-w-0', 'gap-1.5', 'md:gap-2.5']">
        <base-menu
          :text="isMobile ? 'Debtonate' : constants.NAME_DEBTONATE"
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
      </div>
    </div>
    <base-button
      :class="['btn-sm', 'shrink-0']"
      @click="state.openOptionsForm"
    >
      {{ isMobile ? 'Opts' : constants.BTN_OPTIONS }}
    </base-button>
  </header>
</template>
