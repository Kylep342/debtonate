import { describe, expect, it } from 'vitest';

import {
  buildAppreciateCareerHeadlineTakeaway,
  buildAppreciateRetirementHeadlineTakeaway,
  buildDebtonateHeadlineTakeaway,
  formatDurationMonths,
} from '@/apps/shared/functions/headlineTakeaway';

const fmt = {
  Money: (n: number | bigint) => `$${Number(n).toLocaleString('en-US')}`,
  cymSuffix: '',
};

describe('headlineTakeaway', () => {
  it('formats durations cleanly across years, months, and zero', () => {
    expect(formatDurationMonths(0)).toBe('0 mos');
    expect(formatDurationMonths(1)).toBe('1 mo');
    expect(formatDurationMonths(12)).toBe('1 yr');
    expect(formatDurationMonths(28)).toBe('2 yrs 4 mos');
  });

  it('builds Debtonate debt payoff and refinancing headlines', () => {
    expect(buildDebtonateHeadlineTakeaway({
      isRefinancingPhase: false,
      isDefaultBudget: true,
      extraMonthlyPayment: 0,
      totalMonthlyPayment: 650,
      selectedPayoffMonths: 74,
      selectedLifetimeInterest: 9140,
      baselinePayoffMonths: 74,
      baselineLifetimeInterest: 9140,
      formatters: fmt,
    })).toBe("At $650/mo, you'll be debt-free in 6 yrs 2 mos with $9,140 in total interest.");

    expect(buildDebtonateHeadlineTakeaway({
      isRefinancingPhase: false,
      isDefaultBudget: false,
      extraMonthlyPayment: 200,
      totalMonthlyPayment: 850,
      selectedPayoffMonths: 46,
      selectedLifetimeInterest: 4320,
      baselinePayoffMonths: 74,
      baselineLifetimeInterest: 9140,
      formatters: { ...fmt, cymSuffix: ' (CYM)' },
    })).toBe('Adding $200/mo ($850/mo total) gets you debt-free 2 yrs 4 mos sooner and saves $4,820 in interest (CYM).');

    expect(buildDebtonateHeadlineTakeaway({
      isRefinancingPhase: true,
      isDefaultBudget: true,
      extraMonthlyPayment: 0,
      totalMonthlyPayment: 650,
      selectedPayoffMonths: 74,
      selectedLifetimeInterest: 9140,
      baselinePayoffMonths: 74,
      baselineLifetimeInterest: 9140,
      refinanceOffers: [],
      formatters: fmt,
    })).toContain('Add a refinancing offer');

    expect(buildDebtonateHeadlineTakeaway({
      isRefinancingPhase: true,
      isDefaultBudget: true,
      extraMonthlyPayment: 0,
      totalMonthlyPayment: 650,
      selectedPayoffMonths: 74,
      selectedLifetimeInterest: 9140,
      baselinePayoffMonths: 74,
      baselineLifetimeInterest: 9140,
      refinanceOffers: [
        { name: 'Refi A', payoffMonths: 60, lifetimeInterest: 6020 },
        { name: 'Refi B', payoffMonths: 70, lifetimeInterest: 7500 },
      ],
      formatters: fmt,
    })).toBe('Best refinance (Refi A) saves $3,120 in interest and cuts 1 yr 2 mos off your payoff.');

    expect(buildDebtonateHeadlineTakeaway({
      isRefinancingPhase: true,
      isDefaultBudget: true,
      extraMonthlyPayment: 0,
      totalMonthlyPayment: 650,
      selectedPayoffMonths: 74,
      selectedLifetimeInterest: 9140,
      baselinePayoffMonths: 74,
      baselineLifetimeInterest: 9140,
      refinanceOffers: [{ name: 'Higher APR', payoffMonths: 80, lifetimeInterest: 10500 }],
      formatters: fmt,
    })).toContain('None of your refinancing offers reduce total interest');
  });

  it('builds Appreciate Career and Retirement headlines', () => {
    expect(buildAppreciateCareerHeadlineTakeaway({
      isDefaultBudget: false,
      monthlyContribution: 1500,
      yearsToContribute: 25,
      endingBalance: 1240000,
      baselineEndingBalance: 828000,
      steadyStateMonthlyWithdrawal: 3510,
      formatters: fmt,
    })).toBe('Investing $1,500/mo grows to $1,240,000 in 25 yrs (+$412,000 over baseline) - about $3,510/mo in sustainable income.');

    expect(buildAppreciateCareerHeadlineTakeaway({
      isDefaultBudget: true,
      monthlyContribution: 500,
      yearsToContribute: 25,
      endingBalance: 828000,
      baselineEndingBalance: 828000,
      steadyStateMonthlyWithdrawal: 2340,
      formatters: fmt,
    })).toBe('At $500/mo, your portfolio grows to $828,000 in 25 yrs - about $2,340/mo in sustainable income.');

    expect(buildAppreciateRetirementHeadlineTakeaway({
      monthlyNetWithdrawal: 4000,
      yearsToSpend: 40,
      endingBalance: 2500000,
      gainsMoreThanSpends: true,
      depletionMonths: null,
      swrFormatted: '2.80%',
      formatters: fmt,
    })).toBe('Withdrawing $4,000/mo net (2.80% SWR) is sustainable indefinitely - your portfolio keeps growing over 40 yrs.');

    expect(buildAppreciateRetirementHeadlineTakeaway({
      monthlyNetWithdrawal: 7500,
      yearsToSpend: 40,
      endingBalance: 0,
      gainsMoreThanSpends: false,
      depletionMonths: 291,
      swrFormatted: '6.10%',
      formatters: fmt,
    })).toBe('Withdrawing $7,500/mo net (6.10% SWR) lasts 24 yrs 3 mos (15 yrs 9 mos short of your 40 yrs goal).');

    expect(buildAppreciateRetirementHeadlineTakeaway({
      monthlyNetWithdrawal: 5000,
      yearsToSpend: 40,
      endingBalance: 312000,
      gainsMoreThanSpends: false,
      depletionMonths: null,
      swrFormatted: '3.80%',
      formatters: fmt,
    })).toBe('Withdrawing $5,000/mo net (3.80% SWR) lasts the full 40 yrs with $312,000 remaining.');
  });
});
