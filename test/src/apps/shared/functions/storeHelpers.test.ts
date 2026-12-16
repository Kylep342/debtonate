import { scaleLinear, scaleTime } from 'd3-scale';
import { describe, expect, it, vi } from 'vitest';

import {
  formatMoneyWithAlt,
  getGraphXScale,
  resolveCounterpartSchedule,
} from '@/apps/shared/functions/storeHelpers';

describe('storeHelpers', () => {
  it('selects scaleTime when periodsAsDates is enabled and scaleLinear otherwise', () => {
    expect(getGraphXScale(true)).toBe(scaleTime);
    expect(getGraphXScale(false)).toBe(scaleLinear);
  });

  it('delegates to MoneyWithParenthetical when available and falls back to Money formatting', () => {
    const withHelper = {
      Money: vi.fn((n: number | bigint) => `$${Number(n).toFixed(2)}`),
      MoneyWithParenthetical: vi.fn((p: number | bigint, s?: number | bigint) => `custom:${p}|${s}`),
    };
    expect(formatMoneyWithAlt(withHelper, 100, 120)).toBe('custom:100|120');

    const fallbackOnly = {
      Money: vi.fn((n: number | bigint) => `$${Number(n).toFixed(2)}`),
      MoneyWithParenthetical: undefined as any,
    };
    expect(formatMoneyWithAlt(fallbackOnly, 50)).toBe('$50.00');
    expect(formatMoneyWithAlt(fallbackOnly, 50, 75)).toBe('$50.00 ($75.00)');
  });

  it('resolves counterpart schedules only when inflation comparison is active and lengths match', () => {
    const primary = { amortizationSchedule: [{ period: 1 }, { period: 2 }] };
    const matching = { amortizationSchedule: [{ period: 1 }, { period: 2 }] };
    const mismatched = { amortizationSchedule: [{ period: 1 }] };

    expect(resolveCounterpartSchedule(false, primary, matching)).toBeNull();
    expect(resolveCounterpartSchedule(true, primary, undefined)).toBeNull();
    expect(resolveCounterpartSchedule(true, primary, mismatched)).toBeNull();
    expect(resolveCounterpartSchedule(true, primary, matching)).toBe(matching);
  });
});
