import { contributionTypes, paymentTypes, withdrawalTypes } from 'moneyfunx';

const ZERO_EPSILON = 1e-9;
const RATE_ZERO_SNAP = 1e-6;
const BISECTION_ITERATIONS = 70;
const MIN_PERIODIC_RATE = -0.9999;
const MAX_PERIODIC_RATE = 10.0;

/**
 * Evaluates NPV(r) = sum(cf[t] / (1 + r)^t) for r >= 0.
 * Since 1 / (1 + r) <= 1, powers never overflow even for 1,200+ periods.
 */
const evalNpvNonNegative = (cashFlows: number[], rate: number): number => {
  const inv = 1 / (1 + rate);
  let factor = 1;
  let total = 0;
  for (let t = 0; t < cashFlows.length; t += 1) {
    total += cashFlows[t] * factor;
    factor *= inv;
  }
  return total;
};

/**
 * Evaluates FV(r) = sum(cf[t] * (1 + r)^(N - t)) for -1 < r < 0.
 * Since 0 < 1 + r < 1, powers never overflow even for 1,200+ periods,
 * and FV(r) shares the exact same sign and roots as NPV(r).
 */
const evalFvNegative = (cashFlows: number[], rate: number): number => {
  const growth = 1 + rate;
  let total = 0;
  for (let t = 0; t < cashFlows.length; t += 1) {
    total = total * growth + cashFlows[t];
  }
  return total;
};

/**
 * Solves for the periodic Internal Rate of Return (IRR) of a sequence of
 * equally spaced cash flows (outflows negative, inflows positive).
 *
 * Returns null when there are fewer than 2 active periods or no sign change
 * between outflows and inflows.
 */
