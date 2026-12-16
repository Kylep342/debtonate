import { describe, expect, it } from 'vitest';

import {
  reconstructStoredUIInstrument,
  toBigIntInstrument,
  toFloatContributionSchedule,
  toFloatWithdrawalSchedule,
  toUIInstrument,
} from '@/apps/appreciate/stores/converters';
import { classifySafeWithdrawalRate } from '@/apps/appreciate/stores/metrics';
import {
  reconstructStoredUILoan,
  toBigIntLoan,
  toFloatSchedule,
  toUILoan,
} from '@/apps/debtonate/stores/converters';

describe('Store BigInt/Float Converters & Pure Metric Classifiers', () => {
  it('round-trips Debtonate UI loans through BigInt moneyfunx Loan and reconstructs stored payloads', () => {
    const reconstructed = reconstructStoredUILoan({
      id: 'loan-1',
      name: 'Mortgage',
      principal: 300000,
      annualRate: 0.065,
      termInYears: 30,
      fees: 2500,
    });

    expect(reconstructed.id).toBe('loan-1');
    expect(reconstructed.principal).toBe(300000);
    expect(reconstructed.currentBalance).toBe(300000);
    expect(reconstructed.fees).toBe(2500);

    const bi = toBigIntLoan(reconstructed);
    expect(bi.id).toBe('loan-1');
    expect(bi.principal).toBe(30_000_000n);

    const uiAgain = toUILoan(bi);
    expect(uiAgain.annualRate).toBeCloseTo(0.065, 6);
    expect(uiAgain.minPayment).toBeGreaterThan(0);

    const floatSched = toFloatSchedule({
      'loan-1': {
        lifetimeInterest: 12345n,
        lifetimePrincipal: 50000n,
        amortizationSchedule: [
          { period: 1, principal: 50000n, interest: 12345n, principalRemaining: 0n },
        ],
      },
    });
    expect(floatSched['loan-1'].lifetimeInterest).toBe(123.45);
    expect(floatSched['loan-1'].amortizationSchedule[0].principal).toBe(500);
  });

  it('round-trips Appreciate UI instruments with optional inflation-indexed limits and converts schedules', () => {
    const reconstructed = reconstructStoredUIInstrument({
      id: 'inst-1',
      name: '401k',
      currentBalance: 50000,
      annualRate: 0.08,
      annualLimit: 23000,
    });

    expect(reconstructed.id).toBe('inst-1');
    expect(reconstructed.currentBalance).toBe(50000);
    expect(reconstructed.annualLimit).toBe(23000);

    const biFixed = toBigIntInstrument(reconstructed, false, 0n);
    expect(toUIInstrument(biFixed).annualLimit).toBe(23000);

    const biIndexed = toBigIntInstrument(reconstructed, true, 30_000n, { cadence: 'annual', basePeriod: 0 });
    expect(biIndexed.id).toBe('inst-1');

    const contribFloat = toFloatContributionSchedule({
      'inst-1': {
        lifetimeGrowth: 40000n,
        lifetimeContribution: 100000n,
        amortizationSchedule: [
          { period: 1, contribution: 100000n, growth: 40000n, currentBalance: 5140000n },
        ],
      },
    });
    expect(contribFloat['inst-1'].lifetimeGrowth).toBe(400);
    expect(contribFloat['inst-1'].amortizationSchedule[0].currentBalance).toBe(51400);

    const withdrawFloat = toFloatWithdrawalSchedule({
      'inst-1': {
        lifetimeGrowth: 20000n,
        lifetimeWithdrawal: 50000n,
        amortizationSchedule: [
          { period: 121, withdrawal: 50000n, netAmount: 42500n, growth: 20000n, currentBalance: 5110000n },
        ],
      },
    });
    expect(withdrawFloat['inst-1'].lifetimeWithdrawal).toBe(500);
    expect(withdrawFloat['inst-1'].amortizationSchedule[0].netAmount).toBe(425);
  });

  it('classifies Safe Withdrawal Rate tiers accurately across all thresholds', () => {
    expect(classifySafeWithdrawalRate(3.0).tier).toBe('safe');
    expect(classifySafeWithdrawalRate(4.0).tier).toBe('benchmark');
    expect(classifySafeWithdrawalRate(5.0).tier).toBe('warning');
    expect(classifySafeWithdrawalRate(6.5).tier).toBe('danger');
  });
});
