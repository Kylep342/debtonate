<script setup lang="ts">
import elementIds from '@/apps/shared/constants/elementIds';
import { StarterScenario, StarterScenarioMetric } from '@/apps/shared/constants/starterScenarios';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

withDefaults(
  defineProps<{
    appName: string;
    appDescription: string;
    itemType: string; // 'instruments (investments)' or 'loans'
    budgetAction: string; // 'contributions' or 'payments'
    scenarios?: readonly StarterScenario[];
  }>(),
  {
    scenarios: () => [],
  }
);

const emit = defineEmits<{
  (e: 'selectScenario', scenario: StarterScenario): void;
}>();

const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

const formatMetric = (metric: StarterScenarioMetric): string => {
  switch (metric.kind) {
    case 'money':
      return globalOptions.Money(metric.value);
    case 'moneyPerMonth':
      return `${globalOptions.Money(metric.value)}/mo`;
    case 'percent':
      return globalOptions.Percent(metric.value);
    case 'years':
      return `${metric.value} yrs`;
    case 'count':
      return metric.unitLabel ? `${metric.value} ${metric.unitLabel}` : `${metric.value}`;
    default:
      return `${metric.value}`;
  }
};
</script>

<template>
  <div class="w-full text-pretty">
    <div class="card bg-base-200/50 border border-base-content/10 shadow-sm p-4 sm:p-5 rounded-2xl">
      <h2 class="text-lg sm:text-xl font-bold tracking-tight mb-2 text-base-content">
        Welcome to {{ appName }}!
      </h2>
      <p class="text-sm leading-relaxed mb-2 text-base-content/85">
        {{ appName }} is a financial calculator for {{ appDescription }}.
        Specifically, it lives to answer the question:
        <em>What if I could put an extra {{ globalOptions.Money(50) }}/month towards my {{ budgetAction === 'contributions' ? 'retirement' : 'debt' }}? Or {{ globalOptions.Money(100) }}...?</em>
        {{ appName }} empowers you to plan your finances with data-rich analysis.
      </p>
      <p class="text-sm leading-relaxed text-base-content/85">
        To get started, add some {{ itemType }}.
        From there, add a few budgets, which represent additional {{ budgetAction }}
        per month over your minimum {{ budgetAction === 'contributions' ? 'contribution' : 'payment' }}.
      </p>

      <div
        v-if="scenarios.length > 0"
        class="mt-3.5 pt-3 border-t border-base-content/10"
      >
        <div class="flex items-baseline justify-between gap-2 mb-2">
          <h3 class="text-sm font-bold tracking-tight text-base-content">
            Or try a starter scenario
          </h3>
          <span class="text-[11px] text-base-content/60">
            One-click demo data
          </span>
        </div>
        <div class="grid grid-cols-1 gap-2">
          <button
            v-for="scenario in scenarios"
            :id="`${elementIds.BTN_STARTER_SCENARIO_PREFIX}-${scenario.id}`"
            :key="scenario.id"
            type="button"
            class="group w-full text-left rounded-xl bg-base-100 border border-base-content/10 hover:border-primary/50 hover:shadow-sm px-3 py-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
            @click="emit('selectScenario', scenario)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <span class="font-bold text-sm text-base-content group-hover:text-primary transition-colors">
                  {{ scenario.title }}
                </span>
                <span class="badge badge-xs badge-outline uppercase tracking-wider font-semibold text-[10px]">
                  {{ scenario.badge }}
                </span>
              </div>
              <span class="text-xs font-semibold text-primary shrink-0">
                Load &rarr;
              </span>
            </div>
            <p class="text-xs text-base-content/70 mt-0.5 leading-snug">
              {{ scenario.description }}
            </p>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5 pt-1.5 border-t border-base-content/5 text-[11px] font-mono text-base-content/75">
              <span
                v-for="metric in scenario.metrics"
                :key="metric.label"
              >
                <span class="text-base-content/50 font-sans">{{ metric.label }}:</span>
                {{ formatMetric(metric) }}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
