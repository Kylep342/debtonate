import { contributions, inflation, instrument, loan, payments, withdrawals } from 'moneyfunx';
import { describe, expect, it } from 'vitest';

import {
  calculateEffectiveGrowthRate,
  calculateEffectiveWithdrawalGrowthRate,
  calculateEquivalentBaselineApr,
  solvePeriodicIrr,
} from '@/apps/shared/functions/rates';

const toFloatPaymentSchedule = (biSchedule: any) => ({
  lifetimeInterest: Number(biSchedule.lifetimeInterest) / 100,
  lifetimePrincipal: Number(biSchedule.lifetimePrincipal) / 100,
  amortizationSchedule: biSchedule.amortizationSchedule.map((r: any) => ({
    period: r.period,
    principal: Number(r.principal) / 100,
    interest: Number(r.interest) / 100,
    principalRemaining: Number(r.principalRemaining) / 100,
  })),
});

const toFloatContributionSchedule = (biSchedule: any) => ({
  lifetimeGrowth: Number(biSchedule.lifetimeGrowth) / 100,
  lifetimeContribution: Number(biSchedule.lifetimeContribution) / 100,
  amortizationSchedule: biSchedule.amortizationSchedule.map((r: any) => ({
    period: r.period,
    contribution: Number(r.contribution) / 100,
    growth: Number(r.growth) / 100,
    currentBalance: Number(r.currentBalance) / 100,
  })),
});

const toFloatWithdrawalSchedule = (biSchedule: any) => ({
  lifetimeGrowth: Number(biSchedule.lifetimeGrowth) / 100,
  lifetimeWithdrawal: Number(biSchedule.lifetimeWithdrawal) / 100,
  amortizationSchedule: biSchedule.amortizationSchedule.map((r: any) => ({
    period: r.period,
    withdrawal: Number(r.withdrawal) / 100,
    netAmount: Number(r.netAmount) / 100,
    growth: Number(r.growth) / 100,
    currentBalance: Number(r.currentBalance) / 100,
  })),
});

