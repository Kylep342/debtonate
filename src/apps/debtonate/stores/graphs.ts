import { loan, paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { DebtonateSchedulesSlice } from '@/apps/debtonate/stores/schedules';
import { DebtonateCoreState } from '@/apps/debtonate/stores/types';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import {
  buildConstantReferenceLine,
  computeLineSeriesBounds,
  createDonutGraphConfig,
  createLineGraphConfig,
  formatHoverRateLineName,
  mapSchedulePoints,
} from '@/apps/shared/functions/graphBuilders';
import {
  formatMoneyWithAlt,
  getGraphXScale,
  GraphXScaleFactory,
} from '@/apps/shared/functions/storeHelpers';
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

export const useDebtonateGraphs = (
  state: DebtonateCoreState,
  schedules: DebtonateSchedulesSlice,
  buildLoanSubtitle: (loanObj: loan.ILoan | UIDebtLoan) => string,
  globalOptions: GlobalOptionsStore
) => {
  const graphXScale: ComputedRef<GraphXScaleFactory> = computed(() =>
    getGraphXScale(globalOptions.periodsAsDates)
  );

  const isInflationHoverActive: ComputedRef<boolean> = computed(
    () => globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n
  );

  const getBudgetHoverLineName = (id: string, period?: number): string =>
    formatHoverRateLineName(
      globalOptions,
      schedules.getBudgetAbsoluteRate(id),
      schedules.getBudget(id)?.absolute,
      period,
      isInflationHoverActive.value,
    );

  const buildLoanCardSubtitle = (loanId: string): string => {
    const l = schedules.getLoan(loanId) || schedules.loansWithScenarios.value.find((s) => s.id === loanId);
    return l ? buildLoanSubtitle(l) : '';
  };

  const balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    schedules.loansWithTotals.value.forEach((loanObj: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};
      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(loanObj.id, budget.id).amortizationSchedule
          : undefined;
        lines[budget.id] = mapSchedulePoints(
          schedules.getPaymentSchedule(loanObj.id, budget.id).amortizationSchedule,
          (record: paymentTypes.PaymentRecord) => Number(record.principalRemaining),
          nomRows,
          trackNominal,
        );
      });
      graphs[loanObj.id] = {
        config: {
          minX: 1,
          minY: 0,
          maxX: schedules.getNumPayments(loanObj.id, constants.DEFAULT),
          maxY: schedules.getLoan(loanObj.id)!.currentBalance,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'Balances',
      color: schedules.getBudgetColor,
      graphs,
      header: (loanId: string) =>
        `Balances over Time by Budget${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      tooltipLineName: getBudgetHoverLineName,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Compare accelerated debt elimination timelines in today\'s real purchasing power (CYM)'
          : 'Compare accelerated debt elimination timelines and debt-free milestones across payment plans',
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
    });
  });

  const budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() =>
    createDonutGraphConfig(globalOptions, graphXScale.value, {
      id: 'BudgetCardSummary',
      color: schedules.getBudgetColor,
      header: (loanId: string) => `Cost Breakdown - ${schedules.getLoanName(loanId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      subheader: buildLoanCardSubtitle,
    })
  );

  const loanCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(() =>
    createDonutGraphConfig(globalOptions, graphXScale.value, {
      id: 'LoanCardSummary',
      color: () => '#FFFFFF',
      header: (budgetId: string) => `Cost Breakdown - ${schedules.getBudgetAbsoluteRate(budgetId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      subheader: buildLoanCardSubtitle,
    })
  );

  const cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>> = computed(() => {
    const config: Record<string, Record<string, Arc[]>> = {};
    schedules.loansWithScenarios.value.forEach((loanObj: UIDebtLoan) => {
      config[loanObj.id] = {};
      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const paymentSchedule = schedules.getPaymentSchedule(loanObj.id, budget.id);
        config[loanObj.id][budget.id] = [
          {
            label: 'Lifetime Interest',
            value: Number(paymentSchedule.lifetimeInterest),
            color: globalOptions.colorPalette[0],
          },
          {
            label: 'Lifetime Principal',
            value: Number(paymentSchedule.lifetimePrincipal),
            color: globalOptions.colorPalette[2],
          },
        ];
      });
    });
    return config;
  });

  const interestSavedGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.loansWithTotals.value.forEach((loanObj: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};
      const maxX = schedules.getNumPayments(loanObj.id, constants.DEFAULT);
      const defaultInterest = schedules.getLifetimeInterest(loanObj.id, constants.DEFAULT);
      const nomDefaultSchedule = trackNominal
        ? schedules.getNominalPaymentSchedule(loanObj.id, constants.DEFAULT)
        : undefined;
      const nomDefaultInterest = nomDefaultSchedule
        ? Number(nomDefaultSchedule.lifetimeInterest)
        : undefined;

      schedules.monthlyBudgets.value
        .filter((budget: MonthlyBudget) => budget.id !== constants.DEFAULT)
        .forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const defaultRows = schedules.getPaymentSchedule(loanObj.id, constants.DEFAULT).amortizationSchedule;
          const budgetRows = schedules.getPaymentSchedule(loanObj.id, budget.id).amortizationSchedule;
          const nomBudgetRows = trackNominal
            ? schedules.getNominalPaymentSchedule(loanObj.id, budget.id).amortizationSchedule
            : undefined;
          const nomDefaultRows = nomDefaultSchedule?.amortizationSchedule;
          let defaultCumCents = 0;
          let budgetCumCents = 0;
          let nomDefaultCumCents = 0;
          let nomBudgetCumCents = 0;
          defaultRows.forEach((record: paymentTypes.PaymentRecord, index: number) => {
            defaultCumCents += Math.round(Number(record.interest) * 100);
            if (budgetRows[index]) {
              budgetCumCents += Math.round(Number(budgetRows[index].interest) * 100);
            }
            const pt: Point = {
              x: record.period,
              y: (defaultCumCents - budgetCumCents) / 100,
            };
            if (trackNominal) {
              if (nomDefaultRows?.[index]) {
                nomDefaultCumCents += Math.round(Number(nomDefaultRows[index].interest) * 100);
              }
              if (nomBudgetRows?.[index]) {
                nomBudgetCumCents += Math.round(Number(nomBudgetRows[index].interest) * 100);
              }
              pt.nominalY = (nomDefaultCumCents - nomBudgetCumCents) / 100;
            }
            line.push(pt);
          });
          lines[budget.id] = line;
        });

      lines['default_interest_ref'] = buildConstantReferenceLine(
        maxX,
        defaultInterest,
        trackNominal && nomDefaultInterest !== undefined ? () => nomDefaultInterest : undefined,
      );

      graphs[loanObj.id] = {
        config: { minX: 1, minY: 0, maxX, maxY: defaultInterest },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'InterestSaved',
      color: (id: string) =>
        id === 'default_interest_ref' ? '#a855f7' : schedules.getBudgetColor(id),
      strokeDasharray: (id: string) =>
        id === 'default_interest_ref' ? '5,5' : undefined,
      strokeWidth: (id: string) =>
        id === 'default_interest_ref' ? 2.5 : 2,
      graphs,
      header: (loanId: string) =>
        `Interest Saved over Time by Budget${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: (id: string) => (
        id === 'default_interest_ref'
          ? 'Default Payment (Saved | Paid)'
          : schedules.getBudgetAbsoluteRate(id)
      ),
      tooltipLineName: (id: string, period?: number) => (
        id === 'default_interest_ref'
          ? 'Default Payment (Saved | Paid)'
          : getBudgetHoverLineName(id, period)
      ),
      seriesLabel: () => 'Budget / Metric',
      valueLabel: () => 'Saved | Paid',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Calculate cumulative real purchasing power saved and interest eliminated in today\'s dollars (CYM)'
          : 'Calculate cumulative dollars saved and interest expense eliminated compared to minimum payments',
      yFormat: (y: number, id?: string, period?: number) => {
        if (!id || typeof id !== 'string') return globalOptions.Money(y);
        if (id === 'default_interest_ref') return `${globalOptions.Money(0)} | ${globalOptions.Money(y)}`;
        const parentId = state.selectedLoanId.value || constants.TOTALS;
        const paid = schedules.getInterestUpToPeriod(parentId, id, period ?? 0);
        return `${globalOptions.Money(y)} | ${globalOptions.Money(paid)}`;
      },
      tooltipYFormat: (y: number, id?: string, period?: number, anchorId?: string, point?: Point) => {
        if (!id || typeof id !== 'string') return globalOptions.Money(y);
        if (id === 'default_interest_ref') {
          const paidStr = isInflationHoverActive.value && point?.nominalY !== undefined
            ? formatMoneyWithAlt(globalOptions, y, point.nominalY)
            : globalOptions.Money(y);
          return `${globalOptions.Money(0)} | ${paidStr}`;
        }
        const parentId = anchorId || state.selectedLoanId.value || constants.TOTALS;
        const p = period ?? 0;
        const paid = schedules.getInterestUpToPeriod(parentId, id, p);
        if (isInflationHoverActive.value && point?.nominalY !== undefined) {
          const nomPaid = schedules.getNominalInterestUpToPeriod(parentId, id, p);
          const savedStr = point.nominalY === 0 && y === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(globalOptions, y, point.nominalY);
          const paidStr = nomPaid === 0 && paid === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(globalOptions, paid, nomPaid);
          return `${savedStr} | ${paidStr}`;
        }
        return `${globalOptions.Money(y)} | ${globalOptions.Money(paid)}`;
      },
      yLabel: () => `Interest Saved${globalOptions.cymSuffix}`,
    });
  });

  const interestPaidGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;

    schedules.loansWithTotals.value.forEach((loanObj: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = schedules.getPaymentSchedule(loanObj.id, budget.id);
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(loanObj.id, budget.id).amortizationSchedule
          : undefined;
        let cumInterest = 0;
        let nomCumInterest = 0;
        lines[budget.id] = schedule.amortizationSchedule.map((record: paymentTypes.PaymentRecord, idx: number) => {
          cumInterest += Number(record.interest);
          const pt: Point = { x: record.period, y: cumInterest };
          if (trackNominal && nomRows?.[idx]) {
            nomCumInterest += Number(nomRows[idx].interest);
            pt.nominalY = nomCumInterest;
          }
          return pt;
        });
      });

      const bounds = computeLineSeriesBounds(lines, loanObj.currentBalance);
      lines['principal_ref'] = buildConstantReferenceLine(
        bounds.maxX,
        loanObj.currentBalance,
        trackNominal ? (p) => globalOptions.inflate(loanObj.currentBalance, p) : undefined,
      );

      graphs[loanObj.id] = {
        config: { minX: 1, minY: 0, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    const formatPrincipalRefName = (anchorId?: string): string => {
      const parentId = anchorId || state.selectedLoanId.value || constants.TOTALS;
      const bal = schedules.getLoan(parentId)?.currentBalance || 0;
      return `Loan Principal (${globalOptions.Money(bal)})`;
    };

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'InterestPaid',
      color: (id: string) => (id === 'principal_ref' ? '#a855f7' : schedules.getBudgetColor(id)),
      strokeDasharray: (id: string) => (id === 'principal_ref' ? '5,5' : undefined),
      strokeWidth: (id: string) => (id === 'principal_ref' ? 2.5 : 2),
      graphs,
      header: (loanId: string) =>
        `Cumulative Interest Paid over Time by Budget${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: (id: string) => (
        id === 'principal_ref' ? formatPrincipalRefName() : schedules.getBudgetAbsoluteRate(id)
      ),
      tooltipLineName: (id: string, period?: number, anchorId?: string) => (
        id === 'principal_ref' ? formatPrincipalRefName(anchorId) : getBudgetHoverLineName(id, period)
      ),
      seriesLabel: () => 'Budget / Metric',
      valueLabel: () => 'Interest Paid',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Quantify real inflation-adjusted lifetime borrowing costs in today\'s dollars (CYM)'
          : 'Quantify total lifetime borrowing costs and track how extra payments prevent interest from exceeding principal',
      yLabel: () => `Cumulative Interest Paid${globalOptions.cymSuffix}`,
    });
  });

  const percentOfPaymentAsPrincipalGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    schedules.loansWithTotals.value.forEach((loanObj: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};
      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        lines[budget.id] = mapSchedulePoints(
          schedules.getPaymentSchedule(loanObj.id, budget.id).amortizationSchedule,
          (record: paymentTypes.PaymentRecord) =>
            (Number(record.principal) * 100) / (Number(record.principal) + Number(record.interest)),
        );
      });
      graphs[loanObj.id] = {
        config: {
          minX: 1,
          minY: 0,
          maxX: schedules.getNumPayments(loanObj.id, constants.DEFAULT),
          maxY: 100,
        },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'PercentOfPaymentAsPrincipal',
      color: schedules.getBudgetColor,
      graphs,
      header: (loanId: string) =>
        `Percent of Payment as Principal over Time by Budget - ${schedules.getLoanName(loanId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      tooltipLineName: getBudgetHoverLineName,
      tooltipNote: () => globalOptions.graphHoverInflationNote,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Principal %',
      subheader: () =>
        'Track payment efficiency as amortization shifts monthly dollars from lender interest to loan principal',
      yLabel: () => 'Percent of Payment to Principal',
      yFormat: globalOptions.Percent,
    });
  });

  const paymentValueGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs: Graphs<LineGraphContent> = {};
    const trackNominal = isInflationHoverActive.value;
    schedules.loansWithTotals.value.forEach((loanObj: UIDebtLoan) => {
      const lines: ChartSeries<Point> = {};

      schedules.monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const nomRows = trackNominal
          ? schedules.getNominalPaymentSchedule(loanObj.id, budget.id).amortizationSchedule
          : undefined;
        lines[budget.id] = mapSchedulePoints(
          schedules.getPaymentSchedule(loanObj.id, budget.id).amortizationSchedule,
          (record: paymentTypes.PaymentRecord) => Number(record.principal) + Number(record.interest),
          nomRows,
          trackNominal,
        );
      });

      const bounds = computeLineSeriesBounds(lines);
      graphs[loanObj.id] = {
        config: { minX: 1, minY: 0, maxX: bounds.maxX, maxY: bounds.maxY * 1.1 },
        lines,
      };
    });

    return createLineGraphConfig(globalOptions, graphXScale.value, {
      id: 'PaymentValue',
      color: schedules.getBudgetColor,
      graphs,
      header: (loanId: string) =>
        `Real Payment Value over Time${globalOptions.cymSuffix} - ${schedules.getLoanName(loanId)}`,
      lineName: schedules.getBudgetAbsoluteRate,
      tooltipLineName: getBudgetHoverLineName,
      seriesLabel: () => 'Budget',
      valueLabel: () => 'Payment Worth',
      subheader: () =>
        `See how ${globalOptions.Percent(globalOptions.inflationFactor)}/yr inflation erodes the real purchasing power of your constant monthly payment over time`,
      yLabel: () => `Payment Worth${globalOptions.cymSuffix}`,
    });
  });

  return {
    graphXScale,
    isInflationHoverActive,
    balancesGraphs,
    budgetCardGraphConfig,
    loanCardGraphConfig,
    cardGraphs,
    interestSavedGraphs,
    interestPaidGraphs,
    percentOfPaymentAsPrincipalGraphs,
    paymentValueGraphs,
  };
};
