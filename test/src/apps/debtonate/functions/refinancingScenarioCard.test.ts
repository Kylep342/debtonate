import { describe, expect, it } from 'vitest';

import { buildRefinancingScenarioCardPresentation } from '@/apps/debtonate/functions/refinancingScenarioCard';
import { UIDebtLoan } from '@/apps/debtonate/types/core';

const makeLoan = (overrides: Partial<UIDebtLoan> = {}): UIDebtLoan => ({
  id: 'loan-1',
  name: '30-Year Mortgage',
  principal: 420000,
  currentBalance: 395000,
  annualRate: 0.0675,
  periodsPerYear: 12,
  termInYears: 30,
  periodicRate: 0.0675 / 12,
  periods: 360,
  minPayment: 2724.12,
  fees: 0,
  ...overrides,
});

const baseInput = () => ({
  scenario: makeLoan(),
  isCoreLoan: true,
  hasLoans: true,
  isMobile: false,
  activePeriod: null,
  paymentSchedule: {
    lifetimePrincipal: 395000,
    lifetimeInterest: 420000,
    amortizationSchedule: Array.from({ length: 300 }, (_, i) => ({
      period: i + 1,
      principal: 1316.67,
      interest: 1400,
      principalRemaining: Math.max(0, 395000 - (i + 1) * 1316.67),
    })),
  } as any,
  corePaymentSchedule: null,
  cardGraphArcs: [],
  effectiveMonthlyPayment: 2724.12,
  usesHighestPaymentOverride: false,
  colorPalette: ['#111', '#222', '#333'],
  cymSuffix: '',
  periodsAsDates: false,
  showPaymentWorthAtPayoff: false,
  paymentWorthAtPayoff: '',
  formatMoney: (n: number | bigint) => `$${Number(n).toFixed(2)}`,
  formatPercent: (n: number) => `${n.toFixed(2)}%`,
  formatPeriod: (p: number) => `P${p}`,
});

