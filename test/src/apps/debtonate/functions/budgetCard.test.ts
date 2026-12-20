import { describe, expect, it } from 'vitest';

import {
  buildDebtonateBudgetCardPresentation,
  DebtonateBudgetCardInput,
} from '@/apps/debtonate/functions/budgetCard';

const money = (v: number | bigint) => `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const period = (p: number) => p;

const baseInput = (overrides: Partial<DebtonateBudgetCardInput> = {}): DebtonateBudgetCardInput => ({
  budget: { id: 'b1', relative: 200, absolute: 1200 },
  isDefault: false,
  hasLoans: true,
  isMobile: false,
  activePeriod: null,
  startingBalance: 10000,
  paymentSchedule: {
    lifetimePrincipal: 10000,
    lifetimeInterest: 800,
    amortizationSchedule: Array.from({ length: 18 }, (_, i) => ({
      period: i + 1,
      principal: 550,
      interest: 44,
      principalRemaining: Math.max(0, 10000 - (i + 1) * 550),
    })),
  } as any,
  defaultPaymentSchedule: {
    lifetimePrincipal: 10000,
    lifetimeInterest: 1500,
    amortizationSchedule: Array.from({ length: 24 }, (_, i) => ({
      period: i + 1,
      principal: 416,
      interest: 62,
      principalRemaining: Math.max(0, 10000 - (i + 1) * 416),
    })),
  } as any,
  cardGraphArcs: [{ label: 'Principal', value: 10000, color: '#00f' }],
  colorPalette: ['#f00', '#0f0', '#00f'],
  cymSuffix: '',
  periodsAsDates: false,
  budgetAmount: '$1,200.00/month',
  showPaymentWorthAtPayoff: false,
  paymentWorthAtPayoff: '',
  effectiveInterestRateFormatted: '5.25%',
  formatMoney: money,
  formatPeriod: period,
  ...overrides,
});

describe('buildDebtonateBudgetCardPresentation', () => {
  it('formats month-only payoff deltas and interest-only badges', () => {
    // 24 - 18 = 6 months sooner
    const monthsOnly = buildDebtonateBudgetCardPresentation(baseInput());
    expect(monthsOnly.badge).toEqual({ text: '6m sooner', badgeClass: 'badge-success' });
    expect(monthsOnly.metrics.find((m) => m.label === 'Time Saved')?.value).toBe('6m sooner');
    expect(monthsOnly.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$700.00 saved');

    // Same term, lower interest -> falls back to interestSavedText for badge
    const interestOnly = buildDebtonateBudgetCardPresentation(baseInput({
      paymentSchedule: {
        lifetimePrincipal: 10000,
        lifetimeInterest: 1200,
        amortizationSchedule: new Array(24).fill({}),
      } as any,
    }));
    expect(interestOnly.badge).toEqual({ text: '$300.00 saved', badgeClass: 'badge-success' });
    expect(interestOnly.metrics.find((m) => m.label === 'Time Saved')).toBeUndefined();
  });

  it('handles baseline Time-Travel badge and null schedule fallbacks', () => {
    const baselineSnap = buildDebtonateBudgetCardPresentation(baseInput({
      budget: { id: 'default', relative: 0, absolute: 1000 },
      isDefault: true,
      activePeriod: 1,
      defaultPaymentSchedule: null,
    }));
    expect(baselineSnap.badge).toEqual({ text: 'Baseline', badgeClass: 'badge-primary badge-outline' });
    expect(baselineSnap.donutCenterLabel).toBe('Remaining');
    expect(baselineSnap.metrics.find((m) => m.label === 'Interest Saved')).toBeUndefined();

    // Non-default with no lead over baseline during Time-Travel -> null badge
    const noLead = buildDebtonateBudgetCardPresentation(baseInput({
      activePeriod: 1,
      defaultPaymentSchedule: baseInput().paymentSchedule,
    }));
    expect(noLead.badge).toBeNull();

    // Null schedule gracefully formats zeros
    const empty = buildDebtonateBudgetCardPresentation(baseInput({
      paymentSchedule: null,
      defaultPaymentSchedule: null,
    }));
    expect(empty.metrics[0].value).toBe('$0.00');
    expect(empty.metrics.at(-1)?.value).toBe(0);
  });

  it('tracks cumulative Interest Saved monotonically through Debt-Free to final baseline period', () => {
    const mid = buildDebtonateBudgetCardPresentation(baseInput({ activePeriod: 10 }));
    // 10 * (62 - 44) = $180.00 saved
    expect(mid.badge).toEqual({ text: '$180.00 saved', badgeClass: 'badge-success' });
    expect(mid.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$180.00 saved');

    // Paid off at month 18: continues growing as baseline keeps accruing interest through month 24
    const atPayoff = buildDebtonateBudgetCardPresentation(baseInput({ activePeriod: 18 }));
    // 18 * 62 - 18 * 44 = 1116 - 792 = $324.00
    expect(atPayoff.badge).toEqual({ text: 'Debt-Free', badgeClass: 'badge-success' });
    expect(atPayoff.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$324.00 saved');

    const postPayoff = buildDebtonateBudgetCardPresentation(baseInput({ activePeriod: 24 }));
    // 24 * 62 - 18 * 44 = 1488 - 792 = $696.00 (strictly larger, never shrinks to $0)
    expect(postPayoff.badge).toEqual({ text: 'Debt-Free', badgeClass: 'badge-success' });
    expect(postPayoff.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$696.00 saved');
  });
});
