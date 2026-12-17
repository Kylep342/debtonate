import { inflation } from 'moneyfunx';

import constants from '@/apps/shared/constants/constants';

export const toSafeInflationFactor = (factor: number): number => {
  const val = Number(factor);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(val, constants.MAX_DELTA_FACTOR);
};

export const toInflationRate = (factor: number): number => toSafeInflationFactor(factor) / 100;

export const toInflationRateBigInt = (factor: number): bigint =>
  BigInt(Math.round(toSafeInflationFactor(factor) * 10_000));

export const deflateDollarAmount = (
  amount: number,
  periods: number,
  rateBigInt: bigint,
  cadence: inflation.InflationCadence,
  basePeriod: number = 0,
): number => {
  if (!Number.isFinite(amount)) return 0;
  const cents = BigInt(Math.round(amount * 100));
  const priceIndex = inflation.computePriceIndex(
    periods,
    rateBigInt,
    constants.PERIODS_PER_YEAR,
    { cadence, basePeriod },
  );
  return Number(inflation.deflateAmount(cents, priceIndex)) / 100;
};

export const inflateDollarAmount = (
  amount: number,
  periods: number,
  rateBigInt: bigint,
  cadence: inflation.InflationCadence,
  basePeriod: number = 0,
): number => {
  if (!Number.isFinite(amount)) return 0;
  const cents = BigInt(Math.round(amount * 100));
  const priceIndex = inflation.computePriceIndex(
    periods,
    rateBigInt,
    constants.PERIODS_PER_YEAR,
    { cadence, basePeriod },
  );
  return Number(inflation.inflateAmount(cents, priceIndex)) / 100;
};
