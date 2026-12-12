export interface GlossaryEntry {
  id: string;
  title: string;
  category: 'debt' | 'investing' | 'shared';
  definition: string;
  formula?: string;
  strategyTip?: string;
}

export interface GlossaryTextSegment {
  text: string;
  targetId?: string;
}

const REFERENCE_PATTERN = /\[\[([a-zA-Z0-9_-]+)(?:\|([^\]]+))?\]\]/g;

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  // Debtonate (Debt)
  {
    id: 'principal',
    title: 'Principal',
    category: 'debt',
    definition: 'The amount borrowed from a lender, excluding interest charges and fees.',
    strategyTip: 'Every dollar paid above your [[minimumPayment|Minimum Payment]] directly reduces principal and compounds future interest savings.',
  },
  {
    id: 'interestRate',
    title: 'Interest Rate (APR)',
    category: 'debt',
    definition: 'The annual percentage rate charged by a lender on unpaid [[principal|Principal]], before monthly compounding.',
    formula: 'Monthly Interest = (Current Balance * APR) ÷ 12',
  },
  {
    id: 'effectiveApr',
    title: 'Effective APR (Portfolio Baseline APR)',
    category: 'debt',
    definition: 'The fixed [[interestRate|APR]] over your baseline payoff term that produces the same nominal [[totalPaid|Total Paid]] across all active loans on the All Loans card.',
    formula: 'Total Paid ÷ Principal = (N * r) ÷ (1 - (1 + r)^(-N)); Effective APR = r * 12',
    strategyTip: 'Matches your Minimum Budget\'s nominal [[effectiveInterestRate|Effective Interest Rate]] and serves as the break-even APR when evaluating a full-term debt consolidation or [[refinancing|Refinancing]] offer.',
  },
  {
    id: 'effectiveInterestRate',
    title: 'Effective Interest Rate (Baseline-Term Equivalent APR)',
    category: 'debt',
    definition: 'The fixed [[interestRate|APR]] over your baseline payoff term that would produce the same [[totalPaid|Total Paid]] as this budget. Reflects real cost when [[purchasingPower|CYM]] mode is enabled.',
    formula: 'Total Paid ÷ Principal = (N * r) ÷ (1 - (1 + r)^(-N)); Effective APR = r * 12',
    strategyTip: 'Even on a single fixed-rate loan, paying extra each month cuts years off the schedule and sharply lowers your Effective Interest Rate.',
  },
  {
    id: 'minimumPayment',
    title: 'Minimum Payment',
    category: 'debt',
    definition: 'The lowest monthly payment required to keep a loan current and pay it off within its [[term|Loan Term]].',
    strategyTip: 'Paying only the minimum maximizes [[lifetimeInterest|Lifetime Interest]] and stretches out your [[debtFreeDate|Debt Free Date]].',
  },
  {
    id: 'currentBalance',
    title: 'Current Balance',
    category: 'debt',
    definition: 'The remaining unpaid [[principal|Principal]] owed on a loan today.',
  },
  {
    id: 'term',
    title: 'Loan Term',
    category: 'debt',
    definition: 'The scheduled length of time (in years or months) over which a loan is set to be repaid.',
  },
  {
    id: 'lifetimeInterest',
    title: 'Lifetime Interest',
    category: 'debt',
    definition: 'Total interest paid over the full [[amortization|Amortization]] schedule until the debt reaches zero.',
    strategyTip: 'Even small increases above your [[minimumPayment|Minimum Payment]] produce an outsized drop in Lifetime Interest.',
  },
  {
    id: 'lifetimePrincipal',
    title: 'Lifetime Principal',
    category: 'debt',
    definition: 'Total borrowed [[principal|Principal]] repaid across all scheduled payments.',
  },
  {
    id: 'totalPaid',
    title: 'Total Paid',
    category: 'debt',
    definition: 'The full cash outflow required to eliminate a debt: [[lifetimePrincipal|Lifetime Principal]] plus [[lifetimeInterest|Lifetime Interest]] and any upfront fees.',
    formula: 'Total Paid = Principal + Lifetime Interest + Fees',
  },
  {
    id: 'amortization',
    title: 'Amortization',
    category: 'debt',
    definition: 'Paying down debt through scheduled payments where early payments are mostly interest and later payments shift primarily to [[principal|Principal]].',
  },
  {
    id: 'snowball',
    title: 'Snowball Method',
    category: 'debt',
    definition: 'A repayment strategy that pays the [[minimumPayment|Minimum Payment]] on every debt and directs all extra budget to the smallest [[currentBalance|Current Balance]] first.',
    strategyTip: 'Best for motivation: clearing small debts quickly delivers fast psychological wins that build momentum.',
  },
  {
    id: 'avalanche',
    title: 'Avalanche Method',
    category: 'debt',
    definition: 'A repayment strategy that pays the [[minimumPayment|Minimum Payment]] on every debt and directs all extra budget to the highest [[interestRate|APR]] first.',
    strategyTip: 'Mathematically optimal: minimizes [[lifetimeInterest|Lifetime Interest]] and reaches your [[debtFreeDate|Debt Free Date]] fastest.',
  },
  {
    id: 'reducePayments',
    title: 'Reduce Payments',
    category: 'debt',
    definition: 'An option that lowers your monthly debt budget by a loan\'s [[minimumPayment|Minimum Payment]] once that loan is paid off, instead of rolling it into remaining loans.',
    strategyTip: 'Leaving this disabled (default) rolls freed payments into the next debt, accelerating payoff automatically.',
  },
  {
    id: 'refinancing',
    title: 'Refinancing',
    category: 'debt',
    definition: 'Replacing an existing loan with a new loan that has a different [[interestRate|APR]], [[term|Loan Term]], or fee structure.',
    strategyTip: 'Verify that [[lifetimeInterest|Lifetime Interest]] savings outweigh upfront origination or closing fees.',
  },
  {
    id: 'debtFreeDate',
    title: 'Debt Free Date',
    category: 'debt',
    definition: 'The projected month or period when every loan\'s [[currentBalance|Current Balance]] reaches zero.',
  },
  {
    id: 'cumulativeInterest',
    title: 'Cumulative Interest vs. Principal',
    category: 'debt',
    definition: 'Tracks running [[lifetimeInterest|Lifetime Interest]] against original [[principal|Principal]] to show if and when borrowing costs exceed the amount borrowed.',
    strategyTip: 'On long-term high-APR loans, cumulative interest paid can easily surpass 100% of principal under [[minimumPayment|Minimum Payment]] schedules.',
  },
  {
    id: 'paymentWorthAtPayoff',
    title: 'Payment Worth at Payoff (CYM) & Payment Value | Time',
    category: 'debt',
    definition: 'The real [[purchasingPower|CYM]] value of a fixed nominal monthly debt payment as [[inflationRate|Inflation]] erodes its burden over time.',
    formula: 'Real Payment(t) = Nominal Monthly Payment ÷ Price Index(t)',
    strategyTip: 'Under positive inflation, later payments on fixed-rate debt cost significantly less in today\'s dollars than early payments.',
  },
  {
    id: 'percentPaymentPrincipal',
    title: 'Percent of Payment as Principal',
    category: 'debt',
    definition: 'The share of each monthly payment applied to [[principal|Principal]] rather than interest across your [[amortization|Amortization]] timeline.',
    formula: 'Principal Share (%) = (Monthly Principal ÷ Total Monthly Payment) * 100',
    strategyTip: 'Extra monthly payments lift this curve immediately so more of every dollar eliminates debt.',
  },
  {
    id: 'paymentRounding',
    title: 'Payment Rounding',
    category: 'debt',
    definition: 'An option that rounds your monthly debt budget up to a clean increment (such as $25, $50, or $100) and applies the extra directly to [[principal|Principal]].',
    strategyTip: 'Rounding up creates effortless extra payments that pull your [[debtFreeDate|Debt Free Date]] closer.',
  },

  // Appreciate (Investing)
  {
    id: 'investingBalance',
    title: 'Current Balance (Asset)',
    category: 'investing',
    definition: 'The current market value held in an investment account or portfolio.',
  },
  {
    id: 'annualRateReturn',
    title: 'Annual Rate of Return',
    category: 'investing',
    definition: 'The expected yearly percentage return generated by an investment account.',
  },
  {
    id: 'effectiveGrowthRate',
    title: 'Effective Growth Rate (IRR / MWRR)',
    category: 'investing',
    definition: 'The realized annualized money-weighted return across a contribution or [[drawdown|Withdrawal]] schedule. Captures multi-account return mix, [[annualLimit|Contribution Limit]] spillover, withdrawal timing, and [[purchasingPower|CYM]] inflation drag.',
    formula: 'NPV(r) = ∑(CashFlow_t ÷ (1 + r)^t) = 0; Effective Growth Rate = r * 12',
    strategyTip: 'Enable [[purchasingPower|CYM]] mode to see your true real growth rate after inflation.',
  },
  {
    id: 'annualLimit',
    title: 'Annual Contribution Limit',
    category: 'investing',
    definition: 'The yearly maximum contribution allowed into a tax-advantaged account (such as a 401k, IRA, or HSA).',
    strategyTip: 'Maxing tax-advantaged accounts shields [[lifetimeGrowth|Lifetime Growth]] from annual capital gains and dividend taxes.',
  },
  {
    id: 'maxContribution',
    title: 'Max Monthly Contribution',
    category: 'investing',
    definition: 'The monthly deposit required to reach an account\'s [[annualLimit|Annual Contribution Limit]] evenly across 12 months.',
    formula: 'Max Monthly = Annual Limit ÷ 12',
  },
  {
    id: 'lifetimeGrowth',
    title: 'Lifetime Growth (Compound Gains)',
    category: 'investing',
    definition: 'Total investment gains, dividends, and interest earned across the simulation horizon.',
    strategyTip: 'Over long horizons, compound growth eventually exceeds your [[lifetimeContribution|Lifetime Contribution]].',
  },
  {
    id: 'lifetimeContribution',
    title: 'Lifetime Contribution',
    category: 'investing',
    definition: 'Total out-of-pocket capital deposited into your portfolio during the career accumulation phase.',
  },
  {
    id: 'inflationIndexedCashflows',
    title: 'Inflation-Indexed Cashflows & Limits',
    category: 'investing',
    definition: 'Automatically scales career contributions, [[annualLimit|Annual Contribution Limits]], or retirement [[drawdown|Withdrawals]] with [[inflationRate|Inflation]] to maintain constant [[purchasingPower|Purchasing Power]].',
    formula: 'Nominal Cashflow(t) = Real Base Amount * Price Index(t)',
    strategyTip: 'Indexing retirement spending to inflation prevents gradual lifestyle erosion over multi-decade retirements.',
  },
  {
    id: 'retirementBalance',
    title: 'Retirement Starting Balance',
    category: 'investing',
    definition: 'Projected portfolio value at the end of the career phase, serving as starting capital for retirement [[drawdown|Withdrawals]].',
  },
  {
    id: 'endingBalance',
    title: 'Ending Balance',
    category: 'investing',
    definition: 'The portfolio capital left at the end of the retirement spending horizon.',
    strategyTip: 'An ending balance near zero indicates full decumulation; a positive balance represents a remaining legacy.',
  },
  {
    id: 'drawdown',
    title: 'Drawdown / Withdrawal',
    category: 'investing',
    definition: 'Scheduled periodic distributions taken from your [[retirementBalance|Retirement Starting Balance]] to fund retirement spending.',
  },
  {
    id: 'retirementTaxRate',
    title: 'Retirement Tax Rate (Gross vs. Net Withdrawal)',
    category: 'investing',
    definition: 'The estimated effective tax rate applied to retirement [[drawdown|Withdrawals]]. Delivering your target after-tax net income requires a larger gross pre-tax distribution.',
    formula: 'Gross Withdrawal = Desired Net Income ÷ (1 - Tax Rate)',
    strategyTip: 'Diversifying across tax-free (Roth) and pre-tax accounts can lower your effective tax rate and reduce gross drawdown.',
  },
  {
    id: 'growthEfficiencyRatio',
    title: 'Growth / Contribution & Growth / Initial Ratios',
    category: 'investing',
    definition: 'Efficiency multipliers comparing [[lifetimeGrowth|Lifetime Growth]] against either [[lifetimeContribution|Lifetime Contribution]] (Career phase) or [[retirementBalance|Retirement Starting Balance]] (Retirement phase).',
    formula: 'Growth Ratio = Lifetime Growth ÷ Lifetime Contributions (or Starting Balance)',
    strategyTip: 'A ratio above 1.0x means compound returns generated more wealth than the capital put in.',
  },
  {
    id: 'accrueTiming',
    title: 'Accrue Before Contribution',
    category: 'investing',
    definition: 'Controls monthly calculation order: when enabled, investment growth accrues on the opening balance before that month\'s deposit is added.',
  },
  {
    id: 'crossoverPoint',
    title: 'Crossover Point',
    category: 'investing',
    definition: 'The milestone where monthly investment growth equals or exceeds your monthly contribution.',
    formula: 'Monthly Investment Growth >= Monthly Contribution',
    strategyTip: 'Before the crossover point, savings rate drives wealth; after it, [[lifetimeGrowth|Compound Growth]] takes over.',
  },
  {
    id: 'safeWithdrawalRate',
    title: 'Safe Withdrawal Rate (SWR) / 4% Rule',
    category: 'investing',
    definition: 'The initial annual gross [[drawdown|Withdrawal]] expressed as a percentage of your [[retirementBalance|Retirement Starting Balance]], benchmarked against historical 30-year survival rates.',
    formula: 'SWR (%) = (Annual Gross Withdrawal ÷ Initial Retirement Nest Egg) * 100',
    strategyTip: 'Rates <= 3.5% are conservative/safe, 4.0% is the standard Trinity Study benchmark, 4.5% - 5.5% warrant caution, and > 5.5% carry high depletion risk.',
  },
  {
    id: 'steadyStateWithdrawal',
    title: 'Steady-State Withdrawal',
    category: 'investing',
    definition: 'The constant monthly [[drawdown|Withdrawal]] that smoothly spends your [[retirementBalance|Retirement Starting Balance]] down to zero over your retirement horizon.',
    formula: 'Monthly PMT = Present Value * [r(1 + r)^N ÷ ((1 + r)^N - 1)]',
    strategyTip: 'Unlike a fixed [[safeWithdrawalRate|SWR]], steady-state withdrawal plans for intentional decumulation down to zero.',
  },
  {
    id: 'escapeVelocity',
    title: 'Escape Velocity',
    category: 'investing',
    definition: 'The inflection where periodic portfolio growth consistently outpaces deposits, creating self-sustaining wealth expansion beyond the [[crossoverPoint|Crossover Point]].',
    strategyTip: 'Tracking monthly return versus monthly deposit shows when portfolio yield dwarfs paycheck savings.',
  },
  {
    id: 'longevityEnvelope',
    title: 'Longevity Envelope (Market Sensitivity)',
    category: 'investing',
    definition: 'Stress-tests portfolio survival across Bull (+2%), Base (expected), and Bear (-2%) [[annualRateReturn|Annual Rate of Return]] trajectories.',
    strategyTip: 'Checking your spending plan against bear market paths guards against sequence-of-returns risk early in retirement.',
  },
  {
    id: 'yieldVsDrawdown',
    title: 'Periodic Yield vs. Drawdown',
    category: 'investing',
    definition: 'Compares monthly investment return against gross monthly [[drawdown|Withdrawal]] during retirement.',
    formula: 'Net Cash Flow = Monthly Yield - Gross Monthly Withdrawal',
    strategyTip: 'When yield exceeds withdrawal, capital grows; when withdrawal exceeds yield, your balance is actively drawn down.',
  },
  {
    id: 'passiveIncome',
    title: 'Passive Monthly Income (FI Metric)',
    category: 'investing',
    definition: 'Estimated net monthly cash flow your portfolio could generate under the [[safeWithdrawalRate|4% Rule]] after [[retirementTaxRate|Retirement Taxes]], compared against your target monthly income.',
    formula: 'Passive Income = (Portfolio Balance * 4% ÷ 12) * (1 - Tax Rate)',
    strategyTip: 'Reaching the point where passive income covers your desired retirement spending marks Financial Independence (FI).',
  },

  // Shared
  {
    id: 'purchasingPower',
    title: 'Purchasing Power (CYM / Inflation Lens)',
    category: 'shared',
    definition: 'Current Year Money (CYM): discounts future nominal cashflows and balances by cumulative [[inflationRate|Inflation]] back to today\'s price level across debt, career savings, and retirement spending.',
    formula: 'Real Value = Nominal Value ÷ Price Index(t)',
    strategyTip: 'Toggle Inflation Adjustment in Options (Display) to compare real debt burden, real [[effectiveGrowthRate|Effective Growth Rate]], and real retirement longevity consistently.',
  },
  {
    id: 'inflationRate',
    title: 'Inflation Rate & Cadence',
    category: 'shared',
    definition: 'The annual inflation rate and compounding schedule (monthly continuous vs. annual step-ups) used to convert nominal amounts into [[purchasingPower|CYM]] dollars.',
  },
  {
    id: 'periodsAsDates',
    title: 'Periods as Dates',
    category: 'shared',
    definition: 'Displays timeline intervals as calendar dates relative to today instead of sequential period numbers (Period 1, Period 2...).',
  },
];

