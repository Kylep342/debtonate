import { inflation, instrument, primitives } from 'moneyfunx';

import constants from '@/apps/appreciate/constants/constants';
import { UIInstrument } from '@/apps/appreciate/types/core';

export function toBigIntInstrument(
  uiInst: UIInstrument,
  indexLimits: boolean = false,
  inflationRateBigInt: bigint = 0n,
  inflationOptions?: inflation.InflationOptions
): instrument.Instrument {
  const baseLimitCents = BigInt(Math.round(uiInst.annualLimit * 100));
  const annualLimit: bigint | primitives.LimitSchedule =
    indexLimits && baseLimitCents > 0n
      ? inflation.inflationAdjustedLimit(
          baseLimitCents,
          inflationRateBigInt,
          uiInst.periodsPerYear,
          { cadence: 'annual', basePeriod: inflationOptions?.basePeriod ?? 0 }
        )
      : baseLimitCents;

  const biInst = new instrument.Instrument(
    BigInt(Math.round(uiInst.currentBalance * 100)),
    BigInt(Math.round(uiInst.annualRate * 1_000_000)),
    uiInst.periodsPerYear,
    uiInst.name,
    annualLimit
  );
  biInst.id = uiInst.id;
  return biInst;
}

export function toUIInstrument(biInst: instrument.Instrument): UIInstrument {
  return {
    id: biInst.id,
    name: biInst.name,
    currentBalance: Number(biInst.currentBalance) / 100,
    annualRate: Number(biInst.annualRate) / 1_000_000,
    periodsPerYear: biInst.periodsPerYear,
    periodicRate: biInst.periodicRate,
    annualLimit: Number(biInst.annualLimit) / 100,
  };
}

export function reconstructStoredUIInstrument(storedInstrument: any): UIInstrument {
  const currentBalanceVal = Number(storedInstrument.currentBalance) || 0;
  const annualRateVal = Number(storedInstrument.annualRate) || 0;
  const annualLimitVal = Number(storedInstrument.annualLimit ?? 0) || 0;
  const biInst = new instrument.Instrument(
    BigInt(Math.round(currentBalanceVal * 100)),
    BigInt(Math.round(annualRateVal * 1_000_000)),
    constants.PERIODS_PER_YEAR,
    storedInstrument.name ?? '',
    BigInt(Math.round(annualLimitVal * 100))
  );
  const uiInst = toUIInstrument(biInst);
  uiInst.id = storedInstrument.id;
  return uiInst;
}

export function toFloatSingleContributionSchedule(entry: any): any {
  return {
    lifetimeGrowth: Number(entry.lifetimeGrowth) / 100,
    lifetimeContribution: Number(entry.lifetimeContribution) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      contribution: Number(record.contribution) / 100,
      growth: Number(record.growth) / 100,
      currentBalance: Number(record.currentBalance) / 100,
    })),
  };
}

export function toFloatContributionSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSingleContributionSchedule(biSchedule[key]);
  });
  return floatSchedule;
}

export function toFloatSingleWithdrawalSchedule(entry: any): any {
  return {
    lifetimeGrowth: Number(entry.lifetimeGrowth) / 100,
    lifetimeWithdrawal: Number(entry.lifetimeWithdrawal) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      withdrawal: Number(record.withdrawal) / 100,
      netAmount: Number(record.netAmount) / 100,
      growth: Number(record.growth) / 100,
      currentBalance: Number(record.currentBalance) / 100,
    })),
  };
}

export function toFloatWithdrawalSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSingleWithdrawalSchedule(biSchedule[key]);
  });
  return floatSchedule;
}
