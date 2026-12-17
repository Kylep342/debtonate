export interface HeadlineFormatters {
  Money: (amount: number | bigint) => string;
  cymSuffix: string;
}

export const formatDurationMonths = (totalMonths: number): string => {
  const safe = Math.max(0, Math.round(totalMonths));
  const years = Math.floor(safe / 12);
  const months = safe % 12;
  const yrStr = years > 0 ? `${years} ${years === 1 ? 'yr' : 'yrs'}` : '';
  const moStr = months > 0 ? `${months} ${months === 1 ? 'mo' : 'mos'}` : '';
  if (yrStr && moStr) return `${yrStr} ${moStr}`;
  return yrStr || moStr || '0 mos';
};

export interface DebtonateHeadlineInput {
  isRefinancingPhase: boolean;
  isDefaultBudget: boolean;
  extraMonthlyPayment: number;
  totalMonthlyPayment: number;
  selectedPayoffMonths: number;
  selectedLifetimeInterest: number;
  baselinePayoffMonths: number;
  baselineLifetimeInterest: number;
  refinanceOffers?: Array<{
    name: string;
    payoffMonths: number;
    lifetimeInterest: number;
  }>;
  formatters: HeadlineFormatters;
}

export const buildDebtonateHeadlineTakeaway = (
  input: DebtonateHeadlineInput,
): string => {
  const { formatters } = input;
  const cym = formatters.cymSuffix;

  if (input.isRefinancingPhase) {
    const offers = input.refinanceOffers || [];
    if (offers.length === 0) {
      return 'Add a refinancing offer to compare interest savings and payoff timelines against your current loan.';
    }
    const best = offers.reduce((acc, cur) =>
      cur.lifetimeInterest < acc.lifetimeInterest ? cur : acc,
    );
    const interestSaved = Math.round((input.baselineLifetimeInterest - best.lifetimeInterest) * 100) / 100;
    const monthsSaved = input.baselinePayoffMonths - best.payoffMonths;
    if (interestSaved > 0) {
      const timeClause = monthsSaved > 0
        ? ` and cuts ${formatDurationMonths(monthsSaved)} off your payoff`
        : '';
      return `Best refinance (${best.name}) saves ${formatters.Money(interestSaved)} in interest${cym}${timeClause}.`;
    }
    if (monthsSaved > 0) {
      return `Fastest refinance (${best.name}) cuts ${formatDurationMonths(monthsSaved)} off your payoff, though total interest is not lower.`;
    }
    return 'None of your refinancing offers reduce total interest compared to your current loan terms.';
  }

  if (!input.isDefaultBudget && input.extraMonthlyPayment > 0) {
    const monthsSaved = Math.max(0, input.baselinePayoffMonths - input.selectedPayoffMonths);
    const interestSaved = Math.max(
      0,
      Math.round((input.baselineLifetimeInterest - input.selectedLifetimeInterest) * 100) / 100,
    );
    if (monthsSaved > 0 && interestSaved > 0) {
      return `Adding ${formatters.Money(input.extraMonthlyPayment)}/mo (${formatters.Money(input.totalMonthlyPayment)}/mo total) gets you debt-free ${formatDurationMonths(monthsSaved)} sooner and saves ${formatters.Money(interestSaved)} in interest${cym}.`;
    }
    if (interestSaved > 0) {
      return `Adding ${formatters.Money(input.extraMonthlyPayment)}/mo saves ${formatters.Money(interestSaved)} in interest${cym}, finishing in ${formatDurationMonths(input.selectedPayoffMonths)}.`;
    }
  }

  return `At ${formatters.Money(input.totalMonthlyPayment)}/mo, you'll be debt-free in ${formatDurationMonths(input.selectedPayoffMonths)} with ${formatters.Money(input.selectedLifetimeInterest)} in total interest${cym}.`;
};

export interface AppreciateCareerHeadlineInput {
  isDefaultBudget: boolean;
  monthlyContribution: number;
  yearsToContribute: number;
  endingBalance: number;
  baselineEndingBalance: number;
  steadyStateMonthlyWithdrawal: number;
  formatters: HeadlineFormatters;
}

export const buildAppreciateCareerHeadlineTakeaway = (
  input: AppreciateCareerHeadlineInput,
): string => {
  const { formatters } = input;
  const cym = formatters.cymSuffix;
  const extraNetWorth = Math.round((input.endingBalance - input.baselineEndingBalance) * 100) / 100;
  const horizonLabel = `${input.yearsToContribute} ${input.yearsToContribute === 1 ? 'yr' : 'yrs'}`;
  const incomeClause = input.steadyStateMonthlyWithdrawal > 0
    ? ` - about ${formatters.Money(input.steadyStateMonthlyWithdrawal)}/mo in sustainable income${cym}`
    : '';

  if (!input.isDefaultBudget && extraNetWorth > 0) {
    return `Investing ${formatters.Money(input.monthlyContribution)}/mo grows to ${formatters.Money(input.endingBalance)}${cym} in ${horizonLabel} (+${formatters.Money(extraNetWorth)} over baseline)${incomeClause}.`;
  }

  return `At ${formatters.Money(input.monthlyContribution)}/mo, your portfolio grows to ${formatters.Money(input.endingBalance)}${cym} in ${horizonLabel}${incomeClause}.`;
};

export interface AppreciateRetirementHeadlineInput {
  monthlyNetWithdrawal: number;
  yearsToSpend: number;
  endingBalance: number;
  gainsMoreThanSpends: boolean;
  depletionMonths: number | null;
  swrFormatted: string;
  formatters: HeadlineFormatters;
}

export const buildAppreciateRetirementHeadlineTakeaway = (
  input: AppreciateRetirementHeadlineInput,
): string => {
  const { formatters } = input;
  const cym = formatters.cymSuffix;
  const swrClause = input.swrFormatted && input.swrFormatted !== '-' ? ` (${input.swrFormatted} SWR)` : '';
  const horizonLabel = `${input.yearsToSpend} ${input.yearsToSpend === 1 ? 'yr' : 'yrs'}`;

  if (input.gainsMoreThanSpends) {
    return `Withdrawing ${formatters.Money(input.monthlyNetWithdrawal)}/mo net${swrClause} is sustainable indefinitely - your portfolio keeps growing over ${horizonLabel}.`;
  }

  if (input.depletionMonths !== null) {
    const shortfall = Math.max(0, input.yearsToSpend * 12 - input.depletionMonths);
    const shortfallClause = shortfall > 0
      ? ` (${formatDurationMonths(shortfall)} short of your ${horizonLabel} goal)`
      : '';
    return `Withdrawing ${formatters.Money(input.monthlyNetWithdrawal)}/mo net${swrClause} lasts ${formatDurationMonths(input.depletionMonths)}${shortfallClause}.`;
  }

  return `Withdrawing ${formatters.Money(input.monthlyNetWithdrawal)}/mo net${swrClause} lasts the full ${horizonLabel} with ${formatters.Money(input.endingBalance)}${cym} remaining.`;
};
