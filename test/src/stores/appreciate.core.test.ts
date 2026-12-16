import * as d3 from 'd3';
import { instrument } from 'moneyfunx';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import constants from '@/apps/appreciate/constants/constants';
import keys from '@/apps/appreciate/constants/keys';
import { useAppreciateCoreStore, AppreciateCoreStore } from '@/apps/appreciate/stores/core';
import sharedKeys from '@/apps/shared/constants/keys';
import { generateId } from '@/apps/shared/functions/id';
import { useGlobalOptionsStore, GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { Budget, MonthlyBudget } from '@/apps/shared/types/core';
import { UIInstrument } from '@/apps/appreciate/types/core';

function mockInstrument(
  currentBalance: number,
  annualRate: number,
  name: string,
  annualLimit: number = 0
): UIInstrument {
  const biInst = new instrument.Instrument(
    BigInt(Math.round(currentBalance * 100)),
    BigInt(Math.round(annualRate * 1_000_000)),
    constants.PERIODS_PER_YEAR,
    name,
    BigInt(Math.round(annualLimit * 100))
  );
  biInst.id = generateId();
  return {
    id: biInst.id,
    name: biInst.name,
    currentBalance: Number(biInst.currentBalance) / 100,
    annualRate: Number(biInst.annualRate) / 1_000_000,
    periodsPerYear: biInst.periodsPerYear,
    periodicRate: biInst.periodicRate,
    annualLimit: Number(biInst.annualLimit) / 100,
  };
}

const Instruments = (): UIInstrument[] => [
  mockInstrument(10000, 0.11, 'IRA', 6500),
  mockInstrument(0, 0.042666667, 'ABC'),
  mockInstrument(45000, 0.085, '401(K)', 23500),
];

const Budgets = (): Budget[] => [
  { id: generateId(), relative: 1200 },
  { id: generateId(), relative: 555 },
  { id: generateId(), relative: 200 },
];

describe('Appreciate Core Store', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('has correct total values', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();
    state.sortInstruments();

    expect(
      state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.name)
    ).toStrictEqual([constants.NAME_TOTALS_AS_AN_INSTRUMENT, 'IRA', '401(K)', 'ABC']);

    expect(
      state.monthlyBudgets.map((budget: MonthlyBudget) => budget.relative)
    ).toStrictEqual([1200, 555, 200, 0]);

    expect(state.totalAnnualLimit).toBe(30000);
    expect(state.totalCurrentBalance).toBe(55000);
  });

  describe('with budgets', async () => {
    it('creates a budget', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.createBudget(100);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.absolute.toFixed(2))
      ).toStrictEqual(['100.00', '0.00']);

      state.instruments = Instruments();
      expect(state.getBudget(constants.DEFAULT)!.absolute.toFixed(2)).toBe('0.00');

      state.createBudget(200);
      expect(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.absolute.toFixed(2))
      ).toStrictEqual(['200.00', '100.00', '0.00']);
    });

    it('deletes a budget', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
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
      const state: AppreciateCoreStore = useAppreciateCoreStore();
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
      const state: AppreciateCoreStore = useAppreciateCoreStore();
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
      const state: AppreciateCoreStore = useAppreciateCoreStore();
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

    it('manages withdrawal budgets', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.createWithdrawalBudget(4000);
      expect(state.monthlyWithdrawalBudgets.length).toBe(2); // 1 created + 1 default
      expect(state.monthlyWithdrawalBudgets[0].relative).toBe(4000);

      const withdrawalId = state.monthlyWithdrawalBudgets[0].id;
      expect(state.getWithdrawalBudgetName(withdrawalId)).toBe('Withdrawal 1');
      expect(state.getWithdrawalBudgetName(constants.DEFAULT)).toBe('Target Income');

      state.editWithdrawalBudget(withdrawalId);
      expect(state.currentBudgetId).toBe(withdrawalId);
      expect(state.budgetFormActive).toBe(true);
      state.exitBudgetForm();

      state.deleteWithdrawalBudget(withdrawalId);
      expect(state.monthlyWithdrawalBudgets.length).toBe(1);
    });
  });

  describe('with instruments', async () => {
    it('creates an instrument', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const firstInstrumentDummy = Instruments()[0];
      state.createInstrument(
        firstInstrumentDummy.currentBalance,
        firstInstrumentDummy.annualRate,
        firstInstrumentDummy.name,
        firstInstrumentDummy.annualLimit
      );

      expect(
        state.instruments.map((instrument: UIInstrument) => instrument.name)
      ).toStrictEqual(
        ['IRA']
      );

      expect(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.name)
      ).toStrictEqual(
        [constants.NAME_TOTALS_AS_AN_INSTRUMENT, 'IRA']
      );
    });

    it('deletes an instrument', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.instruments = Instruments();
      state.sortInstruments();
      const firstInstrumentId = state.instruments[0].id;
      expect(state.instruments.length).toBe(3);

      state.deleteInstrument(firstInstrumentId);
      expect(state.instruments.length).toBe(2);
      expect(state.instruments.map((instrument: UIInstrument) => instrument.name)).toStrictEqual(['401(K)', 'ABC']);
    });

    it('edits an instrument', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.instruments = Instruments();
      state.sortInstruments();
      const firstInstrumentId = state.instruments[0].id;
      const firstInstrument = state.getInstrument(firstInstrumentId)!;
      expect(state.currentInstrumentId).toBe(null);
      expect(state.instrumentFormActive).toBe(false);

      state.editInstrument(firstInstrumentId);
      expect(state.currentInstrumentId).toBe(firstInstrumentId);
      expect(state.instrumentFormActive).toBe(true);

      const editedInstrumentId = state.createInstrument(
        firstInstrument.currentBalance,
        4.88,
        'Beans',
        0
      );
      state.exitInstrumentForm();
      expect(state.currentInstrumentId).toBe(null);
      expect(state.instrumentFormActive).toBe(false);
      expect(state.getInstrument(firstInstrumentId)).toBe(undefined);
      expect(state.getInstrument(editedInstrumentId)!.name).toBe('Beans');
    });

    it('gets intstrument attributes', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.instruments = Instruments();
      state.sortInstruments();
      const firstInstrumentId = state.instruments[0].id;
      expect(state.getInstrumentIndex(constants.TOTALS)).toBe(0);
      expect(state.getInstrumentName(constants.TOTALS)).toBe(constants.NAME_TOTALS_AS_AN_INSTRUMENT);
      expect(state.getInstrumentIndex(firstInstrumentId)).toBe(1);
      expect(state.getInstrumentName(firstInstrumentId)).toBe('IRA');
    });
  });

  it('handles internal state', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

    const initialState = state.exportState();
    expect(Object.keys(initialState)).toStrictEqual([
      sharedKeys.LS_BASE_DATE,
      sharedKeys.LS_CURRENCY,
      sharedKeys.LS_DEFLATE_ALL_MONEY,
      sharedKeys.LS_INFLATION_CADENCE,
      sharedKeys.LS_INFLATION_FACTOR,
      sharedKeys.LS_LANGUAGE,
      sharedKeys.LS_PERIODS_AS_DATES,
      keys.LS_ACCRUE_BEFORE_CONTRIBUTION,
      keys.LS_BUDGETS,
      keys.LS_DESIRED_NET_INCOME,
      keys.LS_INDEX_LIMITS_TO_INFLATION,
      keys.LS_INFLATE_CONTRIBUTIONS,
      keys.LS_INFLATE_WITHDRAWALS,
      keys.LS_RETIREMENT_TAX_RATE,
      keys.LS_INSTRUMENTS,
      keys.LS_SELECTED_CAREER_BUDGET_ID,
      keys.LS_VIEW_PHASE,
      keys.LS_WITHDRAWAL_BUDGETS,
      keys.LS_YEARS_TO_CONTRIBUTE,
      keys.LS_YEARS_TO_SPEND,
    ]);

    expect(state.stateHash).toMatch(/^[0-9a-f]{8}$/);
    const initialHash = state.stateHash;

    state.budgets = Budgets();
    state.instruments = Instruments();

    expect(state.stateHash).not.toBe(initialHash);
    state.setInflationFactor(5);
    state.setDesiredNetIncome(6000);
    state.setRetirementTaxRate(20);
    state.toggleAccrueBeforeContribution();
    state.toggleDeflateAllMoney(4);
    state.toggleIndexLimitsToInflation();
    state.toggleInflateContributions();
    state.toggleInflateWithdrawals();
    state.setYearsToContribute(30);
    state.setYearsToSpend(42);
    globalOptions.setCurrency('JPY');
    globalOptions.setLanguage('en-GB');

    const changedState = state.exportState();
    state.saveState();
    state.clearState();

    expect(state.budgets).toStrictEqual(initialState[keys.LS_BUDGETS]);
    expect(state.instruments.map(
      (instrument: UIInstrument) => instrument.name)
    ).toStrictEqual(initialState[keys.LS_INSTRUMENTS].map(
      (instrument: any) => instrument.name
    ));
    expect(state.accrueBeforeContribution).toBe(initialState[keys.LS_ACCRUE_BEFORE_CONTRIBUTION]);
    expect(state.deflateAllMoney).toBe(initialState[sharedKeys.LS_DEFLATE_ALL_MONEY]);
    expect(state.desiredNetIncome).toBe(initialState[keys.LS_DESIRED_NET_INCOME]);
    expect(state.indexLimitsToInflation).toBe(initialState[keys.LS_INDEX_LIMITS_TO_INFLATION]);
    expect(state.inflateContributions).toBe(initialState[keys.LS_INFLATE_CONTRIBUTIONS]);
    expect(state.inflateWithdrawals).toBe(initialState[keys.LS_INFLATE_WITHDRAWALS]);
    expect(state.retirementTaxRate).toBe(initialState[keys.LS_RETIREMENT_TAX_RATE]);
    expect(state.inflationFactor).toBe(initialState[sharedKeys.LS_INFLATION_FACTOR]);
    expect(state.yearsToContribute).toBe(initialState[keys.LS_YEARS_TO_CONTRIBUTE]);
    expect(state.yearsToSpend).toBe(initialState[keys.LS_YEARS_TO_SPEND]);
    expect(globalOptions.language).toBe(initialState[sharedKeys.LS_LANGUAGE]);
    expect(globalOptions.currency).toBe(initialState[sharedKeys.LS_CURRENCY]);

    state.loadState();
    expect(state.budgets).toStrictEqual(changedState[keys.LS_BUDGETS]);
    expect(state.instruments.map(
      (instrument: UIInstrument) => instrument.name
    )).toStrictEqual(changedState[keys.LS_INSTRUMENTS].map(
      (instrument: any) => instrument.name
    ));
    expect(state.accrueBeforeContribution).toBe(changedState[keys.LS_ACCRUE_BEFORE_CONTRIBUTION]);
    expect(state.deflateAllMoney).toBe(changedState[sharedKeys.LS_DEFLATE_ALL_MONEY]);
    expect(state.desiredNetIncome).toBe(changedState[keys.LS_DESIRED_NET_INCOME]);
    expect(state.indexLimitsToInflation).toBe(changedState[keys.LS_INDEX_LIMITS_TO_INFLATION]);
    expect(state.inflateContributions).toBe(changedState[keys.LS_INFLATE_CONTRIBUTIONS]);
    expect(state.inflateWithdrawals).toBe(changedState[keys.LS_INFLATE_WITHDRAWALS]);
    expect(state.retirementTaxRate).toBe(changedState[keys.LS_RETIREMENT_TAX_RATE]);
    expect(state.inflationFactor).toBe(changedState[sharedKeys.LS_INFLATION_FACTOR]);
    expect(state.yearsToContribute).toBe(changedState[keys.LS_YEARS_TO_CONTRIBUTE]);
    expect(state.yearsToSpend).toBe(changedState[keys.LS_YEARS_TO_SPEND]);
    expect(globalOptions.language).toBe(changedState[sharedKeys.LS_LANGUAGE]);
    expect(globalOptions.currency).toBe(changedState[sharedKeys.LS_CURRENCY]);
  });

  it('manages component states', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    const firstBudgetId = state.monthlyBudgets[1].id;
    state.instruments = Instruments();
    const firstInstrumentId = state.instruments[0].id;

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

    // instrumentDetailsPanelActive
    expect(state.instrumentDetailsPanelActive).toBe(false);
    state.viewInstrument(firstInstrumentId);
    expect(state.instrumentDetailsPanelActive).toBe(true);
    expect(state.currentInstrumentId).toBe(firstInstrumentId);
    state.unviewInstrument();
    expect(state.instrumentDetailsPanelActive).toBe(false);
    expect(state.currentInstrumentId).toBe(null);

    // instrumentFormActive
    expect(state.instrumentFormActive).toBe(false);
    state.openInstrumentForm();
    expect(state.instrumentFormActive).toBe(true);
    state.exitInstrumentForm();
    expect(state.currentInstrumentId).toBe(null);
    expect(state.instrumentFormActive).toBe(false);
    state.editInstrument(firstInstrumentId);
    expect(state.currentInstrumentId).toBe(firstInstrumentId);
    expect(state.instrumentFormActive).toBe(true);
    state.exitInstrumentForm();
    expect(state.instrumentFormActive).toBe(false);
    expect(state.currentInstrumentId).toBe(null);
  });

  it('toggles phase and updates related getters', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    expect(state.viewPhase).toBe(constants.PHASE_CAREER);
    state.togglePhase();
    expect(state.viewPhase).toBe(constants.PHASE_RETIREMENT);
    state.togglePhase();
    expect(state.viewPhase).toBe(constants.PHASE_CAREER);
  });

  it('updates selected career budget id', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.setSelectedCareerBudgetId('some-id');
    expect(state.selectedCareerBudgetId).toBe('some-id');
  });

  it('builds titles', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();
    state.sortInstruments();
    const firstBudgetId = state.monthlyBudgets[0].id;
    const firstInstrumentId = state.instruments[0].id;
    expect(state.buildInstrumentSubtitle(state.getInstrument(firstInstrumentId)!)).toBe(
      '($10,000.00 | 11%)'
    );

    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.instrumentFormTitle).toBe('Creating an Instrument');
    state.editBudget(firstBudgetId);
    expect(state.budgetFormTitle).toBe('Editing Budget 1');
    expect(state.instrumentFormTitle).toBe('Creating an Instrument');
    state.exitBudgetForm();

    state.editInstrument(firstInstrumentId);
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.instrumentFormTitle).toBe('Editing IRA');
    state.exitInstrumentForm();
    expect(state.budgetFormTitle).toBe('Creating a Budget');
    expect(state.instrumentFormTitle).toBe('Creating an Instrument');

    expect(
      state.buildAmortizationTableSubtitle(
        state.getInstrument(firstInstrumentId)!,
        state.getBudget(firstBudgetId)!
      )
    ).toBe('($10,000.00 | 11% | $1,200.00/month | 300 Contributions)');
    expect(
      state.buildAmortizationTableTitle(
        state.getInstrument(firstInstrumentId)!,
        state.getBudget(firstBudgetId)!
      )
    ).toBe('Amortization Table - IRA | Budget 1');
  });

  it('generates withdrawal-based amortization table content', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = Instruments();
    state.togglePhase(); // Retirement Phase

    const withdrawalSchedule = state.withdrawalSchedules[constants.TOTALS][constants.DEFAULT];
    const rows = state.amortizationTableRows(withdrawalSchedule);
    const totals = state.amortizationTableTotals(withdrawalSchedule);
    const headers = state.amortizationTableHeaders;

    expect(headers.map(h => h.key)).toContain('withdrawal');
    expect(headers.map(h => h.key)).toContain('netAmount');
    expect(rows[0]).toHaveProperty('withdrawal');
    expect(rows[0]).toHaveProperty('netAmount');
    expect(totals).toHaveProperty('withdrawal');
    expect(totals).toHaveProperty('netAmount');

    // Headers in retirement phase
    const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
    const periodHeader = headers.find(h => h.key === constants.TK_PERIOD);
    expect(periodHeader?.label).toBe('Withdrawal Number');

    globalOptions.togglePeriodsAsDates();
    expect(state.amortizationTableHeaders.find(h => h.key === constants.TK_PERIOD)?.label).toBe('Withdrawal Date');
    globalOptions.togglePeriodsAsDates();
  });

  it('computes withdrawal scenarios with custom withdrawal budgets', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = Instruments();
    state.togglePhase(); // Retirement Phase
    state.createWithdrawalBudget(6000);

    const withdrawalBudgetId = state.withdrawalBudgets[0].id;
    const schedule = state.getWithdrawalSchedule(constants.TOTALS, withdrawalBudgetId);

    expect(schedule.amortizationSchedule.length).toBeGreaterThan(0);
    expect(schedule.lifetimeWithdrawal).toBeGreaterThan(0);
  });

  it('computes contribution schedules', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();

    expect(
      Object.keys(state.contributionScenarios)
    ).toStrictEqual(
      state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id)
    );

    state.monthlyBudgets.forEach((budget: MonthlyBudget) => {
      expect(
        Object.keys(state.contributionScenarios[budget.id].contributionSchedule)
      ).toStrictEqual(
        [...state.instruments.map((instrument: UIInstrument) => instrument.id), constants.TOTALS]
      );
      expect(
        state.contributionScenarios[budget.id].contributionAmount
      ).toBe(
        budget.relative
      );
    });
  });

  it('computes contribution summaries', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();

    expect(
      Object.keys(state.contributionSchedules)
    ).toStrictEqual(
      state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id)
    );

    Object.keys(state.contributionSchedules).forEach((instrumentId) => {
      expect(
        Object.keys(state.contributionSchedules[instrumentId])
      ).toStrictEqual(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id)
      );
    });
  });

  it('computes withdrawal scenarios', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();

    expect(
      Object.keys(state.withdrawalScenarios).sort()
    ).toStrictEqual(
      state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id).sort()
    );

    state.monthlyBudgets.forEach((budget: MonthlyBudget) => {
      expect(
        Object.keys(state.withdrawalScenarios[budget.id])
      ).toStrictEqual(
        [...state.instruments.map((instrument: UIInstrument) => instrument.id), constants.TOTALS]
      );
    });
  });

  it('computes withdrawal summaries', async () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.budgets = Budgets();
    state.instruments = Instruments();

    expect(
      Object.keys(state.withdrawalSchedules)
    ).toStrictEqual(
      state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id)
    );

    Object.keys(state.withdrawalSchedules).forEach((instrumentId) => {
      expect(
        Object.keys(state.withdrawalSchedules[instrumentId])
      ).toStrictEqual(
        state.monthlyBudgets.map((budget: MonthlyBudget) => budget.id)
      );
    });
  });

  describe('with graphing', () => {
    it('configures graphs', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();

      expect(state.graphXScale).toStrictEqual(d3.scaleLinear);

      state.budgets = Budgets();
      state.instruments = Instruments();

      const firstBudgetId = state.budgets[0].id;
      const firstInstrumentId = state.instruments[0].id;

      expect(
        Object.keys(state.graphs)
      ).toStrictEqual([
        constants.GRAPH_BALANCES_OVER_TIME,
        constants.GRAPH_PURCHASING_POWER_OVER_TIME,
        constants.GRAPH_CONTRIBUTIONS_VS_GROWTH_OVER_TIME,
        constants.GRAPH_ESCAPE_VELOCITY_OVER_TIME,
        constants.GRAPH_PASSIVE_INCOME_OVER_TIME,
      ]);

      state.setPhase(constants.PHASE_RETIREMENT);
      expect(
        Object.keys(state.graphs)
      ).toStrictEqual([
        constants.GRAPH_BALANCES_OVER_TIME,
        constants.GRAPH_PURCHASING_POWER_OVER_TIME,
        constants.GRAPH_LONGEVITY_ENVELOPE_OVER_TIME,
        constants.GRAPH_YIELD_VS_DRAWDOWN_OVER_TIME,
      ]);
      state.setPhase(constants.PHASE_CAREER);

      globalOptions.togglePeriodsAsDates();
      expect(state.graphXScale).toStrictEqual(d3.scaleTime);

      const i1B1Interest = (state.cardGraphs[firstInstrumentId][firstBudgetId] as any)[0];
      const i1B1Contribution = (state.cardGraphs[firstInstrumentId][firstBudgetId] as any)[1];

      expect(Object.keys(i1B1Interest)).toStrictEqual([
        'label',
        'value',
        'color',
      ]);

      expect(Object.keys(i1B1Contribution)).toStrictEqual([
        'label',
        'value',
        'color',
      ]);

      [
        state.budgetCardGraphConfig,
        state.instrumentCardGraphConfig,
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
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();

      expect(
        Object.keys(state.graphs[constants.GRAPH_BALANCES_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );
    });

    it('computes purchasing power over time graph content', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();

      expect(
        Object.keys(state.graphs[constants.GRAPH_PURCHASING_POWER_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );
    });

    it('computes contributions vs growth graph content', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();

      expect(
        Object.keys(state.graphs[constants.GRAPH_CONTRIBUTIONS_VS_GROWTH_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );
    });

    it('computes escape velocity graph content', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();

      expect(
        Object.keys(state.graphs[constants.GRAPH_ESCAPE_VELOCITY_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );
    });

    it('computes passive income graph content', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();

      expect(
        Object.keys(state.graphs[constants.GRAPH_PASSIVE_INCOME_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );
    });

    it('computes retirement longevity envelope and yield vs drawdown graph content', async () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.budgets = Budgets();
      state.instruments = Instruments();
      state.setPhase(constants.PHASE_RETIREMENT);

      expect(
        Object.keys(state.graphs[constants.GRAPH_LONGEVITY_ENVELOPE_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );

      expect(
        Object.keys(state.graphs[constants.GRAPH_YIELD_VS_DRAWDOWN_OVER_TIME].graphs || {}).sort()
      ).toStrictEqual(
        state.instrumentsWithTotals.map((instrument: UIInstrument) => instrument.id).sort()
      );

      state.setPhase(constants.PHASE_CAREER);
    });
  });

  it('imports state directly from external object', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    const globalOptions = useGlobalOptionsStore();

    state.importState({
      [keys.LS_BUDGETS]: [{ id: 'b-999', relative: 600 }],
      [keys.LS_INSTRUMENTS]: [{
        id: 'inst-999',
        name: 'Imported 401k',
        currentBalance: 50000,
        annualRate: 0.07,
        annualLimit: 23000,
      }],
      [keys.LS_DESIRED_NET_INCOME]: 8000,
      [keys.LS_RETIREMENT_TAX_RATE]: 18,
      [keys.LS_YEARS_TO_CONTRIBUTE]: 25,
      [keys.LS_YEARS_TO_SPEND]: 30,
      [keys.LS_ACCRUE_BEFORE_CONTRIBUTION]: true,
      [sharedKeys.LS_CURRENCY]: 'GBP',
    });

    expect(state.budgets.length).toBe(1);
    expect(state.budgets[0].relative).toBe(600);
    expect(state.instruments.length).toBe(1);
    expect(state.instruments[0].name).toBe('Imported 401k');
    expect(state.desiredNetIncome).toBe(8000);
    expect(state.retirementTaxRate).toBe(18);
    expect(state.yearsToContribute).toBe(25);
    expect(state.yearsToSpend).toBe(30);
    expect(globalOptions.currency).toBe('GBP');
  });

  it('calculates steady-state monthly withdrawal allowed by retirement settings', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = [
      {
        id: 'inst-1',
        name: 'Investment Account',
        currentBalance: 100000,
        annualRate: 0.06,
        periodsPerYear: 12,
        annualLimit: 0,
      } as any
    ];
    state.yearsToContribute = 0; // Immediate retirement balance = 100,000
    state.yearsToSpend = 20;
    state.retirementTaxRate = 10; // 10% effective tax

    const withdrawal = state.getSteadyStateMonthlyWithdrawal('inst-1', constants.DEFAULT);
    expect(withdrawal).toBeGreaterThan(600);
    expect(withdrawal).toBeLessThan(700);

    const totalWithdrawal = state.getSteadyStateMonthlyWithdrawal(constants.TOTALS, constants.DEFAULT);
    expect(totalWithdrawal).toBe(withdrawal);
  });

  it('normalizes career accumulation stats for current balance as principal', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = [
      {
        id: 'inst-1',
        name: 'Index Fund',
        currentBalance: 10000,
        annualRate: 0.08,
        periodsPerYear: 12,
        annualLimit: 0,
      } as any
    ];
    state.budgets = [
      { id: 'b1', relative: 500 } as any
    ];
    state.yearsToContribute = 10;

    // In investmentTabularAnalysis, minimumBudget (DEFAULT, relative: 0) is evaluated alongside b1
    const analysis = state.investmentTabularAnalysis;
    const defaultRatio = analysis['Interest/Principal Ratio'][constants.DEFAULT];
    expect(defaultRatio).not.toBe('0.0000');
    expect(defaultRatio).not.toBe('-');
    expect(Number(defaultRatio)).toBeGreaterThan(0);
    // Principal for DEFAULT should equal starting balance of 10000
    const globalOptions = useGlobalOptionsStore();
    expect(analysis['Principal'][constants.DEFAULT]).toBe(globalOptions.Money(10000));

    // getInstrumentComparativeAnalysis should also normalize starting balance as principal
    const instAnalysis = state.getInstrumentComparativeAnalysis('inst-1', true);
    expect(instAnalysis['Interest/Principal Ratio'][constants.DEFAULT]).toBe(defaultRatio);
    expect(instAnalysis['Starting Balance'][constants.DEFAULT]).toBe(globalOptions.Money(10000));
    expect(instAnalysis['Principal Contributed'][constants.DEFAULT]).toBe(globalOptions.Money(0));

    // getBudgetComparativeAnalysis should also normalize starting balance as principal
    const budgetAnalysis = state.getBudgetComparativeAnalysis(constants.DEFAULT, true);
    expect(budgetAnalysis['Interest/Principal Ratio']['inst-1']).toBe(defaultRatio);
  });

  it('calculates crossover period and crossover point correctly', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = [
      {
        id: 'inst-1',
        name: 'Growth ETF',
        currentBalance: 0,
        annualRate: 0.12, // 1% per month
        periodsPerYear: 12,
        annualLimit: 20000,
      } as any
    ];
    state.budgets = [
      { id: 'b1', relative: 1000 } as any
    ];
    state.yearsToContribute = 15;

    // Minimum budget has 0 contributions, so crossover is N/A
    const defaultCrossover = state.getCrossoverPoint(constants.TOTALS, constants.DEFAULT);
    expect(defaultCrossover.reached).toBe(false);
    expect(defaultCrossover.formatted).toBe('N/A');

    // Budget 1 contributes $1000/mo at 1%/mo.
    // When balance reaches $100,000, 1% interest is $1000/mo, matching contribution.
    const crossoverPeriod = state.getCrossoverPeriod(constants.TOTALS, 'b1');
    expect(crossoverPeriod).not.toBeNull();
    expect(typeof crossoverPeriod).toBe('number');
    expect(crossoverPeriod).toBeGreaterThan(0);

    const crossoverPoint = state.getCrossoverPoint(constants.TOTALS, 'b1');
    expect(crossoverPoint.reached).toBe(true);
    expect(crossoverPoint.formatted).toContain('Period');
  });

  it('calculates safe withdrawal rate with risk tier classifications', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    state.instruments = [
      {
        id: 'inst-1',
        name: 'Portfolio',
        currentBalance: 1000000,
        annualRate: 0.06,
        periodsPerYear: 12,
        annualLimit: 0,
      } as any
    ];
    state.budgets = [
      { id: 'b1', relative: 1000 } as any
    ];
    state.yearsToContribute = 10;
    state.yearsToSpend = 30;
    state.retirementTaxRate = 0;

    // Test career budget SWR comparison
    state.desiredNetIncome = 3000; // $36,000/yr on > $1M nest egg => < 3.5% (Safe)
    const swrSafe = state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS);
    expect(swrSafe.rate).toBeLessThanOrEqual(3.5);
    expect(swrSafe.tier).toBe('safe');
    expect(swrSafe.badgeClass).toBe('badge-success');

    state.desiredNetIncome = 6500; // $78,000/yr on $1.82M => ~4.28% (Benchmark)
    const swrBenchmark = state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS);
    expect(swrBenchmark.rate).toBeGreaterThan(3.5);
    expect(swrBenchmark.rate).toBeLessThanOrEqual(4.5);
    expect(swrBenchmark.tier).toBe('benchmark');
    expect(swrBenchmark.badgeClass).toBe('badge-info');

    state.desiredNetIncome = 15000; // $180,000/yr => High Risk
    const swrHighRisk = state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS);
    expect(swrHighRisk.rate).toBeGreaterThan(5.5);
    expect(swrHighRisk.tier).toBe('danger');
    expect(swrHighRisk.badgeClass).toBe('badge-error');
  });

  it('manages selectedInstrumentId, selectedBudgetId, and selectedWithdrawalBudgetId state and reset correctly', () => {
    const state: AppreciateCoreStore = useAppreciateCoreStore();
    expect(state.selectedInstrumentId).toBe(constants.TOTALS);
    expect(state.selectedBudgetId).toBe(constants.DEFAULT);
    expect(state.selectedWithdrawalBudgetId).toBe(constants.DEFAULT);

    state.setSelectedInstrumentId('inst-test-123');
    state.setSelectedBudgetId('budget-test-123');
    state.setSelectedWithdrawalBudgetId('withdraw-test-123');
    expect(state.selectedInstrumentId).toBe('inst-test-123');
    expect(state.selectedBudgetId).toBe('budget-test-123');
    expect(state.selectedWithdrawalBudgetId).toBe('withdraw-test-123');

    const instId = state.createInstrument(10000, 7, 'Temp IRA', 0);
    state.setSelectedInstrumentId(instId);
    state.deleteInstrument(instId);
    expect(state.selectedInstrumentId).toBe(constants.TOTALS);

    const budgetId = state.createBudget(500);
    state.setSelectedBudgetId(budgetId);
    state.setSelectedCareerBudgetId(budgetId);
    state.deleteBudget(budgetId);
    expect(state.selectedBudgetId).toBe(constants.DEFAULT);
    expect(state.selectedCareerBudgetId).toBe(constants.DEFAULT);

    const withdrawalId = state.createWithdrawalBudget(4000);
    state.setSelectedWithdrawalBudgetId(withdrawalId);
    state.deleteWithdrawalBudget(withdrawalId);
    expect(state.selectedWithdrawalBudgetId).toBe(constants.DEFAULT);

    state.setSelectedInstrumentId('inst-test-123');
    state.setSelectedBudgetId('budget-test-123');
    state.setSelectedWithdrawalBudgetId('withdraw-test-123');
    state.clearState();
    expect(state.selectedInstrumentId).toBe(constants.TOTALS);
    expect(state.selectedBudgetId).toBe(constants.DEFAULT);
    expect(state.selectedWithdrawalBudgetId).toBe(constants.DEFAULT);
  });

  describe('Appreciate Store Actions', () => {
    it('handles instrument CRUD, selection, and viewing', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const instId = state.createInstrument(50000, 0.08, 'Roth IRA', 7000);

      expect(state.instruments.length).toBe(1);
      expect(state.getInstrument(instId)?.name).toBe('Roth IRA');
      expect(state.getInstrumentName(instId)).toBe('Roth IRA');
      expect(state.getInstrumentIndex(instId)).toBeGreaterThanOrEqual(0);

      state.viewInstrument(instId);
      expect(state.instrumentDetailsPanelActive).toBe(true);
      expect(state.currentInstrumentId).toBe(instId);

      state.unviewInstrument();
      expect(state.instrumentDetailsPanelActive).toBe(false);
      expect(state.currentInstrumentId).toBeNull();

      state.openInstrumentForm();
      expect(state.instrumentFormActive).toBe(true);
      state.exitInstrumentForm();
      expect(state.instrumentFormActive).toBe(false);

      state.editInstrument(instId);
      expect(state.currentInstrumentId).toBe(instId);
      expect(state.instrumentFormActive).toBe(true);

      state.deleteInstrument(instId);
      expect(state.instruments.length).toBe(0);
    });

    it('handles withdrawal budget CRUD and naming', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const wBudgetId = state.createWithdrawalBudget(4500);

      expect(state.withdrawalBudgets.length).toBe(1);
      expect(state.getWithdrawalBudget(wBudgetId)?.relative).toBe(4500);
      expect(state.getWithdrawalBudgetName(wBudgetId)).toBe('Withdrawal 1');
      expect(state.getWithdrawalBudgetName(constants.DEFAULT)).toBe('Target Income');

      state.editWithdrawalBudget(wBudgetId);
      expect(state.currentBudgetId).toBe(wBudgetId);
      expect(state.budgetFormActive).toBe(true);

      state.deleteWithdrawalBudget(wBudgetId);
      expect(state.withdrawalBudgets.length).toBe(0);
    });

    it('handles settings, phase toggles, and deflation', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();

      state.setPhase(constants.PHASE_RETIREMENT);
      expect(state.viewPhase).toBe(constants.PHASE_RETIREMENT);

      state.togglePhase();
      expect(state.viewPhase).toBe(constants.PHASE_CAREER);

      state.setDesiredNetIncome(5000);
      expect(state.desiredNetIncome).toBe(5000);

      state.setRetirementTaxRate(15);
      expect(state.retirementTaxRate).toBe(15);

      state.setInflationFactor(3.5);
      expect(state.inflationFactor).toBe(3.5);

      state.setYearsToContribute(25);
      expect(state.yearsToContribute).toBe(25);

      state.setYearsToSpend(35);
      expect(state.yearsToSpend).toBe(35);

      state.setSelectedCareerBudgetId('b-test');
      expect(state.selectedCareerBudgetId).toBe('b-test');

      state.toggleAccrueBeforeContribution();
      expect(state.accrueBeforeContribution).toBe(true);

      state.toggleDeflateAllMoney(2.5);
      expect(state.deflateAllMoney).toBe(true);
      expect(state.inflationFactor).toBe(2.5);

      const deflated = state.deflate(1000, 12);
      expect(deflated).toBeLessThan(1000);

      state.openOptionsForm();
      expect(state.optionsFormActive).toBe(true);
      state.exitOptionsForm();
      expect(state.optionsFormActive).toBe(false);
    });

    it('handles persistence: saveState, loadState, clearState, and exportState', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.instruments = Instruments();
      state.budgets = Budgets();
      state.withdrawalBudgets = [{ id: 'w1', relative: 4000 }];
      state.desiredNetIncome = 4500;
      state.retirementTaxRate = 12;

      const exported = state.exportState();
      expect(exported[keys.LS_INSTRUMENTS].length).toBe(3);
      expect(exported[keys.LS_BUDGETS].length).toBe(3);
      expect(exported[keys.LS_WITHDRAWAL_BUDGETS].length).toBe(1);

      state.saveState();
      expect(localStorage.getItem(keys.LS_INSTRUMENTS)).toBeDefined();

      state.clearState();
      expect(state.instruments.length).toBe(0);
      expect(state.budgets.length).toBe(0);
      expect(state.withdrawalBudgets.length).toBe(0);

      state.loadState();
      expect(state.instruments.length).toBe(3);
      expect(state.budgets.length).toBe(3);
      expect(state.withdrawalBudgets.length).toBe(1);
      expect(state.desiredNetIncome).toBe(4500);
      expect(state.retirementTaxRate).toBe(12);
    });

    it('builds subtitles, table titles, rows, and totals for career and retirement', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      state.instruments = Instruments();
      state.budgets = Budgets();
      state.withdrawalBudgets = [{ id: 'w1', relative: 3500 }];

      const inst = state.instruments[0];
      const budget = state.monthlyBudgets[0];

      // Career phase subtitles and tables
      state.setPhase(constants.PHASE_CAREER);
      const instSub = state.buildInstrumentSubtitle(inst);
      expect(instSub).toContain('%');

      const title = state.buildAmortizationTableTitle(inst, budget);
      expect(title).toContain('Amortization Table');

      const subtitle = state.buildAmortizationTableSubtitle(inst, budget);
      expect(subtitle).toContain('Contributions');

      const sched = state.getContributionSchedule(inst.id, budget.id);
      const rows = state.amortizationTableRows(sched);
      expect(rows.length).toBe(sched.amortizationSchedule.length);

      const totals = state.amortizationTableTotals(sched);
      expect(totals[constants.TK_PERIOD]).toBe('Totals');

      const numContribs = state.getNumContributions(inst.id, budget.id);
      expect(numContribs).toBe(sched.amortizationSchedule.length);

      const maxBal = state.getMaxMoney(inst.id);
      expect(maxBal).toBeGreaterThan(0);

      const instComp = state.getInstrumentComparativeAnalysis(inst.id);
      expect(instComp).toBeDefined();

      const budgetComp = state.getBudgetComparativeAnalysis(budget.id);
      expect(budgetComp).toBeDefined();

      // Retirement phase subtitles and tables
      state.setPhase(constants.PHASE_RETIREMENT);
      const wBudget = state.monthlyWithdrawalBudgets[0];
      const retTitle = state.buildAmortizationTableTitle(inst, wBudget);
      expect(retTitle).toContain('Amortization Table');

      const retSub = state.buildAmortizationTableSubtitle(inst, wBudget);
      expect(retSub).toContain('Withdrawals');

      const wSched = state.getWithdrawalSchedule(inst.id, wBudget.id);
      const wRows = state.amortizationTableRows(wSched);
      expect(wRows.length).toBe(wSched.amortizationSchedule.length);

      const wTotals = state.amortizationTableTotals(wSched);
      expect(wTotals[constants.TK_PERIOD]).toBe('Totals');

      const numWithdrawals = state.getNumWithdrawals(inst.id, wBudget.id);
      expect(numWithdrawals).toBe(wSched.amortizationSchedule.length);

      const steady = state.getSteadyStateMonthlyWithdrawal(inst.id, wBudget.id);
      expect(steady).toBeGreaterThanOrEqual(0);
    });

    it('applies consistent moneyfunx inflation lensing and escalation across career and retirement', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.instruments = [
        mockInstrument(50000, 0.08, '401(K)', 20000),
      ];
      state.budgets = [{ id: 'b1', relative: 2000 }]; // exceeds $20k/yr ($1,666.67/mo) cap
      state.withdrawalBudgets = [{ id: 'w1', relative: 4000 }];
      state.yearsToContribute = 10;
      state.yearsToSpend = 20;
      state.desiredNetIncome = 4000;
      state.retirementTaxRate = 15;
      globalOptions.setInflationFactor(3);

      const instId = state.instruments[0].id;

      // 1. Nominal baseline
      const nominalCareer = state.getContributionSchedule(constants.TOTALS, 'b1');
      const nominalCareerEnd = Number(nominalCareer.amortizationSchedule.slice(-1)[0].currentBalance);
      const nominalPurchasingPowerPts = state.purchasingPowerGraphs.graphs![constants.TOTALS].lines['b1'];

      // Retirement periods are aligned to careerOffsetPeriods (120 -> periods 121..360)
      state.setPhase(constants.PHASE_RETIREMENT);
      state.setSelectedCareerBudgetId('b1');
      const nominalRetirement = state.getWithdrawalSchedule(constants.TOTALS, 'w1');
      expect(nominalRetirement.amortizationSchedule[0].period).toBe(121);
      expect(nominalRetirement.amortizationSchedule.slice(-1)[0].period).toBe(360);
      const nominalWithdrawalPP = state.withdrawalPurchasingPowerGraphs.graphs![constants.TOTALS].lines['w1'];
      const nominalSwr = state.getSafeWithdrawalRate(constants.TOTALS, 'w1').rate;
      const nominalCareerSwr = state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS).rate;

      // 2. Enable global CYM Inflation Lens
      globalOptions.toggleDeflateAllMoney();
      expect(state.deflateAllMoney).toBe(true);

      const cymCareer = state.getContributionSchedule(constants.TOTALS, 'b1');
      const cymCareerEnd = Number(cymCareer.amortizationSchedule.slice(-1)[0].currentBalance);
      expect(cymCareerEnd).toBeLessThan(nominalCareerEnd);
      // Real balance identity: start + realContribution + realGrowth === realEnd (within 1-cent rounding)
      expect(
        50000 + Number(cymCareer.lifetimeContribution) + Number(cymCareer.lifetimeGrowth)
      ).toBeCloseTo(cymCareerEnd, 1);

      // Dedicated Purchasing Power graphs NEVER double-deflate when CYM lens is toggled ON
      const cymPurchasingPowerPts = state.purchasingPowerGraphs.graphs![constants.TOTALS].lines['b1'];
      expect(cymPurchasingPowerPts[cymPurchasingPowerPts.length - 1].y).toBeCloseTo(
        nominalPurchasingPowerPts[nominalPurchasingPowerPts.length - 1].y,
        2
      );
      expect(cymPurchasingPowerPts[cymPurchasingPowerPts.length - 1].y).toBeCloseTo(cymCareerEnd, 2);

      // Retirement drawdown schedule is deflated all the way back to period 0 (today's dollars)
      const cymRetirement = state.getWithdrawalSchedule(constants.TOTALS, 'w1');
      expect(Number(cymRetirement.lifetimeWithdrawal)).toBeLessThan(Number(nominalRetirement.lifetimeWithdrawal));
      const cymWithdrawalPP = state.withdrawalPurchasingPowerGraphs.graphs![constants.TOTALS].lines['w1'];
      expect(cymWithdrawalPP[cymWithdrawalPP.length - 1].y).toBeCloseTo(
        nominalWithdrawalPP[nominalWithdrawalPP.length - 1].y,
        2
      );

      // SWR is dimensionless and strictly invariant to toggling the CYM display lens
      expect(state.getSafeWithdrawalRate(constants.TOTALS, 'w1').rate).toBeCloseTo(nominalSwr, 6);
      expect(state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS).rate).toBeCloseTo(nominalCareerSwr, 6);

      // Graph headers & amortization table title indicate (CYM)
      expect(state.balancesGraphs.header(constants.TOTALS)).toContain('(CYM)');
      expect(state.withdrawalBalancesGraphs.header(constants.TOTALS)).toContain('(CYM)');
      expect(state.buildAmortizationTableTitle(state.instruments[0], state.monthlyWithdrawalBudgets[0])).toContain('(CYM)');

      // 3. Escalation toggles are inactive when Inflation: Off, and escalate when Inflation: On
      globalOptions.toggleDeflateAllMoney(); // Inflation: Off
      const offFixedCapContrib = Number(state.getContributionSchedule(instId, 'b1').lifetimeContribution);
      state.toggleIndexLimitsToInflation();
      expect(Number(state.getContributionSchedule(instId, 'b1').lifetimeContribution)).toBe(offFixedCapContrib);

      // Re-enable Inflation: On to verify indexed cap & escalated contributions
      globalOptions.toggleDeflateAllMoney();
      state.toggleIndexLimitsToInflation(); // back off to get baseline
      const fixedCapNominalContrib = Number(state.getNominalContributionSchedule(instId, 'b1').lifetimeContribution);
      state.toggleIndexLimitsToInflation();
      const indexedCapNominalContrib = Number(state.getNominalContributionSchedule(instId, 'b1').lifetimeContribution);
      // Since $2,000/mo > $20k/yr initial cap, indexing the limit lets more dollars in each year
      expect(indexedCapNominalContrib).toBeGreaterThan(fixedCapNominalContrib);

      state.instruments = [mockInstrument(50000, 0.08, 'Taxable', 100000)];
      const flatContribTotal = Number(state.getNominalContributionSchedule(constants.TOTALS, 'b1').lifetimeContribution);
      state.toggleInflateContributions();
      const escalatedContribTotal = Number(state.getNominalContributionSchedule(constants.TOTALS, 'b1').lifetimeContribution);
      expect(escalatedContribTotal).toBeGreaterThan(flatContribTotal);

      // 4. Test inflation-escalated retirement withdrawals & BigInt calculateMaxWithdrawal (Inflation: On)
      const flatSteadyCym = state.getSteadyStateMonthlyWithdrawal(constants.TOTALS, 'b1');
      const flatWithdrawalSched = state.getNominalWithdrawalSchedule(constants.TOTALS, 'w1');
      const flatFirstWithdrawal = Number(flatWithdrawalSched.amortizationSchedule[0].withdrawal);

      state.toggleInflateWithdrawals();
      const escalatedWithdrawalSched = state.getNominalWithdrawalSchedule(constants.TOTALS, 'w1');
      const escalatedFirstWithdrawal = Number(escalatedWithdrawalSched.amortizationSchedule[0].withdrawal);
      // Year-1 nominal withdrawal is inflated across career years (period 121)
      expect(escalatedFirstWithdrawal).toBeGreaterThan(flatFirstWithdrawal);
      const flatEndingBal = Number(flatWithdrawalSched.amortizationSchedule.slice(-1)[0].currentBalance);
      const escalatedEndingBal = Number(escalatedWithdrawalSched.amortizationSchedule.slice(-1)[0].currentBalance);
      expect(escalatedEndingBal).toBeLessThanOrEqual(flatEndingBal);

      // Under inflation-escalated spending, SWR increases (because Year-1 nominal spend is inflated by career years)
      expect(state.getSafeWithdrawalRateForCareerBudget('b1', constants.TOTALS).rate).toBeGreaterThan(nominalCareerSwr);

      // Steady-state withdrawal using moneyfunx calculateMaxWithdrawal
      const indexedSteadyCym = state.getSteadyStateMonthlyWithdrawal(constants.TOTALS, 'b1');
      expect(indexedSteadyCym).toBeGreaterThan(0);
      expect(indexedSteadyCym).toBeLessThan(flatSteadyCym);

      // Passive income target line keeps today's target on y and attaches inflated nominalY when Inflation: On
      const passiveTargetPts = state.passiveIncomeGraphs.graphs![constants.TOTALS].lines['target'];
      expect(passiveTargetPts[passiveTargetPts.length - 1].y).toBe(state.desiredNetIncome);
      expect(passiveTargetPts[passiveTargetPts.length - 1].nominalY!).toBeGreaterThan(state.desiredNetIncome);

      // When Inflation: Off, withdrawal escalation is inactive
      globalOptions.toggleDeflateAllMoney();
      const offPassiveTargetPts = state.passiveIncomeGraphs.graphs![constants.TOTALS].lines['target'];
      expect(offPassiveTargetPts[offPassiveTargetPts.length - 1].y).toBe(state.desiredNetIncome);
      expect(offPassiveTargetPts[offPassiveTargetPts.length - 1].nominalY).toBeUndefined();
    });

    it('shows parenthetical unadjusted nominal amounts in career and retirement tables only when inflation is toggled on', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.instruments = Instruments();
      state.budgets = Budgets();
      state.withdrawalBudgets = [{ id: 'w1', relative: 4000 }];
      globalOptions.setInflationFactor(3);

      const budgetId = state.budgets[0].id;

      // Inflation OFF: clean nominal values only, no parentheses or note
      const offCareerSched = state.getContributionSchedule(constants.TOTALS, budgetId);
      const offCareerRows = state.amortizationTableRows(offCareerSched);
      expect(offCareerRows[0][constants.TK_CURRENT_BALANCE]).not.toContain('(');
      expect(globalOptions.amortizationInflationNote).toBe('');

      // Inflation ON: primary = inflation-adjusted (CYM), parenthetical = unadjusted nominal
      globalOptions.toggleDeflateAllMoney();
      const cymCareerSched = state.getContributionSchedule(constants.TOTALS, budgetId);
      const nomCareerSched = state.getNominalContributionSchedule(constants.TOTALS, budgetId);
      const careerRows = state.amortizationTableRows(cymCareerSched, nomCareerSched);
      const careerTotals = state.amortizationTableTotals(cymCareerSched, nomCareerSched);

      expect(careerRows[0][constants.TK_TOTAL_GROWTH]).toMatch(/\$.+\s\(.*\$[\d,]+\.\d{2}\)/);
      expect(careerRows[0][constants.TK_CONTRIBUTION]).toMatch(/\$.+\s\(\$.+\)/);
      expect(careerRows[0][constants.TK_CURRENT_BALANCE]).toMatch(/\$.+\s\(\$.+\)/);
      expect(careerTotals[constants.TK_CURRENT_BALANCE]).toMatch(/\$.+\s\(\$.+\)/);
      expect(globalOptions.amortizationInflationNote).toContain('unadjusted nominal in parentheses');

      // Retirement phase with inflation ON: primary = CYM, parenthetical = nominal
      state.setPhase(constants.PHASE_RETIREMENT);
      const cymRetSched = state.getWithdrawalSchedule(constants.TOTALS, 'w1');
      const nomRetSched = state.getNominalWithdrawalSchedule(constants.TOTALS, 'w1');
      const retRows = state.amortizationTableRows(cymRetSched, nomRetSched);
      const retTotals = state.amortizationTableTotals(cymRetSched, nomRetSched);

      expect(retRows[0]['withdrawal']).toMatch(/\$.+\s\(\$.+\)/);
      expect(retRows[0]['netAmount']).toMatch(/\$.+\s\(\$.+\)/);
      expect(retRows[0][constants.TK_CURRENT_BALANCE]).toMatch(/\$.+\s\(\$.+\)/);
      expect(retTotals['withdrawal']).toMatch(/\$.+\s\(\$.+\)/);
      expect(retTotals['netAmount']).toMatch(/\$.+\s\(\$.+\)/);
    });

    it('attaches nominalY and inflation-aware hover labels across Career and Retirement money graphs only when inflation is toggled on', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.instruments = Instruments();
      state.budgets = Budgets();
      state.withdrawalBudgets = [{ id: 'w1', relative: 4000 }];
      globalOptions.setInflationFactor(3);

      const budgetId = state.budgets[0].id;

      // Inflation OFF: no nominalY on points, no parenthetical in tooltipLineName
      const offBal = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      expect(offBal.graphs![constants.TOTALS].lines[budgetId][24].nominalY).toBeUndefined();
      expect(offBal.tooltipLineName?.(budgetId, 24)).not.toContain('(');

      // Inflation ON
      globalOptions.toggleDeflateAllMoney();

      // Career graphs
      const careerBal = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      const careerBalPt = careerBal.graphs![constants.TOTALS].lines[budgetId][24];
      expect(careerBalPt.nominalY!).toBeGreaterThan(careerBalPt.y);
      expect(careerBal.valueLabel?.()).toBe('Balance');
      expect(careerBal.tooltipLineName?.(budgetId, 24)).toContain(`(${globalOptions.Money(state.budgets[0].relative)})`);

      // Dedicated Purchasing Power graphs always show a single unclouded value (no nominalY or tooltipLineName)
      const ppGraph = state.graphs[constants.GRAPH_PURCHASING_POWER_OVER_TIME];
      expect(ppGraph.graphs![constants.TOTALS].lines[budgetId][24].nominalY).toBeUndefined();
      expect(ppGraph.tooltipLineName).toBeUndefined();

      const cvgGraph = state.graphs[constants.GRAPH_CONTRIBUTIONS_VS_GROWTH_OVER_TIME];
      expect(cvgGraph.graphs![constants.TOTALS].lines[`${budgetId}_growth`][24].nominalY!).toBeGreaterThan(
        cvgGraph.graphs![constants.TOTALS].lines[`${budgetId}_growth`][24].y
      );
      expect(cvgGraph.valueLabel?.()).toBe('Cumulative Amount');
      expect(cvgGraph.tooltipLineName?.(`${budgetId}_growth`, 24)).toMatch(/^Growth - \$.+\s\(\$.+\)$/);

      const evGraph = state.graphs[constants.GRAPH_ESCAPE_VELOCITY_OVER_TIME];
      expect(evGraph.graphs![constants.TOTALS].lines[`${budgetId}_contrib`][24].nominalY!).toBeGreaterThan(
        evGraph.graphs![constants.TOTALS].lines[`${budgetId}_contrib`][24].y
      );
      expect(evGraph.valueLabel?.()).toBe('Monthly Amount');
      expect(evGraph.tooltipLineName?.(`${budgetId}_contrib`, 24)).toMatch(/^Monthly Deposit - \$.+\s\(\$.+\)$/);

      const piGraph = state.graphs[constants.GRAPH_PASSIVE_INCOME_OVER_TIME];
      expect(piGraph.graphs![constants.TOTALS].lines[budgetId][24].nominalY!).toBeGreaterThan(
        piGraph.graphs![constants.TOTALS].lines[budgetId][24].y
      );
      expect(piGraph.graphs![constants.TOTALS].lines['target'][24].nominalY!).toBeGreaterThan(
        piGraph.graphs![constants.TOTALS].lines['target'][24].y
      );
      expect(piGraph.valueLabel?.()).toBe('Monthly Income');
      expect(piGraph.tooltipLineName?.('target', 24)).toMatch(/^Target Income - \$.+\/mo\s\(\$.+\)$/);

      // Retirement graphs
      state.setPhase(constants.PHASE_RETIREMENT);
      const retBal = state.graphs[constants.GRAPH_BALANCES_OVER_TIME];
      const retBalPt = retBal.graphs![constants.TOTALS].lines['w1'][12];
      expect(retBalPt.nominalY!).toBeGreaterThan(retBalPt.y);
      expect(retBal.valueLabel?.()).toBe('Balance');
      expect(retBal.tooltipLineName?.('w1', retBalPt.x)).toContain(`(${globalOptions.Money(4000)})`);

      const retPp = state.graphs[constants.GRAPH_PURCHASING_POWER_OVER_TIME];
      expect(retPp.graphs![constants.TOTALS].lines['w1'][12].nominalY).toBeUndefined();
      expect(retPp.tooltipLineName).toBeUndefined();

      const envGraph = state.graphs[constants.GRAPH_LONGEVITY_ENVELOPE_OVER_TIME];
      expect(envGraph.graphs![constants.TOTALS].lines['bull'][12].nominalY!).toBeGreaterThan(
        envGraph.graphs![constants.TOTALS].lines['bull'][12].y
      );
      expect(envGraph.valueLabel?.()).toBe('Balance');

      const yvdGraph = state.graphs[constants.GRAPH_YIELD_VS_DRAWDOWN_OVER_TIME];
      expect(yvdGraph.graphs![constants.TOTALS].lines['w1_drawdown'][12].nominalY!).toBeGreaterThan(
        yvdGraph.graphs![constants.TOTALS].lines['w1_drawdown'][12].y
      );
      expect(yvdGraph.valueLabel?.()).toBe('Cash Flow');
      expect(yvdGraph.tooltipLineName?.('w1_drawdown', retBalPt.x)).toMatch(/^Withdrawal - \$.+\s\(\$.+\)$/);
    });

    it('exercises writable inflation proxies, withdrawal budget editing, careerRetirementComparison, and retirement tabular/comparative analyses', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.instruments = [
        mockInstrument(200000, 0.08, 'IRA', 7000),
        mockInstrument(50000, 0.06, 'Brokerage', 0),
      ];
      state.budgets = [
        { id: 'b1', relative: 2500 },
        { id: 'b2', relative: 500 },
      ];
      state.yearsToContribute = 20;
      state.yearsToSpend = 25;

      // Writable computed proxies
      state.deflateAllMoney = true;
      expect(globalOptions.deflateAllMoney).toBe(true);
      state.deflateAllMoney = false;
      expect(globalOptions.deflateAllMoney).toBe(false);

      state.inflationFactor = 4;
      expect(globalOptions.inflationFactor).toBe(4);
      expect(state.inflationRate).toBeCloseTo(0.04, 6);

      // Editing & sorting withdrawal budgets
      const w1 = state.createWithdrawalBudget(3000);
      const w2 = state.createWithdrawalBudget(5000);
      expect(state.withdrawalBudgets[0].id).toBe(w2);
      expect(state.withdrawalBudgets[1].id).toBe(w1);

      state.editWithdrawalBudget(w1);
      const w1Updated = state.createWithdrawalBudget(6000);
      expect(state.getWithdrawalBudget(w1)).toBeUndefined();
      expect(state.withdrawalBudgets[0].id).toBe(w1Updated);
      expect(state.currentBudgetId).toBeNull();

      // careerRetirementComparison
      const comparison = state.careerRetirementComparison;
      expect(comparison['b1']).toBeDefined();
      expect(comparison['b1'][constants.TOTALS].amortizationSchedule.length).toBeGreaterThan(0);

      // retirementTabularAnalysis
      state.setSelectedCareerBudgetId('b1');
      const retTable = state.retirementTabularAnalysis;
      expect(retTable['Initial Balance'][w1Updated]).toContain('$');
      expect(retTable['Safe Withdrawal Rate'][w1Updated]).toMatch(/%$/);
      expect(retTable['Age of > $1M Saved'][w1Updated]).toBeDefined();

      // Comparative analysis - missing IDs & retirement phase (isCareer = false)
      expect(state.getInstrumentComparativeAnalysis('missing-id', true)).toStrictEqual({});
      expect(state.getBudgetComparativeAnalysis('missing-id', true)).toStrictEqual({});
      expect(state.getBudgetComparativeAnalysis('missing-id', false)).toStrictEqual({});

      const instId = state.instruments[0].id;
      const instRetComp = state.getInstrumentComparativeAnalysis(instId, false);
      expect(instRetComp['Initial Balance'][w1Updated]).toContain('$');
      expect(instRetComp['Expected Return'][w1Updated]).toContain('%');
      expect(instRetComp['Safe Withdrawal Rate'][w1Updated]).toBeDefined();

      const totalsRetComp = state.getInstrumentComparativeAnalysis(constants.TOTALS, false);
      expect(totalsRetComp['Expected Return'][w1Updated]).toBe('-');

      const budgetRetComp = state.getBudgetComparativeAnalysis(w1Updated, false);
      expect(budgetRetComp['Initial Balance'][constants.TOTALS]).toContain('$');
      expect(budgetRetComp['Expected Return'][constants.TOTALS]).toBe('-');
      expect(budgetRetComp['Expected Return'][instId]).toContain('%');

      // getMaxWithdrawalMoney
      expect(state.getMaxWithdrawalMoney(constants.TOTALS)).toBeGreaterThan(0);
      expect(state.getMaxWithdrawalMoney(instId)).toBeGreaterThan(0);
    });

    it('exercises all graph config callbacks in both nominal and CYM modes across Career and Retirement', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      state.instruments = [mockInstrument(50000, 0.08, 'IRA', 7000)];
      state.budgets = [{ id: 'b1', relative: 1000 }];
      state.withdrawalBudgets = [{ id: 'w1', relative: 3500 }];
      globalOptions.setInflationFactor(3);

      const instId = state.instruments[0].id;

      const exerciseCommonConfig = (
        cfg: any,
        anchorId: string,
        sampleSeriesIds: string[],
        period = 24,
        subheaderAnchorId: string = anchorId
      ) => {
        expect(typeof cfg.header(anchorId)).toBe('string');
        expect(typeof cfg.subheader(subheaderAnchorId)).toBe('string');
        if (cfg.seriesLabel) expect(typeof cfg.seriesLabel()).toBe('string');
        if (cfg.valueLabel) expect(typeof cfg.valueLabel()).toBe('string');
        expect(cfg.x(period)).toBeDefined();
        expect(cfg.xFormat(period)).toBeDefined();
        expect(typeof cfg.xLabel()).toBe('string');
        expect(cfg.y(1234)).toBe(1234);
        expect(cfg.yFormat(1234)).toContain('$');
        expect(typeof cfg.yLabel()).toBe('string');

        sampleSeriesIds.forEach((sid) => {
          expect(typeof cfg.color(sid)).toBe('string');
          expect(typeof cfg.lineName(sid)).toBe('string');
          if (cfg.tooltipLineName) {
            expect(typeof cfg.tooltipLineName(sid, period)).toBe('string');
            expect(typeof cfg.tooltipLineName(sid, 0)).toBe('string');
          }
          if (cfg.strokeDasharray) cfg.strokeDasharray(sid);
          if (cfg.strokeWidth) expect(typeof cfg.strokeWidth(sid)).toBe('number');
        });
      };

      for (const deflate of [false, true]) {
        state.deflateAllMoney = deflate;
        for (const inflateFlows of [false, true]) {
          state.inflateContributions = inflateFlows;
          state.inflateWithdrawals = inflateFlows;

          // Career phase graphs & card configs
          state.setPhase(constants.PHASE_CAREER);
          exerciseCommonConfig(state.balancesGraphs, instId, ['b1', constants.DEFAULT, 'missing']);
          exerciseCommonConfig(state.budgetCardGraphConfig, instId, ['b1']);
          exerciseCommonConfig(state.instrumentCardGraphConfig, 'b1', ['b1'], 24, instId);
          expect(state.instrumentCardGraphConfig.subheader(instId)).toContain('$');
          exerciseCommonConfig(state.purchasingPowerGraphs, instId, ['b1']);
          exerciseCommonConfig(state.contributionsVsGrowthGraphs, instId, ['b1_growth', 'b1_contrib']);
          exerciseCommonConfig(state.escapeVelocityGraphs, instId, ['b1_growth', 'b1_contrib']);
          exerciseCommonConfig(state.passiveIncomeGraphs, instId, ['target', 'b1']);

          // Retirement phase graphs & card configs
          state.setPhase(constants.PHASE_RETIREMENT);
          exerciseCommonConfig(state.instrumentCardGraphConfig, 'w1', ['w1'], 24, instId);
          exerciseCommonConfig(state.withdrawalBalancesGraphs, instId, ['w1', constants.DEFAULT, 'missing']);
          exerciseCommonConfig(state.withdrawalPurchasingPowerGraphs, instId, ['w1']);
          exerciseCommonConfig(
            state.withdrawalLongevityEnvelopeGraphs,
            instId,
            ['bull', 'base', 'bear', 'other']
          );
          exerciseCommonConfig(
            state.withdrawalYieldVsDrawdownGraphs,
            instId,
            ['w1_yield', 'w1_drawdown', 'w1']
          );
        }
      }

      // Also test periodsAsDates = false and true hover suffix branches
      globalOptions.periodsAsDates = false;
      state.deflateAllMoney = true;
      state.inflateContributions = true;
      state.inflateWithdrawals = true;
      expect(state.balancesGraphs.tooltipLineName?.('b1', 12)).toContain('/period');
      expect(state.withdrawalBalancesGraphs.tooltipLineName?.('w1', 12)).toContain('/period');
      globalOptions.periodsAsDates = true;
      expect(state.balancesGraphs.tooltipLineName?.('b1', 12)).toContain('/month');
      expect(state.withdrawalBalancesGraphs.tooltipLineName?.('w1', 12)).toContain('/month');
    });

    it('covers steady-state, crossover, SWR tier classifications, and table counterpart edge cases', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setInflationFactor(3);

      // Empty instruments edge cases
      expect(state.getSteadyStateMonthlyWithdrawal('missing', constants.DEFAULT)).toBe(0);
      expect(state.getCrossoverPeriod('missing', constants.DEFAULT)).toBeNull();
      expect(state.getSafeWithdrawalRate(constants.TOTALS, constants.DEFAULT).tier).toBe('na');
      expect(state.getSafeWithdrawalRateForCareerBudget(constants.DEFAULT, constants.TOTALS).tier).toBe('na');

      // Zero balance instrument
      state.instruments = [mockInstrument(0, 0.05, 'Empty', 0)];
      const emptyId = state.instruments[0].id;
      expect(state.getSteadyStateMonthlyWithdrawal(emptyId, constants.DEFAULT)).toBe(0);
      expect(state.getCrossoverPeriod(emptyId, constants.DEFAULT)).toBeNull();

      // yearsToSpend = 0 guard
      state.instruments = [mockInstrument(100000, 0.08, 'Main', 0)];
      const mainId = state.instruments[0].id;
      state.yearsToSpend = 0;
      expect(state.getSteadyStateMonthlyWithdrawal(mainId, constants.DEFAULT)).toBe(0);
      state.yearsToSpend = 20;

      // Steady-state with deflateAllMoney = true & inflateWithdrawals = false
      state.deflateAllMoney = true;
      state.inflateWithdrawals = false;
      expect(state.getSteadyStateMonthlyWithdrawal(mainId, constants.DEFAULT)).toBeGreaterThan(0);

      // Crossover not reached within short career window with tiny rate
      state.deflateAllMoney = false;
      state.instruments = [mockInstrument(100, 0.005, 'Slow', 100000)];
      state.budgets = [{ id: 'b1', relative: 5000 }];
      state.yearsToContribute = 1;
      const slowId = state.instruments[0].id;
      expect(state.getCrossoverPeriod(slowId, 'b1')).toBeNull();
      const unreached = state.getCrossoverPoint(slowId, 'b1');
      expect(unreached.reached).toBe(false);
      expect(unreached.formatted).toBe('> 1 yrs');

      // SWR tiers: safe (<=3.5%), benchmark (<=4.5%), warning (<=5.5%), danger (>5.5%), and 0 withdrawal
      state.instruments = [mockInstrument(1000000, 0.0, 'Flat1M', 0)];
      state.yearsToContribute = 1;
      state.yearsToSpend = 10;
      state.retirementTaxRate = 0;

      // 0 desired income -> 0.00% safe
      state.desiredNetIncome = 0;
      expect(state.getSafeWithdrawalRateForCareerBudget(constants.DEFAULT, constants.TOTALS).formatted).toBe('0.00%');
      state.withdrawalBudgets = [{ id: 'wZero', relative: 0 }];
      expect(state.getSafeWithdrawalRate(constants.TOTALS, 'wZero').formatted).toBe('0.00%');

      // Fallback branch when withdrawal budget ID is not in nominalWithdrawalBiScenarios
      state.desiredNetIncome = 4200; // $50,400/yr on $1M = 5.04% -> warning ('Caution')
      const swrWarning = state.getSafeWithdrawalRate(constants.TOTALS, 'untracked-id');
      expect(swrWarning.tier).toBe('warning');
      expect(swrWarning.label).toBe('Caution');

      // Safe (<= 3.5%)
      state.desiredNetIncome = 2500; // 3.0%
      expect(state.getSafeWithdrawalRateForCareerBudget(constants.DEFAULT, constants.TOTALS).tier).toBe('safe');

      // Benchmark (3.5% < rate <= 4.5%)
      state.desiredNetIncome = 3333.33; // 4.0%
      expect(state.getSafeWithdrawalRateForCareerBudget(constants.DEFAULT, constants.TOTALS).tier).toBe('benchmark');

      // Danger (> 5.5%)
      state.desiredNetIncome = 6000; // 7.2%
      expect(state.getSafeWithdrawalRateForCareerBudget(constants.DEFAULT, constants.TOTALS).tier).toBe('danger');

      // Counterpart resolution returning null when inflation ON but no counterpart passed
      state.deflateAllMoney = true;
      const sched = state.getContributionSchedule(constants.TOTALS, constants.DEFAULT);
      const rowsNoCounterpart = state.amortizationTableRows(sched);
      expect(rowsNoCounterpart.length).toBeGreaterThan(0);
      expect(rowsNoCounterpart[0][constants.TK_CURRENT_BALANCE]).not.toContain('(');
    });

    it('computes realized Effective Growth Rate (IRR / MWRR) across Career and Retirement budgets in nominal and CYM modes', () => {
      const state: AppreciateCoreStore = useAppreciateCoreStore();
      const globalOptions: GlobalOptionsStore = useGlobalOptionsStore();
      globalOptions.setInflationFactor(3);

      state.instruments = [
        mockInstrument(10000, 0.1, 'High Growth IRA', 6000),
        mockInstrument(10000, 0.05, 'Taxable Brokerage', 100000),
      ];
      state.budgets = [
        { id: 'small', relative: 500 },
        { id: 'large', relative: 3000 },
      ];
      state.yearsToContribute = 10;
      state.yearsToSpend = 20;
      state.desiredNetIncome = 2000;
      state.sortInstruments();

      const ira = state.instruments.find((i) => i.name === 'High Growth IRA')!;
      const iraCareerRate = state.getEffectiveGrowthRate(ira.id, 'small')!;
      expect(iraCareerRate * 100).toBeCloseTo(10.0, 1);

      // Portfolio Career: larger budget spills into 5% brokerage -> lower effective growth rate than smaller budget
      const smallPortRate = state.getEffectiveGrowthRate(constants.TOTALS, 'small')!;
      const largePortRate = state.getEffectiveGrowthRate(constants.TOTALS, 'large')!;
      expect(largePortRate).toBeLessThan(smallPortRate);

      // Retirement phase: realized withdrawal growth rate on single instrument recovers its return
      state.setPhase(constants.PHASE_RETIREMENT);
      state.selectedCareerBudgetId = 'large';
      const iraRetRate = state.getEffectiveGrowthRate(ira.id, constants.DEFAULT)!;
      expect(iraRetRate * 100).toBeCloseTo(10.0, 1);

      // CYM mode lowers realized growth rate by inflation drag in both Career and Retirement
      state.deflateAllMoney = true;
      const realIraRetRate = state.getEffectiveGrowthRate(ira.id, constants.DEFAULT)!;
      expect(realIraRetRate).toBeLessThan(iraRetRate - 0.025);

      state.setPhase(constants.PHASE_CAREER);
      const realIraCareerRate = state.getEffectiveGrowthRate(ira.id, 'small')!;
      expect(realIraCareerRate).toBeLessThan(iraCareerRate - 0.025);
    });
  });
});