export function solvePeriodicIrr(cashFlows: number[]): number | null {
  let firstIdx = -1;
  let lastIdx = -1;
  let hasPositive = false;
  let hasNegative = false;

  for (let i = 0; i < cashFlows.length; i += 1) {
    const val = cashFlows[i];
    if (!Number.isFinite(val)) return null;
    if (Math.abs(val) > ZERO_EPSILON) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
      if (val > 0) hasPositive = true;
      if (val < 0) hasNegative = true;
    }
  }

  if (firstIdx === -1 || lastIdx <= firstIdx || !hasPositive || !hasNegative) {
    return null;
  }

  const trimmed = cashFlows.slice(firstIdx, lastIdx + 1);
  const npvAtZero = trimmed.reduce((sum, val) => sum + val, 0);

  if (Math.abs(npvAtZero) <= ZERO_EPSILON) {
    return 0;
  }

  // Standard single-sign-change schedule has cf[0] < 0 and inflows > 0 (NPV decreases with r).
  // Flip signs if cash flow convention is inverted so f(r) is decreasing across the root.
  const normalized = trimmed[0] > 0 ? trimmed.map((v) => -v) : trimmed;
  const f0 = trimmed[0] > 0 ? -npvAtZero : npvAtZero;

  if (f0 > 0) {
    // Root lies in (0, +inf)
    let lo = 0;
    let hi = 0.02;
    while (evalNpvNonNegative(normalized, hi) > 0 && hi < MAX_PERIODIC_RATE) {
      lo = hi;
      hi *= 2;
    }
    if (evalNpvNonNegative(normalized, hi) > 0) {
      return null;
    }
    for (let iter = 0; iter < BISECTION_ITERATIONS; iter += 1) {
      const mid = (lo + hi) / 2;
      if (evalNpvNonNegative(normalized, mid) > 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const result = (lo + hi) / 2;
    return Math.abs(result) < RATE_ZERO_SNAP ? 0 : result;
  }

  // f0 < 0: Root lies in (-1, 0) (e.g. real rate when inflation exceeds nominal rate)
  let hi = 0;
  let lo = -0.02;
  while (evalFvNegative(normalized, lo) < 0 && lo > MIN_PERIODIC_RATE) {
    hi = lo;
    lo = Math.max(MIN_PERIODIC_RATE, lo * 2);
  }
  if (evalFvNegative(normalized, lo) < 0) {
    return null;
  }
  for (let iter = 0; iter < BISECTION_ITERATIONS; iter += 1) {
    const mid = (lo + hi) / 2;
    if (evalFvNegative(normalized, mid) < 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const result = (lo + hi) / 2;
  return Math.abs(result) < RATE_ZERO_SNAP ? 0 : result;
}

/**
 * Evaluates total-paid-to-principal ratio f(r) = (N * r) / (1 - (1 + r)^(-N))
 * for an N-period level-payment amortizing loan without overflow for any N.
 */
const evalAmortizedTotalRatio = (rate: number, periods: number): number => {
  if (Math.abs(rate) <= ZERO_EPSILON) {
    return 1;
  }
  if (periods === 1) {
    return 1 + rate;
  }
  if (rate > 0) {
    const u = 1 / (1 + rate);
    const denom = 1 - Math.pow(u, periods);
    return (periods * rate) / denom;
  }
  const g = 1 + rate;
  const gPow = Math.pow(g, periods);
  return (-periods * rate * gPow) / (1 - gPow);
};

/**
 * Calculates the Baseline-Term Equivalent APR for a debt payment schedule:
 * the fixed APR over `baselinePeriods` that would produce the same total
 * amount paid (principal + interest) on `initialBalance`.
 *
 * - On a single nominal loan at minimum payment, recovers the loan's exact APR.
 * - With extra payments, drops in proportion to lifetime interest saved.
 * - In CYM (inflation-adjusted) mode, reflects real borrowing cost (including negative real rates).
 *
 * Returns a decimal rate (e.g. 0.0367 for 3.67%), or null when undefined.
 */
export function calculateEquivalentBaselineApr(
  initialBalance: number,
  schedule: paymentTypes.PaymentSchedule | null | undefined,
  baselinePeriods: number,
  periodsPerYear: number = 12
): number | null {
  const records = schedule?.amortizationSchedule;
  const effectivePeriods = baselinePeriods > 0 ? baselinePeriods : (records?.length || 0);
  if (!records || records.length === 0 || !(initialBalance > ZERO_EPSILON) || effectivePeriods <= 0) {
    return null;
  }

  const totalPaid = Number(schedule.lifetimePrincipal || 0) + Number(schedule.lifetimeInterest || 0);
  if (!(totalPaid > ZERO_EPSILON)) {
    return null;
  }

  const targetRatio = totalPaid / initialBalance;
  if (Math.abs(targetRatio - 1) <= ZERO_EPSILON) {
    return 0;
  }

  if (effectivePeriods === 1) {
    const annualRate = (targetRatio - 1) * periodsPerYear;
    return Math.abs(annualRate) < RATE_ZERO_SNAP ? 0 : annualRate;
  }

  if (targetRatio > 1) {
    let lo = 0;
    let hi = 0.02;
    while (evalAmortizedTotalRatio(hi, effectivePeriods) < targetRatio && hi < MAX_PERIODIC_RATE) {
      lo = hi;
      hi *= 2;
    }
    if (evalAmortizedTotalRatio(hi, effectivePeriods) < targetRatio) {
      return null;
    }
    for (let iter = 0; iter < BISECTION_ITERATIONS; iter += 1) {
      const mid = (lo + hi) / 2;
      if (evalAmortizedTotalRatio(mid, effectivePeriods) < targetRatio) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const annualRate = ((lo + hi) / 2) * periodsPerYear;
    return Math.abs(annualRate) < RATE_ZERO_SNAP ? 0 : annualRate;
  }

  // targetRatio < 1 (e.g., real CYM total paid < original principal because inflation exceeded APR)
  let hi = 0;
  let lo = -0.02;
  while (evalAmortizedTotalRatio(lo, effectivePeriods) > targetRatio && lo > MIN_PERIODIC_RATE) {
    hi = lo;
    lo = Math.max(MIN_PERIODIC_RATE, lo * 2);
  }
  if (evalAmortizedTotalRatio(lo, effectivePeriods) > targetRatio) {
    return null;
  }
  for (let iter = 0; iter < BISECTION_ITERATIONS; iter += 1) {
    const mid = (lo + hi) / 2;
    if (evalAmortizedTotalRatio(mid, effectivePeriods) > targetRatio) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const annualRate = ((lo + hi) / 2) * periodsPerYear;
  return Math.abs(annualRate) < RATE_ZERO_SNAP ? 0 : annualRate;
}

/**
 * Calculates the realized annualized Effective Growth Rate (MWRR / IRR * periodsPerYear)
 * for a career accumulation contribution schedule.
 *
 * Respects `accrueBeforeContribution` timing so single-instrument nominal schedules
 * recover the exact expected return without timing distortion.
 */
export function calculateEffectiveGrowthRate(
  initialBalance: number,
  schedule: contributionTypes.ContributionSchedule | null | undefined,
  accrueBeforeContribution: boolean = true,
  periodsPerYear: number = 12
): number | null {
  const records = schedule?.amortizationSchedule;
  if (!records || records.length === 0) {
    return null;
  }

  const cashFlows = new Array<number>(records.length + 1).fill(0);
  cashFlows[0] = -Math.max(0, initialBalance);

  for (let i = 0; i < records.length; i += 1) {
    const contribution = Number(records[i].contribution || 0);
    if (accrueBeforeContribution) {
      // Growth accrues before the contribution is added at end of period (t = i + 1)
      cashFlows[i + 1] -= contribution;
    } else {
      // Contribution is added at start of period (t = i) before growth accrues
      cashFlows[i] -= contribution;
    }
  }

  const endingBalance = Number(records[records.length - 1]?.currentBalance || 0);
  cashFlows[records.length] += endingBalance;

  const periodicIrr = solvePeriodicIrr(cashFlows);
  if (periodicIrr === null) return null;
  const annualRate = periodicIrr * periodsPerYear;
  return Math.abs(annualRate) < RATE_ZERO_SNAP ? 0 : annualRate;
}

/**
 * Calculates the realized annualized Effective Growth Rate (MWRR / IRR * periodsPerYear)
 * for a retirement drawdown withdrawal schedule.
 *
 * Uses gross periodic withdrawals and ending portfolio balance against starting retirement capital.
 */
export function calculateEffectiveWithdrawalGrowthRate(
  startingBalance: number,
  schedule: withdrawalTypes.WithdrawalSchedule | null | undefined,
  accrueBeforeWithdrawal: boolean = true,
  periodsPerYear: number = 12
): number | null {
  const records = schedule?.amortizationSchedule;
  if (!records || records.length === 0 || !(startingBalance > ZERO_EPSILON)) {
    return null;
  }

  const cashFlows = new Array<number>(records.length + 1).fill(0);
  cashFlows[0] = -startingBalance;

  for (let i = 0; i < records.length; i += 1) {
    const withdrawal = Number(records[i].withdrawal || 0);
    if (accrueBeforeWithdrawal) {
      // Growth accrues before withdrawal is taken at end of period (t = i + 1)
      cashFlows[i + 1] += withdrawal;
    } else {
      // Withdrawal is taken at start of period (t = i) before growth accrues
      cashFlows[i] += withdrawal;
    }
  }

  const endingBalance = Number(records[records.length - 1]?.currentBalance || 0);
  cashFlows[records.length] += endingBalance;

  const periodicIrr = solvePeriodicIrr(cashFlows);
  if (periodicIrr === null) return null;
  const annualRate = periodicIrr * periodsPerYear;
  return Math.abs(annualRate) < RATE_ZERO_SNAP ? 0 : annualRate;
}
