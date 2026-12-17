import { withdrawals, withdrawalTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { toFloatWithdrawalSchedule } from '@/apps/appreciate/stores/converters';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
import {
  computeLineSeriesBounds,
  createLineGraphConfig,
  formatHoverRateLineName,
  mapSchedulePoints,
} from '@/apps/shared/functions/graphBuilders';
import { GraphXScaleFactory } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { MonthlyBudget } from '@/apps/shared/types/core';
import {
  ChartSeries,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export const useAppreciateRetirementGraphs = (
  state: AppreciateCoreState,
  schedules: AppreciateSchedulesSlice,
  graphXScale: ComputedRef<GraphXScaleFactory>,
  isInflationHoverActive: ComputedRef<boolean>,
  globalOptions: GlobalOptionsStore
) => {
  const getWithdrawalBudgetHoverLineName = (id: string, period?: number): string =>
    formatHoverRateLineName(
      globalOptions,
      schedules.getWithdrawalBudgetAbsoluteRate(id),
      schedules.getWithdrawalBudget(id)?.absolute,
      period,
      isInflationHoverActive.value,
      state.inflateWithdrawals.value,
    );

  const getCareerEndingBalance = (instId: string, baseCareerId: string, nominal: boolean = false): number => {
    const careerSchedule = nominal
      ? schedules.getNominalContributionSchedule(instId, baseCareerId)
      : schedules.getContributionSchedule(instId, baseCareerId);
    const rows = careerSchedule.amortizationSchedule;
    return rows.length > 0
      ? Number(rows[rows.length - 1].currentBalance)
      : Number(schedules.getInstrument(instId)?.currentBalance || 0);
  };

  const buildInitialRetirementPoint = (
    instId: string,
    baseCareerId: string,
    trackNominal: boolean,
  ): Point => {
    const pt: Point = {
      x: schedules.careerOffsetPeriods.value,
      y: getCareerEndingBalance(instId, baseCareerId, false),
    };
    if (trackNominal) {
      pt.nominalY = getCareerEndingBalance(instId, baseCareerId, true);
    }
    return pt;
  };

  const withdrawalBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      const initPt = buildInitialRetirementPoint(inst.id, baseCareerId, trackNominal);

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const nomRows = trackNominal
          ? schedules.getNominalWithdrawalSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        lines[budget.id] = [
          { ...initPt },
          ...mapSchedulePoints(
            schedules.getWithdrawalSchedule(inst.id, budget.id).amortizationSchedule,
            (record: withdrawalTypes.WithdrawalRecord) => Number(record.currentBalance),
            nomRows,
            trackNominal,
          ),
        ];
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: bounds.maxX,
          maxY: bounds.maxY * 1.1,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'WithdrawalBalances',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Drawdown over Time by Withdrawal Budget${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getWithdrawalBudgetAbsoluteRate,
      tooltipLineName: getWithdrawalBudgetHoverLineName,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Monitor retirement depletion horizons in today\'s real purchasing power (CYM)'
          : 'Monitor retirement depletion horizons and capital longevity across spending strategies',
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
    });
  });

  const withdrawalPurchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      const realCareerSchedule = schedules.realContributionScenarios.value[baseCareerId]?.[inst.id];
      const initialRealBalance = realCareerSchedule && realCareerSchedule.amortizationSchedule.length > 0
        ? Number(realCareerSchedule.amortizationSchedule[realCareerSchedule.amortizationSchedule.length - 1].currentBalance)
        : globalOptions.deflate(schedules.getInstrument(inst.id)?.currentBalance || 0, schedules.careerOffsetPeriods.value);

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const realWithdrawalSchedule = schedules.realWithdrawalScenarios.value[budget.id]?.[inst.id];
        lines[budget.id] = [
          { x: schedules.careerOffsetPeriods.value, y: initialRealBalance },
          ...mapSchedulePoints(
            realWithdrawalSchedule?.amortizationSchedule ?? [],
            (record: withdrawalTypes.WithdrawalRecord) => Number(record.currentBalance),
          ),
        ];
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: bounds.maxX,
          maxY: bounds.maxY * 1.1,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'WithdrawalPurchasingPower',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Purchasing Power Drawdown over Time by Withdrawal Budget - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getWithdrawalBudgetAbsoluteRate,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Purchasing Power',
      subheader: () =>
        'Evaluate the real inflation-adjusted purchasing power of your remaining retirement reserves',
      yLabel: () => 'Purchasing Power',
    });
  });

  const withdrawalLongevityEnvelopeGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;
    const baseBudget = schedules.monthlyWithdrawalBudgets.value[0] || { relative: 0, id: constants.DEFAULT };

    const simulateDrawdown = (
      rateDelta: number
    ): {
      lensed: Record<string, withdrawalTypes.WithdrawalSchedule>;
      nominal: Record<string, withdrawalTypes.WithdrawalSchedule>;
    } => {
      const retirementInstruments = schedules.buildRetirementBigIntInstruments(baseCareerId, rateDelta);
      const rawBiSchedule = withdrawals.drawdownInstruments(
        retirementInstruments,
        schedules.buildWithdrawalInput(baseBudget.relative),
        state.yearsToSpend.value * constants.PERIODS_PER_YEAR,
        schedules.retirementTaxRateEffective.value,
        true,
        schedules.careerOffsetPeriods.value
      );
      return {
        lensed: toFloatWithdrawalSchedule(schedules.lensWithdrawalSchedule(rawBiSchedule)),
        nominal: toFloatWithdrawalSchedule(rawBiSchedule),
      };
    };

    const bullSchedules = simulateDrawdown(0.02);
    const bearSchedules = simulateDrawdown(-0.02);

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      const initPt = buildInitialRetirementPoint(inst.id, baseCareerId, trackNominal);

      const scenarios: Array<{
        id: string;
        schedule?: withdrawalTypes.WithdrawalSchedule;
        nominalSchedule?: withdrawalTypes.WithdrawalSchedule;
      }> = [
        { id: 'bull', schedule: bullSchedules.lensed[inst.id], nominalSchedule: bullSchedules.nominal[inst.id] },
        {
          id: 'base',
          schedule: schedules.getWithdrawalSchedule(inst.id, baseBudget.id),
          nominalSchedule: trackNominal ? schedules.getNominalWithdrawalSchedule(inst.id, baseBudget.id) : undefined,
        },
        { id: 'bear', schedule: bearSchedules.lensed[inst.id], nominalSchedule: bearSchedules.nominal[inst.id] },
      ];

      scenarios.forEach(({ id, schedule, nominalSchedule }) => {
        const nomRows = trackNominal ? nominalSchedule?.amortizationSchedule : undefined;
        lines[id] = [
          { ...initPt },
          ...mapSchedulePoints(
            schedule?.amortizationSchedule ?? [],
            (record: withdrawalTypes.WithdrawalRecord) => Number(record.currentBalance),
            nomRows,
            trackNominal,
          ),
        ];
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: bounds.maxX,
          maxY: bounds.maxY * 1.1,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'LongevityEnvelope',
      color: (id: string) => {
        if (id === 'bull') return '#10b981';
        if (id === 'base') return '#3b82f6';
        if (id === 'bear') return '#ef4444';
        return '#888888';
      },
      strokeDasharray: (id: string) => {
        if (id === 'bull') return '5,3';
        if (id === 'bear') return '3,3';
        return undefined;
      },
      strokeWidth: (id: string) => (id === 'base' ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Longevity Envelope (Market Sensitivity)${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        if (id === 'bull') return 'Bull Market (+2% Return)';
        if (id === 'base') return 'Base Market (Expected Return)';
        if (id === 'bear') return 'Bear Market (-2% Return)';
        return id;
      },
      seriesLabel: () => 'Market Scenario',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Stress-test real portfolio survival (CYM) across Bull (+2%), Base (Expected), and Bear (-2%) market returns'
          : 'Stress-test portfolio survival across Bull (+2%), Base (Expected), and Bear (-2%) market returns',
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
    });
  });

  const withdrawalYieldVsDrawdownGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const rows = schedules.getWithdrawalSchedule(inst.id, budget.id).amortizationSchedule;
        const nomRows = trackNominal
          ? schedules.getNominalWithdrawalSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        lines[`${budget.id}_yield`] = mapSchedulePoints(
          rows,
          (record: withdrawalTypes.WithdrawalRecord) => Number(record.growth),
          nomRows,
          trackNominal,
        );
        lines[`${budget.id}_drawdown`] = mapSchedulePoints(
          rows,
          (record: withdrawalTypes.WithdrawalRecord) => Number(record.withdrawal),
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: bounds.minY,
          maxX: bounds.maxX,
          maxY: bounds.maxY * 1.1,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'YieldVsDrawdown',
      color: (id: string) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        if (id.endsWith('_yield')) return '#10b981';
        if (id.endsWith('_drawdown')) return '#f43f5e';
        return schedules.getBudgetColor(baseId);
      },
      strokeDasharray: (id: string) => (id.endsWith('_drawdown') ? '4,4' : undefined),
      strokeWidth: () => 2,
      graphs,
      header: (instrumentId: string) =>
        `Periodic Yield vs Drawdown${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        const name = schedules.getWithdrawalBudgetAbsoluteRate(baseId);
        return id.endsWith('_yield') ? `${name} (Yield)` : `${name} (Withdrawal)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        const role = id.endsWith('_yield') ? 'Yield' : 'Withdrawal';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${schedules.getWithdrawalBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getWithdrawalBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Cash Flow Stream',
      valueLabel: () => 'Cash Flow',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Determine real retirement sustainability in today\'s dollars (CYM) comparing real yield against cash withdrawn'
          : 'Determine retirement sustainability by comparing monthly investment yield against cash withdrawn',
      yLabel: () => `Periodic Amount${globalOptions.cymSuffix}`,
    });
  });

  return {
    withdrawalBalancesGraphs,
    withdrawalPurchasingPowerGraphs,
    withdrawalLongevityEnvelopeGraphs,
    withdrawalYieldVsDrawdownGraphs,
  };
};
