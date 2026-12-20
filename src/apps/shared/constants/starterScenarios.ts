import appreciateConstants from '@/apps/appreciate/constants/constants';
import appreciateKeys from '@/apps/appreciate/constants/keys';
import debtonateConstants from '@/apps/debtonate/constants/constants';
import debtonateKeys from '@/apps/debtonate/constants/keys';

export type StarterMetricKind = 'money' | 'moneyPerMonth' | 'percent' | 'years' | 'count';

export interface StarterScenarioMetric {
  label: string;
  kind: StarterMetricKind;
  value: number;
  unitLabel?: string;
}

export interface StarterScenario {
  id: string;
  app: 'debtonate' | 'appreciate';
  title: string;
  badge: string;
  description: string;
  metrics: StarterScenarioMetric[];
  state: Record<string, any>;
}

const STARTER_MORTGAGE_LOAN = {
  id: 'starter-mortgage',
  name: '30-Year Mortgage',
  principal: 420000,
  currentBalance: 395000,
  annualRate: 0.0675,
  termInYears: 30,
  fees: 0,
} as const;

export const DEBTONATE_STARTER_SCENARIOS: readonly StarterScenario[] = [
  {
    id: 'debtonate-multi-debt',
    app: 'debtonate',
    title: 'Multi-Debt Payoff Mix',
    badge: 'Avalanche / Snowball',
    description: 'Credit card, auto loan, and student debt compared across three extra monthly budgets.',
    metrics: [
      { label: 'Debts', kind: 'count', value: 3, unitLabel: 'loans' },
      { label: 'Balance', kind: 'money', value: 55000 },
      { label: 'Top Extra', kind: 'moneyPerMonth', value: 600 },
    ],
    state: {
      [debtonateKeys.LS_LOANS]: [
        {
          id: 'starter-cc',
          name: 'Credit Card',
          principal: 8500,
          currentBalance: 8500,
          annualRate: 0.2199,
          termInYears: 5,
          fees: 0,
        },
        {
          id: 'starter-auto',
          name: 'Auto Loan',
          principal: 24000,
          currentBalance: 18500,
          annualRate: 0.0649,
          termInYears: 5,
          fees: 0,
        },
        {
          id: 'starter-student',
          name: 'Student Loan',
          principal: 32000,
          currentBalance: 28000,
          annualRate: 0.0525,
          termInYears: 10,
          fees: 0,
        },
      ],
      [debtonateKeys.LS_BUDGETS]: [
        { id: 'starter-b-600', relative: 600 },
        { id: 'starter-b-350', relative: 350 },
        { id: 'starter-b-150', relative: 150 },
      ],
      [debtonateKeys.LS_REFINANCING_SCENARIOS]: {},
      [debtonateKeys.LS_REDUCE_PAYMENTS]: false,
      [debtonateKeys.LS_SNOWBALL_SORT]: false,
      [debtonateKeys.LS_VIEW_PHASE]: debtonateConstants.PHASE_DEBTONATE,
    },
  },
  {
    id: 'debtonate-mortgage',
    app: 'debtonate',
    title: '30-Year Mortgage Paydown',
    badge: 'Mortgage',
    description: 'See how extra monthly principal payments trim years and interest off a home loan.',
    metrics: [
      { label: 'Balance', kind: 'money', value: 395000 },
      { label: 'APR', kind: 'percent', value: 6.75 },
      { label: 'Top Extra', kind: 'moneyPerMonth', value: 1000 },
    ],
    state: {
      [debtonateKeys.LS_LOANS]: [
        { ...STARTER_MORTGAGE_LOAN },
      ],
      [debtonateKeys.LS_BUDGETS]: [
        { id: 'starter-m-1000', relative: 1000 },
        { id: 'starter-m-500', relative: 500 },
        { id: 'starter-m-250', relative: 250 },
      ],
      [debtonateKeys.LS_REFINANCING_SCENARIOS]: {},
      [debtonateKeys.LS_REDUCE_PAYMENTS]: true,
      [debtonateKeys.LS_SNOWBALL_SORT]: false,
      [debtonateKeys.LS_VIEW_PHASE]: debtonateConstants.PHASE_DEBTONATE,
    },
  },
  {
    id: 'debtonate-refinance',
    app: 'debtonate',
    title: 'Mortgage Refinance Comparison',
    badge: 'Refinancing',
    description: 'Weigh closing costs against lower rates by comparing 20-year and 15-year refi offers against the 30-year mortgage.',
    metrics: [
      { label: 'Balance', kind: 'money', value: STARTER_MORTGAGE_LOAN.currentBalance },
      { label: 'Current APR', kind: 'percent', value: STARTER_MORTGAGE_LOAN.annualRate * 100 },
      { label: 'Offers', kind: 'count', value: 2, unitLabel: 'refi scenarios' },
    ],
    state: {
      [debtonateKeys.LS_LOANS]: [
        { ...STARTER_MORTGAGE_LOAN },
      ],
      [debtonateKeys.LS_BUDGETS]: [
        { id: 'starter-r-200', relative: 200 },
      ],
      [debtonateKeys.LS_REFINANCING_SCENARIOS]: {
        [STARTER_MORTGAGE_LOAN.id]: [
          {
            id: 'starter-refi-20yr',
            name: '20-Yr Refi (5.85%)',
            principal: STARTER_MORTGAGE_LOAN.currentBalance,
            currentBalance: STARTER_MORTGAGE_LOAN.currentBalance,
            annualRate: 0.0585,
            termInYears: 20,
            fees: 4500,
          },
          {
            id: 'starter-refi-15yr',
            name: '15-Yr Refi (5.45%)',
            principal: STARTER_MORTGAGE_LOAN.currentBalance,
            currentBalance: STARTER_MORTGAGE_LOAN.currentBalance,
            annualRate: 0.0545,
            termInYears: 15,
            fees: 5200,
          },
        ],
      },
      [debtonateKeys.LS_REDUCE_PAYMENTS]: true,
      [debtonateKeys.LS_SNOWBALL_SORT]: false,
      [debtonateKeys.LS_VIEW_PHASE]: debtonateConstants.PHASE_REPATRIATE,
    },
  },
];

