import { loan, paymentTypes } from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/debtonate/constants/constants';
import { UIDebtLoan } from '@/apps/debtonate/types/core';
import { formatMoneyWithAlt, resolveCounterpartSchedule } from '@/apps/shared/functions/storeHelpers';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { MonthlyBudget } from '@/apps/shared/types/core';

export interface DebtonateTablesDeps {
  getLoanName: (id: string) => string;
  getBudgetName: (id: string) => string;
  getNumPayments: (loanId: string, budgetId: string) => number;
}

export const useDebtonateTables = (
  deps: DebtonateTablesDeps,
  globalOptions: GlobalOptionsStore
) => {
  const periodLabel: ComputedRef<string> = computed(() =>
    globalOptions.periodsAsDates ? 'Payment Date' : 'Payment Number'
  );

  const amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  > = computed(() => [
    { key: constants.TK_PERIOD, label: periodLabel.value },
    { key: constants.TK_AMOUNT_PAID, label: 'Total Payment' },
    { key: constants.TK_PRINCIPAL_PAID, label: 'Principal' },
    { key: constants.TK_INTEREST_PAID, label: 'Interest' },
    { key: constants.TK_PRINCIPAL_REMAINING, label: 'Principal Remaining' },
  ]);

  const isInflationComparisonActive = (): boolean =>
    globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n;

  const amortizationTableRows = (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ): Record<string, string>[] => {
    const counterpart = resolveCounterpartSchedule(
      isInflationComparisonActive() && Boolean(schedule?.amortizationSchedule?.length),
      schedule,
      counterpartSchedule
    );
    return schedule.amortizationSchedule.map(
      (record: paymentTypes.PaymentRecord, idx: number) => {
        const alt = counterpart?.amortizationSchedule[idx];
        const totalPayment = Number(record.interest) + Number(record.principal);
        const altTotalPayment = alt !== undefined
          ? Number(alt.interest) + Number(alt.principal)
          : undefined;
        return {
          [constants.TK_PERIOD]: globalOptions.Period(record.period, true) as string,
          [constants.TK_AMOUNT_PAID]: formatMoneyWithAlt(globalOptions, totalPayment, altTotalPayment),
          [constants.TK_PRINCIPAL_PAID]: formatMoneyWithAlt(
            globalOptions,
            Number(record.principal),
            alt !== undefined ? Number(alt.principal) : undefined
          ),
          [constants.TK_INTEREST_PAID]: formatMoneyWithAlt(
            globalOptions,
            Number(record.interest),
            alt !== undefined ? Number(alt.interest) : undefined
          ),
          [constants.TK_PRINCIPAL_REMAINING]: Number(record.principalRemaining) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                globalOptions,
                Number(record.principalRemaining),
                alt !== undefined ? Number(alt.principalRemaining) : undefined
              ),
        };
      }
    );
  };

  const amortizationTableTotals = (
    schedule: paymentTypes.PaymentSchedule,
    counterpartSchedule?: paymentTypes.PaymentSchedule
  ): Record<string, string> => {
    const counterpart = resolveCounterpartSchedule(
      isInflationComparisonActive() && Boolean(schedule?.amortizationSchedule?.length),
      schedule,
      counterpartSchedule
    );
    const lifetimePrincipal = Number(schedule.lifetimePrincipal);
    const lifetimeInterest = Number(schedule.lifetimeInterest);
    const altPrincipal = counterpart ? Number(counterpart.lifetimePrincipal) : undefined;
    const altInterest = counterpart ? Number(counterpart.lifetimeInterest) : undefined;
    const altTotal = altPrincipal !== undefined && altInterest !== undefined
      ? altPrincipal + altInterest
      : undefined;
    return {
      [constants.TK_PERIOD]: 'Totals',
      [constants.TK_AMOUNT_PAID]: formatMoneyWithAlt(
        globalOptions,
        lifetimePrincipal + lifetimeInterest,
        altTotal
      ),
      [constants.TK_PRINCIPAL_PAID]: formatMoneyWithAlt(globalOptions, lifetimePrincipal, altPrincipal),
      [constants.TK_INTEREST_PAID]: formatMoneyWithAlt(globalOptions, lifetimeInterest, altInterest),
      [constants.TK_PRINCIPAL_REMAINING]: globalOptions.Money(0),
    };
  };

  const buildAmortizationTableTitle = (
    loanObj: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ): string =>
    `Amortization Table${globalOptions.cymSuffix} - ${deps.getLoanName(loanObj.id)} | ${deps.getBudgetName(
      monthlyBudget.id
    )}`;

  const buildAmortizationTableSubtitle = (
    loanObj: loan.ILoan | UIDebtLoan,
    monthlyBudget: MonthlyBudget
  ): string =>
    `(${globalOptions.Money(loanObj.currentBalance)} | ${globalOptions.Percent(
      Number(loanObj.annualRate) * 100
    )} | ${globalOptions.Money(
      monthlyBudget.absolute
    )}/month | ${deps.getNumPayments(loanObj.id, monthlyBudget.id)} Payments)`;

  const buildLoanSubtitle = (loanObj: loan.ILoan | UIDebtLoan): string =>
    `(${globalOptions.Money(loanObj.currentBalance)} | ${globalOptions.Percent(
      Number(loanObj.annualRate) * 100
    )} | ${loanObj.termInYears * ((loanObj as any).periodsPerYear || 12)} Payments)`;

  return {
    periodLabel,
    amortizationTableHeaders,
    amortizationTableRows,
    amortizationTableTotals,
    buildAmortizationTableTitle,
    buildAmortizationTableSubtitle,
    buildLoanSubtitle,
  };
};
