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
  const getScenarioPaymentRate = (id: string, anchorId?: string): number => {
    const parentId = anchorId || state.selectedLoanId.value || constants.TOTALS;
    const parentLoan = schedules.getLoan(parentId);
    if (!parentLoan) return 0;
    if (id === parentId) {
      return parentLoan.minPayment;
    }
    return schedules.refinancingSchedules.value[parentId]?.[id]?.paymentAmount || 0;
  };

  const getScenarioLineName = (id: string, anchorId?: string): string => {
    const payment = getScenarioPaymentRate(id, anchorId);
    if (payment > 0) {
      const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
      return `${globalOptions.Money(payment)}/${suffix}`;
    }
    return id;
  };

  const getScenarioHoverLineName = (id: string, period?: number, anchorId?: string): string =>
    formatHoverRateLineName(
      globalOptions,
      getScenarioLineName(id, anchorId),
      getScenarioPaymentRate(id, anchorId),
      period,
      isInflationHoverActive.value,
    );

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
    parentLoanId: string,
    scenarioId: string
  ): paymentTypes.PaymentSchedule => (
    scenarioId === parentLoanId
      ? schedules.getPaymentSchedule(parentLoanId, constants.DEFAULT)
      : schedules.refinancingSchedules.value[parentLoanId][scenarioId].paymentSchedule[scenarioId]
  );

  const refinancingBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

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
        const schedule = getScenarioSchedule(parentLoanId, scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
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

    schedules.loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(state.refinancingScenarios.value[parentLoanId] || []),
      ];

      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = getScenarioSchedule(parentLoanId, scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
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

    schedules.loansWithTotals.value.forEach((parentLoan) => {
      const parentLoanId = parentLoan.id;
      const scenarios = [
        parentLoan,
        ...(state.refinancingScenarios.value[parentLoanId] || []),
      ];

      const lines: ChartSeries<Point> = {};

      scenarios.forEach((scenario) => {
        const schedule = getScenarioSchedule(parentLoanId, scenario.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(scenario.id, constants.DEFAULT).amortizationSchedule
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
