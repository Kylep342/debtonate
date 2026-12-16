import { loan } from 'moneyfunx';

import constants from '@/apps/debtonate/constants/constants';
import { UIDebtLoan } from '@/apps/debtonate/types/core';

export function toBigIntLoan(uiLoan: UIDebtLoan): loan.Loan {
  const biLoan = new loan.Loan(
    BigInt(Math.round(uiLoan.principal * 100)),
    BigInt(Math.round(uiLoan.annualRate * 1_000_000)),
    uiLoan.periodsPerYear,
    uiLoan.termInYears,
    uiLoan.name,
    BigInt(Math.round(uiLoan.currentBalance * 100)),
    BigInt(Math.round(uiLoan.fees * 100))
  );
  biLoan.id = uiLoan.id;
  return biLoan;
}

export function toUILoan(biLoan: loan.Loan): UIDebtLoan {
  return {
    id: biLoan.id,
    name: biLoan.name,
    principal: Number(biLoan.principal) / 100,
    annualRate: Number(biLoan.annualRate) / 1_000_000,
    periodsPerYear: biLoan.periodsPerYear,
    termInYears: biLoan.termInYears,
    periodicRate: biLoan.periodicRate,
    periods: biLoan.periods,
    minPayment: Number(biLoan.minPayment) / 100,
    currentBalance: Number(biLoan.currentBalance) / 100,
    fees: Number(biLoan.fees) / 100,
  };
}

export function reconstructStoredUILoan(storedLoan: any): UIDebtLoan {
  const principalVal = Number(storedLoan.principal) || 0;
  const currentBalanceVal = Number(storedLoan.currentBalance ?? storedLoan.principal) || 0;
  const annualRateVal = Number(storedLoan.annualRate) || 0;
  const termInYearsVal = Number(storedLoan.termInYears) || 1;
  const feesVal = Number(storedLoan.fees ?? 0) || 0;
  const biLoan = new loan.Loan(
    BigInt(Math.round(principalVal * 100)),
    BigInt(Math.round(annualRateVal * 1_000_000)),
    constants.PERIODS_PER_YEAR,
    termInYearsVal,
    storedLoan.name ?? '',
    BigInt(Math.round(currentBalanceVal * 100)),
    BigInt(Math.round(feesVal * 100))
  );
  const uiLoan = toUILoan(biLoan);
  uiLoan.id = storedLoan.id;
  return uiLoan;
}

export function toFloatSinglePaymentSchedule(entry: any): any {
  return {
    lifetimeInterest: Number(entry.lifetimeInterest) / 100,
    lifetimePrincipal: Number(entry.lifetimePrincipal) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      principal: Number(record.principal) / 100,
      interest: Number(record.interest) / 100,
      principalRemaining: Number(record.principalRemaining) / 100,
    })),
  };
}

export function toFloatSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSinglePaymentSchedule(biSchedule[key]);
  });
  return floatSchedule;
}
