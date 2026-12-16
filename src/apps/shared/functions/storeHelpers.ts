import { scaleLinear, scaleTime, ScaleLinear, ScaleTime } from 'd3-scale';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export type GraphXScaleFactory = () => ScaleTime<number, number, any> | ScaleLinear<number, number, any>;

/**
 * Returns the D3 X-axis scale constructor matching the user's period-vs-date display mode.
 */
export const getGraphXScale = (periodsAsDates: boolean): GraphXScaleFactory =>
  periodsAsDates ? scaleTime : scaleLinear;

/**
 * Formats a primary currency value with an optional parenthetical secondary value
 * (used for Constant-Year Money / nominal comparisons in tables and tooltips).
 */
export const formatMoneyWithAlt = (
  globalOptions: Pick<GlobalOptionsStore, 'Money' | 'MoneyWithParenthetical'>,
  primary: number,
  secondary?: number
): string => {
  if (typeof globalOptions.MoneyWithParenthetical === 'function') {
    return globalOptions.MoneyWithParenthetical(primary, secondary);
  }
  const primaryStr = globalOptions.Money(primary);
  return secondary === undefined ? primaryStr : `${primaryStr} (${globalOptions.Money(secondary)})`;
};

/**
 * Resolves a matching nominal/real counterpart schedule when CYM inflation lens is active.
 */
export const resolveCounterpartSchedule = <T extends { amortizationSchedule?: any[] }>(
  isInflationActive: boolean,
  schedule: T,
  counterpartSchedule?: T
): T | null => {
  if (!isInflationActive) return null;
  if (
    counterpartSchedule
    && counterpartSchedule.amortizationSchedule?.length === schedule.amortizationSchedule?.length
  ) {
    return counterpartSchedule;
  }
  return null;
};