/**
 * Parses inline glossary cross-references (`[[id|Label]]` or `[[id]]`) into
 * structured segments for rendering clickable definition links.
 */
export function parseGlossaryText(
  raw: string,
  entries: GlossaryEntry[] = GLOSSARY_ENTRIES
): GlossaryTextSegment[] {
  if (!raw) return [];

  const entryMap = new Map<string, GlossaryEntry>(entries.map((entry) => [entry.id, entry]));
  const segments: GlossaryTextSegment[] = [];
  const regex = new RegExp(REFERENCE_PATTERN.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(raw);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: raw.slice(lastIndex, match.index) });
    }
    const targetId = match[1];
    const target = entryMap.get(targetId);
    const label = match[2] || target?.title || targetId;
    segments.push(target ? { text: label, targetId } : { text: label });
    lastIndex = match.index + match[0].length;
    match = regex.exec(raw);
  }

  if (lastIndex < raw.length) {
    segments.push({ text: raw.slice(lastIndex) });
  }

  return segments;
}

/**
 * Resolves inline `[[id|Label]]` markup into clean display text for searching and matching.
 */
export function stripGlossaryMarkup(
  raw: string,
  entries: GlossaryEntry[] = GLOSSARY_ENTRIES
): string {
  return parseGlossaryText(raw, entries)
    .map((segment) => segment.text)
    .join('');
}

/**
 * Filter glossary entries by search query and/or category
 */
export function filterGlossary(
  entries: GlossaryEntry[],
  search: string,
  category: 'all' | 'debt' | 'investing' | 'shared' = 'all'
): GlossaryEntry[] {
  const query = search.trim().toLowerCase();

  return entries.filter((entry) => {
    const matchesCategory = category === 'all' || entry.category === category;
    if (!matchesCategory) return false;

    if (!query) return true;

    const definitionText = stripGlossaryMarkup(entry.definition, entries).toLowerCase();
    const tipText = entry.strategyTip
      ? stripGlossaryMarkup(entry.strategyTip, entries).toLowerCase()
      : '';

    return (
      entry.title.toLowerCase().includes(query) ||
      definitionText.includes(query) ||
      tipText.includes(query) ||
      (entry.formula && entry.formula.toLowerCase().includes(query))
    );
  });
}
