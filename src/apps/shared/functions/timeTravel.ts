import { contributionTypes, paymentTypes, withdrawalTypes } from 'moneyfunx';

import { GraphConfig, LineGraphContent } from '@/apps/shared/types/graph';

export type TimeTravelTone = 'default' | 'primary' | 'success' | 'warning';

export interface TimeTravelStat {
  label: string;
  value: string;
  sub?: string;
  tone?: TimeTravelTone;
}

export interface TimeTravelSeriesOption {
  id: string;
  label: string;
}

export interface TimeTravelFormatters {
  Money: (val: number | bigint) => string;
  Percent: (val: number) => string;
  Period: (period: number, asShortDate?: boolean) => string | number | Date;
  periodsAsDates: boolean;
  cymSuffix?: string;
}

export interface DebtonatePeriodSnapshot {
  period: number;
  totalPeriods: number;
  remainingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
  totalPaid: number;
  eradicatedPct: number;
  isPaidOff: boolean;
  remainingMonths: number;
}

export interface AppreciateCareerPeriodSnapshot {
  period: number;
  totalPeriods: number;
  balance: number;
  cumulativeContributions: number;
  cumulativeGrowth: number;
  contribShare: number;
  growthShare: number;
  monthlyPassive: number;
}

export interface AppreciateRetirementPeriodSnapshot {
  period: number;
  startPeriod: number;
  balance: number;
  cumulativeWithdrawals: number;
  cumulativeGrowth: number;
  monthlyNet: number;
  remainingPct: number;
  isDepleted: boolean;
}

export const formatScrubberPeriod = (
  period: number,
  periodsAsDates: boolean,
  formatPeriod: (p: number, asShortDate?: boolean) => string | number | Date
): string => {
  if (periodsAsDates) {
    return String(formatPeriod(period, true));
  }
  if (period === 0) return 'Month 0 (Start)';
  const years = Math.floor(period / 12);
  const months = period % 12;
  if (years === 0) return `Month ${period}`;
  if (months === 0) return `Month ${period} (Yr ${years})`;
  return `Month ${period} (Yr ${years}, Mo ${months})`;
};

export const resolveFocusedGraphLineIds = (
  graph: Pick<GraphConfig<LineGraphContent>, 'graphs'> | undefined,
  anchorId: string | null | undefined,
  seriesId: string | null | undefined
): Set<string> => {
  const lines = anchorId ? graph?.graphs?.[anchorId]?.lines : undefined;
  const lineKeys = lines && !Array.isArray(lines) ? Object.keys(lines) : [];
  if (lineKeys.length === 0) return new Set();

  if (seriesId) {
    if (lineKeys.includes(seriesId)) {
      return new Set([seriesId]);
    }
    const prefixedKeys = lineKeys.filter((key) => key.startsWith(`${seriesId}_`));
    if (prefixedKeys.length > 0) {
      return new Set(prefixedKeys);
    }
  }

  if (anchorId && lineKeys.includes(anchorId)) {
    return new Set([anchorId]);
  }

  if (lineKeys.includes('base')) {
    return new Set(['base']);
  }

  return new Set();
};

export const resolveGraphSeriesColor = (
  graph: Pick<GraphConfig<LineGraphContent>, 'color' | 'graphs'> | undefined,
  anchorId: string | null | undefined,
  seriesId: string | null | undefined
): string | null => {
  if (!graph || typeof graph.color !== 'function') return null;

  const focusedIds = Array.from(resolveFocusedGraphLineIds(graph, anchorId, seriesId));
  if (focusedIds.length > 0) {
    const colors = new Set(focusedIds.map((id) => graph.color(id)).filter(Boolean));
    if (colors.size === 1) {
      return Array.from(colors)[0];
    }
    if (seriesId) {
      return graph.color(seriesId) || Array.from(colors)[0] || null;
    }
    return Array.from(colors)[0] || null;
  }

  if (seriesId) {
    return graph.color(seriesId) || null;
  }

  const lines = anchorId ? graph.graphs?.[anchorId]?.lines : undefined;
  const lineKeys = lines && !Array.isArray(lines) ? Object.keys(lines) : [];
  if (lineKeys.length > 0) {
    return graph.color(lineKeys[0]) || null;
  }

  return null;
};