describe('rates module (IRR / MWRR)', () => {
  describe('solvePeriodicIrr', () => {
    it('returns null for degenerate or non-sign-changing cash flows', () => {
      expect(solvePeriodicIrr([])).toBeNull();
      expect(solvePeriodicIrr([-100])).toBeNull();
      expect(solvePeriodicIrr([-100, -50, -25])).toBeNull();
      expect(solvePeriodicIrr([100, 50, 25])).toBeNull();
      expect(solvePeriodicIrr([0, 0, 0])).toBeNull();
      expect(solvePeriodicIrr([-100, Number.NaN])).toBeNull();
    });

    it('solves positive, zero, and negative periodic rates accurately', () => {
      // 0% rate
      expect(solvePeriodicIrr([-1000, 500, 500])).toBe(0);

      // 1% per period: -1000 -> +1010 after 1 period
      expect(solvePeriodicIrr([-1000, 1010])).toBeCloseTo(0.01, 6);

      // Negative real rate: -1000 -> +950 after 1 period => -5%
      expect(solvePeriodicIrr([-1000, 950])).toBeCloseTo(-0.05, 6);

      // Strips leading and trailing zeros cleanly
      expect(solvePeriodicIrr([0, 0, -1000, 1050, 0, 0])).toBeCloseTo(0.05, 6);

      // Handles inverted sign convention (+outflow, -inflow)
      expect(solvePeriodicIrr([1000, -1010])).toBeCloseTo(0.01, 6);
    });
  });

  describe('calculateEquivalentBaselineApr', () => {
    it('returns null for empty schedules or zero initial balance', () => {
      expect(calculateEquivalentBaselineApr(0, { lifetimeInterest: 0n, lifetimePrincipal: 0n, amortizationSchedule: [] }, 60)).toBeNull();
      expect(calculateEquivalentBaselineApr(10000, null, 60)).toBeNull();
      expect(
        calculateEquivalentBaselineApr(10000, {
          lifetimeInterest: 0,
          lifetimePrincipal: 0,
          amortizationSchedule: [{ period: 1, principal: 0, interest: 0, principalRemaining: 0 }],
        } as any, 12)
      ).toBeNull();
    });

    it('recovers the exact nominal APR at baseline payment, drops with extra payments on a single loan, and handles 0% and 1-period terms', () => {
      const biLoan = new loan.Loan(1000000n, 60000n, 12, 5, 'Car Loan');
      biLoan.id = 'l1';
      const baseSched = payments.payLoans([biLoan], biLoan.minPayment);
      const basePeriods = baseSched.l1.amortizationSchedule.length;

      const baseRate = calculateEquivalentBaselineApr(10000, toFloatPaymentSchedule(baseSched.l1) as any, basePeriods, 12);
      expect(baseRate).not.toBeNull();
      expect(baseRate! * 100).toBeCloseTo(6.0, 2);

      // Extra payment on the SAME single loan drops baseline-term equivalent APR dramatically
      const extraSched = payments.payLoans([biLoan], biLoan.minPayment + 15000n);
      const extraRate = calculateEquivalentBaselineApr(10000, toFloatPaymentSchedule(extraSched.l1) as any, basePeriods, 12)!;
      expect(extraRate * 100).toBeLessThan(3.8);
      expect(extraRate * 100).toBeGreaterThan(2.8);

      const zeroLoan = new loan.Loan(600000n, 0n, 12, 5, '0% Promo');
      zeroLoan.id = 'l0';
      const zeroSchedule = payments.payLoans([zeroLoan], zeroLoan.minPayment);
      const zeroRate = calculateEquivalentBaselineApr(6000, toFloatPaymentSchedule(zeroSchedule.l0) as any, 60, 12);
      expect(zeroRate).toBe(0);

      // Single-period baseline exact closed form
      const onePeriodRate = calculateEquivalentBaselineApr(
        1000,
        {
          lifetimePrincipal: 1000,
          lifetimeInterest: 5,
          amortizationSchedule: [{ period: 1, principal: 1000, interest: 5, principalRemaining: 0 }],
        } as any,
        1,
        12
      );
      expect(onePeriodRate! * 100).toBeCloseTo(6.0, 2);
    });

    it('drops significantly on a multi-loan portfolio as extra budget increases', () => {
      const cc = new loan.Loan(1000000n, 220000n, 12, 5, 'Credit Card');
      cc.id = 'cc';
      const auto = new loan.Loan(2000000n, 40000n, 12, 5, 'Auto Loan');
      auto.id = 'auto';

      const minTotal = cc.minPayment + auto.minPayment;
      const baseSched = payments.payLoans([cc, auto], minTotal);
      const extraSched = payments.payLoans([cc, auto], minTotal + 50000n);
      const basePeriods = baseSched.totals.amortizationSchedule.length;

      const baseRate = calculateEquivalentBaselineApr(30000, toFloatPaymentSchedule(baseSched.totals) as any, basePeriods, 12)!;
      const extraRate = calculateEquivalentBaselineApr(30000, toFloatPaymentSchedule(extraSched.totals) as any, basePeriods, 12)!;

      expect(baseRate * 100).toBeGreaterThan(9);
      expect(extraRate * 100).toBeLessThan(baseRate * 100 - 3);
    });

    it('reflects real (after-inflation) equivalent APR when schedule is deflated (including negative real rates)', () => {
      const lowLoan = new loan.Loan(1000000n, 20000n, 12, 5, '2% Loan');
      lowLoan.id = 'low';
      const nominalSched = payments.payLoans([lowLoan], lowLoan.minPayment);
      const deflatedSched = inflation.deflateLoansPaymentSchedule(nominalSched, 40000n, 12);

      const realRate = calculateEquivalentBaselineApr(
        10000,
        toFloatPaymentSchedule(deflatedSched.low) as any,
        deflatedSched.low.amortizationSchedule.length,
        12
      )!;
      // 2% APR under 4% inflation: real total paid < original principal => negative equivalent real APR
      expect(realRate * 100).toBeLessThan(-1.5);
      expect(realRate * 100).toBeGreaterThan(-2.5);
    });
  });

  describe('calculateEffectiveGrowthRate', () => {
    it('returns null when schedule is empty or no capital was exposed to growth', () => {
      expect(calculateEffectiveGrowthRate(1000, null)).toBeNull();
      expect(
        calculateEffectiveGrowthRate(0, {
          lifetimeGrowth: 0n,
          lifetimeContribution: 0n,
          amortizationSchedule: [{ period: 1, contribution: 0n, growth: 0n, currentBalance: 0n }],
        })
      ).toBeNull();
    });

    it('recovers exact nominal return on a single instrument under both accrual timing modes', () => {
      const inst = new instrument.Instrument(1000000n, 70000n, 12, 'Index Fund', 0n);
      inst.id = 'i1';

      const schedAfter = contributions.contributeInstruments([inst], 50000n, 120, true, 0);
      const rateAfter = calculateEffectiveGrowthRate(10000, toFloatContributionSchedule(schedAfter.i1) as any, true, 12)!;
      expect(rateAfter * 100).toBeCloseTo(7.0, 2);

      const schedBefore = contributions.contributeInstruments([inst], 50000n, 120, false, 0);
      const rateBefore = calculateEffectiveGrowthRate(10000, toFloatContributionSchedule(schedBefore.i1) as any, false, 12)!;
      expect(rateBefore * 100).toBeCloseTo(7.0, 2);
    });

    it('reflects contribution-limit spillover across instruments with different returns and CYM inflation drag', () => {
      const roth = new instrument.Instrument(0n, 100000n, 12, 'Roth IRA', 700000n);
      roth.id = 'roth';
      const brokerage = new instrument.Instrument(0n, 50000n, 12, 'Brokerage', 10000000n);
      brokerage.id = 'brok';

      const smallBudget = contributions.contributeInstruments([roth, brokerage], 50000n, 120, true, 0);
      const largeBudget = contributions.contributeInstruments([roth, brokerage], 250000n, 120, true, 0);

      const smallRate = calculateEffectiveGrowthRate(0, toFloatContributionSchedule(smallBudget.totals) as any, true, 12)!;
      const largeRate = calculateEffectiveGrowthRate(0, toFloatContributionSchedule(largeBudget.totals) as any, true, 12)!;

      // Small budget stays inside 10% Roth IRA; large budget spills into 5% brokerage
      expect(smallRate * 100).toBeCloseTo(10.0, 1);
      expect(largeRate * 100).toBeLessThan(8.0);
      expect(largeRate * 100).toBeGreaterThan(5.0);

      // Real CYM rate under 3% inflation drops by ~3%
      const deflatedSmall = inflation.deflateInstrumentsContributionSchedule(smallBudget, 30000n, 12);
      const realSmallRate = calculateEffectiveGrowthRate(0, toFloatContributionSchedule(deflatedSmall.totals) as any, true, 12)!;
      expect(realSmallRate * 100).toBeCloseTo(6.98, 1);
    });
  });

  describe('calculateEffectiveWithdrawalGrowthRate', () => {
    it('returns null for empty schedule or zero starting balance', () => {
      expect(calculateEffectiveWithdrawalGrowthRate(0, null)).toBeNull();
      expect(calculateEffectiveWithdrawalGrowthRate(100000, { lifetimeGrowth: 0n, lifetimeWithdrawal: 0n, amortizationSchedule: [] })).toBeNull();
    });

    it('recovers exact growth rate during retirement drawdown (both surviving and early-depleting portfolios)', () => {
      const nestEgg = new instrument.Instrument(100000000n, 60000n, 12, 'Retirement', 0n); // $1,000,000 @ 6%
      nestEgg.id = 'ret';

      // Sustainable withdrawal ($4,000/mo net @ 15% tax)
      const sustainable = withdrawals.drawdownInstruments([nestEgg], 400000n, 360, 0.15, true, 0);
      const sustainableRate = calculateEffectiveWithdrawalGrowthRate(
        1000000,
        toFloatWithdrawalSchedule(sustainable.totals) as any,
        true,
        12
      )!;
      expect(sustainableRate * 100).toBeCloseTo(6.0, 2);

      // Aggressive withdrawal that depletes early ($12,000/mo net)
      const depleting = withdrawals.drawdownInstruments([nestEgg], 1200000n, 360, 0.15, true, 0);
      const depletingRate = calculateEffectiveWithdrawalGrowthRate(
        1000000,
        toFloatWithdrawalSchedule(depleting.totals) as any,
        true,
        12
      )!;
      expect(depletingRate * 100).toBeCloseTo(6.0, 2);

      // Real CYM rate under 3% inflation
      const deflated = inflation.deflateInstrumentsWithdrawalSchedule(sustainable, 30000n, 12);
      const realRate = calculateEffectiveWithdrawalGrowthRate(
        1000000,
        toFloatWithdrawalSchedule(deflated.totals) as any,
        true,
        12
      )!;
      expect(realRate * 100).toBeCloseTo(2.99, 1);
    });
  });
});
