import * as d3 from 'd3';
import { loan } from 'moneyfunx';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import constants from '@/apps/debtonate/constants/constants';
import keys from '@/apps/debtonate/constants/keys';
import { useDebtonateCoreStore, DebtonateCoreStore } from '@/apps/debtonate/stores/core';
import sharedKeys from '@/apps/shared/constants/keys';
import { generateId } from '@/apps/shared/functions/id';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';
import { UIDebtLoan } from '@/apps/debtonate/types/core';

function mockLoan(
  principal: number,
  annualRate: number,
  termInYears: number,
  name: string,
  currentBalance?: number,
  fees?: number
): UIDebtLoan {
  const biLoan = new loan.Loan(
    BigInt(Math.round(principal * 100)),
    BigInt(Math.round(annualRate * 1_000_000)),
    constants.PERIODS_PER_YEAR,
    termInYears,
    name,
    currentBalance !== undefined ? BigInt(Math.round(currentBalance * 100)) : undefined,
    fees !== undefined ? BigInt(Math.round(fees * 100)) : undefined
  );
  biLoan.id = generateId();
  return {
    id: biLoan.id,
    name: biLoan.name,
    principal: Number(biLoan.principal) / 100,
    annualRate: Number(biLoan.annualRate) / 1_000_000,
    periodsPerYear: biLoan.periodsPerYear,
    termInYears: biLoan.termInYears,
    periodicRate: biLoan.periodicRate,
    periods: biLoan.periods,
    minPayment: Number(biLoan.minPayment) / 100,
    currentBalance: Number(biLoan.currentBalance) / 100,
    fees: Number(biLoan.fees) / 100,
  };
}

const Loans = (): UIDebtLoan[] => [
  mockLoan(314159.26, 0.0535, 15, 'house'),
  mockLoan(27182.81, 0.0828, 4, 'e-car', 23456.78, 200),
  mockLoan(10000, 0.0342, 10, 'tau', 6283.19),
];

const Budgets = (): Budget[] => [
  { id: generateId(), relative: 1200 },
  { id: generateId(), relative: 555 },
  { id: generateId(), relative: 200 },
];

const RefinancingScenarios = (baseLoan: UIDebtLoan): UIDebtLoan[] => [
  mockLoan(
    baseLoan.currentBalance,
    baseLoan.annualRate - 0.0075,
    baseLoan.termInYears + 1,
    'lower rate longer term'
  ),
  mockLoan(
    baseLoan.currentBalance,
    baseLoan.annualRate + 0.0150,
    Math.max(baseLoan.termInYears - 2, 2),
    'higher rate shorter term'
  ),
];