export const APPRECIATE_STARTER_SCENARIOS: readonly StarterScenario[] = [
  {
    id: 'appreciate-core-stack',
    app: 'appreciate',
    title: 'Core Retirement Stack',
    badge: 'Career',
    description: '25-year compounding across a 401(k), Roth IRA, and brokerage with annual contribution limits.',
    metrics: [
      { label: 'Accounts', kind: 'count', value: 3, unitLabel: 'accounts' },
      { label: 'Starting', kind: 'money', value: 110000 },
      { label: 'Horizon', kind: 'years', value: 25 },
    ],
    state: {
      [appreciateKeys.LS_INSTRUMENTS]: [
        {
          id: 'starter-401k',
          name: '401(k)',
          currentBalance: 65000,
          annualRate: 0.075,
          annualLimit: 23500,
        },
        {
          id: 'starter-roth',
          name: 'Roth IRA',
          currentBalance: 28000,
          annualRate: 0.08,
          annualLimit: 7000,
        },
        {
          id: 'starter-brokerage',
          name: 'Taxable Brokerage',
          currentBalance: 17000,
          annualRate: 0.07,
          annualLimit: 0,
        },
      ],
      [appreciateKeys.LS_BUDGETS]: [
        { id: 'starter-c-2500', relative: 2500 },
        { id: 'starter-c-1750', relative: 1750 },
        { id: 'starter-c-1000', relative: 1000 },
      ],
      [appreciateKeys.LS_WITHDRAWAL_BUDGETS]: [],
      [appreciateKeys.LS_YEARS_TO_CONTRIBUTE]: 25,
      [appreciateKeys.LS_YEARS_TO_SPEND]: 30,
      [appreciateKeys.LS_DESIRED_NET_INCOME]: 6000,
      [appreciateKeys.LS_RETIREMENT_TAX_RATE]: 15,
      [appreciateKeys.LS_SELECTED_CAREER_BUDGET_ID]: appreciateConstants.DEFAULT,
      [appreciateKeys.LS_VIEW_PHASE]: appreciateConstants.PHASE_CAREER,
    },
  },
  {
    id: 'appreciate-early-career',
    app: 'appreciate',
    title: 'Early Career Starter',
    badge: 'Long Horizon',
    description: '35-year runway showing how modest monthly contribution increases compound over decades.',
    metrics: [
      { label: 'Accounts', kind: 'count', value: 2, unitLabel: 'accounts' },
      { label: 'Starting', kind: 'money', value: 20000 },
      { label: 'Horizon', kind: 'years', value: 35 },
    ],
    state: {
      [appreciateKeys.LS_INSTRUMENTS]: [
        {
          id: 'starter-early-roth',
          name: 'Roth IRA',
          currentBalance: 8000,
          annualRate: 0.08,
          annualLimit: 7000,
        },
        {
          id: 'starter-early-401k',
          name: 'Workplace 401(k)',
          currentBalance: 12000,
          annualRate: 0.075,
          annualLimit: 23500,
        },
      ],
      [appreciateKeys.LS_BUDGETS]: [
        { id: 'starter-e-1200', relative: 1200 },
        { id: 'starter-e-750', relative: 750 },
        { id: 'starter-e-400', relative: 400 },
      ],
      [appreciateKeys.LS_WITHDRAWAL_BUDGETS]: [],
      [appreciateKeys.LS_YEARS_TO_CONTRIBUTE]: 35,
      [appreciateKeys.LS_YEARS_TO_SPEND]: 30,
      [appreciateKeys.LS_DESIRED_NET_INCOME]: 5500,
      [appreciateKeys.LS_RETIREMENT_TAX_RATE]: 15,
      [appreciateKeys.LS_SELECTED_CAREER_BUDGET_ID]: appreciateConstants.DEFAULT,
      [appreciateKeys.LS_VIEW_PHASE]: appreciateConstants.PHASE_CAREER,
    },
  },
  {
    id: 'appreciate-retirement-drawdown',
    app: 'appreciate',
    title: 'Retirement Drawdown Check',
    badge: 'Retirement',
    description: 'Stress-test a nest egg across 30 years of withdrawals, tax drag, and Safe Withdrawal Rates.',
    metrics: [
      { label: 'Starting', kind: 'money', value: 1400000 },
      { label: 'Target Net', kind: 'moneyPerMonth', value: 5000 },
      { label: 'Drawdown', kind: 'years', value: 30 },
    ],
    state: {
      [appreciateKeys.LS_INSTRUMENTS]: [
        {
          id: 'starter-ret-trad',
          name: 'Traditional 401(k) / IRA',
          currentBalance: 900000,
          annualRate: 0.06,
          annualLimit: 23500,
        },
        {
          id: 'starter-ret-roth',
          name: 'Roth IRA',
          currentBalance: 300000,
          annualRate: 0.065,
          annualLimit: 7000,
        },
        {
          id: 'starter-ret-taxable',
          name: 'Taxable Brokerage',
          currentBalance: 200000,
          annualRate: 0.055,
          annualLimit: 0,
        },
      ],
      [appreciateKeys.LS_BUDGETS]: [
        { id: 'starter-ret-c-1500', relative: 1500 },
      ],
      [appreciateKeys.LS_WITHDRAWAL_BUDGETS]: [
        { id: 'starter-ret-w-6500', relative: 6500 },
        { id: 'starter-ret-w-5500', relative: 5500 },
        { id: 'starter-ret-w-4500', relative: 4500 },
      ],
      [appreciateKeys.LS_YEARS_TO_CONTRIBUTE]: 5,
      [appreciateKeys.LS_YEARS_TO_SPEND]: 30,
      [appreciateKeys.LS_DESIRED_NET_INCOME]: 5000,
      [appreciateKeys.LS_RETIREMENT_TAX_RATE]: 18,
      [appreciateKeys.LS_SELECTED_CAREER_BUDGET_ID]: appreciateConstants.DEFAULT,
      [appreciateKeys.LS_VIEW_PHASE]: appreciateConstants.PHASE_RETIREMENT,
    },
  },
];
