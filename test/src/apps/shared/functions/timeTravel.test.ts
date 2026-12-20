import { describe, expect, it } from 'vitest';

import {
  buildAppreciateCareerTimeTravelStats,
  buildAppreciateRetirementTimeTravelStats,
  buildDebtonateTimeTravelStats,
  formatScrubberPeriod,
  resolveGraphSeriesColor,
  TimeTravelFormatters,
} from '@/apps/shared/functions/timeTravel';

const mockFormatters: TimeTravelFormatters = {
  Money: (val) => `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  Percent: (val) => `${val.toFixed(1)}%`,
  Period: (period) => `Date(${period})`,
  periodsAsDates: false,
  cymSuffix: '',
};

describe('timeTravel helpers', () => {
  it('formats scrubber period labels for month numbers and calendar dates', () => {
    expect(formatScrubberPeriod(0, false, mockFormatters.Period)).toBe('Month 0 (Start)');
    expect(formatScrubberPeriod(5, false, mockFormatters.Period)).toBe('Month 5');
    expect(formatScrubberPeriod(24, false, mockFormatters.Period)).toBe('Month 24 (Yr 2)');
    expect(formatScrubberPeriod(27, false, mockFormatters.Period)).toBe('Month 27 (Yr 2, Mo 3)');
    expect(formatScrubberPeriod(12, true, mockFormatters.Period)).toBe('Date(12)');
  });

  it('builds Debtonate stats across period 0, mid-payoff, and debt-free with multi-loan elimination', () => {
    const schedule: any = {
      lifetimeInterest: 300,
      lifetimePrincipal: 1000,
      amortizationSchedule: [
        { period: 1, principal: 400, interest: 150, principalRemaining: 600 },
        { period: 2, principal: 600, interest: 150, principalRemaining: 0 },
      ],
    };
    const loanPayoffs = [
      { id: 'l1', name: 'Credit Card', payoffPeriod: 1 },
      { id: 'l2', name: 'Auto Loan', payoffPeriod: 2 },
    ];

    // Period 0
    const p0 = buildDebtonateTimeTravelStats({
      period: 0,
      startingBalance: 1000,
      schedule,
      loanPayoffPeriods: loanPayoffs,
      formatters: mockFormatters,
    });
    expect(p0[0].value).toBe('$1,000.00');
    expect(p0[0].sub).toBe('0.0% eradicated');
    expect(p0[3].value).toBe('0 of 2');
    expect(p0[3].sub).toBe('None paid off yet');

    // Period 1: first loan eliminated
    const p1 = buildDebtonateTimeTravelStats({
      period: 1,
      startingBalance: 1000,
      schedule,
      loanPayoffPeriods: loanPayoffs,
      formatters: mockFormatters,
    });
    expect(p1[0].value).toBe('$600.00');
    expect(p1[0].sub).toBe('40.0% eradicated');
    expect(p1[1].value).toBe('$400.00');
    expect(p1[2].value).toBe('$150.00');
    expect(p1[3].value).toBe('1 of 2');
    expect(p1[3].sub).toBe('Credit Card');
    expect(p1[3].tone).toBe('primary');

    // Period 2+: debt-free
    const p2 = buildDebtonateTimeTravelStats({
      period: 5,
      startingBalance: 1000,
      schedule,
      loanPayoffPeriods: loanPayoffs,
      formatters: { ...mockFormatters, cymSuffix: ' (CYM)' },
    });
    expect(p2[0].label).toBe('Remaining Balance (CYM)');
    expect(p2[0].value).toBe('$0.00');
    expect(p2[0].sub).toBe('100% Debt-Free');
    expect(p2[0].tone).toBe('success');
    expect(p2[3].value).toBe('2 of 2');
    expect(p2[3].tone).toBe('success');

    // Single-loan mode shows Payoff Progress
    const single = buildDebtonateTimeTravelStats({
      period: 1,
      startingBalance: 1000,
      schedule,
      formatters: { ...mockFormatters, periodsAsDates: true },
    });
    expect(single[3].label).toBe('Payoff Progress');
    expect(single[3].value).toBe('1 mo left');
    expect(single[3].sub).toBe('Payoff at Date(2)');
  });

  it('builds Appreciate Career stats showing balance, contribution/growth split, and passive income', () => {
    const schedule: any = {
      lifetimeGrowth: 5000,
      lifetimeContribution: 3000,
      amortizationSchedule: [
        { period: 1, contribution: 1000, growth: 500, currentBalance: 11500 },
        { period: 2, contribution: 2000, growth: 4500, currentBalance: 18000 },
      ],
    };

    const p0 = buildAppreciateCareerTimeTravelStats({
      period: 0,
      startingBalance: 10000,
      schedule,
      formatters: mockFormatters,
    });
    expect(p0[0].value).toBe('$10,000.00');
    expect(p0[1].value).toBe('$0.00');
    expect(p0[2].value).toBe('$0.00');

    const p2 = buildAppreciateCareerTimeTravelStats({
      period: 2,
      startingBalance: 10000,
      schedule,
      formatters: mockFormatters,
    });
    expect(p2[0].value).toBe('$18,000.00');
    expect(p2[1].value).toBe('$3,000.00');
    expect(p2[2].value).toBe('$5,000.00');
    expect(p2[2].tone).toBe('success');
    // 4% SWR on $18,000 = $60/mo
    expect(p2[3].value).toBe('$60.00/mo');
    expect(p2[3].sub).toBe('at 4.0% SWR');
  });

  it('builds Appreciate Retirement stats for start, active drawdown, and depleted states', () => {
    const schedule: any = {
      lifetimeGrowth: 4000,
      lifetimeWithdrawal: 104000,
      amortizationSchedule: [
        { period: 121, withdrawal: 4000, netAmount: 3400, growth: 4000, currentBalance: 100000 },
        { period: 122, withdrawal: 100000, netAmount: 85000, growth: 0, currentBalance: 0 },
      ],
    };

    const atStart = buildAppreciateRetirementTimeTravelStats({
      period: 120,
      startPeriod: 120,
      startingBalance: 100000,
      retirementTaxRate: 15,
      schedule,
      formatters: mockFormatters,
    });
    expect(atStart[0].value).toBe('$100,000.00');
    expect(atStart[1].value).toBe('$0.00');
    expect(atStart[3].value).toBe('$3,400.00/mo');

    const active = buildAppreciateRetirementTimeTravelStats({
      period: 121,
      startPeriod: 120,
      startingBalance: 100000,
      retirementTaxRate: 15,
      schedule,
      formatters: mockFormatters,
    });
    expect(active[0].value).toBe('$100,000.00');
    expect(active[1].value).toBe('$4,000.00');
    expect(active[2].value).toBe('$4,000.00');
    expect(active[3].value).toBe('$3,400.00/mo');
    expect(active[3].sub).toBe('after 15.0% tax');

    const depleted = buildAppreciateRetirementTimeTravelStats({
      period: 125,
      startPeriod: 120,
      startingBalance: 100000,
      retirementTaxRate: 15,
      schedule,
      formatters: mockFormatters,
    });
    expect(depleted[0].value).toBe('$0.00');
    expect(depleted[0].sub).toBe('Depleted');
    expect(depleted[0].tone).toBe('warning');
    expect(depleted[3].value).toBe('$0.00/mo');
    expect(depleted[3].sub).toBe('Portfolio exhausted');

    // Rounding dust (<= $0.01) also counts as depleted
    const dustDepleted = buildAppreciateRetirementTimeTravelStats({
      period: 125,
      startPeriod: 120,
      startingBalance: 100000,
      retirementTaxRate: 15,
      schedule: {
        lifetimeGrowth: 0,
        lifetimeWithdrawal: 100000,
        amortizationSchedule: [
          { period: 121, withdrawal: 99999.99, netAmount: 85000, growth: 0, currentBalance: 0.01 },
        ],
      } as any,
      formatters: mockFormatters,
    });
    expect(dustDepleted[0].value).toBe('$0.00');
    expect(dustDepleted[0].sub).toBe('Depleted');
    expect(dustDepleted[3].value).toBe('$0.00/mo');
  });

  it('reconciles Debtonate and Appreciate Career stats cleanly under CYM inflation deflation', () => {
    // Deflated Debtonate schedule: lifetimePrincipal in CYM is $900 vs $1000 nominal starting balance
    const deflatedDebt: any = {
      lifetimeInterest: 120,
      lifetimePrincipal: 900,
      amortizationSchedule: [
        { period: 1, principal: 450, interest: 60, principalRemaining: 450 },
        { period: 2, principal: 450, interest: 60, principalRemaining: 0 },
      ],
    };
    const nominalDebt: any = {
      lifetimeInterest: 150,
      lifetimePrincipal: 1000,
      amortizationSchedule: [
        { period: 1, principal: 400, interest: 75, principalRemaining: 600 },
        { period: 2, principal: 600, interest: 75, principalRemaining: 0 },
      ],
    };
    const cymMid = buildDebtonateTimeTravelStats({
      period: 1,
      startingBalance: 1000,
      schedule: deflatedDebt,
      nominalSchedule: nominalDebt,
      formatters: { ...mockFormatters, cymSuffix: ' (CYM)' },
    });
    // Uses nominal payoff % (40.0%) rather than inflation-skewed 55.0%, and CYM lifetimePrincipal target ($900)
    expect(cymMid[0].sub).toBe('40.0% eradicated');
    expect(cymMid[1].sub).toBe('of $900.00');

    // Deflated Appreciate Career schedule: contribShare + growthShare still sum to 100%
    const deflatedCareer: any = {
      lifetimeGrowth: 3000,
      lifetimeContribution: 5000,
      amortizationSchedule: [
        { period: 1, contribution: 5000, growth: 3000, currentBalance: 14000 },
      ],
    };
    const cymCareer = buildAppreciateCareerTimeTravelStats({
      period: 1,
      startingBalance: 10000,
      schedule: deflatedCareer,
      formatters: { ...mockFormatters, cymSuffix: ' (CYM)' },
    });
    // Principal = 15,000 / 18,000 = 83.3%, Growth = 3,000 / 18,000 = 16.7%
    expect(cymCareer[1].sub).toBe('83.3% principal share');
    expect(cymCareer[2].sub).toBe('16.7% of balance');
  });

  it('resolves focused series color across budget, derived, refinancing, longevity, and fallback graphs', () => {
    const budgetColors: Record<string, string> = {
      default: 'var(--color-accent)',
      b1: 'var(--color-primary)',
    };

    // Direct series match
    const balancesGraph: any = {
      color: (id: string) => budgetColors[id] || '',
      graphs: { totals: { lines: { b1: [], default: [] } } },
    };
    expect(resolveGraphSeriesColor(balancesGraph, 'totals', 'b1')).toBe('var(--color-primary)');
    expect(resolveGraphSeriesColor(balancesGraph, 'totals', 'default')).toBe('var(--color-accent)');

    // Derived single prefixed key (e.g. InterestSaved default -> default_interest_ref)
    const interestSavedGraph: any = {
      color: (id: string) => (id === 'default_interest_ref' ? '#a855f7' : budgetColors[id]),
      graphs: { totals: { lines: { b1: [], default_interest_ref: [] } } },
    };
    expect(resolveGraphSeriesColor(interestSavedGraph, 'totals', 'default')).toBe('#a855f7');
    expect(resolveGraphSeriesColor(interestSavedGraph, 'totals', 'b1')).toBe('var(--color-primary)');

    // Derived uniform multi-key (e.g. ContributionsVsGrowth b1_growth + b1_contrib)
    const contribGrowthGraph: any = {
      color: (id: string) => budgetColors[id.replace(/_growth|_contrib/, '')],
      graphs: { totals: { lines: { b1_growth: [], b1_contrib: [] } } },
    };
    expect(resolveGraphSeriesColor(contribGrowthGraph, 'totals', 'b1')).toBe('var(--color-primary)');

    // Derived diverging multi-key (e.g. YieldVsDrawdown _yield vs _drawdown) falls back to series color
    const yieldDrawdownGraph: any = {
      color: (id: string) => {
        if (id.endsWith('_yield')) return '#10b981';
        if (id.endsWith('_drawdown')) return '#f43f5e';
        return budgetColors[id] || '';
      },
      graphs: { totals: { lines: { b1_yield: [], b1_drawdown: [] } } },
    };
    expect(resolveGraphSeriesColor(yieldDrawdownGraph, 'totals', 'b1')).toBe('var(--color-primary)');

    // Entity-keyed graph (e.g. Refinancing keyed by loan id)
    const refinancingGraph: any = {
      color: (id: string) => (id === 'loan1' ? 'var(--color-secondary)' : 'var(--color-primary)'),
      graphs: { loan1: { lines: { loan1: [], refi1: [] } } },
    };
    expect(resolveGraphSeriesColor(refinancingGraph, 'loan1', 'default')).toBe('var(--color-secondary)');

    // Scenario-only graph (e.g. LongevityEnvelope with bull/base/bear)
    const longevityGraph: any = {
      color: (id: string) => (id === 'base' ? '#3b82f6' : '#10b981'),
      graphs: { totals: { lines: { bull: [], base: [], bear: [] } } },
    };
    expect(resolveGraphSeriesColor(longevityGraph, 'totals', 'default')).toBe('#3b82f6');

    // Fallbacks: empty lines with seriesId, first line without seriesId, missing graph/color
    expect(resolveGraphSeriesColor({ color: (id: string) => budgetColors[id], graphs: {} } as any, 'totals', 'b1')).toBe('var(--color-primary)');
    expect(resolveGraphSeriesColor({ color: () => '#123456', graphs: { totals: { lines: { s1: [] } } } } as any, 'totals', '')).toBe('#123456');
    expect(resolveGraphSeriesColor(undefined, 'totals', 'b1')).toBeNull();
    expect(resolveGraphSeriesColor({} as any, 'totals', 'b1')).toBeNull();
  });
});
