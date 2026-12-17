import { contributionTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
import {
  buildConstantReferenceLine,
  computeLineSeriesBounds,
  createDonutGraphConfig,
  createLineGraphConfig,
  formatHoverRateLineName,
  mapSchedulePoints,
} from '@/apps/shared/functions/graphBuilders';
import { getGraphXScale, GraphXScaleFactory } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { MonthlyBudget } from '@/apps/shared/types/core';
import {
  Arc,
  ChartSeries,
  DonutGraphContent,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export const useAppreciateCareerGraphs = (
  state: AppreciateCoreState,
  schedules: AppreciateSchedulesSlice,
  buildInstrumentSubtitle: (inst: UIInstrument) => string,
  globalOptions: GlobalOptionsStore
) => {
  const graphXScale: ComputedRef<GraphXScaleFactory> = computed(() =>
    getGraphXScale(globalOptions.periodsAsDates)
  );

  const isInflationHoverActive: ComputedRef<boolean> = computed(
    () => globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n
  );

  const getCareerBudgetHoverLineName = (id: string, period?: number): string =>
    formatHoverRateLineName(
      globalOptions,
      schedules.getBudgetAbsoluteRate(id),
      schedules.getBudget(id)?.absolute,
      period,
      isInflationHoverActive.value,
      state.inflateContributions.value,
    );

  const balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        lines[budget.id] = mapSchedulePoints(
          schedules.getContributionSchedule(inst.id, budget.id).amortizationSchedule,
          (record: contributionTypes.ContributionRecord) => Number(record.currentBalance),
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: { minX: 1, minY: 0, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'Balances',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Balances over Time by Budget${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      tooltipLineName: getCareerBudgetHoverLineName,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Project real inflation-adjusted portfolio wealth accumulation in today\'s dollars (CYM)'
          : 'Project nominal portfolio wealth accumulation across contribution plans over time',
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
    });
  });

  const budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() =>
    createDonutGraphConfig(globalOptions, graphXScale.value, {
      id: 'BudgetCardSummary',
      color: schedules.getBudgetColor,
      header: (instrumentId: string) => `Yield Breakdown - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      subheader: (instrumentId: string) => buildInstrumentSubtitle(schedules.getInstrument(instrumentId)!),
    })
  );

  const instrumentCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() =>
    createDonutGraphConfig(globalOptions, graphXScale.value, {
      id: 'InstrumentCardSummary',
      color: () => '#FFFFFF',
      header: (budgetId: string) => {
        const budgetRate = state.viewPhase.value === constants.PHASE_CAREER
          ? schedules.getBudgetAbsoluteRate(budgetId)
          : schedules.getWithdrawalBudgetAbsoluteRate(budgetId);
        return `Yield Breakdown - ${budgetRate}`;
      },
      lineName: (budgetId: string) => (
        state.viewPhase.value === constants.PHASE_CAREER
          ? schedules.getBudgetAbsoluteRate(budgetId)
          : schedules.getWithdrawalBudgetAbsoluteRate(budgetId)
      ),
      subheader: (instrumentId: string) => buildInstrumentSubtitle(schedules.getInstrument(instrumentId)!),
    })
  );

  const cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>> = computed(() => {
    const config: Record<string, Record<string, Arc[]>> = {};
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      config[inst.id] = {};
      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const totalsContributionSummary = schedules.getContributionSchedule(inst.id, budget.id);
        config[inst.id][budget.id] = [
          {
            label: 'Lifetime Growth',
            value: Number(totalsContributionSummary.lifetimeGrowth),
            color: globalOptions.colorPalette[0],
          },
          {
            label: 'Lifetime Contribution',
            value: Number(totalsContributionSummary.lifetimeContribution),
            color: globalOptions.colorPalette[2],
          },
        ];
      });
    });
    return config;
  });

  const purchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const realSchedule = schedules.realContributionScenarios.value[budget.id]?.[inst.id];
        lines[budget.id] = mapSchedulePoints(
          realSchedule?.amortizationSchedule ?? [],
          (record: contributionTypes.ContributionRecord) => Number(record.currentBalance),
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: { minX: 1, minY: 0, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'PurchasingPower',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Purchasing Power over Time by Budget - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Purchasing Power',
      subheader: () =>
        'Forecast true future purchasing power by adjusting projected portfolio growth for inflation',
      yLabel: () => 'Purchasing Power',
    });
  });

  const contributionsVsGrowthGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = schedules.getContributionSchedule(inst.id, budget.id);
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        const growthLine: Point[] = [];
        const contribLine: Point[] = [];

        let cumGrowth = 0;
        let cumContrib = Number(inst.currentBalance || 0);
        let nomCumGrowth = 0;
        let nomCumContrib = Number(inst.currentBalance || 0);

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          cumGrowth += Number(record.growth);
          cumContrib += Number(record.contribution);

          const gPt: Point = { x: record.period, y: cumGrowth };
          const cPt: Point = { x: record.period, y: cumContrib };
          if (trackNominal && nomRows?.[idx]) {
            nomCumGrowth += Number(nomRows[idx].growth);
            nomCumContrib += Number(nomRows[idx].contribution);
            gPt.nominalY = nomCumGrowth;
            cPt.nominalY = nomCumContrib;
          }
          growthLine.push(gPt);
          contribLine.push(cPt);
        });

        lines[`${budget.id}_growth`] = growthLine;
        lines[`${budget.id}_contrib`] = contribLine;
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: { minX: 1, minY: bounds.minY, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'ContributionsVsGrowth',
      color: (id: string) => schedules.getBudgetColor(id.replace(/_growth|_contrib/, '')),
      strokeDasharray: (id: string) => (id.endsWith('_contrib') ? '4,4' : undefined),
      strokeWidth: (id: string) => (id.endsWith('_growth') ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Cumulative Contributions vs Compound Growth${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const name = schedules.getBudgetAbsoluteRate(baseId);
        return id.endsWith('_growth') ? `${name} (Growth)` : `${name} (Principal)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const role = id.endsWith('_growth') ? 'Growth' : 'Principal';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${schedules.getBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getCareerBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Budget / Component',
      valueLabel: () => 'Cumulative Amount',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Measure real wealth engine efficiency in today\'s dollars (CYM), accounting for inflation drag'
          : 'Measure wealth engine efficiency by tracking physical deposits against exponential compound returns',
      yLabel: () => `Cumulative Amount${globalOptions.cymSuffix}`,
    });
  });

  const escapeVelocityGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const rows = schedules.getContributionSchedule(inst.id, budget.id).amortizationSchedule;
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        lines[`${budget.id}_growth`] = mapSchedulePoints(
          rows,
          (record: contributionTypes.ContributionRecord) => Number(record.growth),
          nomRows,
          trackNominal,
        );
        lines[`${budget.id}_contrib`] = mapSchedulePoints(
          rows,
          (record: contributionTypes.ContributionRecord) => Number(record.contribution),
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[inst.id] = {
        config: { minX: 1, minY: bounds.minY, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'EscapeVelocity',
      color: (id: string) => schedules.getBudgetColor(id.replace(/_growth|_contrib/, '')),
      strokeDasharray: (id: string) => (id.endsWith('_contrib') ? '5,4' : undefined),
      strokeWidth: (id: string) => (id.endsWith('_growth') ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Escape Velocity (Periodic Return vs Contribution)${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const name = schedules.getBudgetAbsoluteRate(baseId);
        return id.endsWith('_growth') ? `${name} (Monthly Return)` : `${name} (Monthly Deposit)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const role = id.endsWith('_growth') ? 'Monthly Return' : 'Monthly Deposit';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${schedules.getBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getCareerBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Budget / Stream',
      valueLabel: () => 'Monthly Amount',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Pinpoint the crossover milestone in today\'s dollars (CYM) where real monthly returns overtake deposits'
          : 'Pinpoint the crossover milestone where monthly compound returns overtake monthly savings deposits',
      yLabel: () => `Monthly Amount${globalOptions.cymSuffix}`,
    });
  });

  const passiveIncomeGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      const taxRate = Number(schedules.retirementTaxRateEffective.value || 0);
      const toMonthlyNetPassive = (record: contributionTypes.ContributionRecord): number =>
        ((Number(record.currentBalance) * 0.04) / 12) * (1 - taxRate);

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        lines[budget.id] = mapSchedulePoints(
          schedules.getContributionSchedule(inst.id, budget.id).amortizationSchedule,
          toMonthlyNetPassive,
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines, state.desiredNetIncome.value);
      lines['target'] = buildConstantReferenceLine(
        bounds.maxX,
        state.desiredNetIncome.value,
        trackNominal ? (p) => globalOptions.inflate(state.desiredNetIncome.value, p) : undefined,
      );

      graphs[inst.id] = {
        config: { minX: 1, minY: 0, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'PassiveIncome',
      color: (id: string) => (id === 'target' ? '#eab308' : schedules.getBudgetColor(id)),
      strokeDasharray: (id: string) => (id === 'target' ? '6,4' : undefined),
      strokeWidth: (id: string) => (id === 'target' ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Passive Monthly Income over Time${globalOptions.cymSuffix} - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: (id: string) =>
        id === 'target'
          ? `Target Income (${globalOptions.Money(state.desiredNetIncome.value)}/mo)`
          : schedules.getBudgetAbsoluteRate(id),
      tooltipLineName: (id: string, period?: number) => {
        if (id === 'target') {
          if (isInflationHoverActive.value && period && period > 0) {
            const inflatedTarget = globalOptions.inflate(state.desiredNetIncome.value, period);
            return `Target Income - ${globalOptions.Money(state.desiredNetIncome.value)}/mo (${globalOptions.Money(inflatedTarget)})`;
          }
          return `Target Income (${globalOptions.Money(state.desiredNetIncome.value)}/mo)`;
        }
        return getCareerBudgetHoverLineName(id, period);
      },
      seriesLabel: () => 'Budget / Goal',
      valueLabel: () => 'Monthly Income',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Track Financial Independence in today\'s purchasing power (CYM) against your target income goal'
          : 'Track Financial Independence by measuring sustainable monthly passive income (4% SWR) against your target goal',
      yLabel: () => `Net Monthly Income${globalOptions.cymSuffix}`,
    });
  });

  return {
    graphXScale,
    isInflationHoverActive,
    balancesGraphs,
    budgetCardGraphConfig,
    instrumentCardGraphConfig,
    cardGraphs,
    purchasingPowerGraphs,
    contributionsVsGrowthGraphs,
    escapeVelocityGraphs,
    passiveIncomeGraphs,
  };
};
