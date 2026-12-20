import { paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { DebtonateSchedulesSlice } from '@/apps/debtonate/stores/schedules';
import { DebtonateCoreState } from '@/apps/debtonate/stores/types';
import {
  computeLineSeriesBounds,
  createLineGraphConfig,
  formatHoverRateLineName,
  mapSchedulePoints,
} from '@/apps/shared/functions/graphBuilders';
import { GraphXScaleFactory } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import {
  ChartSeries,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export const useDebtonateRefinancingGraphs = (
  state: DebtonateCoreState,
  schedules: DebtonateSchedulesSlice,
  graphXScale: ComputedRef<GraphXScaleFactory>,
  isInflationHoverActive: ComputedRef<boolean>,
  globalOptions: GlobalOptionsStore
) => {
  const activeBudgetId = computed<string>(() => {
    const candidate = state.selectedBudgetId.value || constants.DEFAULT;
    return schedules.monthlyBudgets.value.some((b) => b.id === candidate)
      ? candidate
      : constants.DEFAULT;
  });

  const getScenarioPaymentRate = (id: string, anchorId?: string): number => {
    const parentId = anchorId || state.selectedLoanId.value || constants.TOTALS;
    const parentLoan = schedules.getLoan(parentId);
    if (!parentLoan) return 0;
    const budget = schedules.getBudget(activeBudgetId.value);
    const extraPayment = budget?.relative || 0;
    if (id === parentId) {
      return parentId === constants.TOTALS && budget
        ? budget.absolute
        : parentLoan.minPayment + extraPayment;
    }
    const scenario = state.refinancingScenarios.value[parentId]?.find((s) => s.id === id);
    if (scenario) {
      return schedules.refinancingScenarioPayment(parentLoan, scenario) + extraPayment;
    }
    return 0;
  };

  const getScenarioDisplayName = (id: string, anchorId?: string): string => {
    const parentId = anchorId || state.selectedLoanId.value || constants.TOTALS;
    return id === parentId ? constants.NAME_CURRENT_TERMS : schedules.getLoanName(id);
  };

  const getScenarioLineName = (id: string, anchorId?: string): string => {
    const payment = getScenarioPaymentRate(id, anchorId);
    if (payment > 0) {
      const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
      return `${getScenarioDisplayName(id, anchorId)} | ${globalOptions.Money(payment)}/${suffix}`;
    }
    return id;
  };

  const getScenarioHoverLineName = (id: string, period?: number, anchorId?: string): string => {
    const payment = getScenarioPaymentRate(id, anchorId);
    if (payment <= 0) return id;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    const baseRate = `${globalOptions.Money(payment)}/${suffix}`;
    const formattedRate = formatHoverRateLineName(
      globalOptions,
      baseRate,
      payment,
      period,
      isInflationHoverActive.value,
    );
    return `${getScenarioDisplayName(id, anchorId)} | ${formattedRate}`;
  };

  const getScenarioColor = (id: string): string => {
    if (schedules.getLoan(id)) return globalOptions.colorPalette[0];
    for (const scenarios of Object.values(state.refinancingScenarios.value)) {
      const index = scenarios.findIndex((s) => s.id === id);
      if (index !== -1) {
        return globalOptions.colorPalette[
          (index + 1) % globalOptions.colorPalette.length
        ];
      }
    }
    return globalOptions.colorPalette[0];
  };

  const getScenarioSchedule = (
    scenarioId: string
  ): paymentTypes.PaymentSchedule =>
    schedules.getPaymentSchedule(scenarioId, activeBudgetId.value);

  const refinancingBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    const budgetId = activeBudgetId.value;

    schedules.loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(state.refinancingScenarios.value[parentLoanId] || []),
      ];

      let maxX = 0;
      let maxY = 0;
      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = getScenarioSchedule(scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, budgetId).amortizationSchedule
          : undefined;

        maxX = Math.max(maxX, schedule.amortizationSchedule.length);
        maxY = Math.max(maxY, scenario.currentBalance);
        lines[scenario.id] = mapSchedulePoints(
          schedule.amortizationSchedule,
          (record: paymentTypes.PaymentRecord) => Number(record.principalRemaining),
          nomRows,
          trackNominal,
        );
      });

      graphs[parentLoanId] = {
        config: { maxX, minY: 0, maxY },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'RefinancingBalances',
      color: getScenarioColor,
      graphs,
      header: (loanId: string) => `Balance Comparison${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: (id: string) => getScenarioLineName(id),
      tooltipLineName: getScenarioHoverLineName,
      seriesLabel: () => 'Scenario',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Compare real debt elimination trajectories in today\'s dollars (CYM) between current terms and refinancing offers'
          : 'Compare payoff trajectory and debt elimination speed between current terms and refinancing offers',
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
    });
  });

  const refinancingInterestPaidGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    const budgetId = activeBudgetId.value;

    schedules.loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(state.refinancingScenarios.value[parentLoanId] || []),
      ];

      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = getScenarioSchedule(scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, budgetId).amortizationSchedule
          : undefined;

        let cumulativeInterest = 0;
        let nomCumulativeInterest = 0;
        lines[scenario.id] = schedule.amortizationSchedule.map(
          (record: paymentTypes.PaymentRecord, idx: number) => {
            cumulativeInterest += Number(record.interest);
            const pt: Point = { x: record.period, y: cumulativeInterest };
            if (trackNominal && nomRows?.[idx]) {
              nomCumulativeInterest += Number(nomRows[idx].interest);
              pt.nominalY = nomCumulativeInterest;
            }
            return pt;
          }
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[parentLoanId] = {
        config: { maxX: bounds.maxX, minY: 0, maxY: bounds.maxY },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'RefinancingInterestPaid',
      color: getScenarioColor,
      graphs,
      header: (loanId: string) =>
        `Interest Paid Comparison${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: (id: string) => getScenarioLineName(id),
      tooltipLineName: getScenarioHoverLineName,
      seriesLabel: () => 'Scenario',
      valueLabel: () => 'Interest Paid',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Compare real inflation-adjusted lifetime interest expense (CYM) between your current loan and refinancing proposals'
          : 'Compare total lifetime interest expense between your current loan and new refinancing proposals',
      yLabel: () => `Interest Paid${globalOptions.cymSuffix}`,
    });
  });

  const refinancingPaymentValueGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    const budgetId = activeBudgetId.value;

    schedules.loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(state.refinancingScenarios.value[parentLoanId] || []),
      ];

      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = getScenarioSchedule(scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, budgetId).amortizationSchedule
          : undefined;

        lines[scenario.id] = mapSchedulePoints(
          schedule.amortizationSchedule,
          (record: paymentTypes.PaymentRecord) => Number(record.principal) + Number(record.interest),
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[parentLoanId] = {
        config: { minX: 1, maxX: bounds.maxX, minY: 0, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'RefinancingPaymentValue',
      color: getScenarioColor,
      graphs,
      header: (loanId: string) =>
        `Real Payment Value Comparison${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: (id: string) => getScenarioLineName(id),
      tooltipLineName: getScenarioHoverLineName,
      seriesLabel: () => 'Scenario',
      valueLabel: () => 'Payment Worth',
      subheader: () =>
        `Compare how ${globalOptions.Percent(globalOptions.inflationFactor)}/yr inflation reduces the real monthly payment burden of your current loan vs refinancing offers`,
      yLabel: () => `Payment Worth${globalOptions.cymSuffix}`,
    });
  });

  return {
    refinancingBalancesGraphs,
    refinancingInterestPaidGraphs,
    refinancingPaymentValueGraphs,
  };
};
