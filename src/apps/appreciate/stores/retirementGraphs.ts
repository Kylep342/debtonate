import { scaleLinear } from 'd3-scale';
import { withdrawals, withdrawalTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { toFloatWithdrawalSchedule } from '@/apps/appreciate/stores/converters';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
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
  const getWithdrawalBudgetHoverLineName = (id: string, period?: number): string => {
    const base = schedules.getWithdrawalBudgetAbsoluteRate(id);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const budget = schedules.getWithdrawalBudget(id);
    if (!budget || budget.absolute === 0) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    if (state.inflateWithdrawals.value) {
      const nom = globalOptions.inflate(budget.absolute, period);
      return `${base} (${globalOptions.Money(nom)})`;
    }
    const deflated = globalOptions.deflate(budget.absolute, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(budget.absolute)})`;
  };

  const withdrawalBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMaxY = 0;

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;
        const careerSchedule = schedules.getContributionSchedule(inst.id, baseCareerId);
        const initialBalance = careerSchedule.amortizationSchedule.length > 0
          ? careerSchedule.amortizationSchedule.slice(-1)[0].currentBalance
          : (schedules.getInstrument(inst.id)?.currentBalance || 0);

        const initPt: Point = { x: schedules.careerOffsetPeriods.value, y: Number(initialBalance) };
        if (trackNominal) {
          const nomCareer = schedules.getNominalContributionSchedule(inst.id, baseCareerId);
          const nomInit = nomCareer.amortizationSchedule.length > 0
            ? nomCareer.amortizationSchedule[nomCareer.amortizationSchedule.length - 1].currentBalance
            : (schedules.getInstrument(inst.id)?.currentBalance || 0);
          initPt.nominalY = Number(nomInit);
        }
        line.push(initPt);

        const nomRows = trackNominal
          ? schedules.getNominalWithdrawalSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        schedules.getWithdrawalSchedule(inst.id, budget.id).amortizationSchedule.forEach(
          (record: withdrawalTypes.WithdrawalRecord, idx: number) => {
            const pt: Point = { x: record.period, y: Number(record.currentBalance) };
            if (trackNominal && nomRows?.[idx]) {
              pt.nominalY = Number(nomRows[idx].currentBalance);
            }
            line.push(pt);
          }
        );
        lines[budget.id] = line;

        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'WithdrawalBalances',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  const withdrawalPurchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMaxY = 0;

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;
        const realCareerSchedule = schedules.realContributionScenarios.value[baseCareerId]?.[inst.id];
        const initialRealBalance = realCareerSchedule && realCareerSchedule.amortizationSchedule.length > 0
          ? Number(realCareerSchedule.amortizationSchedule[realCareerSchedule.amortizationSchedule.length - 1].currentBalance)
          : globalOptions.deflate(schedules.getInstrument(inst.id)?.currentBalance || 0, schedules.careerOffsetPeriods.value);

        line.push({
          x: schedules.careerOffsetPeriods.value,
          y: initialRealBalance,
        });

        const realWithdrawalSchedule = schedules.realWithdrawalScenarios.value[budget.id]?.[inst.id];
        realWithdrawalSchedule?.amortizationSchedule?.forEach(
          (record: withdrawalTypes.WithdrawalRecord) => {
            line.push({
              x: record.period,
              y: Number(record.currentBalance),
            });
          }
        );
        lines[budget.id] = line;

        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'WithdrawalPurchasingPower',
      type: 'line',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Purchasing Power Drawdown over Time by Withdrawal Budget - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getWithdrawalBudgetAbsoluteRate,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Purchasing Power',
      subheader: () =>
        'Evaluate the real inflation-adjusted purchasing power of your remaining retirement reserves',
      x: globalOptions.Period,
      xFormat: (x: number) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Purchasing Power',
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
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
      let overallMaxX = 0;
      let overallMaxY = 0;

      const careerSchedule = schedules.getContributionSchedule(inst.id, baseCareerId);
      const initialBalance = careerSchedule.amortizationSchedule.length > 0
        ? careerSchedule.amortizationSchedule.slice(-1)[0].currentBalance
        : (schedules.getInstrument(inst.id)?.currentBalance || 0);
      const nomCareerSchedule = trackNominal
        ? schedules.getNominalContributionSchedule(inst.id, baseCareerId)
        : undefined;
      const nomInitialBalance = nomCareerSchedule && nomCareerSchedule.amortizationSchedule.length > 0
        ? nomCareerSchedule.amortizationSchedule[nomCareerSchedule.amortizationSchedule.length - 1].currentBalance
        : (schedules.getInstrument(inst.id)?.currentBalance || 0);

      const scenarios: Array<{
        id: string;
        schedule: withdrawalTypes.WithdrawalSchedule;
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
        const initPt: Point = { x: schedules.careerOffsetPeriods.value, y: Number(initialBalance) };
        if (trackNominal) {
          initPt.nominalY = Number(nomInitialBalance);
        }
        const line: Point[] = [initPt];
        const nomRows = trackNominal ? nominalSchedule?.amortizationSchedule : undefined;
        schedule?.amortizationSchedule?.forEach((record: withdrawalTypes.WithdrawalRecord, idx: number) => {
          const pt: Point = {
            x: record.period,
            y: Number(record.currentBalance),
          };
          if (trackNominal && nomRows?.[idx]) {
            pt.nominalY = Number(nomRows[idx].currentBalance);
          }
          line.push(pt);
        });
        lines[id] = line;

        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'LongevityEnvelope',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  const withdrawalYieldVsDrawdownGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

      schedules.monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const yieldLine: Point[] = [];
        const drawdownLine: Point[] = [];
        const sched = schedules.getWithdrawalSchedule(inst.id, budget.id);
        const nomRows = trackNominal
          ? schedules.getNominalWithdrawalSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;

        sched.amortizationSchedule.forEach((record: withdrawalTypes.WithdrawalRecord, idx: number) => {
          const y = Number(record.growth);
          const w = Number(record.withdrawal);
          const yPt: Point = { x: record.period, y };
          const wPt: Point = { x: record.period, y: w };
          if (trackNominal && nomRows?.[idx]) {
            yPt.nominalY = Number(nomRows[idx].growth);
            wPt.nominalY = Number(nomRows[idx].withdrawal);
          }
          yieldLine.push(yPt);
          drawdownLine.push(wPt);
        });

        lines[`${budget.id}_yield`] = yieldLine;
        lines[`${budget.id}_drawdown`] = drawdownLine;

        const lineMaxX = yieldLine.length > 0 ? yieldLine[yieldLine.length - 1].x : 0;
        const lineMinY = Math.min(
          yieldLine.reduce((min, p) => Math.min(min, p.y), 0),
          drawdownLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          yieldLine.reduce((max, p) => Math.max(max, p.y), 0),
          drawdownLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: schedules.careerOffsetPeriods.value,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'YieldVsDrawdown',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Periodic Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  return {
    withdrawalBalancesGraphs,
    withdrawalPurchasingPowerGraphs,
    withdrawalLongevityEnvelopeGraphs,
    withdrawalYieldVsDrawdownGraphs,
  };
};