const DEPLETION_EPSILON = 0.01;

export const getDebtonatePeriodSnapshot = (
  startingBalance: number,
  schedule: paymentTypes.PaymentSchedule | null | undefined,
  period: number,
  nominalSchedule?: paymentTypes.PaymentSchedule | null
): DebtonatePeriodSnapshot => {
  const records = schedule?.amortizationSchedule || [];
  const totalPeriods = records.length;
  const clampedPeriod = Math.max(0, period);

  let remainingBalance = startingBalance;
  let cumulativePrincipal = 0;
  let cumulativeInterest = 0;

  if (clampedPeriod > 0 && totalPeriods > 0) {
    const endIdx = Math.min(clampedPeriod, totalPeriods);
    let principalCents = 0;
    let interestCents = 0;
    for (let i = 0; i < endIdx; i += 1) {
      principalCents += Math.round(Number(records[i].principal || 0) * 100);
      interestCents += Math.round(Number(records[i].interest || 0) * 100);
    }
    cumulativePrincipal = principalCents / 100;
    cumulativeInterest = interestCents / 100;
    remainingBalance = clampedPeriod >= totalPeriods
      ? 0
      : Math.max(0, Number(records[endIdx - 1].principalRemaining || 0));
  }

  const totalPaid = Math.round((cumulativePrincipal + cumulativeInterest) * 100) / 100;
  const isPaidOff = totalPeriods > 0 && clampedPeriod >= totalPeriods;

  let eradicatedPct = 100;
  if (startingBalance > 0) {
    if (clampedPeriod === 0) {
      eradicatedPct = 0;
    } else if (isPaidOff) {
      eradicatedPct = 100;
    } else if (nominalSchedule?.amortizationSchedule?.length) {
      const nomRecords = nominalSchedule.amortizationSchedule;
      const nomRemaining = clampedPeriod >= nomRecords.length
        ? 0
        : Math.max(0, Number(nomRecords[Math.min(clampedPeriod, nomRecords.length) - 1].principalRemaining || 0));
      eradicatedPct = Math.min(100, Math.max(0, ((startingBalance - nomRemaining) / startingBalance) * 100));
    } else {
      const lifetimePrincipal = Number(schedule?.lifetimePrincipal || 0);
      const isDeflatedSchedule = lifetimePrincipal > 0 && Math.abs(lifetimePrincipal - startingBalance) > 1;
      eradicatedPct = isDeflatedSchedule
        ? Math.min(100, Math.max(0, (cumulativePrincipal / lifetimePrincipal) * 100))
        : Math.min(100, Math.max(0, ((startingBalance - remainingBalance) / startingBalance) * 100));
    }
  }
  const remainingMonths = Math.max(0, totalPeriods - clampedPeriod);

  return {
    period: clampedPeriod,
    totalPeriods,
    remainingBalance,
    cumulativePrincipal,
    cumulativeInterest,
    totalPaid,
    eradicatedPct,
    isPaidOff,
    remainingMonths,
  };
};

export const getAppreciateCareerPeriodSnapshot = (
  startingBalance: number,
  schedule: contributionTypes.ContributionSchedule | null | undefined,
  period: number,
  swrRate = 0.04
): AppreciateCareerPeriodSnapshot => {
  const records = schedule?.amortizationSchedule || [];
  const totalPeriods = records.length;
  const clampedPeriod = Math.max(0, period);

  let balance = startingBalance;
  let cumulativeContributions = 0;
  let cumulativeGrowth = 0;

  if (clampedPeriod > 0 && totalPeriods > 0) {
    const endIdx = Math.min(clampedPeriod, totalPeriods);
    let contribCents = 0;
    let growthCents = 0;
    for (let i = 0; i < endIdx; i += 1) {
      contribCents += Math.round(Number(records[i].contribution || 0) * 100);
      growthCents += Math.round(Number(records[i].growth || 0) * 100);
    }
    cumulativeContributions = contribCents / 100;
    cumulativeGrowth = growthCents / 100;
    balance = Math.max(0, Number(records[endIdx - 1].currentBalance || 0));
  }

  const totalPrincipal = startingBalance + cumulativeContributions;
  const compositionTotal = totalPrincipal + Math.max(0, cumulativeGrowth);
  const contribShare = compositionTotal > 0
    ? Math.min(100, Math.max(0, (totalPrincipal / compositionTotal) * 100))
    : 0;
  const growthShare = compositionTotal > 0
    ? Math.min(100, Math.max(0, (Math.max(0, cumulativeGrowth) / compositionTotal) * 100))
    : 0;
  const monthlyPassive = (balance * swrRate) / 12;

  return {
    period: clampedPeriod,
    totalPeriods,
    balance,
    cumulativeContributions,
    cumulativeGrowth,
    contribShare,
    growthShare,
    monthlyPassive,
  };
};

