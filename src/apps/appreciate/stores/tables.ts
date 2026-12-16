import { contributionTypes, withdrawalTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { UIInstrument } from '@/apps/appreciate/types/core';
import { formatMoneyWithAlt, resolveCounterpartSchedule } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';

export interface AppreciateTablesDeps {
  getInstrumentName: (id: string) => string;
  getBudgetName: (id: string) => string;
  getWithdrawalBudgetName: (id: string) => string;
  getNumContributions: (instrumentId: string, budgetId: string) => number;
  getNumWithdrawals: (instrumentId: string, budgetId: string) => number;
}

export const useAppreciateTables = (
  state: AppreciateCoreState,
  deps: AppreciateTablesDeps,
  globalOptions: GlobalOptionsStore
) => {
  const periodLabel: ComputedRef<string> = computed(() => {
    if (state.viewPhase.value === constants.PHASE_CAREER) {
      return globalOptions.periodsAsDates ? 'Contribution Date' : 'Contribution Number';
    }
    return globalOptions.periodsAsDates ? 'Withdrawal Date' : 'Withdrawal Number';
  });

  const amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  > = computed(() => {
    const baseHeaders = [
      { key: constants.TK_PERIOD, label: periodLabel.value },
      { key: constants.TK_TOTAL_GROWTH, label: 'Growth' },
    ];

    if (state.viewPhase.value === constants.PHASE_CAREER) {
      return [
        ...baseHeaders,
        { key: constants.TK_CONTRIBUTION, label: 'Contribution' },
        { key: constants.TK_CURRENT_BALANCE, label: 'Current Balance' },
      ];
    }
    return [
      ...baseHeaders,
      { key: 'withdrawal', label: 'Gross Withdrawal' },
      { key: 'netAmount', label: 'Net Income' },
      { key: constants.TK_CURRENT_BALANCE, label: 'Current Balance' },
    ];
  });

  const isInflationComparisonActive = (): boolean =>
    globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n;

  const amortizationTableRows = (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ): Record<string, string>[] => {
    const counterpart = resolveCounterpartSchedule(
      isInflationComparisonActive() && Boolean(schedule?.amortizationSchedule?.length),
      schedule,
      counterpartSchedule
    ) as any;
    return schedule.amortizationSchedule.map((record: any, idx: number) => {
      const alt = counterpart?.amortizationSchedule?.[idx];
      const row: Record<string, string> = {
        [constants.TK_PERIOD]: globalOptions.Period(record.period, true) as string,
        [constants.TK_TOTAL_GROWTH]: formatMoneyWithAlt(
          globalOptions,
          Number(record.growth),
          alt !== undefined ? Number(alt.growth) : undefined
        ),
        [constants.TK_CURRENT_BALANCE]: Number(record.currentBalance) === 0
          ? globalOptions.Money(0)
          : formatMoneyWithAlt(
              globalOptions,
              Number(record.currentBalance),
              alt !== undefined ? Number(alt.currentBalance) : undefined
            ),
      };

      if ('contribution' in record) {
        row[constants.TK_CONTRIBUTION] = Number(record.contribution) === 0
          ? globalOptions.Money(0)
          : formatMoneyWithAlt(
              globalOptions,
              Number(record.contribution),
              alt !== undefined ? Number(alt.contribution) : undefined
            );
      }

      if ('withdrawal' in record) {
        row['withdrawal'] = Number(record.withdrawal) === 0
          ? globalOptions.Money(0)
          : formatMoneyWithAlt(
              globalOptions,
              Number(record.withdrawal),
              alt !== undefined ? Number(alt.withdrawal) : undefined
            );
        row['netAmount'] = Number(record.netAmount) === 0
          ? globalOptions.Money(0)
          : formatMoneyWithAlt(
              globalOptions,
              Number(record.netAmount),
              alt !== undefined ? Number(alt.netAmount) : undefined
            );
      }

      return row;
    });
  };

  const amortizationTableTotals = (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ): Record<string, string> => {
    const counterpart = resolveCounterpartSchedule(
      isInflationComparisonActive() && Boolean(schedule?.amortizationSchedule?.length),
      schedule,
      counterpartSchedule
    ) as any;
    const lifetimeGrowth = Number(schedule.lifetimeGrowth);
    const altGrowth = counterpart ? Number(counterpart.lifetimeGrowth) : undefined;
    const totals: Record<string, string> = {
      [constants.TK_PERIOD]: 'Totals',
      [constants.TK_TOTAL_GROWTH]: formatMoneyWithAlt(globalOptions, lifetimeGrowth, altGrowth),
    };

    const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
    const altFinalBal = counterpart
      ? Number(counterpart.amortizationSchedule.slice(-1)[0]?.currentBalance || 0)
      : undefined;

    if ('lifetimeContribution' in schedule) {
      const lifetimeContrib = Number(schedule.lifetimeContribution);
      const altContrib = counterpart ? Number(counterpart.lifetimeContribution) : undefined;
      totals[constants.TK_CONTRIBUTION] = lifetimeContrib === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(globalOptions, lifetimeContrib, altContrib);
      totals[constants.TK_CURRENT_BALANCE] = finalBal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(globalOptions, finalBal, altFinalBal);
    }

    if ('lifetimeWithdrawal' in schedule) {
      const lifetimeWithdrawal = Number(schedule.lifetimeWithdrawal);
      const altWithdrawal = counterpart ? Number(counterpart.lifetimeWithdrawal) : undefined;
      totals['withdrawal'] = lifetimeWithdrawal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(globalOptions, lifetimeWithdrawal, altWithdrawal);
      const totalNet = schedule.amortizationSchedule.reduce((acc, r: any) => acc + Number(r.netAmount || 0), 0);
      const altTotalNet = counterpart
        ? counterpart.amortizationSchedule.reduce((acc: number, r: any) => acc + Number(r.netAmount || 0), 0)
        : undefined;
      totals['netAmount'] = totalNet === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(globalOptions, totalNet, altTotalNet);
      totals[constants.TK_CURRENT_BALANCE] = finalBal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(globalOptions, finalBal, altFinalBal);
    }

    return totals;
  };

  const buildAmortizationTableTitle = (
    instrumentObj: UIInstrument,
    monthlyBudget: Budget
  ): string => {
    const budgetRate = state.viewPhase.value === constants.PHASE_CAREER
      ? deps.getBudgetName(monthlyBudget.id)
      : deps.getWithdrawalBudgetName(monthlyBudget.id);

    return `Amortization Table${globalOptions.cymSuffix} - ${deps.getInstrumentName(
      instrumentObj.id
    )} | ${budgetRate}`;
  };

  const buildAmortizationTableSubtitle = (
    instrumentObj: UIInstrument,
    monthlyBudget: Budget
  ): string => {
    const countLabel = state.viewPhase.value === constants.PHASE_CAREER ? 'Contributions' : 'Withdrawals';
    const count = state.viewPhase.value === constants.PHASE_CAREER
      ? deps.getNumContributions(instrumentObj.id, monthlyBudget.id)
      : deps.getNumWithdrawals(instrumentObj.id, monthlyBudget.id);

    return `(${globalOptions.Money(
      instrumentObj.currentBalance
    )} | ${globalOptions.Percent(
      instrumentObj.annualRate * 100
    )} | ${globalOptions.Money(
      (monthlyBudget as MonthlyBudget).absolute
    )}/month | ${count} ${countLabel})`;
  };

  const buildInstrumentSubtitle = (instrumentObj: UIInstrument): string =>
    `(${globalOptions.Money(
      instrumentObj.currentBalance
    )} | ${globalOptions.Percent(instrumentObj.annualRate * 100)})`;

  return {
    periodLabel,
    amortizationTableHeaders,
    amortizationTableRows,
    amortizationTableTotals,
    buildAmortizationTableTitle,
    buildAmortizationTableSubtitle,
    buildInstrumentSubtitle,
  };
};