describe('buildRefinancingScenarioCardPresentation', () => {
  it('builds core loan baseline card with Baseline badge and donut fallback', () => {
    const res = buildRefinancingScenarioCardPresentation(baseInput());
    expect(res.badge?.text).toBe('Baseline');
    expect(res.graphContent).toHaveLength(2);
    expect(res.metrics.find((m) => m.label === 'Total Cost')?.value).toBe('$815000.00');
    expect(res.metrics.find((m) => m.label === 'Payments')?.value).toBe('P300');
  });

  it('builds refinancing scenario savings, fees, matched payment tooltip, and CYM metrics', () => {
    const coreSched = baseInput().paymentSchedule;
    const res = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-1', name: '20-Yr Refi', annualRate: 0.0585, fees: 4500 }),
      isCoreLoan: false,
      corePaymentSchedule: coreSched,
      paymentSchedule: {
        lifetimePrincipal: 395000,
        lifetimeInterest: 260000,
        amortizationSchedule: new Array(235).fill({ period: 1, principal: 1680, interest: 1106, principalRemaining: 0 }),
      } as any,
      effectiveMonthlyPayment: 2827.68,
      usesHighestPaymentOverride: true,
      cymSuffix: ' (CYM)',
      periodsAsDates: true,
      showPaymentWorthAtPayoff: true,
      paymentWorthAtPayoff: '$1500.00/mo',
    });

    expect(res.badge?.text).toBe('5y 5m sooner');
    expect(res.graphContent).toHaveLength(3);
    expect(res.metrics.find((m) => m.label === 'Monthly Payment')?.tooltip).toContain('Use Highest Payment');
    expect(res.metrics.find((m) => m.label === 'Payment Worth at Payoff (CYM)')?.value).toBe('$1500.00/mo');
    expect(res.metrics.find((m) => m.label === 'Fees')?.value).toBe('$4500.00');
    expect(res.metrics.find((m) => m.label === 'Interest Saved (CYM)')?.value).toBe('$160000.00 saved');
    expect(res.metrics.find((m) => m.label === 'Time Saved')?.value).toBe('5y 5m sooner');
    expect(res.metrics.find((m) => m.label === 'Debt Free')?.value).toBe('P235');
  });

  it('highlights higher-cost or longer refinancing offers with warning metrics', () => {
    const coreSched = baseInput().paymentSchedule;
    const res = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-slow', annualRate: 0.075 }),
      isCoreLoan: false,
      corePaymentSchedule: coreSched,
      paymentSchedule: {
        lifetimePrincipal: 395000,
        lifetimeInterest: 460000,
        amortizationSchedule: new Array(324).fill({ period: 1, principal: 1200, interest: 1400, principalRemaining: 0 }),
      } as any,
    });

    expect(res.badge?.text).toBe('+$40000.00 interest');
    expect(res.metrics.find((m) => m.label === 'Extra Interest')?.value).toBe('+$40000.00');
    expect(res.metrics.find((m) => m.label === 'Payoff Change')?.value).toBe('2y longer');
  });

  it('builds Time-Travel snapshot cards with cumulative Interest Saved and Extra Interest vs core loan', () => {
    const coreSched = {
      lifetimePrincipal: 10000,
      lifetimeInterest: 2500,
      amortizationSchedule: [
        { period: 1, principal: 4000, interest: 1000, principalRemaining: 6000 },
        { period: 2, principal: 4000, interest: 1000, principalRemaining: 2000 },
        { period: 3, principal: 2000, interest: 500, principalRemaining: 0 },
      ],
    } as any;
    const refiSched = {
      lifetimePrincipal: 10000,
      lifetimeInterest: 1200,
      amortizationSchedule: [
        { period: 1, principal: 5500, interest: 600, principalRemaining: 4500 },
        { period: 2, principal: 4500, interest: 600, principalRemaining: 0 },
      ],
    } as any;

    const mid = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-1', currentBalance: 10000, fees: 500 }),
      isCoreLoan: false,
      activePeriod: 1,
      paymentSchedule: refiSched,
      corePaymentSchedule: coreSched,
    });
    expect(mid.badge?.text).toBe('$400.00 saved');
    expect(mid.donutCenterLabel).toBe('Remaining');
    expect(mid.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$400.00 saved');
    // Upfront closing fees included in Paid to Date (5500 + 600 + 500 = 6600) and donut Fees slice
    expect(mid.metrics.find((m) => m.label === 'Paid to Date')?.value).toBe('$6600.00');
    expect(mid.graphContent.find((s) => s.label === 'Fees')?.value).toBe(500);
    // Remaining and Interest Paid are in graphContent, not duplicated in metrics
    expect(mid.metrics.find((m) => m.label === 'Remaining')).toBeUndefined();
    expect(mid.metrics.find((m) => m.label === 'Interest Paid')).toBeUndefined();

    // At payoff (period 2) and post-payoff (period 3), Interest Saved keeps growing to lifetime savings
    const paid = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-1', currentBalance: 10000 }),
      isCoreLoan: false,
      activePeriod: 2,
      paymentSchedule: refiSched,
      corePaymentSchedule: coreSched,
    });
    expect(paid.badge?.text).toBe('Paid Off');
    expect(paid.donutCenterLabel).toBe('Paid Off');
    expect(paid.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$800.00 saved');

    const postPaid = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-1', currentBalance: 10000 }),
      isCoreLoan: false,
      activePeriod: 3,
      paymentSchedule: refiSched,
      corePaymentSchedule: coreSched,
    });
    expect(postPaid.metrics.find((m) => m.label === 'Interest Saved')?.value).toBe('$1300.00 saved');

    // Higher-interest refi shows Extra Interest warning badge and row
    const costlierSched = {
      lifetimePrincipal: 10000,
      lifetimeInterest: 3000,
      amortizationSchedule: [
        { period: 1, principal: 3000, interest: 1200, principalRemaining: 7000 },
        { period: 2, principal: 7000, interest: 1800, principalRemaining: 0 },
      ],
    } as any;
    const costlier = buildRefinancingScenarioCardPresentation({
      ...baseInput(),
      scenario: makeLoan({ id: 'refi-2', currentBalance: 10000 }),
      isCoreLoan: false,
      activePeriod: 1,
      paymentSchedule: costlierSched,
      corePaymentSchedule: coreSched,
    });
    expect(costlier.badge).toEqual({ text: '+$200.00 interest', badgeClass: 'badge-warning badge-outline' });
    expect(costlier.metrics.find((m) => m.label === 'Extra Interest')?.value).toBe('+$200.00');
  });
});