export const getAppreciateRetirementPeriodSnapshot = (
  startPeriod: number,
  startingBalance: number,
  schedule: withdrawalTypes.WithdrawalSchedule | null | undefined,
  period: number
): AppreciateRetirementPeriodSnapshot => {
  const records = schedule?.amortizationSchedule || [];

  let balance = startingBalance;
  let cumulativeWithdrawals = 0;
  let cumulativeGrowth = 0;
  let monthlyNet = startingBalance > DEPLETION_EPSILON && records.length > 0
    ? Number(records[0].netAmount || 0)
    : 0;
  let isDepleted = false;

  if (period > startPeriod && records.length > 0) {
    let withdrawCents = 0;
    let growthCents = 0;
    let lastRec: withdrawalTypes.WithdrawalRecord | null = null;
    for (let i = 0; i < records.length; i += 1) {
      const rec = records[i];
      if (rec.period > period) break;
      withdrawCents += Math.round(Number(rec.withdrawal || 0) * 100);
      growthCents += Math.round(Number(rec.growth || 0) * 100);
      lastRec = rec;
    }
    cumulativeWithdrawals = withdrawCents / 100;
    cumulativeGrowth = growthCents / 100;
    if (lastRec) {
      balance = Math.max(0, Number(lastRec.currentBalance || 0));
      monthlyNet = Number(lastRec.netAmount || 0);
      isDepleted = balance <= DEPLETION_EPSILON && period >= lastRec.period;
      if (isDepleted) {
        balance = 0;
      }
    }
  }

  const remainingPct = startingBalance > 0
    ? Math.max(0, (balance / startingBalance) * 100)
    : 0;

  return {
    period,
    startPeriod,
    balance,
    cumulativeWithdrawals,
    cumulativeGrowth,
    monthlyNet,
    remainingPct,
    isDepleted,
  };
};

export interface DebtonateMilestoneInput {
  period: number;
  startingBalance: number;
  schedule: paymentTypes.PaymentSchedule;
  nominalSchedule?: paymentTypes.PaymentSchedule | null;
  loanPayoffPeriods?: { id: string; name: string; payoffPeriod: number }[];
  formatters: TimeTravelFormatters;
}

export const buildDebtonateTimeTravelStats = (
  input: DebtonateMilestoneInput
): TimeTravelStat[] => {
  const { period, startingBalance, schedule, nominalSchedule, loanPayoffPeriods = [], formatters } = input;
  const snap = getDebtonatePeriodSnapshot(startingBalance, schedule, period, nominalSchedule);
  const cym = formatters.cymSuffix || '';
  const principalTarget = Number(schedule?.lifetimePrincipal || 0) > 0
    ? Number(schedule.lifetimePrincipal)
    : startingBalance;

  const stats: TimeTravelStat[] = [
    {
      label: `Remaining Balance${cym}`,
      value: formatters.Money(snap.remainingBalance),
      sub: snap.isPaidOff ? '100% Debt-Free' : `${formatters.Percent(snap.eradicatedPct)} eradicated`,
      tone: snap.isPaidOff ? 'success' : 'default',
    },
    {
      label: `Principal Paid${cym}`,
      value: formatters.Money(snap.cumulativePrincipal),
      sub: `of ${formatters.Money(principalTarget)}`,
      tone: snap.cumulativePrincipal > 0 ? 'primary' : 'default',
    },
    {
      label: `Cumulative Interest${cym}`,
      value: formatters.Money(snap.cumulativeInterest),
      sub: `of ${formatters.Money(Number(schedule?.lifetimeInterest || 0))} total`,
      tone: 'default',
    },
  ];

  if (loanPayoffPeriods.length > 1) {
    const eliminated = loanPayoffPeriods.filter(
      (l) => l.payoffPeriod > 0 && snap.period >= l.payoffPeriod
    );
    const names = eliminated.map((l) => l.name).join(', ');
    stats.push({
      label: 'Loans Eliminated',
      value: `${eliminated.length} of ${loanPayoffPeriods.length}`,
      sub: eliminated.length > 0 ? names : 'None paid off yet',
      tone: eliminated.length === loanPayoffPeriods.length ? 'success' : eliminated.length > 0 ? 'primary' : 'default',
    });
  } else {
    stats.push({
      label: 'Payoff Progress',
      value: snap.isPaidOff ? 'Paid Off' : `${snap.remainingMonths} mo left`,
      sub: snap.totalPeriods > 0 ? `Payoff at ${formatters.periodsAsDates ? formatters.Period(snap.totalPeriods, true) : `mo ${snap.totalPeriods}`}` : '',
      tone: snap.isPaidOff ? 'success' : 'default',
    });
  }

  return stats;
};

