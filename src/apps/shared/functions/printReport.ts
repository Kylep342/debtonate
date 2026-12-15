export interface DebtonateAnnualRow {
  year: number;
  startPeriod: number;
  endPeriod: number;
  annualPayment: number;
  annualPrincipal: number;
  annualInterest: number;
  endingBalance: number;
  milestones: string[];
}

export interface AppreciateAnnualRow {
  year: number;
  startPeriod: number;
  endPeriod: number;
  annualFlow: number;
  annualGrowth: number;
  endingBalance: number;
  milestones: string[];
}

export interface LoanPayoffMilestone {
  name: string;
  payoffPeriod: number;
}

const toCents = (value: number | bigint | undefined): bigint => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0n;
  return BigInt(Math.round(num * 100));
};

const fromCents = (cents: bigint): number => Number(cents) / 100;

/**
 * Aggregates a monthly Debtonate amortization schedule into year-by-year rows
 * using integer-cent BigInt accumulation to avoid floating-point drift.
 */
export function buildDebtonateAnnualSummary(
  records: ReadonlyArray<{
    period: number;
    principal: number | bigint;
    interest: number | bigint;
    principalRemaining: number | bigint;
  }>,
  loanPayoffs: ReadonlyArray<LoanPayoffMilestone> = [],
  periodsPerYear: number = 12,
): DebtonateAnnualRow[] {
  if (!records || records.length === 0) return [];
  const step = Math.max(1, Math.floor(periodsPerYear));
  const rows: DebtonateAnnualRow[] = [];

  for (let i = 0; i < records.length; i += step) {
    const chunk = records.slice(i, i + step);
    const year = Math.floor(i / step) + 1;
    const startPeriod = chunk[0].period;
    const endPeriod = chunk[chunk.length - 1].period;

    let principalCents = 0n;
    let interestCents = 0n;
    chunk.forEach((rec) => {
      principalCents += toCents(rec.principal);
      interestCents += toCents(rec.interest);
    });

    const endingBalanceCents = toCents(chunk[chunk.length - 1].principalRemaining);
    const paidOffNames = loanPayoffs
      .filter((lp) => lp.payoffPeriod >= startPeriod && lp.payoffPeriod <= endPeriod)
      .map((lp) => lp.name);

    const milestones: string[] = [];
    if (paidOffNames.length > 0) {
      milestones.push(`Paid off: ${paidOffNames.join(', ')}`);
    }
    if (endingBalanceCents <= 0n && i + step >= records.length) {
      milestones.push('Debt-free');
    }

    rows.push({
      year,
      startPeriod,
      endPeriod,
      annualPayment: fromCents(principalCents + interestCents),
      annualPrincipal: fromCents(principalCents),
      annualInterest: fromCents(interestCents),
      endingBalance: fromCents(endingBalanceCents),
      milestones,
    });
  }

  return rows;
}

/**
 * Aggregates a monthly Appreciate career or retirement schedule into year-by-year rows
 * using integer-cent BigInt accumulation.
 */
export function buildAppreciateAnnualSummary(
  records: ReadonlyArray<{
    period: number;
    contribution?: number | bigint;
    withdrawal?: number | bigint;
    growth: number | bigint;
    currentBalance: number | bigint;
  }>,
  options: {
    isRetirement: boolean;
    periodsPerYear?: number;
    crossoverPeriod?: number | null;
  },
): AppreciateAnnualRow[] {
  if (!records || records.length === 0) return [];
  const step = Math.max(1, Math.floor(options.periodsPerYear ?? 12));
  const rows: AppreciateAnnualRow[] = [];
  let depletedAnnounced = false;

  for (let i = 0; i < records.length; i += step) {
    const chunk = records.slice(i, i + step);
    const year = Math.floor(i / step) + 1;
    const startPeriod = chunk[0].period;
    const endPeriod = chunk[chunk.length - 1].period;

    let flowCents = 0n;
    let growthCents = 0n;
    chunk.forEach((rec) => {
      flowCents += toCents(options.isRetirement ? rec.withdrawal : rec.contribution);
      growthCents += toCents(rec.growth);
    });

    const endingBalanceCents = toCents(chunk[chunk.length - 1].currentBalance);
    const milestones: string[] = [];

    if (
      !options.isRetirement
      && typeof options.crossoverPeriod === 'number'
      && options.crossoverPeriod >= startPeriod
      && options.crossoverPeriod <= endPeriod
    ) {
      milestones.push('Crossover reached');
    }

    if (options.isRetirement && !depletedAnnounced && endingBalanceCents <= 0n) {
      milestones.push('Portfolio depleted');
      depletedAnnounced = true;
    }

    rows.push({
      year,
      startPeriod,
      endPeriod,
      annualFlow: fromCents(flowCents),
      annualGrowth: fromCents(growthCents),
      endingBalance: fromCents(endingBalanceCents),
      milestones,
    });
  }

  return rows;
}

/**
 * Triggers the browser's print / Save as PDF dialog after running an optional pre-print hook
 * (such as closing open modal overlays).
 */
export function triggerPrintReport(beforePrint?: () => void): boolean {
  if (beforePrint) {
    beforePrint();
  }
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
    return true;
  }
  return false;
}
