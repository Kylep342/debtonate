import { scaleLinear } from 'd3-scale';
import { contributionTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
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

  const getCareerBudgetHoverLineName = (id: string, period?: number): string => {
    const base = schedules.getBudgetAbsoluteRate(id);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const budget = schedules.getBudget(id);
    if (!budget || budget.absolute === 0) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    if (state.inflateContributions.value) {
      const nom = globalOptions.inflate(budget.absolute, period);
      return `${base} (${globalOptions.Money(nom)})`;
    }
    const deflated = globalOptions.deflate(budget.absolute, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(budget.absolute)})`;
  };

  const balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMaxY = 0;

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        schedules.getContributionSchedule(inst.id, budget.id).amortizationSchedule.forEach(
          (record: contributionTypes.ContributionRecord, idx: number) => {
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
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'Balances',
      type: 'line',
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

  const budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() => ({
    id: 'BudgetCardSummary',
    type: 'donut',
    color: schedules.getBudgetColor,
    header: (instrumentId: string) =>
      `Yield Breakdown - ${schedules.getInstrumentName(instrumentId)}`,
    lineName: schedules.getBudgetAbsoluteRate,
    subheader: (instrumentId: string) =>
      buildInstrumentSubtitle(schedules.getInstrument(instrumentId)!),
    x: globalOptions.Period,
    xFormat: (x: number | Date) => globalOptions.Period(x, true),
    xLabel: () => globalOptions.Time,
    xScale: graphXScale.value,
    y: (y: number) => y,
    yFormat: globalOptions.Money,
    yLabel: () => 'Amount',
    yScale: scaleLinear,
  } as GraphConfig<DonutGraphContent>));

  const instrumentCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() => ({
    id: 'InstrumentCardSummary',
    type: 'donut',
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
    subheader: (instrumentId: string) =>
      buildInstrumentSubtitle(schedules.getInstrument(instrumentId)!),
    x: globalOptions.Period,
    xFormat: (x: number | Date) => globalOptions.Period(x, true),
    xLabel: () => globalOptions.Time,
    xScale: graphXScale.value,
    y: (y: number) => y,
    yFormat: globalOptions.Money,
    yLabel: () => 'Amount',
    yScale: scaleLinear,
  } as GraphConfig<DonutGraphContent>));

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
      let overallMaxX = 0;
      let overallMaxY = 0;

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const realSchedule = schedules.realContributionScenarios.value[budget.id]?.[inst.id];
        realSchedule?.amortizationSchedule?.forEach(
          (record: contributionTypes.ContributionRecord) => {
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
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'PurchasingPower',
      type: 'line',
      color: schedules.getBudgetColor,
      graphs,
      header: (instrumentId: string) =>
        `Purchasing Power over Time by Budget - ${schedules.getInstrumentName(instrumentId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Purchasing Power',
      subheader: () =>
        'Forecast true future purchasing power by adjusting projected portfolio growth for inflation',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Purchasing Power',
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  const contributionsVsGrowthGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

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

        const lineMaxX = growthLine.length > 0 ? growthLine[growthLine.length - 1].x : 0;
        const lineMinY = Math.min(
          growthLine.reduce((min, p) => Math.min(min, p.y), 0),
          contribLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          growthLine.reduce((max, p) => Math.max(max, p.y), 0),
          contribLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: 1,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'ContributionsVsGrowth',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Cumulative Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  const escapeVelocityGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = schedules.getContributionSchedule(inst.id, budget.id);
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        const growthLine: Point[] = [];
        const contribLine: Point[] = [];

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          const gPt: Point = { x: record.period, y: Number(record.growth) };
          const cPt: Point = { x: record.period, y: Number(record.contribution) };
          if (trackNominal && nomRows?.[idx]) {
            gPt.nominalY = Number(nomRows[idx].growth);
            cPt.nominalY = Number(nomRows[idx].contribution);
          }
          growthLine.push(gPt);
          contribLine.push(cPt);
        });

        lines[`${budget.id}_growth`] = growthLine;
        lines[`${budget.id}_contrib`] = contribLine;

        const lineMaxX = growthLine.length > 0 ? growthLine[growthLine.length - 1].x : 0;
        const lineMinY = Math.min(
          growthLine.reduce((min, p) => Math.min(min, p.y), 0),
          contribLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          growthLine.reduce((max, p) => Math.max(max, p.y), 0),
          contribLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = {
        config: {
          minX: 1,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'EscapeVelocity',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Monthly Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
  });

  const passiveIncomeGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines: ChartSeries<Point> = {};
      let overallMaxX = 0;
      let overallMaxY = state.desiredNetIncome.value;

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const schedule = schedules.getContributionSchedule(inst.id, budget.id);
        const nomRows = trackNominal
          ? schedules.getNominalContributionSchedule(inst.id, budget.id).amortizationSchedule
          : undefined;
        const taxRate = Number(schedules.retirementTaxRateEffective.value || 0);

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          const balance = Number(record.currentBalance);
          const annualGross = balance * 0.04;
          const monthlyGross = annualGross / 12;
          const monthlyNet = monthlyGross * (1 - taxRate);
          const pt: Point = { x: record.period, y: monthlyNet };
          if (trackNominal && nomRows?.[idx]) {
            const nomBalance = Number(nomRows[idx].currentBalance);
            pt.nominalY = ((nomBalance * 0.04) / 12) * (1 - taxRate);
          }
          line.push(pt);
        });

        lines[budget.id] = line;
        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      const targetLine: Point[] = [];
      for (let p = 1; p <= overallMaxX; p++) {
        const pt: Point = { x: p, y: state.desiredNetIncome.value };
        if (trackNominal) {
          pt.nominalY = globalOptions.inflate(state.desiredNetIncome.value, p);
        }
        targetLine.push(pt);
        overallMaxY = Math.max(overallMaxY, state.desiredNetIncome.value);
      }
      lines['target'] = targetLine;

      graphs[inst.id] = {
        config: {
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return {
      id: 'PassiveIncome',
      type: 'line',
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
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Net Monthly Income${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    } as GraphConfig<LineGraphContent>;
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