export interface AppreciateCareerMilestoneInput {
  period: number;
  startingBalance: number;
  schedule: contributionTypes.ContributionSchedule;
  swrRate?: number;
  formatters: TimeTravelFormatters;
}

export const buildAppreciateCareerTimeTravelStats = (
  input: AppreciateCareerMilestoneInput
): TimeTravelStat[] => {
  const { period, startingBalance, schedule, swrRate = 0.04, formatters } = input;
  const snap = getAppreciateCareerPeriodSnapshot(startingBalance, schedule, period, swrRate);
  const cym = formatters.cymSuffix || '';

  return [
    {
      label: `Portfolio Balance${cym}`,
      value: formatters.Money(snap.balance),
      sub: `Start ${formatters.Money(startingBalance)}`,
      tone: 'primary',
    },
    {
      label: `Contributions${cym}`,
      value: formatters.Money(snap.cumulativeContributions),
      sub: `${formatters.Percent(snap.contribShare)} principal share`,
      tone: 'default',
    },
    {
      label: `Compound Growth${cym}`,
      value: formatters.Money(snap.cumulativeGrowth),
      sub: `${formatters.Percent(snap.growthShare)} of balance`,
      tone: snap.cumulativeGrowth > 0 ? 'success' : 'default',
    },
    {
      label: `Passive Income${cym}`,
      value: `${formatters.Money(snap.monthlyPassive)}/mo`,
      sub: `at ${formatters.Percent(swrRate * 100)} SWR`,
      tone: 'default',
    },
  ];
};

export interface AppreciateRetirementMilestoneInput {
  period: number;
  startPeriod: number;
  startingBalance: number;
  retirementTaxRate: number;
  schedule: withdrawalTypes.WithdrawalSchedule;
  formatters: TimeTravelFormatters;
}

export const buildAppreciateRetirementTimeTravelStats = (
  input: AppreciateRetirementMilestoneInput
): TimeTravelStat[] => {
  const { period, startPeriod, startingBalance, retirementTaxRate, schedule, formatters } = input;
  const snap = getAppreciateRetirementPeriodSnapshot(startPeriod, startingBalance, schedule, period);
  const cym = formatters.cymSuffix || '';

  return [
    {
      label: `Portfolio Balance${cym}`,
      value: formatters.Money(snap.balance),
      sub: snap.isDepleted ? 'Depleted' : `${formatters.Percent(snap.remainingPct)} of start`,
      tone: snap.isDepleted ? 'warning' : 'primary',
    },
    {
      label: `Cumulative Drawn${cym}`,
      value: formatters.Money(snap.cumulativeWithdrawals),
      sub: 'Gross withdrawals',
      tone: 'default',
    },
    {
      label: `Retirement Growth${cym}`,
      value: formatters.Money(snap.cumulativeGrowth),
      sub: 'Earned during drawdown',
      tone: snap.cumulativeGrowth > 0 ? 'success' : 'default',
    },
    {
      label: `Monthly Net Income${cym}`,
      value: `${formatters.Money(snap.isDepleted ? 0 : snap.monthlyNet)}/mo`,
      sub: snap.isDepleted ? 'Portfolio exhausted' : `after ${formatters.Percent(retirementTaxRate)} tax`,
      tone: snap.isDepleted ? 'warning' : 'default',
    },
  ];
};
