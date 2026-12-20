import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import appreciateConstants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import debtonateConstants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import {
  APPRECIATE_STARTER_SCENARIOS,
  DEBTONATE_STARTER_SCENARIOS,
} from '@/apps/shared/constants/starterScenarios';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('Starter Scenarios', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('hydrates every Debtonate starter scenario with valid schedules while preserving user currency', () => {
    const globalOptions = useGlobalOptionsStore();

    for (const scenario of DEBTONATE_STARTER_SCENARIOS) {
      const store = useDebtonateCoreStore();
      store.clearState();
      globalOptions.setCurrency('EUR');
      store.importState(scenario.state);

      expect(globalOptions.currency).toBe('EUR');
      expect(store.loans.length).toBeGreaterThan(0);
      expect(store.budgets.length).toBeGreaterThan(0);

      const baselineSchedule = store.getPaymentSchedule(
        debtonateConstants.TOTALS,
        debtonateConstants.DEFAULT
      );
      expect(baselineSchedule.amortizationSchedule.length).toBeGreaterThan(0);

      const fastestSchedule = store.getPaymentSchedule(
        debtonateConstants.TOTALS,
        store.budgets[0].id
      );
      expect(fastestSchedule.amortizationSchedule.length).toBeGreaterThan(0);
      expect(fastestSchedule.amortizationSchedule.length).toBeLessThanOrEqual(
        baselineSchedule.amortizationSchedule.length
      );

      if (scenario.id === 'debtonate-refinance') {
        expect(store.viewPhase).toBe(debtonateConstants.PHASE_REPATRIATE);
        const parentLoanId = store.loans[0].id;
        expect(store.loans[0].name).toBe('30-Year Mortgage');
        expect(store.selectedLoanId).toBe(parentLoanId);
        expect(store.refinancingScenarios[parentLoanId]?.length).toBe(2);

        const refiBalanceGraph = store.graphs[debtonateConstants.GRAPH_BALANCES_OVER_TIME];
        expect(Object.keys(refiBalanceGraph.graphs?.[parentLoanId]?.lines || {})).toHaveLength(3);
      }
    }

    const mortgageScenario = DEBTONATE_STARTER_SCENARIOS.find((s) => s.id === 'debtonate-mortgage')!;
    const refiScenario = DEBTONATE_STARTER_SCENARIOS.find((s) => s.id === 'debtonate-refinance')!;
    const multiDebtScenario = DEBTONATE_STARTER_SCENARIOS.find((s) => s.id === 'debtonate-multi-debt')!;
    expect(refiScenario.state['debtonate.loans'][0]).toEqual(mortgageScenario.state['debtonate.loans'][0]);

    // Switching from refinance scenario to another scenario resets stale selectedLoanId to TOTALS
    const store = useDebtonateCoreStore();
    store.clearState();
    store.importState(refiScenario.state);
    expect(store.selectedLoanId).toBe('starter-mortgage');
    store.importState(multiDebtScenario.state);
    expect(store.selectedLoanId).toBe(debtonateConstants.TOTALS);
  });

  it('hydrates every Appreciate starter scenario with valid career and retirement schedules while preserving user currency', () => {
    const globalOptions = useGlobalOptionsStore();

    for (const scenario of APPRECIATE_STARTER_SCENARIOS) {
      const store = useAppreciateCoreStore();
      store.clearState();
      globalOptions.setCurrency('GBP');
      store.importState(scenario.state);

      expect(globalOptions.currency).toBe('GBP');
      expect(store.instruments.length).toBeGreaterThan(0);
      expect(store.budgets.length).toBeGreaterThan(0);

      const careerSchedule = store.getContributionSchedule(
        appreciateConstants.TOTALS,
        appreciateConstants.DEFAULT
      );
      expect(careerSchedule.amortizationSchedule.length).toBeGreaterThan(0);

      if (scenario.id === 'appreciate-retirement-drawdown') {
        expect(store.viewPhase).toBe(appreciateConstants.PHASE_RETIREMENT);
        expect(store.withdrawalBudgets.length).toBe(3);
        const drawdownSchedule = store.getWithdrawalSchedule(
          appreciateConstants.TOTALS,
          appreciateConstants.DEFAULT
        );
        expect(drawdownSchedule.amortizationSchedule.length).toBeGreaterThan(0);
      }
    }
  });
});