describe('Debtonate Core Store', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('has correct total values', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    state.budgets = Budgets();
    state.loans = Loans();
    state.sortLoans();

    expect(
      state.loansWithTotals.map((loan: UIDebtLoan) => loan.name)
    ).toStrictEqual([constants.NAME_TOTALS_AS_LOAN, 'e-car', 'house', 'tau']);

    expect(
      state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
    ).toStrictEqual([1200, 555, 200, 0]);

    expect(state.rawTotalMinPayment.toFixed(2)).toBe('3312.63');
    expect(state.roundedTotalMinPayment.toFixed(2)).toBe('3400.00');
    expect(state.totalMaxPeriods).toBe(180);
    expect(state.totalMaxPeriodsPerYear).toBe(constants.PERIODS_PER_YEAR);
    expect(state.totalMaxTermInYears).toBe(15);
    expect(state.totalMinPayment.toFixed(2)).toBe('3312.63');
    expect(state.totalPrincipal.toFixed(2)).toBe('351342.07');
    expect(state.totalCurrentBalance.toFixed(2)).toBe('343899.23');
    expect(state.totalEffectiveInterestRate.toFixed(4)).toBe('0.0506');
    expect(state.totalEffectiveInterestRate).toBeCloseTo(
      state.getEffectiveInterestRate(constants.TOTALS, constants.DEFAULT)!,
      10
    );
    expect(state.totalFees).toBe(200);
  });

  describe('with budgets', async () => {
    it('creates a budget', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.createBudget(100);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.absolute.toFixed(2))
      ).toStrictEqual(['100.00', '0.00']);

      state.loans = Loans();
      expect(state.getBudget(constants.DEFAULT)!.absolute.toFixed(2)).toBe('3312.63');

      state.createBudget(200);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.absolute.toFixed(2))
      ).toStrictEqual(['3512.63', '3412.63', '3312.63']);
    });

    it('deletes a budget', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
      ).toStrictEqual([1200, 555, 200, 0]);

      const firstBudgetId = state.monthlyBudgets[0].id;
      const firstBudget = state.getBudget(firstBudgetId)!;
      state.deleteBudget(firstBudget.id);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
      ).toStrictEqual([555, 200, 0]);
    });

    it('edits a budget', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      const firstBudgetId = state.monthlyBudgets[0].id;
      const firstBudget = state.getBudget(firstBudgetId)!;
      expect(state.currentBudgetId).toBe(null);
      expect(state.budgetFormActive).toBe(false);

      state.editBudget(firstBudgetId);
      expect(state.currentBudgetId).toBe(firstBudgetId);
      expect(state.budgetFormActive).toBe(true);

      state.createBudget(firstBudget.relative + 100);
      state.exitBudgetForm();
      expect(state.currentBudgetId).toBe(null);
      expect(state.budgetFormActive).toBe(false);
      expect(state.getBudget(firstBudgetId)).toBe(undefined);
    });

    it('sorts budgets', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
      ).toStrictEqual([1200, 555, 200, 0]);

      state.createBudget(350);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
      ).toStrictEqual([1200, 555, 350, 200, 0]);
    });

    it('gets budget attributes', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.budgets = Budgets();
      const firstBudgetId = state.monthlyBudgets[0].id;
      expect(state.getBudgetIndex(constants.DEFAULT)).toBe(4);
      expect(state.getBudgetColor(constants.DEFAULT)).toBe(globalOptions.colorPalette[4 % globalOptions.colorPalette.length]);
      expect(state.getBudgetName(constants.DEFAULT)).toBe(constants.NAME_MIN_BUDGET);
      expect(state.getBudgetIndex(firstBudgetId)).toBe(1);
      expect(state.getBudgetColor(firstBudgetId)).toBe(globalOptions.colorPalette[1]);
      expect(state.getBudgetName(firstBudgetId)).toBe('Budget 1');
    });
  });

  describe('with loans', async () => {
    it('creates a loan', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const firstLoanDummy = Loans()[0];
      state.createLoan(
        firstLoanDummy.principal,
        firstLoanDummy.annualRate,
        firstLoanDummy.termInYears,
        firstLoanDummy.name,
        firstLoanDummy.currentBalance,
        firstLoanDummy.fees
      );

      expect(
        state.loans.map((loan: UIDebtLoan) => loan.name)
      ).toStrictEqual(
        ['house']
      );

      expect(
        state.loansWithTotals.map((loan: UIDebtLoan) => loan.name)
      ).toStrictEqual(
        [constants.NAME_TOTALS_AS_LOAN, 'house']
      );
    });

    it('deletes a loan', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      const firstLoanId = state.loans[0].id;
      expect(
        state.loans.map((loan: UIDebtLoan) => loan.id)
      ).toContain(
        firstLoanId
      );

      state.deleteLoan(firstLoanId);
      expect(
        state.loans.map((loan: UIDebtLoan) => loan.id)
      ).not.toContain(
        firstLoanId
      );
    });

    it('edits a loan', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      const firstLoan = state.loans[0];
      const firstLoanId = firstLoan.id;
      expect(state.currentLoanId).toBe(null);
      expect(state.loanFormActive).toBe(false);

      state.editLoan(firstLoanId);
      expect(state.currentLoanId).toBe(firstLoanId);
      expect(state.loanFormActive).toBe(true);

      state.createLoan(
        firstLoan.principal + 100,
        firstLoan.annualRate,
        firstLoan.termInYears,
        firstLoan.name,
        firstLoan.currentBalance + 100,
        firstLoan.fees
      );
      state.exitLoanForm();
      expect(state.currentLoanId).toBe(null);
      expect(state.loanFormActive).toBe(false);
      expect(state.getLoan(firstLoanId)).toBe(undefined);
    });

    it('sorts loans', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      expect(state.snowballSort).toBe(false);

      state.sortLoans();
      expect(
        state.loans.map((loan: UIDebtLoan) => loan.name)
      ).toStrictEqual(['e-car', 'house', 'tau']);

      state.toggleSnowballSort();
      expect(state.snowballSort).toBe(true);
      expect(
        state.loans.map((loan: UIDebtLoan) => loan.name)
      ).toStrictEqual(['tau', 'e-car', 'house']);

      state.toggleAvalancheSort();
      expect(state.snowballSort).toBe(false);
      expect(
        state.loans.map((loan: UIDebtLoan) => loan.name)
      ).toStrictEqual(['e-car', 'house', 'tau']);
    });

    it('gets loan attributes', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      const firstLoanId = state.loans[0].id;
      expect(state.getLoanIndex(constants.TOTALS)).toBe(0);
      expect(state.getLoanIndex(firstLoanId)).toBe(1);
      expect(state.getLoanName(firstLoanId)).toBe(state.loans[0].name);
    });
  });

  describe('with refinancing scenarios', async () => {
    it('creates refinancing scenarios', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      const firstLoan = state.loans[0];
      const firstLoanId = firstLoan.id;

      expect(state.refinancingScenarios[firstLoanId]).toBe(undefined);

      const scenariosDummy = RefinancingScenarios(firstLoan);
      const firstScenarioId = state.createRefinanceScenario(
        firstLoanId,
        scenariosDummy[0].principal,
        scenariosDummy[0].annualRate,
        scenariosDummy[0].termInYears,
        scenariosDummy[0].name,
        scenariosDummy[0].fees
      );

      expect(state.refinancingScenarios[firstLoanId].map((scenario: UIDebtLoan) => scenario.id)).toStrictEqual([firstScenarioId]);
      const firstRefinanceScenario = state.refinancingScenarios[firstLoanId].find((scenario: UIDebtLoan) => scenario.id === firstScenarioId)!;
      expect(firstRefinanceScenario.name).toBe(scenariosDummy[0].name);
      expect(firstRefinanceScenario.termInYears).toBe(scenariosDummy[0].termInYears);
      expect(firstRefinanceScenario.annualRate).toBe(scenariosDummy[0].annualRate);

      const secondScenarioId = state.createRefinanceScenario(
        firstLoanId,
        scenariosDummy[1].principal,
        scenariosDummy[1].annualRate,
        scenariosDummy[1].termInYears,
        scenariosDummy[1].name,
        scenariosDummy[1].fees
      );

      expect(state.refinancingScenarios[firstLoanId].map((scenario: UIDebtLoan) => scenario.id)).toStrictEqual([firstScenarioId, secondScenarioId]);
      const secondRefinanceScenario = state.refinancingScenarios[firstLoanId].find((scenario: UIDebtLoan) => scenario.id === secondScenarioId)!;
      expect(secondRefinanceScenario.name).toBe(scenariosDummy[1].name);
      expect(secondRefinanceScenario.termInYears).toBe(scenariosDummy[1].termInYears);
      expect(secondRefinanceScenario.annualRate).toBe(scenariosDummy[1].annualRate);
    });

    it('deletes refinancing scenarios', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      const firstLoan = state.loans[0];
      const firstLoanId = firstLoan.id;

      const scenariosDummy = RefinancingScenarios(firstLoan);
      const firstScenarioId = state.createRefinanceScenario(
        firstLoanId,
        scenariosDummy[0].principal,
        scenariosDummy[0].annualRate,
        scenariosDummy[0].termInYears,
        scenariosDummy[0].name,
        scenariosDummy[0].fees
      );

      const secondScenarioId = state.createRefinanceScenario(
        firstLoanId,
        scenariosDummy[1].principal,
        scenariosDummy[1].annualRate,
        scenariosDummy[1].termInYears,
        scenariosDummy[1].name,
        scenariosDummy[1].fees
      );

      expect(Object.keys(state.refinancingScenarios)).toStrictEqual([firstLoanId]);
      state.deleteRefinancingScenario(firstLoanId, firstScenarioId);
      expect(Object.keys(state.refinancingScenarios)).toStrictEqual([firstLoanId]);
      expect(state.refinancingScenarios[firstLoanId].map((scenario: UIDebtLoan) => scenario.id)).toStrictEqual([secondScenarioId]);
    });
  });

  it('handles internal state', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    const initialState: Record<string, any> = state.exportState();
    expect(Object.keys(initialState)).toStrictEqual([
      sharedKeys.LS_BASE_DATE,
      sharedKeys.LS_CURRENCY,
      sharedKeys.LS_DEFLATE_ALL_MONEY,
      sharedKeys.LS_INFLATION_CADENCE,
      sharedKeys.LS_INFLATION_FACTOR,
      sharedKeys.LS_LANGUAGE,
      sharedKeys.LS_PERIODS_AS_DATES,
      keys.LS_BUDGETS,
      keys.LS_LOANS,
      keys.LS_REDUCE_PAYMENTS,
      keys.LS_REFINANCING_SCENARIOS,
      keys.LS_REFINANCING_USE_HIGHEST_PAYMENT,
      keys.LS_ROUNDING_ENABLED,
      keys.LS_ROUNDING_SCALE,
      keys.LS_SNOWBALL_SORT,
      keys.LS_VIEW_PHASE,
    ]);

    expect(state.stateHash).toMatch(/^[0-9a-f]{8}$/);
    const initialHash = state.stateHash;

    state.budgets = Budgets();
    state.loans = Loans();

    expect(state.stateHash).not.toBe(initialHash);
    expect(state.totalMinPayment).toBe(state.rawTotalMinPayment);

    state.toggleRounding(200);

    expect(state.totalMinPayment).toBe(state.roundedTotalMinPayment);

    state.toggleReducePayments();
    globalOptions.setCurrency('JPY');
    globalOptions.setLanguage('en-GB');

    const changedState: Record<string, any> = state.exportState();
    state.saveState();
    state.clearState();

    expect(state.budgets).toStrictEqual(initialState[keys.LS_BUDGETS]);
    expect(state.loans.map(
      (loan: UIDebtLoan) => loan.name)
    ).toStrictEqual(initialState[keys.LS_LOANS].map(
      (loan: any) => loan.name
    ));
    expect(state.reducePayments).toBe(initialState[keys.LS_REDUCE_PAYMENTS]);
    expect(state.roundingEnabled).toBe(initialState[keys.LS_ROUNDING_ENABLED]);
    expect(state.roundingScale).toBe(initialState[keys.LS_ROUNDING_SCALE]);
    expect(globalOptions.language).toBe(initialState[sharedKeys.LS_LANGUAGE]);
    expect(globalOptions.currency).toBe(initialState[sharedKeys.LS_CURRENCY]);

    state.loadState();
    expect(state.budgets).toStrictEqual(changedState[keys.LS_BUDGETS]);
    expect(state.loans.map(
      (loan: UIDebtLoan) => loan.name
    )).toStrictEqual(changedState[keys.LS_LOANS].map(
      (loan: any) => loan.name
    ));
    expect(state.roundingEnabled).toBe(changedState[keys.LS_ROUNDING_ENABLED]);
    expect(state.roundingScale).toBe(changedState[keys.LS_ROUNDING_SCALE]);
    expect(globalOptions.language).toBe(changedState[sharedKeys.LS_LANGUAGE]);
    expect(globalOptions.currency).toBe(changedState[sharedKeys.LS_CURRENCY]);
  });

  it('manages component states', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    state.budgets = Budgets();
    const firstBudgetId = state.budgets[0].id;
    state.loans = Loans();
    const firstLoanId = state.loans[0].id;

    // budgetDetailsFormActive
    expect(state.budgetDetailsPanelActive).toBe(false);
    state.viewBudget(firstBudgetId);
    expect(state.budgetDetailsPanelActive).toBe(true);
    expect(state.currentBudgetId).toBe(firstBudgetId);
    state.unviewBudget();
    expect(state.budgetDetailsPanelActive).toBe(false);
    expect(state.currentBudgetId).toBe(null);

    // budgetFormActive
    expect(state.budgetFormActive).toBe(false);
    state.openBudgetForm();
    expect(state.budgetFormActive).toBe(true);
    state.exitBudgetForm();
    expect(state.currentBudgetId).toBe(null);
    expect(state.budgetFormActive).toBe(false);
    state.editBudget(firstBudgetId);
    expect(state.currentBudgetId).toBe(firstBudgetId);
    expect(state.budgetFormActive).toBe(true);
    state.exitBudgetForm();
    expect(state.budgetFormActive).toBe(false);
    expect(state.currentBudgetId).toBe(null);

    // optionsFormActive
    expect(state.optionsFormActive).toBe(false);
    state.openOptionsForm();
    expect(state.optionsFormActive).toBe(true);
    state.exitOptionsForm();
    expect(state.optionsFormActive).toBe(false);

    // loanDetailsFormActive
    expect(state.loanDetailsPanelActive).toBe(false);
    state.viewLoan(firstLoanId);
    expect(state.loanDetailsPanelActive).toBe(true);
    expect(state.currentLoanId).toBe(firstLoanId);
    state.unviewLoan();
    expect(state.loanDetailsPanelActive).toBe(false);
    expect(state.currentLoanId).toBe(null);

    // loanFormActive
    expect(state.loanFormActive).toBe(false);
    state.openLoanForm();
    expect(state.loanFormActive).toBe(true);
    state.exitLoanForm();
    expect(state.currentLoanId).toBe(null);
    expect(state.loanFormActive).toBe(false);
    state.editLoan(firstLoanId);
    expect(state.currentLoanId).toBe(firstLoanId);
    expect(state.loanFormActive).toBe(true);
    state.exitLoanForm();
    expect(state.loanFormActive).toBe(false);
    expect(state.currentLoanId).toBe(null);

    // refinancingFormActive
    expect(state.refinancingFormActive).toBe(false);
    state.refinanceLoan(firstLoanId);
    expect(state.refinancingFormActive).toBe(true);
    state.exitRefinancingForm();
    expect(state.refinancingFormActive).toBe(false);
  });

  it('builds titles', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    state.budgets = Budgets();
    state.loans = Loans();
    const firstBudgetId = state.monthlyBudgets[0].id;
    const firstLoanId = state.loans[0].id;
    expect(state.buildLoanSubtitle(state.getLoan(firstLoanId)!)).toBe(
      '($314,159.26 | 5.35% | 180 Payments)'
    );

    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.loanFormTitle).toBe('Creating a Loan');
    expect(state.refinancingFormTitle).toBe('Refinancing');
    state.editBudget(firstBudgetId);
    expect(state.budgetFormTitle).toBe('Editing Budget 1');
    expect(state.loanFormTitle).toBe('Creating a Loan');
    expect(state.refinancingFormTitle).toBe('Refinancing');
    state.exitBudgetForm();

    state.editLoan(firstLoanId);
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.loanFormTitle).toBe('Editing house');
    expect(state.refinancingFormTitle).toBe('Refinancing');
    state.exitLoanForm();
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.loanFormTitle).toBe('Creating a Loan');
    expect(state.refinancingFormTitle).toBe('Refinancing');

    state.refinanceLoan(firstLoanId);
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.loanFormTitle).toBe('Creating a Loan');
    expect(state.refinancingFormTitle).toBe('Refinancing house');
    state.exitRefinancingForm();
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.loanFormTitle).toBe('Creating a Loan');
    expect(state.refinancingFormTitle).toBe('Refinancing');

    expect(
      state.buildAmortizationTableSubtitle(
        state.getLoan(firstLoanId)!,
        state.getBudget(firstBudgetId)!
      )
    ).toBe('($314,159.26 | 5.35% | $4,512.63/month | 106 Payments)');
    expect(
      state.buildAmortizationTableTitle(
        state.getLoan(firstLoanId)!,
        state.getBudget(firstBudgetId)!
      )
    ).toBe('Amortization Table - house | Budget 1');
  });

  it('computes payment schedules', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    state.budgets = Budgets();
    state.loans = Loans();

    expect(
      Object.keys(state.paymentScenarios)
    ).toStrictEqual(
      state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id)
    );

    state.monthlyBudgets.forEach((budget: MonthlyBudget) => {
      expect(
        Object.keys(state.paymentScenarios[budget.id].paymentSchedule)
      ).toStrictEqual(
        [...state.loans.map((loan: UIDebtLoan) => loan.id), constants.TOTALS]
      );
      expect(
        state.paymentScenarios[budget.id].paymentAmount
      ).toBe(
        budget.relative
      );
    });
  });

  it('computes payment summaries', async () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    state.budgets = Budgets();
    state.loans = Loans();

    expect(
      Object.keys(state.paymentSchedules).sort()
    ).toStrictEqual(
      state.loansWithTotals.map((loan: UIDebtLoan) => loan.id).sort()
    );

    Object.keys(state.paymentSchedules).forEach((loanId) => {
      expect(
        Object.keys(state.paymentSchedules[loanId]).sort()
      ).toStrictEqual(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id).sort()
      );
    });
  });

  describe('with graphing', () => {
    it('configures graphs', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

      expect(state.graphXScale).toStrictEqual(d3.scaleLinear);

      state.budgets = Budgets();
      state.loans = Loans();

      const firstBudgetId = state.budgets[0].id;
      const firstLoanId = state.loans[0].id;

      expect(
        Object.keys(state.graphs)
      ).toStrictEqual([
        constants.GRAPH_BALANCES_OVER_TIME,
        constants.GRAPH_INTEREST_PAID_OVER_TIME,
        constants.GRAPH_INTEREST_SAVED_OVER_TIME,
        constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL,
      ]);

      globalOptions.togglePeriodsAsDates();
      expect(state.graphXScale).toStrictEqual(d3.scaleTime);

      const l1B1Interest = (state.cardGraphs[firstLoanId][firstBudgetId] as any)[0];
      const l1B1Principal = (state.cardGraphs[firstLoanId][firstBudgetId] as any)[1];

      expect(Object.keys(l1B1Interest)).toStrictEqual([
        'label',
        'value',
        'color',
      ]);

      expect(Object.keys(l1B1Principal)).toStrictEqual([
        'label',
        'value',
        'color',
      ]);

      [
        state.budgetCardGraphConfig,
        state.loanCardGraphConfig,
      ].forEach((config) => expect(Object.keys(config)).toStrictEqual([
        'id',
        'type',
        'color',
        'header',
        'lineName',
        'subheader',
        'x',
        'xFormat',
        'xLabel',
        'xScale',
        'y',
        'yFormat',
        'yLabel',
        'yScale',
      ]));
    });

    it('computes balances over time graph content', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      state.loans = Loans();

      expect(
        Object.keys(state.graphs[constants.GRAPH_BALANCES_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.loansWithTotals.map((loan: UIDebtLoan) => loan.id).sort()
      );
    });

    it('computes interest paid over time graph content', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      state.loans = Loans();

      expect(
        Object.keys(state.graphs[constants.GRAPH_INTEREST_PAID_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.loansWithTotals.map((loan: UIDebtLoan) => loan.id).sort()
      );
    });

    it('computes interest saved over time graph content', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.budgets = Budgets();
      state.loans = Loans();

      const config = state.graphs[constants.GRAPH_INTEREST_SAVED_OVER_TIME];
      expect(
        Object.keys(config.graphs || {}).sort()
      ).toStrictEqual(
        state.loansWithTotals.map((loan: UIDebtLoan) => loan.id).sort()
      );

      // Verify benchmark reference line for default payment interest
      const totalLoanId = constants.TOTALS;
      const totalGraph = config.graphs?.[totalLoanId];
      expect(totalGraph?.lines[constants.DEFAULT]).toBeUndefined();
      expect(totalGraph?.lines['default_interest_ref']).toBeDefined();

      const expectedDefaultInterest = state.getLifetimeInterest(totalLoanId, constants.DEFAULT);
      const benchmarkPoints = totalGraph?.lines['default_interest_ref'] || [];
      expect(benchmarkPoints.length).toBe(state.getNumPayments(totalLoanId, constants.DEFAULT));
      benchmarkPoints.forEach((pt) => {
        expect(pt.y).toBe(expectedDefaultInterest);
      });

      // Verify benchmark styling and metadata
      expect(config.strokeDasharray?.('default_interest_ref')).toBe('5,5');
      expect(config.strokeWidth?.('default_interest_ref')).toBe(2.5);
      expect(config.color('default_interest_ref')).toBe('#a855f7');
      expect(config.seriesLabel?.()).toBe('Budget / Metric');
      expect(config.lineName('default_interest_ref')).toBe(
        'Default Payment (Saved | Paid)'
      );
      expect(config.valueLabel?.()).toBe('Saved | Paid');
      expect(config.yFormat(expectedDefaultInterest, 'default_interest_ref')).toBe(
        `${globalOptions.Money(0)} | ${globalOptions.Money(expectedDefaultInterest)}`
      );
      const testBudgetId = state.budgets[0].id;
      const testPeriod = 10;
      const expectedPaid = state.getInterestUpToPeriod(totalLoanId, testBudgetId, testPeriod);
      expect(config.yFormat(500, testBudgetId, testPeriod)).toBe(
        `${globalOptions.Money(500)} | ${globalOptions.Money(expectedPaid)}`
      );

      // Verify Saved + Paid === cumulative Default Interest at every period,
      // and equals Default Lifetime Interest on the final month for every budget
      const finalPeriod = state.getNumPayments(totalLoanId, constants.DEFAULT);
      state.budgets.forEach((b) => {
        const line = totalGraph?.lines[b.id] || [];
        expect(line.length).toBe(finalPeriod);

        // Mid-point period check
        const midPt = line[testPeriod - 1];
        expect(midPt.x).toBe(testPeriod);
        const midPaid = state.getInterestUpToPeriod(totalLoanId, b.id, testPeriod);
        const midDefault = state.getInterestUpToPeriod(totalLoanId, constants.DEFAULT, testPeriod);
        expect(Math.round((midPt.y + midPaid) * 100)).toBe(Math.round(midDefault * 100));

        // Final month: Saved + Paid must equal Default Payment lifetime interest
        const finalPt = line[line.length - 1];
        expect(finalPt.x).toBe(finalPeriod);
        const finalPaid = state.getInterestUpToPeriod(totalLoanId, b.id, finalPeriod);
        expect(Math.round((finalPt.y + finalPaid) * 100)).toBe(
          Math.round(expectedDefaultInterest * 100)
        );
      });

      // Also verify the same final-month sum invariant holds with inflation lens ON (both real and nominal)
      const nominalPaidByBudget = new Map(
        state.budgets.map((b) => [b.id, state.getLifetimeInterest(totalLoanId, b.id)])
      );
      globalOptions.setInflationFactor(4);
      globalOptions.deflateAllMoney = true;
      const cymGraph = state.interestSavedGraphs.graphs?.[totalLoanId];
      const cymRefFinal = cymGraph?.lines['default_interest_ref'][finalPeriod - 1];
      expect(cymRefFinal).toBeDefined();
      state.budgets.forEach((b) => {
        const line = cymGraph?.lines[b.id] || [];
        const finalPt = line[line.length - 1];
        const finalRealPaid = state.getInterestUpToPeriod(totalLoanId, b.id, finalPeriod);
        expect(Math.round((finalPt.y + finalRealPaid) * 100)).toBe(
          Math.round(cymRefFinal!.y * 100)
        );
        expect(finalPt.nominalY).toBeDefined();
        expect(Math.round((finalPt.nominalY! + nominalPaidByBudget.get(b.id)!) * 100)).toBe(
          Math.round(cymRefFinal!.nominalY! * 100)
        );
      });
      // Reset inflation for subsequent tests
      globalOptions.deflateAllMoney = false;
    });

    it('computes percent of payment as principal over time graph content', async () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.budgets = Budgets();
      state.loans = Loans();

      expect(
        Object.keys(state.graphs[constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL].graphs || {}).sort()
      ).toStrictEqual(
        state.loansWithTotals.map((loan: UIDebtLoan) => loan.id).sort()
      );
    });
  });

  it('imports state directly from external object', () => {
    const state: DebtonateCoreStore = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();

    state.importState({
      [keys.LS_BUDGETS]: [{ id: 'b-999', relative: 450 }],
      [keys.LS_LOANS]: [{
        id: 'l-999',
        name: 'Imported Loan',
        principal: 15000,
        annualRate: 0.06,
        termInYears: 5,
        currentBalance: 12000,
        fees: 50,
      }],
      [keys.LS_REDUCE_PAYMENTS]: true,
      [keys.LS_SNOWBALL_SORT]: true,
      [keys.LS_ROUNDING_ENABLED]: true,
      [keys.LS_ROUNDING_SCALE]: 25,
      [sharedKeys.LS_CURRENCY]: 'EUR',
    });

    expect(state.budgets.length).toBe(1);
    expect(state.budgets[0].relative).toBe(450);
    expect(state.loans.length).toBe(1);
    expect(state.loans[0].name).toBe('Imported Loan');
    expect(state.reducePayments).toBe(true);
    expect(state.snowballSort).toBe(true);
    expect(state.roundingEnabled).toBe(true);
    expect(state.roundingScale).toBe(25);
    expect(globalOptions.currency).toBe('EUR');
  });

  describe('Debtonate Store Actions', () => {
    it('handles loan CRUD, selection, and viewing', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const loanId = state.createLoan(10000, 0.05, 5, 'Car Loan', 8000, 100);

      expect(state.loans.length).toBe(1);
      expect(state.getLoan(loanId)?.name).toBe('Car Loan');
      expect(state.getLoanName(loanId)).toBe('Car Loan');
      expect(state.getLoanIndex(loanId)).toBeGreaterThanOrEqual(0);

      state.viewLoan(loanId);
      expect(state.loanDetailsPanelActive).toBe(true);
      expect(state.currentLoanId).toBe(loanId);

      state.unviewLoan();
      expect(state.loanDetailsPanelActive).toBe(false);
      expect(state.currentLoanId).toBeNull();

      state.openLoanForm();
      expect(state.loanFormActive).toBe(true);
      state.exitLoanForm();
      expect(state.loanFormActive).toBe(false);

      state.editLoan(loanId);
      expect(state.currentLoanId).toBe(loanId);
      expect(state.loanFormActive).toBe(true);

      state.deleteLoan(loanId);
      expect(state.loans.length).toBe(0);
    });

    it('handles budget CRUD, selection, and viewing', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const budgetId = state.createBudget(300);

      expect(state.budgets.length).toBe(1);
      expect(state.getBudget(budgetId)?.relative).toBe(300);
      expect(state.getBudgetName(budgetId)).toBe('Budget 1');
      expect(state.getBudgetName(constants.DEFAULT)).toBe(constants.NAME_MIN_BUDGET);
      expect(state.getBudgetIndex(budgetId)).toBeGreaterThanOrEqual(1);
      expect(state.getBudgetColor(budgetId)).toBeDefined();

      state.viewBudget(budgetId);
      expect(state.budgetDetailsPanelActive).toBe(true);
      expect(state.currentBudgetId).toBe(budgetId);

      state.unviewBudget();
      expect(state.budgetDetailsPanelActive).toBe(false);
      expect(state.currentBudgetId).toBeNull();

      state.openBudgetForm();
      expect(state.budgetFormActive).toBe(true);
      state.exitBudgetForm();
      expect(state.budgetFormActive).toBe(false);

      state.editBudget(budgetId);
      expect(state.currentBudgetId).toBe(budgetId);
      expect(state.budgetFormActive).toBe(true);

      state.deleteBudget(budgetId);
      expect(state.budgets.length).toBe(0);
    });

    it('handles refinancing scenarios and options', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const loanId = state.createLoan(10000, 0.05, 5, 'Mortgage', 10000, 0);

      state.refinanceLoan(loanId);
      expect(state.refinancingFormActive).toBe(true);
      expect(state.currentLoanId).toBe(loanId);
      state.exitRefinancingForm();
      expect(state.refinancingFormActive).toBe(false);
      expect(state.currentLoanId).toBeNull();

      // When loanDetailsPanelActive is true, exitRefinancingForm preserves currentLoanId
      state.viewLoan(loanId);
      state.refinanceLoan(loanId);
      state.exitRefinancingForm();
      expect(state.refinancingFormActive).toBe(false);
      expect(state.currentLoanId).toBe(loanId);
      state.unviewLoan();

      const scenarioId = state.createRefinanceScenario(loanId, 10000, 0.04, 4, 'Better Rate', 50);
      expect(state.refinancingScenarios[loanId]?.length).toBe(1);

      const parentLoan = state.getLoan(loanId)!;
      const scenarioLoan = state.refinancingScenarios[loanId][0];
      const pmt = state.refinancingScenarioPayment(parentLoan, scenarioLoan);
      expect(pmt).toBeGreaterThan(0);

      state.toggleRefinancingUseHighestPayment();
      expect(state.refinancingUseHighestPayment).toBe(true);
      const highestPmt = state.refinancingScenarioPayment(parentLoan, scenarioLoan);
      expect(highestPmt).toBeGreaterThanOrEqual(pmt);

      state.deleteRefinancingScenario(loanId, scenarioId);
      expect(state.refinancingScenarios[loanId]?.length).toBe(0);
    });

    it('handles sorting toggles, phases, and rounding scale', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();

      state.toggleSnowballSort();
      expect(state.snowballSort).toBe(true);

      state.toggleAvalancheSort();
      expect(state.snowballSort).toBe(false);

      state.toggleReducePayments();
      expect(state.reducePayments).toBe(false);

      state.toggleRounding(50);
      expect(state.roundingEnabled).toBe(true);
      expect(state.roundingScale).toBe(50);

      state.setRoundingScale(25);
      expect(state.roundingScale).toBe(25);

      state.setSelectedLoanId('custom-id');
      expect(state.selectedLoanId).toBe('custom-id');

      state.setSelectedBudgetId('budget-custom');
      expect(state.selectedBudgetId).toBe('budget-custom');

      const tempLoanId = state.createLoan(10000, 5, 3, 'Temp Loan', 10000, 0);
      state.setSelectedLoanId(tempLoanId);
      state.deleteLoan(tempLoanId);
      expect(state.selectedLoanId).toBe(constants.TOTALS);

      const tempBudgetId = state.createBudget(200);
      state.setSelectedBudgetId(tempBudgetId);
      state.deleteBudget(tempBudgetId);
      expect(state.selectedBudgetId).toBe(constants.DEFAULT);

      state.setPhase(constants.PHASE_REPATRIATE);
      expect(state.viewPhase).toBe(constants.PHASE_REPATRIATE);

      state.openOptionsForm();
      expect(state.optionsFormActive).toBe(true);
      state.exitOptionsForm();
      expect(state.optionsFormActive).toBe(false);
    });

    it('handles persistence: saveState, loadState, clearState, and exportState', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.roundingEnabled = true;
      state.roundingScale = 50;

      const exported = state.exportState();
      expect(exported[keys.LS_LOANS].length).toBe(3);
      expect(exported[keys.LS_BUDGETS].length).toBe(3);

      state.saveState();
      expect(localStorage.getItem(keys.LS_LOANS)).toBeDefined();

      state.clearState();
      expect(state.loans.length).toBe(0);
      expect(state.budgets.length).toBe(0);
      expect(state.roundingEnabled).toBe(false);

      state.loadState();
      expect(state.loans.length).toBe(3);
      expect(state.budgets.length).toBe(3);
      expect(state.roundingEnabled).toBe(true);
    });

    it('builds subtitles, table titles, amortization rows, and totals', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      state.loans = Loans();
      state.budgets = Budgets();

      const baseLoan = state.loans[0];
      const budget = state.monthlyBudgets[0];

      const sub = state.buildLoanSubtitle(baseLoan);
      expect(sub).toContain('Payments');

      const title = state.buildAmortizationTableTitle(baseLoan, budget);
      expect(title).toContain('Amortization Table');

      const tableSub = state.buildAmortizationTableSubtitle(baseLoan, budget);
      expect(tableSub).toContain('/month');

      const schedule = state.getPaymentSchedule(baseLoan.id, budget.id);
      const rows = state.amortizationTableRows(schedule);
      expect(rows.length).toBe(schedule.amortizationSchedule.length);

      const totals = state.amortizationTableTotals(schedule);
      expect(totals[constants.TK_PERIOD]).toBe('Totals');

      const numPayments = state.getNumPayments(baseLoan.id, budget.id);
      expect(numPayments).toBe(schedule.amortizationSchedule.length);

      const lifetimeInterest = state.getLifetimeInterest(baseLoan.id, budget.id);
      expect(lifetimeInterest).toBeGreaterThan(0);

      const partialInterest = state.getInterestUpToPeriod(baseLoan.id, budget.id, 5);
      expect(partialInterest).toBeGreaterThan(0);

      const loanComp = state.getLoanComparativeAnalysis(baseLoan.id);
      expect(loanComp).toBeDefined();

      const budgetComp = state.getBudgetComparativeAnalysis(budget.id);
      expect(budgetComp).toBeDefined();

      // Test refinancing scenario integration with schedules, names, and comparative analysis
      const scenId = state.createRefinanceScenario(baseLoan.id, baseLoan.currentBalance, 0.035, 3, 'Refi 3Yr', 150);
      expect(state.loansWithScenarios.some((l) => l.id === scenId)).toBe(true);
      expect(state.getLoanName(scenId)).toBe('Refi 3Yr');

      const scenDefaultSchedule = state.getPaymentSchedule(scenId, constants.DEFAULT);
      expect(scenDefaultSchedule.amortizationSchedule.length).toBeGreaterThan(0);

      const scenExtraBudgetSchedule = state.getPaymentSchedule(scenId, budget.id);
      expect(scenExtraBudgetSchedule.amortizationSchedule.length).toBeLessThanOrEqual(
        scenDefaultSchedule.amortizationSchedule.length
      );

      const refiComp = state.getRefinancingComparativeAnalysis(baseLoan.id, budget.id);
      expect(refiComp['Monthly Payment'][baseLoan.id]).toBeDefined();
      expect(refiComp['Monthly Payment'][scenId]).toBeDefined();
      expect(refiComp['Periods to Payoff'][scenId]).toBe(scenExtraBudgetSchedule.amortizationSchedule.length);

      const scenLoanComp = state.getLoanComparativeAnalysis(scenId);
      expect(scenLoanComp['Total Interest'][budget.id]).toBeDefined();

      state.setSelectedLoanId(baseLoan.id);
      expect(state.repatriateTabularAnalysis['Total Cost'][scenId]).toBeDefined();
      expect(state.debtonateTabularAnalysis['Total Cost'][budget.id]).toBeDefined();

      state.setPhase(constants.PHASE_REPATRIATE);
      const repatriateBudgetComp = state.getBudgetComparativeAnalysis(budget.id);
      expect(repatriateBudgetComp['Total Cost'][scenId]).toBeDefined();
    });

    it('applies consistent moneyfunx CYM inflation lensing across debt paydown and refinancing', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.sortLoans();

      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const budgetId = state.budgets[0].id;
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.045,
        15,
        'Refi 4.5%',
        500
      );

      // Nominal baseline
      expect(globalOptions.deflateAllMoney).toBe(false);
      const nominalTotalSched = state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT);
      const nominalRefiSched = state.getPaymentSchedule(scenId, constants.DEFAULT);
      const nominalRefiExtraSched = state.getPaymentSchedule(scenId, budgetId);
      const nominalTitle = state.buildAmortizationTableTitle(houseLoan, state.getBudget(budgetId)!);
      expect(nominalTitle).not.toContain('(CYM)');

      // Enable CYM Inflation Lens at 3%
      globalOptions.setInflationFactor(3);
      globalOptions.toggleDeflateAllMoney();
      expect(globalOptions.deflateAllMoney).toBe(true);

      const cymTotalSched = state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT);
      const cymRefiSched = state.getPaymentSchedule(scenId, constants.DEFAULT);
      const cymRefiExtraSched = state.getPaymentSchedule(scenId, budgetId);

      // Payoff duration in periods is unchanged, while real principal & real interest paid are lower
      expect(cymTotalSched.amortizationSchedule.length).toBe(nominalTotalSched.amortizationSchedule.length);
      expect(Number(cymTotalSched.lifetimeInterest)).toBeLessThan(Number(nominalTotalSched.lifetimeInterest));
      expect(Number(cymTotalSched.lifetimePrincipal)).toBeLessThan(Number(nominalTotalSched.lifetimePrincipal));

      // Refinancing schedules (both default and extra budget) are deflated identically
      expect(Number(cymRefiSched.lifetimeInterest)).toBeLessThan(Number(nominalRefiSched.lifetimeInterest));
      expect(Number(cymRefiExtraSched.lifetimeInterest)).toBeLessThan(Number(nominalRefiExtraSched.lifetimeInterest));

      // Comparative analysis Total Cost (CYM) reflects real principal + real interest + upfront fees
      const expectedRefiTotalCost = Number(cymRefiSched.lifetimePrincipal)
        + Number(cymRefiSched.lifetimeInterest)
        + 500;
      const refiComp = state.getRefinancingComparativeAnalysis(houseLoan.id, constants.DEFAULT);
      expect(refiComp['Total Cost (CYM)'][scenId]).toBe(globalOptions.Money(expectedRefiTotalCost));
      expect(refiComp['Total Interest (CYM)'][scenId]).toBeDefined();

      // Titles and graph headers reflect CYM mode
      expect(state.buildAmortizationTableTitle(houseLoan, state.getBudget(budgetId)!)).toContain('(CYM)');
      expect(state.balancesGraphs.header(constants.TOTALS)).toContain('(CYM)');
      expect(state.interestPaidGraphs.header(constants.TOTALS)).toContain('(CYM)');
      expect(state.interestSavedGraphs.header(constants.TOTALS)).toContain('(CYM)');

      // Annual cadence yields slightly different real totals than periodic compounding
      const periodicRealInterest = Number(cymTotalSched.lifetimeInterest);
      globalOptions.setInflationCadence('annual');
      const annualRealInterest = Number(state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT).lifetimeInterest);
      expect(annualRealInterest).not.toBe(periodicRealInterest);
      expect(annualRealInterest).toBeLessThan(Number(nominalTotalSched.lifetimeInterest));
    });

    it('shows parenthetical inflation-devalued amounts in amortization tables only when inflation is toggled on', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      globalOptions.setInflationFactor(3);

      // Inflation OFF: clean nominal values only, no parentheses or note
      const nominalSched = state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT);
      const offRows = state.amortizationTableRows(nominalSched);
      const offTotals = state.amortizationTableTotals(nominalSched);
      expect(offRows[0][constants.TK_AMOUNT_PAID]).not.toContain('(');
      expect(offTotals[constants.TK_INTEREST_PAID]).not.toContain('(');
      expect(globalOptions.amortizationInflationNote).toBe('');

      // Inflation ON: inflation-adjusted primary + parenthetical unadjusted nominal
      globalOptions.toggleDeflateAllMoney();
      const cymSched = state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT);
      const nominalBase = state.getNominalPaymentSchedule(constants.TOTALS, constants.DEFAULT);
      const onRows = state.amortizationTableRows(cymSched, nominalBase);
      const onTotals = state.amortizationTableTotals(cymSched, nominalBase);

      expect(onRows[0][constants.TK_AMOUNT_PAID]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onRows[0][constants.TK_PRINCIPAL_PAID]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onRows[0][constants.TK_INTEREST_PAID]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onRows[0][constants.TK_PRINCIPAL_REMAINING]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onTotals[constants.TK_AMOUNT_PAID]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onTotals[constants.TK_INTEREST_PAID]).toMatch(/\$.+\s\(\$.+\)/);
      expect(onTotals[constants.TK_PRINCIPAL_REMAINING]).toBe(globalOptions.Money(0));
      expect(globalOptions.amortizationInflationNote).toContain('unadjusted nominal in parentheses');

      // Zero inflation omits redundant parentheses, CYM suffix, and Payment Value graph even when toggled on
      globalOptions.setInflationFactor(0);
      expect(globalOptions.amortizationInflationNote).toBe('');
      expect(globalOptions.cymSuffix).toBe('');
      expect(state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME]).toBeUndefined();
      const zeroRows = state.amortizationTableRows(
        state.getPaymentSchedule(constants.TOTALS, constants.DEFAULT),
        state.getNominalPaymentSchedule(constants.TOTALS, constants.DEFAULT)
      );
      expect(zeroRows[0][constants.TK_AMOUNT_PAID]).not.toContain('(');
    });

    it('surfaces real payment value graphs and Payment Worth at Payoff (CYM) only when inflation is toggled on', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.sortLoans();

      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const budgetId = state.budgets[0].id;
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.045,
        15,
        'Refi 4.5%',
        500
      );

      // Inflation OFF: no Payment Value graph and no Payment Worth at Payoff row
      expect(state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME]).toBeUndefined();
      expect(state.getLoanComparativeAnalysis(houseLoan.id)['Payment Worth at Payoff (CYM)']).toBeUndefined();
      expect(state.getBudgetComparativeAnalysis(budgetId)['Payment Worth at Payoff (CYM)']).toBeUndefined();
      expect(state.getRefinancingComparativeAnalysis(houseLoan.id, constants.DEFAULT)['Payment Worth at Payoff (CYM)']).toBeUndefined();

      state.setPhase(constants.PHASE_REPATRIATE);
      expect(state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME]).toBeUndefined();
      state.setPhase(constants.PHASE_DEBTONATE);

      // Inflation ON at 3%
      globalOptions.setInflationFactor(3);
      globalOptions.toggleDeflateAllMoney();

      // Debtonate phase: Payment Value | Time graph is exposed and declines over time
      const payGraph = state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME];
      expect(payGraph).toBeDefined();
      expect(payGraph.header(constants.TOTALS)).toContain('(CYM)');
      expect(payGraph.subheader(constants.TOTALS)).toContain('3%/yr');
      const defaultLine = payGraph.graphs![constants.TOTALS].lines[constants.DEFAULT];
      expect(defaultLine.length).toBeGreaterThan(24);
      // Compare period 1 against an interior period before final partial payment
      expect(defaultLine[12].y).toBeLessThan(defaultLine[0].y);
      expect(defaultLine[24].y).toBeLessThan(defaultLine[12].y);

      // Comparative analysis tables include Payment Worth at Payoff (CYM)
      const loanComp = state.getLoanComparativeAnalysis(houseLoan.id);
      const budgetComp = state.getBudgetComparativeAnalysis(budgetId);
      const refiComp = state.getRefinancingComparativeAnalysis(houseLoan.id, constants.DEFAULT);
      expect(loanComp['Payment Worth at Payoff (CYM)']).toBeDefined();
      expect(loanComp['Payment Worth at Payoff (CYM)'][constants.DEFAULT]).not.toBe(
        globalOptions.Money(houseLoan.minPayment)
      );
      expect(budgetComp['Payment Worth at Payoff (CYM)']).toBeDefined();
      expect(budgetComp['Payment Worth at Payoff (CYM)'][houseLoan.id]).toBeDefined();
      expect(refiComp['Payment Worth at Payoff (CYM)']).toBeDefined();
      expect(refiComp['Payment Worth at Payoff (CYM)'][scenId]).not.toBe(
        refiComp['Monthly Payment'][scenId]
      );

      // Repatriate phase: Refinancing Payment Value | Time graph is exposed
      state.setSelectedLoanId(houseLoan.id);
      state.setPhase(constants.PHASE_REPATRIATE);
      const refiPayGraph = state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME];
      expect(refiPayGraph).toBeDefined();
      expect(refiPayGraph.header(houseLoan.id)).toContain('(CYM)');
      expect(refiPayGraph.lineName(houseLoan.id)).toContain('/');
      expect(refiPayGraph.lineName(scenId)).toContain('/');
      const refiLine = refiPayGraph.graphs![houseLoan.id].lines[scenId];
      expect(refiLine.length).toBeGreaterThan(12);
      expect(refiLine[12].y).toBeLessThan(refiLine[0].y);
    });

    it('attaches nominalY and post-inflation hover labels to money graphs only when inflation is toggled on', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.sortLoans();

      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const budgetId = state.budgets[0].id;
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.045,
        15,
        'Refi 4.5%',
        500
      );

      // Inflation OFF: no nominalY on points, no parenthetical in tooltipLineName
      const offBalGraph = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      expect(offBalGraph.graphs![constants.TOTALS].lines[constants.DEFAULT][12].nominalY).toBeUndefined();
      expect(offBalGraph.tooltipLineName?.(constants.DEFAULT, 12)).not.toContain('(');

      // Inflation ON at 3%
      globalOptions.setInflationFactor(3);
      globalOptions.toggleDeflateAllMoney();

      // Balances graph: nominalY > y, clean valueLabel without (CYM), and inflation-adjusted (nominal) hover label
      const onBalGraph = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      const balPt = onBalGraph.graphs![constants.TOTALS].lines[constants.DEFAULT][24];
      expect(balPt.nominalY).toBeDefined();
      expect(balPt.nominalY!).toBeGreaterThan(balPt.y);
      expect(onBalGraph.valueLabel?.()).toBe('Balance');
      const balLineLabel = onBalGraph.tooltipLineName?.(constants.DEFAULT, 24) || '';
      expect(balLineLabel).toContain(`(${globalOptions.Money(state.totalMinPayment)})`);
      expect(balLineLabel).toContain(globalOptions.Money(globalOptions.deflate(state.totalMinPayment, 24)));

      // Interest Paid graph: nominalY on budget lines and inflated nominalY on principal_ref
      const intPaidGraph = state.graphs[constants.GRAPH_INTEREST_PAID_OVER_TIME];
      const intPaidPt = intPaidGraph.graphs![constants.TOTALS].lines[constants.DEFAULT][24];
      expect(intPaidPt.nominalY!).toBeGreaterThan(intPaidPt.y);
      expect(intPaidGraph.valueLabel?.()).toBe('Interest Paid');
      const principalRefPt = intPaidGraph.graphs![constants.TOTALS].lines['principal_ref'][24];
      expect(principalRefPt.nominalY!).toBeGreaterThan(principalRefPt.y);
      expect(intPaidGraph.tooltipLineName?.(constants.DEFAULT, 24)).toMatch(/\$.+\s\(\$.+\)/);

      // Interest Saved graph: tooltipYFormat shows inflation-adjusted (nominal) Saved | Paid
      const intSavedGraph = state.graphs[constants.GRAPH_INTEREST_SAVED_OVER_TIME];
      const savedPt = intSavedGraph.graphs![constants.TOTALS].lines[budgetId][24];
      expect(savedPt.nominalY!).toBeGreaterThan(savedPt.y);
      expect(intSavedGraph.valueLabel?.()).toBe('Saved | Paid');
      const savedFormatted = intSavedGraph.tooltipYFormat?.(
        savedPt.y,
        budgetId,
        savedPt.x,
        constants.TOTALS,
        savedPt
      );
      expect(savedFormatted).toContain(`${globalOptions.Money(savedPt.y)} (${globalOptions.Money(savedPt.nominalY!)})`);
      const refPt = intSavedGraph.graphs![constants.TOTALS].lines['default_interest_ref'][24];
      expect(
        intSavedGraph.tooltipYFormat?.(refPt.y, 'default_interest_ref', refPt.x, constants.TOTALS, refPt)
      ).toBe(`$0.00 | ${globalOptions.Money(refPt.y)} (${globalOptions.Money(refPt.nominalY!)})`);

      // Percent of Payment as Principal: percentage points have NO nominalY, but budget label shows post-inflation worth
      const pctGraph = state.graphs[constants.GRAPH_PERCENT_OF_PAYMENT_AS_PRINCIPAL];
      expect(pctGraph.graphs![constants.TOTALS].lines[constants.DEFAULT][24].nominalY).toBeUndefined();
      expect(pctGraph.tooltipLineName?.(constants.DEFAULT, 24)).toMatch(/\$.+\s\(\$.+\)/);
      expect(pctGraph.tooltipNote?.()).toContain('unadjusted nominal in parentheses');

      // Payment Value graph: nominalY > y and tooltipLineName includes (nominal)
      const payValGraph = state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME];
      const payPt = payValGraph.graphs![constants.TOTALS].lines[constants.DEFAULT][24];
      expect(payPt.nominalY!).toBeGreaterThan(payPt.y);
      expect(payValGraph.valueLabel?.()).toBe('Payment Worth');
      expect(payValGraph.tooltipLineName?.(constants.DEFAULT, 24)).toContain(`(${globalOptions.Money(state.totalMinPayment)})`);

      // Repatriate phase graphs: nominalY and scenario hover labels
      state.setSelectedLoanId(houseLoan.id);
      state.setPhase(constants.PHASE_REPATRIATE);
      const refiBalGraph = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      const refiBalPt = refiBalGraph.graphs![houseLoan.id].lines[scenId][24];
      expect(refiBalPt.nominalY!).toBeGreaterThan(refiBalPt.y);
      expect(refiBalGraph.valueLabel?.()).toBe('Balance');
      expect(refiBalGraph.tooltipLineName?.(scenId, 24, houseLoan.id)).toMatch(/\$.+\s\(\$.+\)/);

      const refiIntGraph = state.graphs[constants.GRAPH_INTEREST_PAID_OVER_TIME];
      const refiIntPt = refiIntGraph.graphs![houseLoan.id].lines[scenId][24];
      expect(refiIntPt.nominalY!).toBeGreaterThan(refiIntPt.y);
      expect(refiIntGraph.valueLabel?.()).toBe('Interest Paid');

      const refiPayGraph = state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME];
      const refiPayPt = refiPayGraph.graphs![houseLoan.id].lines[scenId][24];
      expect(refiPayPt.nominalY!).toBeGreaterThan(refiPayPt.y);
      expect(refiPayGraph.valueLabel?.()).toBe('Payment Worth');
      expect(refiPayGraph.tooltipLineName?.(scenId, 24, houseLoan.id)).toMatch(/\$.+\s\(\$.+\)/);
    });

    it('exercises all graph config callbacks in both nominal and CYM modes across Debtonate and Repatriate', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.sortLoans();
      globalOptions.setInflationFactor(3);

      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const budgetId = state.budgets[0].id;
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.045,
        15,
        'Refi 4.5%',
        500
      );
      state.setSelectedLoanId(houseLoan.id);

      const exerciseConfig = (
        cfg: any,
        anchorId: string,
        seriesIds: string[],
        period = 12,
        subheaderAnchorId: string = anchorId
      ) => {
        expect(typeof cfg.header(anchorId)).toBe('string');
        expect(typeof cfg.subheader(subheaderAnchorId)).toBe('string');
        if (cfg.seriesLabel) expect(typeof cfg.seriesLabel()).toBe('string');
        if (cfg.valueLabel) expect(typeof cfg.valueLabel()).toBe('string');
        expect(cfg.x(period)).toBeDefined();
        expect(cfg.xFormat(period)).toBeDefined();
        expect(typeof cfg.xLabel()).toBe('string');
        expect(cfg.y(500)).toBe(500);
        expect(typeof cfg.yFormat(500)).toBe('string');
        expect(typeof cfg.yLabel()).toBe('string');

        seriesIds.forEach((sid) => {
          expect(typeof cfg.color(sid)).toBe('string');
          expect(typeof cfg.lineName(sid)).toBe('string');
          if (cfg.tooltipLineName) {
            expect(typeof cfg.tooltipLineName(sid, period, anchorId)).toBe('string');
            expect(typeof cfg.tooltipLineName(sid, 0, anchorId)).toBe('string');
          }
          if (cfg.strokeDasharray) cfg.strokeDasharray(sid);
          if (cfg.strokeWidth) expect(typeof cfg.strokeWidth(sid)).toBe('number');
        });
      };

      for (const deflate of [false, true]) {
        globalOptions.deflateAllMoney = deflate;

        state.setPhase(constants.PHASE_DEBTONATE);
        exerciseConfig(state.balancesGraphs, houseLoan.id, [budgetId, constants.DEFAULT, 'missing']);
        exerciseConfig(state.budgetCardGraphConfig, houseLoan.id, [budgetId]);
        expect(state.budgetCardGraphConfig.subheader('missing-loan')).toBe('');
        exerciseConfig(state.loanCardGraphConfig, budgetId, [budgetId], 12, houseLoan.id);
        expect(state.loanCardGraphConfig.subheader('missing-loan')).toBe('');

        exerciseConfig(state.interestSavedGraphs, houseLoan.id, ['default_interest_ref', budgetId, constants.DEFAULT]);
        expect(state.interestSavedGraphs.yFormat(100)).toContain('$');
        expect(state.interestSavedGraphs.yFormat(100, 'default_interest_ref', 12)).toContain('|');
        expect(state.interestSavedGraphs.yFormat(100, budgetId, 12)).toContain('|');
        expect(state.interestSavedGraphs.yFormat(100, budgetId)).toContain('|');
        expect(state.interestSavedGraphs.tooltipYFormat?.(100)).toContain('$');
        expect(state.interestSavedGraphs.tooltipYFormat?.(100, 'default_interest_ref', 12, houseLoan.id)).toContain('|');
        expect(state.interestSavedGraphs.tooltipYFormat?.(0, budgetId, 0, houseLoan.id, { x: 0, y: 0, nominalY: 0 })).toContain('|');
        expect(state.interestSavedGraphs.tooltipYFormat?.(100, budgetId, 12, houseLoan.id)).toContain('|');

        exerciseConfig(state.interestPaidGraphs, houseLoan.id, ['principal_ref', budgetId, constants.DEFAULT]);
        exerciseConfig(state.percentOfPaymentAsPrincipalGraphs, houseLoan.id, [budgetId, constants.DEFAULT]);
        if (deflate) {
          exerciseConfig(state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME], houseLoan.id, [budgetId, constants.DEFAULT]);
        }

        state.setPhase(constants.PHASE_REPATRIATE);
        exerciseConfig(state.graphs[constants.GRAPH_BALANCES_OVER_TIME], houseLoan.id, [houseLoan.id, scenId, 'unknown-scenario']);
        exerciseConfig(state.graphs[constants.GRAPH_INTEREST_PAID_OVER_TIME], houseLoan.id, [houseLoan.id, scenId, 'unknown-scenario']);
        if (deflate) {
          exerciseConfig(state.graphs[constants.GRAPH_PAYMENT_VALUE_OVER_TIME], houseLoan.id, [houseLoan.id, scenId, 'unknown-scenario']);
        }
        // Scenario hover with unknown anchor loan
        expect(state.graphs[constants.GRAPH_BALANCES_OVER_TIME].tooltipLineName?.('unknown', 12, 'missing-parent')).toBe('unknown');
      }
    });

    it('reconstructs refinancing scenarios on importState and handles missing ID guards', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.04,
        15,
        'Saved Refi',
        250
      );
      state.reducePayments = false;
      state.refinancingUseHighestPayment = true;

      const exported = state.exportState();
      state.clearState();
      expect(Object.keys(state.refinancingScenarios).length).toBe(0);

      state.importState(exported);
      expect(state.refinancingScenarios[houseLoan.id]?.length).toBe(1);
      expect(state.refinancingScenarios[houseLoan.id][0].id).toBe(scenId);
      expect(state.refinancingScenarios[houseLoan.id][0].name).toBe('Saved Refi');
      expect(state.reducePayments).toBe(false);
      expect(state.refinancingUseHighestPayment).toBe(true);

      // Missing ID guards
      expect(state.getRefinancingComparativeAnalysis('missing-loan')).toStrictEqual({});
      expect(state.getLoanComparativeAnalysis('missing-loan')).toStrictEqual({});
      expect(state.getBudgetComparativeAnalysis('missing-budget')).toStrictEqual({});
      expect(state.getLoanName('unknown-loan-id')).toBe('unknown-loan-id');
      expect(state.getPaymentSchedule('missing-loan', constants.DEFAULT).amortizationSchedule).toStrictEqual([]);
      expect(state.getNominalPaymentSchedule('missing-loan', constants.DEFAULT).amortizationSchedule).toStrictEqual([]);

      // Counterpart resolution returning null when inflation ON without counterpart
      globalOptions.setInflationFactor(3);
      globalOptions.deflateAllMoney = true;
      const sched = state.getPaymentSchedule(houseLoan.id, constants.DEFAULT);
      const rows = state.amortizationTableRows(sched);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0][constants.TK_AMOUNT_PAID]).not.toContain('(');
    });

    it('computes Baseline-Term Equivalent APR across single loans, multi-loan budgets, refinancing, and CYM mode', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.loans = Loans();
      state.budgets = Budgets();
      state.sortLoans();

      const houseLoan = state.loans.find((l) => l.name === 'house')!;
      const highestBudget = state.budgets.reduce((max, b) => (b.relative > max.relative ? b : max), state.budgets[0]);

      // Single loan at baseline recovers nominal APR; extra budget visibly lowers equivalent APR
      const singleNominalRate = state.getEffectiveInterestRate(houseLoan.id, constants.DEFAULT)!;
      expect(singleNominalRate * 100).toBeCloseTo(Number(houseLoan.annualRate) * 100, 1);
      const singleExtraRate = state.getEffectiveInterestRate(houseLoan.id, highestBudget.id)!;
      expect(singleExtraRate).toBeLessThan(singleNominalRate);

      // Multi-loan portfolio: All Loans aggregate rate matches Minimum Budget baseline equivalent APR,
      // and higher budget lowers equivalent APR significantly
      const defaultPortfolioRate = state.getEffectiveInterestRate(constants.TOTALS, constants.DEFAULT)!;
      const acceleratedPortfolioRate = state.getEffectiveInterestRate(constants.TOTALS, highestBudget.id)!;
      expect(state.totalEffectiveInterestRate).toBeCloseTo(defaultPortfolioRate, 10);
      expect(state.totalsAsALoan.annualRate).toBeCloseTo(defaultPortfolioRate, 10);
      expect(acceleratedPortfolioRate).toBeLessThan(defaultPortfolioRate);

      // Refinancing scenario uses scenario balance and baseline term
      const scenId = state.createRefinanceScenario(
        houseLoan.id,
        houseLoan.currentBalance,
        0.04,
        15,
        'Refi 4%',
        0
      );
      const refiRate = state.getEffectiveInterestRate(scenId, constants.DEFAULT)!;
      expect(refiRate * 100).toBeCloseTo(4.0, 1);

      // CYM mode lowers budget effective APR by inflation drag while All Loans stays nominal
      globalOptions.setInflationFactor(3);
      globalOptions.toggleDeflateAllMoney();
      const realHouseRate = state.getEffectiveInterestRate(houseLoan.id, constants.DEFAULT)!;
      const realPortfolioRate = state.getEffectiveInterestRate(constants.TOTALS, constants.DEFAULT)!;
      expect(realHouseRate).toBeLessThan(singleNominalRate - 0.025);
      expect(realPortfolioRate).toBeLessThan(defaultPortfolioRate - 0.025);
      expect(state.totalEffectiveInterestRate).toBeCloseTo(defaultPortfolioRate, 10);

      // Single-loan portfolio recovers exact nominal APR; empty portfolio returns 0
      globalOptions.toggleDeflateAllMoney();
      state.loans = [houseLoan];
      expect(state.totalEffectiveInterestRate * 100).toBeCloseTo(Number(houseLoan.annualRate) * 100, 1);
      expect(state.totalEffectiveInterestRate).toBeCloseTo(
        state.getEffectiveInterestRate(constants.TOTALS, constants.DEFAULT)!,
        10
      );

      state.loans = [];
      expect(state.totalEffectiveInterestRate).toBe(0);

      // Unknown loan returns null
      expect(state.getEffectiveInterestRate('missing-loan', constants.DEFAULT)).toBeNull();
    });

    it('auto-selects a loan with refinancing offers when entering Refinancing phase or importing', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const autoId = state.createLoan(20000, 0.06, 5, 'Auto Loan', 18000, 0);
      const mortgageId = state.createLoan(420000, 0.0675, 30, '30-Year Mortgage', 395000, 0);
      state.createRefinanceScenario(mortgageId, 395000, 0.0585, 20, '20-Yr Refi', 4500);

      // Entering Repatriate from TOTALS (which has no offers) selects the loan with offers
      state.setSelectedLoanId(constants.TOTALS);
      state.setPhase(constants.PHASE_REPATRIATE);
      expect(state.selectedLoanId).toBe(mortgageId);

      // Manual selection back to TOTALS is respected; if TOTALS has consolidation offers, entering Repatriate keeps TOTALS
      state.setPhase(constants.PHASE_DEBTONATE);
      state.createRefinanceScenario(constants.TOTALS, 413000, 0.06, 20, 'Consolidation', 3000);
      state.setSelectedLoanId(constants.TOTALS);
      state.setPhase(constants.PHASE_REPATRIATE);
      expect(state.selectedLoanId).toBe(constants.TOTALS);

      // Explicit valid selectedLoanId in importState is honored in non-refi phase and normalized if stale
      state.importState({
        loans: state.loans,
        viewPhase: constants.PHASE_DEBTONATE,
        selectedLoanId: autoId,
      });
      expect(state.selectedLoanId).toBe(autoId);

      state.importState({
        loans: state.loans,
        viewPhase: constants.PHASE_DEBTONATE,
        selectedLoanId: 'stale-loan-id',
      });
      expect(state.selectedLoanId).toBe(autoId);
    });

    it('recalculates refinancing graphs, named tooltips, and comparative analysis when pivoting budgets and Use Highest Payment', () => {
      const state: DebtonateCoreStore = useDebtonateCoreStore();
      const mortgageId = state.createLoan(420000, 0.0675, 30, '30-Year Mortgage', 395000, 0);
      const budgetId = state.createBudget(300);
      const refiId = state.createRefinanceScenario(mortgageId, 395000, 0.055, 30, '30-Yr Refi (5.5%)', 4000);
      state.setSelectedLoanId(mortgageId);
      state.setPhase(constants.PHASE_REPATRIATE);

      const minGraph = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      expect(minGraph.lineName(mortgageId)).toContain(`${constants.NAME_CURRENT_TERMS} | `);
      expect(minGraph.lineName(refiId)).toContain('30-Yr Refi (5.5%) | ');
      const minRefiPeriods = minGraph.graphs![mortgageId].lines[refiId].length;

      // Pivoting to extra budget accelerates every scenario in refinancing graphs & tabular analysis
      state.setSelectedBudgetId(budgetId);
      const extraGraph = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      const extraRefiPeriods = extraGraph.graphs![mortgageId].lines[refiId].length;
      expect(extraRefiPeriods).toBeLessThan(minRefiPeriods);
      expect(state.repatriateTabularAnalysis['Periods to Payoff'][refiId]).toBe(extraRefiPeriods);

      // Toggling Use Highest Payment further accelerates lower-payment refi scenario on that budget
      state.toggleRefinancingUseHighestPayment();
      const highestRefiPeriods = state.graphs[constants.GRAPH_BALANCES_OVER_TIME].graphs![mortgageId].lines[refiId].length;
      expect(highestRefiPeriods).toBeLessThan(extraRefiPeriods);

      // Sub-pivot selection resets when switching loans or deleting the scenario
      state.setSelectedRefinancingScenarioId(refiId);
      expect(state.selectedRefinancingScenarioId).toBe(refiId);
      state.viewLoan(mortgageId, mortgageId);
      expect(state.selectedRefinancingScenarioId).toBeNull();
      state.viewLoan(mortgageId, refiId);
      expect(state.selectedRefinancingScenarioId).toBe(refiId);
      state.setSelectedLoanId(constants.TOTALS);
      expect(state.selectedRefinancingScenarioId).toBeNull();
    });
  });
});
