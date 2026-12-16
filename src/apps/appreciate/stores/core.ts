import { scaleLinear, scaleTime, type ScaleLinear, type ScaleTime } from 'd3-scale';
import {
  contributions,
  contributionTypes,
  inflation,
  instrument,
  primitives,
  sorting,
  withdrawals,
  withdrawalTypes,
} from 'moneyfunx';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref, ComputedRef, Ref, WritableComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import keys from '@/apps/appreciate/constants/keys';
import { ContributionScenario, UIInstrument } from '@/apps/appreciate/types/core';
import { computeStateHash } from '@/apps/shared/functions/export';
import { generateId } from '@/apps/shared/functions/id';
import {
  calculateEffectiveGrowthRate,
  calculateEffectiveWithdrawalGrowthRate,
} from '@/apps/shared/functions/rates';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import {
  Budget,
  MonthlyBudget,
} from '@/apps/shared/types/core';
import {
  Arc,
  ChartSeries,
  DonutGraphContent,
  GraphConfig,
  Graphs,
  LineGraphContent,
  Point,
} from '@/apps/shared/types/graph';

export interface SafeWithdrawalRateResult {
  rate: number;
  formatted: string;
  tier: 'safe' | 'benchmark' | 'warning' | 'danger' | 'na';
  label: string;
  badgeClass: string;
}

export interface CrossoverPointResult {
  period: number | null;
  formatted: string;
  reached: boolean;
}

export interface AppreciateCoreState {
  accrueBeforeContribution: Ref<boolean>;
  budgetDetailsPanelActive: Ref<boolean>;
  budgetFormActive: Ref<boolean>;
  budgets: Ref<Budget[]>;
  currentBudgetId: Ref<string | null>;
  currentInstrumentId: Ref<string | null>;
  deflateAllMoney: WritableComputedRef<boolean>;
  desiredNetIncome: Ref<number>;
  indexLimitsToInflation: Ref<boolean>;
  inflateContributions: Ref<boolean>;
  inflateWithdrawals: Ref<boolean>;
  retirementTaxRate: Ref<number>;
  inflationFactor: WritableComputedRef<number>;
  instrumentDetailsPanelActive: Ref<boolean>;
  instrumentFormActive: Ref<boolean>;
  instruments: Ref<UIInstrument[]>;
  minimumBudget: Budget;
  optionsFormActive: Ref<boolean>;
  selectedCareerBudgetId: Ref<string | null>;
  selectedInstrumentId: Ref<string | null>;
  timeTravelPeriod: Ref<number | null>;
  viewPhase: Ref<string>;
  withdrawalBudgets: Ref<Budget[]>;
  yearsToContribute: Ref<number>;
  yearsToSpend: Ref<number>;
}

export interface AppreciateCoreGetters {
  amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  >;
  balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  budgetFormTitle: ComputedRef<string>;
  cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>>;
  contributionScenarios: ComputedRef<Record<string, ContributionScenario>>;
  contributionSchedules: ComputedRef<
    Record<string, Record<string, contributionTypes.ContributionSchedule>>
  >;
  contributionsVsGrowthGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  escapeVelocityGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  graphs: ComputedRef<Record<string, GraphConfig>>;
  graphXScale: ComputedRef<() => ScaleTime<number, number, any> | ScaleLinear<number, number, any>>;
  inflationRate: ComputedRef<number>;
  instrumentCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>>;
  instrumentFormTitle: ComputedRef<string>;
  instrumentsWithTotals: ComputedRef<UIInstrument[]>;
  passiveIncomeGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  retirementTaxRateEffective: ComputedRef<number>;
  monthlyBudgets: ComputedRef<MonthlyBudget[]>;
  monthlyWithdrawalBudgets: ComputedRef<MonthlyBudget[]>;
  periodLabel: ComputedRef<string>;
  purchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  totalAnnualLimit: ComputedRef<number>;
  totalCurrentBalance: ComputedRef<number>;
  totalMaxPeriodsPerYear: ComputedRef<number>;
  totalsAsAnInstrument: ComputedRef<UIInstrument>;
  careerRetirementComparison: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  >;
  withdrawalBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalLongevityEnvelopeGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalPurchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  withdrawalScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  >;
  withdrawalSchedules: ComputedRef<
    Record<string, Record<string, withdrawalTypes.WithdrawalSchedule>>
  >;
  withdrawalYieldVsDrawdownGraphs: ComputedRef<GraphConfig<LineGraphContent>>;
  stateHash: ComputedRef<string>;
}

export interface AppreciateCoreActions {
  amortizationTableRows: (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => Record<string, string>[];
  amortizationTableTotals: (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => Record<string, string>;
  avalanche: () => UIInstrument[];
  buildAmortizationTableSubtitle: (
    instrument: UIInstrument,
    budget: Budget
  ) => string;
  buildAmortizationTableTitle: (
    instrument: UIInstrument,
    budget: Budget
  ) => string;
  buildInstrumentSubtitle: (instrument: UIInstrument) => string;
  clearState: () => void;
  getBudgetComparativeAnalysis: (
    budgetId: string,
    isCareer?: boolean
  ) => Record<string, Record<string, any>>;
  getInstrumentComparativeAnalysis: (
    instrumentId: string,
    isCareer?: boolean
  ) => Record<string, Record<string, any>>;
  createBudget: (proposedBudget: number) => string;
  createWithdrawalBudget: (proposedBudget: number) => string;
  createInstrument: (
    currentBalance: number,
    interestRate: number,
    name: string,
    annualLimit: number
  ) => string;
  deflate: (amount: number, periods: number) => number;
  deleteBudget: (id: string) => void;
  deleteWithdrawalBudget: (id: string) => void;
  deleteInstrument: (id: string) => void;
  editBudget: (id: string) => void;
  editWithdrawalBudget: (id: string) => void;
  editInstrument: (id: string) => void;
  exitBudgetForm: () => void;
  exitInstrumentForm: () => void;
  exitOptionsForm: () => void;
  exportState: () => Record<string, any>;
  getBudget: (id: string) => MonthlyBudget | undefined;
  getWithdrawalBudget: (id: string) => MonthlyBudget | undefined;
  getBudgetColor: (id: string) => string;
  getBudgetIndex: (id: string) => number;
  getBudgetName: (id: string) => string;
  getWithdrawalBudgetName: (id: string) => string;
  getContributionSchedule: (
    instrumentId: string,
    budgetId: string
  ) => contributionTypes.ContributionSchedule;
  getNominalContributionSchedule: (
    instrumentId: string,
    budgetId: string
  ) => contributionTypes.ContributionSchedule;
  getWithdrawalSchedule: (
    instrumentId: string,
    budgetId: string
  ) => withdrawalTypes.WithdrawalSchedule;
  getNominalWithdrawalSchedule: (
    instrumentId: string,
    budgetId: string
  ) => withdrawalTypes.WithdrawalSchedule;
  getSteadyStateMonthlyWithdrawal: (
    instrumentId: string,
    budgetId: string
  ) => number;
  getCrossoverPeriod: (
    instrumentId: string,
    budgetId: string
  ) => number | null;
  getCrossoverPoint: (
    instrumentId: string,
    budgetId: string
  ) => CrossoverPointResult;
  getSafeWithdrawalRate: (
    instrumentId: string,
    budgetId: string
  ) => SafeWithdrawalRateResult;
  getEffectiveGrowthRate: (
    instrumentId: string,
    budgetId: string
  ) => number | null;
  getSafeWithdrawalRateForCareerBudget: (
    careerBudgetId: string,
    instrumentId?: string
  ) => SafeWithdrawalRateResult;
  getInstrument: (id: string) => UIInstrument | undefined;
  getInstrumentIndex: (id: string) => number;
  getInstrumentName: (id: string) => string;
  getMaxMoney: (instrumentId: string) => number;
  getMaxWithdrawalMoney: (instrumentId: string) => number;
  getNumContributions: (instrumentId: string, budgetId: string) => number;
  getNumWithdrawals: (instrumentId: string, budgetId: string) => number;
  importState: (data: Record<string, any>) => void;
  loadState: () => void;
  openBudgetForm: () => void;
  openInstrumentForm: () => void;
  openOptionsForm: () => void;
  saveState: () => void;
  setSelectedCareerBudgetId: (id: string) => void;
  setSelectedInstrumentId: (id: string | null) => void;
  setTimeTravelPeriod: (period: number | null) => void;
  setDesiredNetIncome: (newIncome: number) => void;
  setRetirementTaxRate: (newRate: number) => void;
  setInflationFactor: (newFactor: number) => void;
  setYearsToContribute: (newYears: number) => void;
  setYearsToSpend: (newYears: number) => void;
  sortInstruments: () => void;
  toggleAccrueBeforeContribution: () => void;
  toggleDeflateAllMoney: (newFactor?: number) => void;
  toggleIndexLimitsToInflation: () => void;
  toggleInflateContributions: () => void;
  toggleInflateWithdrawals: () => void;
  togglePhase: () => void;
  unviewBudget: () => void;
  unviewInstrument: () => void;
  viewBudget: (id: string) => void;
  viewInstrument: (id: string) => void;
}

// MAPPING UTILITIES
function toBigIntInstrument(
  uiInst: UIInstrument,
  indexLimits: boolean = false,
  inflationRateBigInt: bigint = 0n,
  inflationOptions?: inflation.InflationOptions,
): instrument.Instrument {
  const baseLimitCents = BigInt(Math.round(uiInst.annualLimit * 100));
  const annualLimit: bigint | primitives.LimitSchedule =
    indexLimits && baseLimitCents > 0n
      ? inflation.inflationAdjustedLimit(
          baseLimitCents,
          inflationRateBigInt,
          uiInst.periodsPerYear,
          { cadence: 'annual', basePeriod: inflationOptions?.basePeriod ?? 0 }
        )
      : baseLimitCents;

  const biInst = new instrument.Instrument(
    BigInt(Math.round(uiInst.currentBalance * 100)),
    BigInt(Math.round(uiInst.annualRate * 1_000_000)),
    uiInst.periodsPerYear,
    uiInst.name,
    annualLimit
  );
  biInst.id = uiInst.id;
  return biInst;
}

function toUIInstrument(biInst: instrument.Instrument): UIInstrument {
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

function toFloatSingleContributionSchedule(entry: any): any {
  return {
    lifetimeGrowth: Number(entry.lifetimeGrowth) / 100,
    lifetimeContribution: Number(entry.lifetimeContribution) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      contribution: Number(record.contribution) / 100,
      growth: Number(record.growth) / 100,
      currentBalance: Number(record.currentBalance) / 100,
    })),
  };
}

function toFloatContributionSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSingleContributionSchedule(biSchedule[key]);
  });
  return floatSchedule;
}

function toFloatSingleWithdrawalSchedule(entry: any): any {
  return {
    lifetimeGrowth: Number(entry.lifetimeGrowth) / 100,
    lifetimeWithdrawal: Number(entry.lifetimeWithdrawal) / 100,
    amortizationSchedule: entry.amortizationSchedule.map((record: any) => ({
      period: record.period,
      withdrawal: Number(record.withdrawal) / 100,
      netAmount: Number(record.netAmount) / 100,
      growth: Number(record.growth) / 100,
      currentBalance: Number(record.currentBalance) / 100,
    })),
  };
}

function toFloatWithdrawalSchedule(biSchedule: any): any {
  const floatSchedule: any = {};
  Object.keys(biSchedule).forEach((key) => {
    floatSchedule[key] = toFloatSingleWithdrawalSchedule(biSchedule[key]);
  });
  return floatSchedule;
}

export const useAppreciateCoreStore = defineStore('appreciateCore', () => {
  // dependent stores

  const globalOptions = useGlobalOptionsStore();

  /** STATE */

  const accrueBeforeContribution: Ref<boolean> = ref(false);
  const budgetDetailsPanelActive: Ref<boolean> = ref(false);
  const budgetFormActive: Ref<boolean> = ref(false);
  const budgets: Ref<Budget[]> = ref([]);
  const currentBudgetId: Ref<string | null> = ref(null);
  const currentInstrumentId: Ref<string | null> = ref(null);
  const deflateAllMoney: WritableComputedRef<boolean> = computed({
    get: () => globalOptions.deflateAllMoney,
    set: (val: boolean) => {
      globalOptions.deflateAllMoney = val;
    },
  });
  const desiredNetIncome: Ref<number> = ref(constants.DEFAULT_DESIRED_NET_INCOME);
  const indexLimitsToInflation: Ref<boolean> = ref(false);
  const inflateContributions: Ref<boolean> = ref(false);
  const inflateWithdrawals: Ref<boolean> = ref(false);
  const retirementTaxRate: Ref<number> = ref(constants.DEFAULT_RETIREMENT_TAX_RATE);
  const inflationFactor: WritableComputedRef<number> = computed({
    get: () => globalOptions.inflationFactor,
    set: (val: number) => {
      globalOptions.inflationFactor = val;
    },
  });
  const instrumentDetailsPanelActive: Ref<boolean> = ref(false);
  const instrumentFormActive: Ref<boolean> = ref(false);
  const instruments: Ref<UIInstrument[]> = ref([]);
  const minimumBudget: Budget = { id: constants.DEFAULT, relative: 0 };
  const optionsFormActive: Ref<boolean> = ref(false);
  const selectedCareerBudgetId: Ref<string | null> = ref(constants.DEFAULT);
  const selectedInstrumentId: Ref<string | null> = ref(constants.TOTALS);
  const timeTravelPeriod: Ref<number | null> = ref(null);
  const viewPhase: Ref<string> = ref(constants.PHASE_CAREER);
  const withdrawalBudgets: Ref<Budget[]> = ref([]);
  const yearsToContribute: Ref<number> = ref(
    constants.DEFAULT_YEARS_TO_CONTRIBUTE
  );
  const yearsToSpend: Ref<number> = ref(constants.DEFAULT_YEARS_TO_SPEND);

  /** GETTERS */

  // total values across all instruments
  const inflationRate: ComputedRef<number> = computed(
    () => globalOptions.inflationRate
  );

  const retirementTaxRateEffective: ComputedRef<number> = computed(
    () => retirementTaxRate.value / 100
  );

  const totalAnnualLimit: ComputedRef<number> = computed(() =>
    instruments.value.reduce(
      (annualLimit, instrument) => annualLimit + instrument.annualLimit,
      0
    )
  );

  const totalCurrentBalance: ComputedRef<number> = computed(() =>
    instruments.value.reduce(
      (totalBalance, instrument) => totalBalance + instrument.currentBalance,
      0
    )
  );

  const totalMaxPeriodsPerYear: ComputedRef<number> = computed(() =>
    instruments.value.reduce(
      (curMax, instrument) => Math.max(curMax, instrument.periodsPerYear),
      0
    )
  );

  // Instruments
  const totalsAsAnInstrument: ComputedRef<UIInstrument> = computed(
    () => ({
      id: constants.TOTALS,
      name: constants.NAME_TOTALS_AS_AN_INSTRUMENT,
      currentBalance: totalCurrentBalance.value,
      annualRate: 0,
      periodsPerYear: totalMaxPeriodsPerYear.value,
      periodicRate: 0,
      annualLimit: totalAnnualLimit.value,
    })
  );

  const instrumentsWithTotals: ComputedRef<UIInstrument[]> = computed(
    () => [totalsAsAnInstrument.value, ...instruments.value]
  );

  const careerOffsetPeriods: ComputedRef<number> = computed(
    () => yearsToContribute.value * constants.PERIODS_PER_YEAR
  );

  // Budgets
  const monthlyBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [...budgets.value, minimumBudget].map((budget) => ({
      ...budget,
      absolute: budget.relative,
    }))
  );

  const monthlyWithdrawalBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [...withdrawalBudgets.value, { id: constants.DEFAULT, relative: desiredNetIncome.value }].map((budget) => ({
      ...budget,
      absolute: budget.relative,
    }))
  );

  const lensContributionSchedule = (
    biSchedule: contributionTypes.InstrumentsContributionSchedule
  ): contributionTypes.InstrumentsContributionSchedule => (
    globalOptions.deflateAllMoney
      ? inflation.deflateInstrumentsContributionSchedule(
          biSchedule,
          globalOptions.inflationRateBigInt,
          constants.PERIODS_PER_YEAR,
          globalOptions.inflationOptions
        )
      : biSchedule
  );

  const lensWithdrawalSchedule = (
    biSchedule: withdrawalTypes.InstrumentsWithdrawalSchedule
  ): withdrawalTypes.InstrumentsWithdrawalSchedule => (
    globalOptions.deflateAllMoney
      ? inflation.deflateInstrumentsWithdrawalSchedule(
          biSchedule,
          globalOptions.inflationRateBigInt,
          constants.PERIODS_PER_YEAR,
          globalOptions.inflationOptions
        )
      : biSchedule
  );

  const isInflationActive: ComputedRef<boolean> = computed(
    () => globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n
  );

  const effectiveInflateContributions: ComputedRef<boolean> = computed(
    () => isInflationActive.value && inflateContributions.value
  );

  const effectiveIndexLimitsToInflation: ComputedRef<boolean> = computed(
    () => isInflationActive.value && indexLimitsToInflation.value
  );

  const effectiveInflateWithdrawals: ComputedRef<boolean> = computed(
    () => isInflationActive.value && inflateWithdrawals.value
  );

  const buildWithdrawalInput = (monthlyNetDollars: number): primitives.PaymentScheduleInput => {
    const baseNetCents = BigInt(Math.round(monthlyNetDollars * 100));
    if (effectiveInflateWithdrawals.value && baseNetCents > 0n) {
      return inflation.inflationAdjustedPayment(
        baseNetCents,
        globalOptions.inflationRateBigInt,
        constants.PERIODS_PER_YEAR,
        {
          ...globalOptions.inflationOptions,
          startPeriod: careerOffsetPeriods.value,
        }
      );
    }
    return baseNetCents;
  };

  // Pure BigInt nominal career contribution scenarios (single source of truth for Stage 2 & Stage 3 handoff)
  const nominalContributionBiScenarios: ComputedRef<
    Record<string, contributionTypes.InstrumentsContributionSchedule>
  > = computed(() => {
    const scenarios: Record<string, contributionTypes.InstrumentsContributionSchedule> = {};
    monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
      const biInstruments = instruments.value.map((inst) => toBigIntInstrument(
        inst,
        effectiveIndexLimitsToInflation.value,
        globalOptions.inflationRateBigInt,
        globalOptions.inflationOptions
      ));
      const baseContribCents = BigInt(Math.round(budget.relative * 100));
      const contribInput: primitives.PaymentScheduleInput =
        effectiveInflateContributions.value && baseContribCents > 0n
          ? inflation.inflationAdjustedPayment(
              baseContribCents,
              globalOptions.inflationRateBigInt,
              constants.PERIODS_PER_YEAR,
              {
                ...globalOptions.inflationOptions,
                startPeriod: 0,
              }
            )
          : baseContribCents;

      scenarios[budget.id] = contributions.contributeInstruments(
        biInstruments,
        contribInput,
        yearsToContribute.value * constants.PERIODS_PER_YEAR,
        accrueBeforeContribution.value,
        0
      );
    });
    return scenarios;
  });

  const buildRetirementBigIntInstruments = (
    careerBudgetId: string,
    rateDelta: number = 0
  ): instrument.Instrument[] => {
    const nominalCareer = nominalContributionBiScenarios.value[careerBudgetId];
    return instruments.value.map((inst) => {
      const instContributionSchedule = nominalCareer?.[inst.id];
      const finalBalanceCents = instContributionSchedule && instContributionSchedule.amortizationSchedule.length > 0
        ? instContributionSchedule.amortizationSchedule[instContributionSchedule.amortizationSchedule.length - 1].currentBalance
        : BigInt(Math.round(inst.currentBalance * 100));
      const adjustedRate = Math.max(0, inst.annualRate + rateDelta);
      const retirementInstrument = new instrument.Instrument(
        finalBalanceCents,
        BigInt(Math.round(adjustedRate * 1_000_000)),
        inst.periodsPerYear,
        inst.name,
        BigInt(Math.round(inst.annualLimit * 100))
      );
      retirementInstrument.id = inst.id;
      return retirementInstrument;
    });
  };

  const careerRetirementComparison: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  > = computed(() => {
    const comparison: Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule> = {};
    monthlyBudgets.value.forEach((careerBudget: MonthlyBudget) => {
      const retirementInstruments = buildRetirementBigIntInstruments(careerBudget.id);
      const biSchedule = lensWithdrawalSchedule(
        withdrawals.drawdownInstruments(
          retirementInstruments,
          buildWithdrawalInput(desiredNetIncome.value),
          yearsToSpend.value * constants.PERIODS_PER_YEAR,
          retirementTaxRateEffective.value,
          true,
          careerOffsetPeriods.value
        )
      );
      comparison[careerBudget.id] = toFloatWithdrawalSchedule(biSchedule);
    });
    return comparison;
  });

  // String builders
  const budgetFormTitle: ComputedRef<string> = computed(() =>
    currentBudgetId.value && budgetFormActive.value
      ? `Editing ${getBudgetName(currentBudgetId.value)}`
      : 'Creating a Budget'
  );

  const instrumentFormTitle: ComputedRef<string> = computed(() =>
    currentInstrumentId.value && instrumentFormActive.value
      ? `Editing ${getInstrumentName(currentInstrumentId.value)}`
      : 'Creating an Instrument'
  );

  // Contributions
  const contributionScenarios: ComputedRef<Record<string, ContributionScenario>> =
    computed(() => {
      const scenarios: Record<string, ContributionScenario> = {};
      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const biSchedule = lensContributionSchedule(nominalContributionBiScenarios.value[budget.id]);
        scenarios[budget.id] = <ContributionScenario>{
          contributionAmount: budget.relative,
          contributionSchedule: toFloatContributionSchedule(biSchedule),
        };
      });
      return scenarios;
    });

  // Always-deflated (CYM) career schedules for the dedicated Purchasing Power graph (never double-deflated)
  const realContributionScenarios: ComputedRef<
    Record<string, contributionTypes.InstrumentsContributionSchedule>
  > = computed(() => {
    const scenarios: Record<string, contributionTypes.InstrumentsContributionSchedule> = {};
    monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
      const realBi = inflation.deflateInstrumentsContributionSchedule(
        nominalContributionBiScenarios.value[budget.id],
        globalOptions.inflationRateBigInt,
        constants.PERIODS_PER_YEAR,
        globalOptions.inflationOptions
      );
      scenarios[budget.id] = toFloatContributionSchedule(realBi);
    });
    return scenarios;
  });

  const contributionSchedules: ComputedRef<
    Record<string, Record<string, contributionTypes.ContributionSchedule>>
  > = computed(() => {
    const schedules: Record<
      string,
      Record<string, contributionTypes.ContributionSchedule>
    > = {};

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      schedules[instrument.id] = <
        Record<string, contributionTypes.ContributionSchedule>
      >{};
    });

    Object.keys(schedules).forEach((instrumentId: string) => {
      Object.keys(contributionScenarios.value).forEach((budgetId: string) => {
        const schedule = contributionScenarios.value[budgetId];
        schedules[instrumentId][budgetId] = <contributionTypes.ContributionSchedule>{
          ...schedule.contributionSchedule[instrumentId],
        };
      });
    });
    return schedules;
  });

  // Pure BigInt nominal withdrawal scenarios aligned to careerOffsetPeriods
  const nominalWithdrawalBiScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  > = computed(() => {
    const scenarios: Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule> = {};
    const baseBudgets = viewPhase.value === constants.PHASE_CAREER
      ? monthlyBudgets.value
      : monthlyWithdrawalBudgets.value;

    const baseCareerId = (selectedCareerBudgetId.value && nominalContributionBiScenarios.value[selectedCareerBudgetId.value])
      ? selectedCareerBudgetId.value
      : constants.DEFAULT;

    baseBudgets.forEach((budget: MonthlyBudget) => {
      const retirementInstruments = buildRetirementBigIntInstruments(baseCareerId);
      scenarios[budget.id] = withdrawals.drawdownInstruments(
        retirementInstruments,
        buildWithdrawalInput(budget.relative),
        yearsToSpend.value * constants.PERIODS_PER_YEAR,
        retirementTaxRateEffective.value,
        true,
        careerOffsetPeriods.value
      );
    });
    return scenarios;
  });

  // Withdrawals
  const withdrawalScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  > = computed(() => {
    const scenarios: Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule> = {};
    Object.keys(nominalWithdrawalBiScenarios.value).forEach((budgetId) => {
      const biSchedule = lensWithdrawalSchedule(nominalWithdrawalBiScenarios.value[budgetId]);
      scenarios[budgetId] = toFloatWithdrawalSchedule(biSchedule);
    });
    return scenarios;
  });

  // Always-deflated (CYM) retirement schedules for the dedicated Purchasing Power graph (never double-deflated)
  const realWithdrawalScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  > = computed(() => {
    const scenarios: Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule> = {};
    Object.keys(nominalWithdrawalBiScenarios.value).forEach((budgetId) => {
      const realBi = inflation.deflateInstrumentsWithdrawalSchedule(
        nominalWithdrawalBiScenarios.value[budgetId],
        globalOptions.inflationRateBigInt,
        constants.PERIODS_PER_YEAR,
        globalOptions.inflationOptions
      );
      scenarios[budgetId] = toFloatWithdrawalSchedule(realBi);
    });
    return scenarios;
  });

  const withdrawalSchedules: ComputedRef<
    Record<string, Record<string, withdrawalTypes.WithdrawalSchedule>>
  > = computed(() => {
    const schedules: Record<
      string,
      Record<string, withdrawalTypes.WithdrawalSchedule>
    > = {};

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      schedules[instrument.id] = <
        Record<string, withdrawalTypes.WithdrawalSchedule>
      >{};
    });

    Object.keys(schedules).forEach((instrumentId: string) => {
      Object.keys(withdrawalScenarios.value).forEach((budgetId: string) => {
        const schedule = withdrawalScenarios.value[budgetId];
        schedules[instrumentId][budgetId] = <withdrawalTypes.WithdrawalSchedule>{
          ...schedule[instrumentId],
        };
      });
    });
    return schedules;
  });

  const investmentTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;
    const principalKey = `Principal${cym}`;
    const interestKey = `Interest${cym}`;
    const avgSavedKey = `Effective Avg Saved/Yr of Work${cym}`;
    const metrics = [
      principalKey,
      interestKey,
      'Interest/Principal Ratio',
      'Share of Balance at Retirement as Principal',
      avgSavedKey,
      'Growth Factor from Present',
      'Crossover Point',
      'Age of > $1M Saved',
    ];

    metrics.forEach(metric => {
      analysis[metric] = {};
    });

    monthlyBudgets.value.forEach(budget => {
      const schedule = getContributionSchedule(constants.TOTALS, budget.id);
      const startingPrincipal = totalCurrentBalance.value;
      const contributedPrincipal = Number(schedule.lifetimeContribution);
      const principal = startingPrincipal + contributedPrincipal;
      const interest = Number(schedule.lifetimeGrowth);
      const total = principal + interest;

      analysis[principalKey][budget.id] = globalOptions.Money(principal);
      analysis[interestKey][budget.id] = globalOptions.Money(interest);
      analysis['Interest/Principal Ratio'][budget.id] = principal > 0 ? (interest / principal).toFixed(4) : '-';
      analysis['Share of Balance at Retirement as Principal'][budget.id] = total > 0 ? globalOptions.Percent((principal / total) * 100) : '0.00%';
      analysis[avgSavedKey][budget.id] = globalOptions.Money(contributedPrincipal / yearsToContribute.value);
      analysis['Growth Factor from Present'][budget.id] = principal > 0 ? (total / principal).toFixed(4) : '-';
      analysis['Crossover Point'][budget.id] = getCrossoverPoint(constants.TOTALS, budget.id).formatted;

      const milestonePeriod = schedule.amortizationSchedule.find(r => Number(r.currentBalance) >= 1000000)?.period;
      analysis['Age of > $1M Saved'][budget.id] = milestonePeriod ? Math.floor(milestonePeriod / 12) + 26 : '-'; // Assuming age 26 start
    });

    return analysis;
  });

  const retirementTabularAnalysis: ComputedRef<Record<string, Record<string, any>>> = computed(() => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;
    const initialBalKey = `Initial Balance${cym}`;
    const growthKey = `Growth${cym}`;
    const avgSavedKey = `Effective Avg Saved/Yr${cym}`;
    const metrics = [
      initialBalKey,
      growthKey,
      'Growth/Initial Ratio',
      'Share of Value Retirement End as Growth',
      avgSavedKey,
      'Growth Factor from Retirement Start',
      'Safe Withdrawal Rate',
      'Age of > $1M Saved',
    ];

    metrics.forEach(metric => {
      analysis[metric] = {};
    });

    monthlyWithdrawalBudgets.value.forEach(budget => {
      const schedule = getWithdrawalSchedule(constants.TOTALS, budget.id);
      const initialBalance = Number(getContributionSchedule(constants.TOTALS, selectedCareerBudgetId.value || constants.DEFAULT).amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
      const growth = Number(schedule.lifetimeGrowth);
      const finalBalance = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

      analysis[initialBalKey][budget.id] = globalOptions.Money(initialBalance);
      analysis[growthKey][budget.id] = globalOptions.Money(growth);
      analysis['Growth/Initial Ratio'][budget.id] = initialBalance > 0 ? (growth / initialBalance).toFixed(4) : '0.0000';
      analysis['Share of Value Retirement End as Growth'][budget.id] = finalBalance > 0 ? globalOptions.Percent((growth / finalBalance) * 100) : '0.00%';
      analysis[avgSavedKey][budget.id] = globalOptions.Money(growth / yearsToSpend.value);
      analysis['Growth Factor from Retirement Start'][budget.id] = initialBalance > 0 ? (finalBalance / initialBalance).toFixed(4) : '0.0000';
      analysis['Safe Withdrawal Rate'][budget.id] = getSafeWithdrawalRate(constants.TOTALS, budget.id).formatted;

      const milestonePeriod = schedule.amortizationSchedule.find(r => Number(r.currentBalance) >= 1000000)?.period;
      analysis['Age of > $1M Saved'][budget.id] = milestonePeriod ? Math.floor(milestonePeriod / 12) + 65 : '-'; // Assuming retirement start retirement
    });

    return analysis;
  });

  const getInstrumentComparativeAnalysis = (
    instrumentId: string,
    isCareer: boolean = true,
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const isTotals = instrumentId === constants.TOTALS;
    const inst = isTotals ? null : getInstrument(instrumentId);
    if (!isTotals && !inst) return analysis;

    const cym = globalOptions.cymSuffix;

    if (isCareer) {
      const principalContribKey = `Principal Contributed${cym}`;
      const interestGrowthKey = `Interest Growth${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metrics = [
        'Starting Balance',
        'Expected Return',
        principalContribKey,
        interestGrowthKey,
        finalBalKey,
        'Interest/Principal Ratio',
        'Growth Factor from Present',
        'Crossover Point',
      ];
      metrics.forEach(m => { analysis[m] = {}; });

      const startBal = isTotals ? totalCurrentBalance.value : (inst?.currentBalance || 0);
      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(inst?.annualRate || 0) * 100);

      monthlyBudgets.value.forEach(budget => {
        const schedule = getContributionSchedule(instrumentId, budget.id);
        const contributed = Number(schedule.lifetimeContribution);
        const totalPrincipal = startBal + contributed;
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis['Starting Balance'][budget.id] = globalOptions.Money(startBal);
        analysis['Expected Return'][budget.id] = rateStr;
        analysis[principalContribKey][budget.id] = globalOptions.Money(contributed);
        analysis[interestGrowthKey][budget.id] = globalOptions.Money(growth);
        analysis[finalBalKey][budget.id] = globalOptions.Money(finalBal);
        analysis['Interest/Principal Ratio'][budget.id] = totalPrincipal > 0 ? (growth / totalPrincipal).toFixed(4) : '-';
        analysis['Growth Factor from Present'][budget.id] = totalPrincipal > 0 ? (finalBal / totalPrincipal).toFixed(4) : '-';
        analysis['Crossover Point'][budget.id] = getCrossoverPoint(instrumentId, budget.id).formatted;
      });
    } else {
      const initialBalKey = `Initial Balance${cym}`;
      const growthRetKey = `Growth in Retirement${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metrics = [
        initialBalKey,
        'Expected Return',
        growthRetKey,
        finalBalKey,
        'Growth/Initial Ratio',
        'Growth Factor from Retirement Start',
        'Safe Withdrawal Rate',
      ];
      metrics.forEach(m => { analysis[m] = {}; });

      const rateStr = isTotals ? '-' : globalOptions.Percent(Number(inst?.annualRate || 0) * 100);

      monthlyWithdrawalBudgets.value.forEach(budget => {
        const schedule = getWithdrawalSchedule(instrumentId, budget.id);
        const initialBal = Number(getContributionSchedule(instrumentId, selectedCareerBudgetId.value || constants.DEFAULT).amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis[initialBalKey][budget.id] = globalOptions.Money(initialBal);
        analysis['Expected Return'][budget.id] = rateStr;
        analysis[growthRetKey][budget.id] = globalOptions.Money(growth);
        analysis[finalBalKey][budget.id] = globalOptions.Money(finalBal);
        analysis['Growth/Initial Ratio'][budget.id] = initialBal > 0 ? (growth / initialBal).toFixed(4) : '0.0000';
        analysis['Growth Factor from Retirement Start'][budget.id] = initialBal > 0 ? (finalBal / initialBal).toFixed(4) : '0.0000';
        analysis['Safe Withdrawal Rate'][budget.id] = getSafeWithdrawalRate(instrumentId, budget.id).formatted;
      });
    }

    return analysis;
  };

  const getBudgetComparativeAnalysis = (
    budgetId: string,
    isCareer: boolean = true,
  ): Record<string, Record<string, any>> => {
    const analysis: Record<string, Record<string, any>> = {};
    const cym = globalOptions.cymSuffix;

    if (isCareer) {
      const budget = getBudget(budgetId);
      if (!budget) return analysis;

      const principalContribKey = `Principal Contributed${cym}`;
      const interestGrowthKey = `Interest Growth${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metrics = [
        'Starting Balance',
        'Expected Return',
        principalContribKey,
        interestGrowthKey,
        finalBalKey,
        'Interest/Principal Ratio',
        'Growth Factor from Present',
        'Crossover Point',
      ];
      metrics.forEach(m => { analysis[m] = {}; });

      instrumentsWithTotals.value.forEach(instItem => {
        const schedule = getContributionSchedule(instItem.id, budgetId);
        const isTotals = instItem.id === constants.TOTALS;
        const startBal = isTotals ? totalCurrentBalance.value : instItem.currentBalance;
        const rateStr = isTotals ? '-' : globalOptions.Percent(Number(instItem.annualRate) * 100);
        const contributed = Number(schedule.lifetimeContribution);
        const totalPrincipal = startBal + contributed;
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis['Starting Balance'][instItem.id] = globalOptions.Money(startBal);
        analysis['Expected Return'][instItem.id] = rateStr;
        analysis[principalContribKey][instItem.id] = globalOptions.Money(contributed);
        analysis[interestGrowthKey][instItem.id] = globalOptions.Money(growth);
        analysis[finalBalKey][instItem.id] = globalOptions.Money(finalBal);
        analysis['Interest/Principal Ratio'][instItem.id] = totalPrincipal > 0 ? (growth / totalPrincipal).toFixed(4) : '-';
        analysis['Growth Factor from Present'][instItem.id] = totalPrincipal > 0 ? (finalBal / totalPrincipal).toFixed(4) : '-';
        analysis['Crossover Point'][instItem.id] = getCrossoverPoint(instItem.id, budgetId).formatted;
      });
    } else {
      const budget = getWithdrawalBudget(budgetId);
      if (!budget) return analysis;

      const initialBalKey = `Initial Balance${cym}`;
      const growthRetKey = `Growth in Retirement${cym}`;
      const finalBalKey = `Final Balance${cym}`;
      const metrics = [
        initialBalKey,
        'Expected Return',
        growthRetKey,
        finalBalKey,
        'Growth/Initial Ratio',
        'Growth Factor from Retirement Start',
        'Safe Withdrawal Rate',
      ];
      metrics.forEach(m => { analysis[m] = {}; });

      instrumentsWithTotals.value.forEach(instItem => {
        const schedule = getWithdrawalSchedule(instItem.id, budgetId);
        const isTotals = instItem.id === constants.TOTALS;
        const initialBal = Number(getContributionSchedule(instItem.id, selectedCareerBudgetId.value || constants.DEFAULT).amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
        const rateStr = isTotals ? '-' : globalOptions.Percent(Number(instItem.annualRate) * 100);
        const growth = Number(schedule.lifetimeGrowth);
        const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);

        analysis[initialBalKey][instItem.id] = globalOptions.Money(initialBal);
        analysis['Expected Return'][instItem.id] = rateStr;
        analysis[growthRetKey][instItem.id] = globalOptions.Money(growth);
        analysis[finalBalKey][instItem.id] = globalOptions.Money(finalBal);
        analysis['Growth/Initial Ratio'][instItem.id] = initialBal > 0 ? (growth / initialBal).toFixed(4) : '0.0000';
        analysis['Growth Factor from Retirement Start'][instItem.id] = initialBal > 0 ? (finalBal / initialBal).toFixed(4) : '0.0000';
        analysis['Safe Withdrawal Rate'][instItem.id] = getSafeWithdrawalRate(instItem.id, budgetId).formatted;
      });
    }

    return analysis;
  };

  // ease-of-use getters over computed values
  const periodLabel: ComputedRef<string> = computed(() => {
    if (viewPhase.value === constants.PHASE_CAREER) {
      return globalOptions.periodsAsDates ? 'Contribution Date' : 'Contribution Number';
    }
    return globalOptions.periodsAsDates ? 'Withdrawal Date' : 'Withdrawal Number';
  });

  // Graphing
  const graphXScale: ComputedRef<() => ScaleTime<number, number, any> | ScaleLinear<number, number, any>> = computed(() =>
    globalOptions.periodsAsDates ? scaleTime : scaleLinear
  );

  const isInflationHoverActive: ComputedRef<boolean> = computed(
    () => globalOptions.deflateAllMoney && globalOptions.inflationRateBigInt > 0n
  );

  const getCareerBudgetHoverLineName = (id: string, period?: number): string => {
    const base = getBudgetAbsoluteRate(id);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const budget = getBudget(id);
    if (!budget || budget.absolute === 0) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    if (inflateContributions.value) {
      const nom = globalOptions.inflate(budget.absolute, period);
      return `${base} (${globalOptions.Money(nom)})`;
    }
    const deflated = globalOptions.deflate(budget.absolute, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(budget.absolute)})`;
  };

  const getWithdrawalBudgetHoverLineName = (id: string, period?: number): string => {
    const base = getWithdrawalBudgetAbsoluteRate(id);
    if (!isInflationHoverActive.value || !period || period <= 0) {
      return base;
    }
    const budget = getWithdrawalBudget(id);
    if (!budget || budget.absolute === 0) return base;
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    if (inflateWithdrawals.value) {
      const nom = globalOptions.inflate(budget.absolute, period);
      return `${base} (${globalOptions.Money(nom)})`;
    }
    const deflated = globalOptions.deflate(budget.absolute, period);
    return `${globalOptions.Money(deflated)}/${suffix} (${globalOptions.Money(budget.absolute)})`;
  };

  // graph data
  const balancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(
    () => {
      const graphs = <Graphs<LineGraphContent>>{};
      const trackNominal = isInflationHoverActive.value;
      instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
        const lines = <ChartSeries<Point>>{};
        let overallMaxX = 0;
        let overallMaxY = 0;

        monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const nomRows = trackNominal
            ? getNominalContributionSchedule(instrument.id, budget.id).amortizationSchedule
            : undefined;
          getContributionSchedule(instrument.id, budget.id).amortizationSchedule.forEach(
            (record: contributionTypes.ContributionRecord, idx: number) => {
              const pt: Point = { x: record.period, y: Number(record.currentBalance) };
              if (trackNominal && nomRows?.[idx]) {
                pt.nominalY = Number(nomRows[idx].currentBalance);
              }
              line.push(pt);
            }
          );
          lines[budget.id] = line;

          const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
          const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
          overallMaxX = Math.max(overallMaxX, lineMaxX);
          overallMaxY = Math.max(overallMaxY, lineMaxY);
        });

        graphs[instrument.id] = <LineGraphContent>{
          config: {
            minX: 1,
            minY: 0,
            maxX: overallMaxX,
            maxY: overallMaxY * 1.1,
          },
          lines: lines,
        };
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'Balances',
        type: 'line',
        color: getBudgetColor,
        graphs: graphs,
        header: (instrumentId: string) =>
          `Balances over Time by Budget${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
        lineName: getBudgetAbsoluteRate,
        tooltipLineName: getCareerBudgetHoverLineName,
        seriesLabel: () => 'Budget',
        valueLabel: () => 'Balance',
        subheader: () =>
          globalOptions.deflateAllMoney
            ? 'Project real inflation-adjusted portfolio wealth accumulation in today\'s dollars (CYM)'
            : 'Project nominal portfolio wealth accumulation across contribution plans over time',
        x: globalOptions.Period,
        xFormat: (x: number | Date) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => `Balance${globalOptions.cymSuffix}`,
        yScale: scaleLinear,
      };
    }
  );

  const budgetCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> = computed(
    () => ({
      id: 'BudgetCardSummary',
      type: 'donut',
      color: getBudgetColor,
      header: (instrumentId: string) =>
        `Yield Breakdown - ${getInstrumentName(instrumentId)}`,
      lineName: getBudgetAbsoluteRate,
      subheader: (instrumentId: string) =>
        buildInstrumentSubtitle(getInstrument(instrumentId)!),
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Amount',
      yScale: scaleLinear,
    })
  );

  const instrumentCardGraphConfig: ComputedRef<GraphConfig<DonutGraphContent>> =
    computed(() => ({
      id: 'InstrumentCardSummary',
      type: 'donut',
      color: () => '#FFFFFF',
      header: (budgetId: string) => {
        const budgetRate = viewPhase.value === constants.PHASE_CAREER
          ? getBudgetAbsoluteRate(budgetId)
          : getWithdrawalBudgetAbsoluteRate(budgetId);
        return `Yield Breakdown - ${budgetRate}`;
      },
      lineName: (budgetId: string) => viewPhase.value === constants.PHASE_CAREER
        ? getBudgetAbsoluteRate(budgetId)
        : getWithdrawalBudgetAbsoluteRate(budgetId),
      subheader: (instrumentId: string) =>
        buildInstrumentSubtitle(getInstrument(instrumentId)!),
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => 'Amount',
      yScale: scaleLinear,
    }));

  const cardGraphs: ComputedRef<Record<string, Record<string, Arc[]>>> = computed(() => {
    const config = <Record<string, Record<string, Arc[]>>>{};
    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      config[instrument.id] = <Record<string, Arc[]>>{};
      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const totalsContributionSummary = getContributionSchedule(
          instrument.id,
          budget.id
        );
        config[instrument.id][budget.id] = <Arc[]>[
          <Arc>{
            label: 'Lifetime Growth',
            value: Number(totalsContributionSummary.lifetimeGrowth),
            color: globalOptions.colorPalette[0],
          },
          <Arc>{
            label: 'Lifetime Contribution',
            value: Number(totalsContributionSummary.lifetimeContribution),
            color: globalOptions.colorPalette[2],
          },
        ];
      });
    });
    return config;
  });

  const purchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>> =
    computed(() => {
      const graphs = <Graphs<LineGraphContent>>{};
      instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
        const lines = <ChartSeries<Point>>{};
        let overallMaxX = 0;
        let overallMaxY = 0;

        monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const realSchedule = realContributionScenarios.value[budget.id]?.[instrument.id];
          realSchedule?.amortizationSchedule?.forEach(
            (record: contributionTypes.ContributionRecord) => {
              line.push({
                x: record.period,
                y: Number(record.currentBalance),
              });
            }
          );
          lines[budget.id] = line;

          const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
          const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
          overallMaxX = Math.max(overallMaxX, lineMaxX);
          overallMaxY = Math.max(overallMaxY, lineMaxY);
        });

        graphs[instrument.id] = <LineGraphContent>{
          config: {
            minX: 1,
            minY: 0,
            maxX: overallMaxX,
            maxY: overallMaxY * 1.1,
          },
          lines: lines,
        };
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'PurchasingPower',
        type: 'line',
        color: getBudgetColor,
        graphs: graphs,
        header: (instrumentId: string) =>
          `Purchasing Power over Time by Budget - ${getInstrumentName(
            instrumentId
          )}`,
        lineName: getBudgetAbsoluteRate,
        seriesLabel: () => 'Budget',
        valueLabel: () => 'Purchasing Power',
        subheader: () =>
          'Forecast true future purchasing power by adjusting projected portfolio growth for inflation',
        x: globalOptions.Period,
        xFormat: (x: number | Date) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => 'Purchasing Power',
        yScale: scaleLinear,
      };
    });

  const withdrawalBalancesGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(
    () => {
      const graphs = <Graphs<LineGraphContent>>{};
      const trackNominal = isInflationHoverActive.value;
      instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
        const lines = <ChartSeries<Point>>{};
        let overallMaxX = 0;
        let overallMaxY = 0;

        monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const baseCareerId = selectedCareerBudgetId.value || constants.DEFAULT;
          const careerSchedule = getContributionSchedule(instrument.id, baseCareerId);
          const initialBalance = careerSchedule.amortizationSchedule.length > 0
            ? careerSchedule.amortizationSchedule.slice(-1)[0].currentBalance
            : (getInstrument(instrument.id)?.currentBalance || 0);

          const initPt: Point = { x: careerOffsetPeriods.value, y: Number(initialBalance) };
          if (trackNominal) {
            const nomCareer = getNominalContributionSchedule(instrument.id, baseCareerId);
            const nomInit = nomCareer.amortizationSchedule.length > 0
              ? nomCareer.amortizationSchedule[nomCareer.amortizationSchedule.length - 1].currentBalance
              : (getInstrument(instrument.id)?.currentBalance || 0);
            initPt.nominalY = Number(nomInit);
          }
          line.push(initPt);

          const nomRows = trackNominal
            ? getNominalWithdrawalSchedule(instrument.id, budget.id).amortizationSchedule
            : undefined;
          getWithdrawalSchedule(instrument.id, budget.id).amortizationSchedule.forEach(
            (record: withdrawalTypes.WithdrawalRecord, idx: number) => {
              const pt: Point = { x: record.period, y: Number(record.currentBalance) };
              if (trackNominal && nomRows?.[idx]) {
                pt.nominalY = Number(nomRows[idx].currentBalance);
              }
              line.push(pt);
            }
          );
          lines[budget.id] = line;

          const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
          const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
          overallMaxX = Math.max(overallMaxX, lineMaxX);
          overallMaxY = Math.max(overallMaxY, lineMaxY);
        });

        graphs[instrument.id] = <LineGraphContent>{
          config: {
            minX: careerOffsetPeriods.value,
            minY: 0,
            maxX: overallMaxX,
            maxY: overallMaxY * 1.1,
          },
          lines: lines,
        };
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'WithdrawalBalances',
        type: 'line',
        color: getBudgetColor,
        graphs: graphs,
        header: (instrumentId: string) =>
          `Drawdown over Time by Withdrawal Budget${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
        lineName: getWithdrawalBudgetAbsoluteRate,
        tooltipLineName: getWithdrawalBudgetHoverLineName,
        seriesLabel: () => 'Budget',
        valueLabel: () => 'Balance',
        subheader: () =>
          globalOptions.deflateAllMoney
            ? 'Monitor retirement depletion horizons in today\'s real purchasing power (CYM)'
            : 'Monitor retirement depletion horizons and capital longevity across spending strategies',
        x: globalOptions.Period,
        xFormat: (x: number | Date) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => `Balance${globalOptions.cymSuffix}`,
        yScale: scaleLinear,
      };
    }
  );

  const withdrawalPurchasingPowerGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(
    () => {
      const graphs = <Graphs<LineGraphContent>>{};
      instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
        const lines = <ChartSeries<Point>>{};
        let overallMaxX = 0;
        let overallMaxY = 0;

        monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
          const line: Point[] = [];
          const baseCareerId = selectedCareerBudgetId.value || constants.DEFAULT;
          const realCareerSchedule = realContributionScenarios.value[baseCareerId]?.[instrument.id];
          const initialRealBalance = realCareerSchedule && realCareerSchedule.amortizationSchedule.length > 0
            ? Number(realCareerSchedule.amortizationSchedule[realCareerSchedule.amortizationSchedule.length - 1].currentBalance)
            : deflate(getInstrument(instrument.id)?.currentBalance || 0, careerOffsetPeriods.value);

          line.push({
            x: careerOffsetPeriods.value,
            y: initialRealBalance,
          });

          const realWithdrawalSchedule = realWithdrawalScenarios.value[budget.id]?.[instrument.id];
          realWithdrawalSchedule?.amortizationSchedule?.forEach(
            (record: withdrawalTypes.WithdrawalRecord) => {
              line.push({
                x: record.period,
                y: Number(record.currentBalance),
              });
            }
          );
          lines[budget.id] = line;

          const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
          const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
          overallMaxX = Math.max(overallMaxX, lineMaxX);
          overallMaxY = Math.max(overallMaxY, lineMaxY);
        });

        graphs[instrument.id] = <LineGraphContent>{
          config: {
            minX: careerOffsetPeriods.value,
            minY: 0,
            maxX: overallMaxX,
            maxY: overallMaxY * 1.1,
          },
          lines: lines,
        };
      });

      return <GraphConfig<LineGraphContent>>{
        id: 'WithdrawalPurchasingPower',
        type: 'line',
        color: getBudgetColor,
        graphs: graphs,
        header: (instrumentId: string) =>
          `Purchasing Power Drawdown over Time by Withdrawal Budget - ${getInstrumentName(instrumentId)}`,
        lineName: getWithdrawalBudgetAbsoluteRate,
        seriesLabel: () => 'Budget',
        valueLabel: () => 'Purchasing Power',
        subheader: () =>
          'Evaluate the real inflation-adjusted purchasing power of your remaining retirement reserves',
        x: globalOptions.Period,
        xFormat: (x: number) => globalOptions.Period(x, true),
        xLabel: () => globalOptions.Time,
        xScale: graphXScale.value,
        y: (y: number) => y,
        yFormat: globalOptions.Money,
        yLabel: () => 'Purchasing Power',
        yScale: scaleLinear,
      };
    }
  );

  const contributionsVsGrowthGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = getContributionSchedule(instrument.id, budget.id);
        const nomRows = trackNominal
          ? getNominalContributionSchedule(instrument.id, budget.id).amortizationSchedule
          : undefined;
        const growthLine: Point[] = [];
        const contribLine: Point[] = [];

        let cumGrowth = 0;
        let cumContrib = Number(instrument.currentBalance || 0);
        let nomCumGrowth = 0;
        let nomCumContrib = Number(instrument.currentBalance || 0);

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          cumGrowth += Number(record.growth);
          cumContrib += Number(record.contribution);

          const gPt: Point = { x: record.period, y: cumGrowth };
          const cPt: Point = { x: record.period, y: cumContrib };
          if (trackNominal && nomRows?.[idx]) {
            nomCumGrowth += Number(nomRows[idx].growth);
            nomCumContrib += Number(nomRows[idx].contribution);
            gPt.nominalY = nomCumGrowth;
            cPt.nominalY = nomCumContrib;
          }
          growthLine.push(gPt);
          contribLine.push(cPt);
        });

        lines[`${budget.id}_growth`] = growthLine;
        lines[`${budget.id}_contrib`] = contribLine;

        const lineMaxX = growthLine.length > 0 ? growthLine[growthLine.length - 1].x : 0;
        const lineMinY = Math.min(
          growthLine.reduce((min, p) => Math.min(min, p.y), 0),
          contribLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          growthLine.reduce((max, p) => Math.max(max, p.y), 0),
          contribLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[instrument.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'ContributionsVsGrowth',
      type: 'line',
      color: (id: string) => getBudgetColor(id.replace(/_growth|_contrib/, '')),
      strokeDasharray: (id: string) => (id.endsWith('_contrib') ? '4,4' : undefined),
      strokeWidth: (id: string) => (id.endsWith('_growth') ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Cumulative Contributions vs Compound Growth${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const name = getBudgetAbsoluteRate(baseId);
        return id.endsWith('_growth') ? `${name} (Growth)` : `${name} (Principal)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const role = id.endsWith('_growth') ? 'Growth' : 'Principal';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${getBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getCareerBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Budget / Component',
      valueLabel: () => 'Cumulative Amount',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Measure real wealth engine efficiency in today\'s dollars (CYM), accounting for inflation drag'
          : 'Measure wealth engine efficiency by tracking physical deposits against exponential compound returns',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Cumulative Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const escapeVelocityGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const schedule = getContributionSchedule(instrument.id, budget.id);
        const nomRows = trackNominal
          ? getNominalContributionSchedule(instrument.id, budget.id).amortizationSchedule
          : undefined;
        const growthLine: Point[] = [];
        const contribLine: Point[] = [];

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          const gPt: Point = { x: record.period, y: Number(record.growth) };
          const cPt: Point = { x: record.period, y: Number(record.contribution) };
          if (trackNominal && nomRows?.[idx]) {
            gPt.nominalY = Number(nomRows[idx].growth);
            cPt.nominalY = Number(nomRows[idx].contribution);
          }
          growthLine.push(gPt);
          contribLine.push(cPt);
        });

        lines[`${budget.id}_growth`] = growthLine;
        lines[`${budget.id}_contrib`] = contribLine;

        const lineMaxX = growthLine.length > 0 ? growthLine[growthLine.length - 1].x : 0;
        const lineMinY = Math.min(
          growthLine.reduce((min, p) => Math.min(min, p.y), 0),
          contribLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          growthLine.reduce((max, p) => Math.max(max, p.y), 0),
          contribLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[instrument.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'EscapeVelocity',
      type: 'line',
      color: (id: string) => getBudgetColor(id.replace(/_growth|_contrib/, '')),
      strokeDasharray: (id: string) => (id.endsWith('_contrib') ? '5,4' : undefined),
      strokeWidth: (id: string) => (id.endsWith('_growth') ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Escape Velocity (Periodic Return vs Contribution)${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const name = getBudgetAbsoluteRate(baseId);
        return id.endsWith('_growth') ? `${name} (Monthly Return)` : `${name} (Monthly Deposit)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_growth|_contrib/, '');
        const role = id.endsWith('_growth') ? 'Monthly Return' : 'Monthly Deposit';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${getBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getCareerBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Budget / Stream',
      valueLabel: () => 'Monthly Amount',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Pinpoint the crossover milestone in today\'s dollars (CYM) where real monthly returns overtake deposits'
          : 'Pinpoint the crossover milestone where monthly compound returns overtake monthly savings deposits',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Monthly Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const passiveIncomeGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMaxY = desiredNetIncome.value;

      monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
        const line: Point[] = [];
        const schedule = getContributionSchedule(instrument.id, budget.id);
        const nomRows = trackNominal
          ? getNominalContributionSchedule(instrument.id, budget.id).amortizationSchedule
          : undefined;
        const taxRate = Number(retirementTaxRateEffective.value || 0);

        schedule.amortizationSchedule.forEach((record: contributionTypes.ContributionRecord, idx: number) => {
          const balance = Number(record.currentBalance);
          const annualGross = balance * 0.04;
          const monthlyGross = annualGross / 12;
          const monthlyNet = monthlyGross * (1 - taxRate);
          const pt: Point = { x: record.period, y: monthlyNet };
          if (trackNominal && nomRows?.[idx]) {
            const nomBalance = Number(nomRows[idx].currentBalance);
            pt.nominalY = ((nomBalance * 0.04) / 12) * (1 - taxRate);
          }
          line.push(pt);
        });

        lines[budget.id] = line;
        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      // Target benchmark line across all periods
      const targetLine: Point[] = [];
      for (let p = 1; p <= overallMaxX; p++) {
        const pt: Point = { x: p, y: desiredNetIncome.value };
        if (trackNominal) {
          pt.nominalY = globalOptions.inflate(desiredNetIncome.value, p);
        }
        targetLine.push(pt);
        overallMaxY = Math.max(overallMaxY, desiredNetIncome.value);
      }
      lines['target'] = targetLine;

      graphs[instrument.id] = <LineGraphContent>{
        config: {
          minX: 1,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'PassiveIncome',
      type: 'line',
      color: (id: string) => (id === 'target' ? '#eab308' : getBudgetColor(id)),
      strokeDasharray: (id: string) => (id === 'target' ? '6,4' : undefined),
      strokeWidth: (id: string) => (id === 'target' ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Passive Monthly Income over Time${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
      lineName: (id: string) =>
        id === 'target'
          ? `Target Income (${globalOptions.Money(desiredNetIncome.value)}/mo)`
          : getBudgetAbsoluteRate(id),
      tooltipLineName: (id: string, period?: number) => {
        if (id === 'target') {
          if (isInflationHoverActive.value && period && period > 0) {
            const inflatedTarget = globalOptions.inflate(desiredNetIncome.value, period);
            return `Target Income - ${globalOptions.Money(desiredNetIncome.value)}/mo (${globalOptions.Money(inflatedTarget)})`;
          }
          return `Target Income (${globalOptions.Money(desiredNetIncome.value)}/mo)`;
        }
        return getCareerBudgetHoverLineName(id, period);
      },
      seriesLabel: () => 'Budget / Goal',
      valueLabel: () => 'Monthly Income',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Track Financial Independence in today\'s purchasing power (CYM) against your target income goal'
          : 'Track Financial Independence by measuring sustainable monthly passive income (4% SWR) against your target goal',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Net Monthly Income${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const withdrawalLongevityEnvelopeGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;
    const baseCareerId = selectedCareerBudgetId.value || constants.DEFAULT;
    const baseBudget = monthlyWithdrawalBudgets.value[0] || { relative: 0, id: constants.DEFAULT };

    const simulateDrawdown = (
      rateDelta: number
    ): {
      lensed: Record<string, withdrawalTypes.WithdrawalSchedule>;
      nominal: Record<string, withdrawalTypes.WithdrawalSchedule>;
    } => {
      const retirementInstruments = buildRetirementBigIntInstruments(baseCareerId, rateDelta);

      const rawBiSchedule = withdrawals.drawdownInstruments(
        retirementInstruments,
        buildWithdrawalInput(baseBudget.relative),
        yearsToSpend.value * constants.PERIODS_PER_YEAR,
        retirementTaxRateEffective.value,
        true,
        careerOffsetPeriods.value
      );
      return {
        lensed: toFloatWithdrawalSchedule(lensWithdrawalSchedule(rawBiSchedule)),
        nominal: toFloatWithdrawalSchedule(rawBiSchedule),
      };
    };

    const bullSchedules = simulateDrawdown(0.02);
    const bearSchedules = simulateDrawdown(-0.02);

    instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMaxY = 0;

      const careerSchedule = getContributionSchedule(inst.id, baseCareerId);
      const initialBalance = careerSchedule.amortizationSchedule.length > 0
        ? careerSchedule.amortizationSchedule.slice(-1)[0].currentBalance
        : (getInstrument(inst.id)?.currentBalance || 0);
      const nomCareerSchedule = trackNominal
        ? getNominalContributionSchedule(inst.id, baseCareerId)
        : undefined;
      const nomInitialBalance = nomCareerSchedule && nomCareerSchedule.amortizationSchedule.length > 0
        ? nomCareerSchedule.amortizationSchedule[nomCareerSchedule.amortizationSchedule.length - 1].currentBalance
        : (getInstrument(inst.id)?.currentBalance || 0);

      const scenarios: Array<{
        id: string;
        schedule: withdrawalTypes.WithdrawalSchedule;
        nominalSchedule?: withdrawalTypes.WithdrawalSchedule;
      }> = [
        { id: 'bull', schedule: bullSchedules.lensed[inst.id], nominalSchedule: bullSchedules.nominal[inst.id] },
        {
          id: 'base',
          schedule: getWithdrawalSchedule(inst.id, baseBudget.id),
          nominalSchedule: trackNominal ? getNominalWithdrawalSchedule(inst.id, baseBudget.id) : undefined,
        },
        { id: 'bear', schedule: bearSchedules.lensed[inst.id], nominalSchedule: bearSchedules.nominal[inst.id] },
      ];

      scenarios.forEach(({ id, schedule, nominalSchedule }) => {
        const initPt: Point = { x: careerOffsetPeriods.value, y: Number(initialBalance) };
        if (trackNominal) {
          initPt.nominalY = Number(nomInitialBalance);
        }
        const line: Point[] = [initPt];
        const nomRows = trackNominal ? nominalSchedule?.amortizationSchedule : undefined;
        schedule?.amortizationSchedule?.forEach((record: withdrawalTypes.WithdrawalRecord, idx: number) => {
          const pt: Point = {
            x: record.period,
            y: Number(record.currentBalance),
          };
          if (trackNominal && nomRows?.[idx]) {
            pt.nominalY = Number(nomRows[idx].currentBalance);
          }
          line.push(pt);
        });
        lines[id] = line;

        const lineMaxX = line.length > 0 ? line[line.length - 1].x : 0;
        const lineMaxY = line.reduce((max, p) => Math.max(max, p.y), 0);
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[inst.id] = <LineGraphContent>{
        config: {
          minX: careerOffsetPeriods.value,
          minY: 0,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'LongevityEnvelope',
      type: 'line',
      color: (id: string) => {
        if (id === 'bull') return '#10b981';
        if (id === 'base') return '#3b82f6';
        if (id === 'bear') return '#ef4444';
        return '#888888';
      },
      strokeDasharray: (id: string) => {
        if (id === 'bull') return '5,3';
        if (id === 'bear') return '3,3';
        return undefined;
      },
      strokeWidth: (id: string) => (id === 'base' ? 2.5 : 2),
      graphs,
      header: (instrumentId: string) =>
        `Longevity Envelope (Market Sensitivity)${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        if (id === 'bull') return 'Bull Market (+2% Return)';
        if (id === 'base') return 'Base Market (Expected Return)';
        if (id === 'bear') return 'Bear Market (-2% Return)';
        return id;
      },
      seriesLabel: () => 'Market Scenario',
      valueLabel: () => 'Balance',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Stress-test real portfolio survival (CYM) across Bull (+2%), Base (Expected), and Bear (-2%) market returns'
          : 'Stress-test portfolio survival across Bull (+2%), Base (Expected), and Bear (-2%) market returns',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Balance${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const withdrawalYieldVsDrawdownGraphs: ComputedRef<GraphConfig<LineGraphContent>> = computed(() => {
    const graphs = <Graphs<LineGraphContent>>{};
    const trackNominal = isInflationHoverActive.value;

    instrumentsWithTotals.value.forEach((instrument: UIInstrument) => {
      const lines = <ChartSeries<Point>>{};
      let overallMaxX = 0;
      let overallMinY = 0;
      let overallMaxY = 0;

      monthlyWithdrawalBudgets.value.forEach((budget: MonthlyBudget) => {
        const yieldLine: Point[] = [];
        const drawdownLine: Point[] = [];
        const sched = getWithdrawalSchedule(instrument.id, budget.id);
        const nomRows = trackNominal
          ? getNominalWithdrawalSchedule(instrument.id, budget.id).amortizationSchedule
          : undefined;

        sched.amortizationSchedule.forEach((record: withdrawalTypes.WithdrawalRecord, idx: number) => {
          const y = Number(record.growth);
          const w = Number(record.withdrawal);
          const yPt: Point = { x: record.period, y };
          const wPt: Point = { x: record.period, y: w };
          if (trackNominal && nomRows?.[idx]) {
            yPt.nominalY = Number(nomRows[idx].growth);
            wPt.nominalY = Number(nomRows[idx].withdrawal);
          }
          yieldLine.push(yPt);
          drawdownLine.push(wPt);
        });

        lines[`${budget.id}_yield`] = yieldLine;
        lines[`${budget.id}_drawdown`] = drawdownLine;

        const lineMaxX = yieldLine.length > 0 ? yieldLine[yieldLine.length - 1].x : 0;
        const lineMinY = Math.min(
          yieldLine.reduce((min, p) => Math.min(min, p.y), 0),
          drawdownLine.reduce((min, p) => Math.min(min, p.y), 0)
        );
        const lineMaxY = Math.max(
          yieldLine.reduce((max, p) => Math.max(max, p.y), 0),
          drawdownLine.reduce((max, p) => Math.max(max, p.y), 0)
        );
        overallMaxX = Math.max(overallMaxX, lineMaxX);
        overallMinY = Math.min(overallMinY, lineMinY);
        overallMaxY = Math.max(overallMaxY, lineMaxY);
      });

      graphs[instrument.id] = <LineGraphContent>{
        config: {
          minX: careerOffsetPeriods.value,
          minY: overallMinY,
          maxX: overallMaxX,
          maxY: overallMaxY * 1.1,
        },
        lines,
      };
    });

    return <GraphConfig<LineGraphContent>>{
      id: 'YieldVsDrawdown',
      type: 'line',
      color: (id: string) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        if (id.endsWith('_yield')) return '#10b981';
        if (id.endsWith('_drawdown')) return '#f43f5e';
        return getBudgetColor(baseId);
      },
      strokeDasharray: (id: string) => (id.endsWith('_drawdown') ? '4,4' : undefined),
      strokeWidth: () => 2,
      graphs,
      header: (instrumentId: string) =>
        `Periodic Yield vs Drawdown${globalOptions.cymSuffix} - ${getInstrumentName(instrumentId)}`,
      lineName: (id: string) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        const name = getWithdrawalBudgetAbsoluteRate(baseId);
        return id.endsWith('_yield') ? `${name} (Yield)` : `${name} (Withdrawal)`;
      },
      tooltipLineName: (id: string, period?: number) => {
        const baseId = id.replace(/_yield|_drawdown/, '');
        const role = id.endsWith('_yield') ? 'Yield' : 'Withdrawal';
        if (!isInflationHoverActive.value || !period || period <= 0) {
          return `${getWithdrawalBudgetAbsoluteRate(baseId)} (${role})`;
        }
        return `${role} - ${getWithdrawalBudgetHoverLineName(baseId, period)}`;
      },
      seriesLabel: () => 'Cash Flow Stream',
      valueLabel: () => 'Cash Flow',
      subheader: () =>
        globalOptions.deflateAllMoney
          ? 'Determine real retirement sustainability in today\'s dollars (CYM) comparing real yield against cash withdrawn'
          : 'Determine retirement sustainability by comparing monthly investment yield against cash withdrawn',
      x: globalOptions.Period,
      xFormat: (x: number | Date) => globalOptions.Period(x, true),
      xLabel: () => globalOptions.Time,
      xScale: graphXScale.value,
      y: (y: number) => y,
      yFormat: globalOptions.Money,
      yLabel: () => `Periodic Amount${globalOptions.cymSuffix}`,
      yScale: scaleLinear,
    };
  });

  const graphs: ComputedRef<Record<string, GraphConfig<LineGraphContent>>> = computed(
    (): Record<string, GraphConfig<LineGraphContent>> => {
    if (viewPhase.value === constants.PHASE_RETIREMENT) {
      return {
        [constants.GRAPH_BALANCES_OVER_TIME]: withdrawalBalancesGraphs.value,
        [constants.GRAPH_PURCHASING_POWER_OVER_TIME]: withdrawalPurchasingPowerGraphs.value,
        [constants.GRAPH_LONGEVITY_ENVELOPE_OVER_TIME]: withdrawalLongevityEnvelopeGraphs.value,
        [constants.GRAPH_YIELD_VS_DRAWDOWN_OVER_TIME]: withdrawalYieldVsDrawdownGraphs.value,
      };
    }
    return {
      [constants.GRAPH_BALANCES_OVER_TIME]: balancesGraphs.value,
      [constants.GRAPH_PURCHASING_POWER_OVER_TIME]: purchasingPowerGraphs.value,
      [constants.GRAPH_CONTRIBUTIONS_VS_GROWTH_OVER_TIME]: contributionsVsGrowthGraphs.value,
      [constants.GRAPH_ESCAPE_VELOCITY_OVER_TIME]: escapeVelocityGraphs.value,
      [constants.GRAPH_PASSIVE_INCOME_OVER_TIME]: passiveIncomeGraphs.value,
    };
  });

  /** ACTIONS */

  // state manangement
  const clearState = (): void => {
    globalOptions.clearState();

    accrueBeforeContribution.value = false;
    budgetDetailsPanelActive.value = false;
    budgetFormActive.value = false;
    budgets.value = [];
    currentBudgetId.value = null;
    currentInstrumentId.value = null;
    desiredNetIncome.value = constants.DEFAULT_DESIRED_NET_INCOME;
    indexLimitsToInflation.value = false;
    inflateContributions.value = false;
    inflateWithdrawals.value = false;
    retirementTaxRate.value = constants.DEFAULT_RETIREMENT_TAX_RATE;
    instrumentDetailsPanelActive.value = false;
    instrumentFormActive.value = false;
    instruments.value = [];
    optionsFormActive.value = false;
    selectedCareerBudgetId.value = constants.DEFAULT;
    selectedInstrumentId.value = constants.TOTALS;
    timeTravelPeriod.value = null;
    viewPhase.value = constants.PHASE_CAREER;
    withdrawalBudgets.value = [];
    yearsToContribute.value = constants.DEFAULT_YEARS_TO_CONTRIBUTE;
    yearsToSpend.value = constants.DEFAULT_YEARS_TO_SPEND;
  };

  const importState = (data: Record<string, any>): void => {
    globalOptions.importState(data);

    if (data[keys.LS_ACCRUE_BEFORE_CONTRIBUTION] !== undefined) {
      accrueBeforeContribution.value = data[keys.LS_ACCRUE_BEFORE_CONTRIBUTION];
    }
    const rawBudgets = data[keys.LS_BUDGETS] || data.budgets;
    if (rawBudgets) {
      budgets.value = rawBudgets;
    }
    if (data[keys.LS_DESIRED_NET_INCOME] !== undefined || data.desiredNetIncome !== undefined) {
      desiredNetIncome.value = data[keys.LS_DESIRED_NET_INCOME] ?? data.desiredNetIncome;
    }
    if (data[keys.LS_INDEX_LIMITS_TO_INFLATION] !== undefined || data.indexLimitsToInflation !== undefined) {
      indexLimitsToInflation.value = Boolean(
        data[keys.LS_INDEX_LIMITS_TO_INFLATION] ?? data.indexLimitsToInflation
      );
    }
    if (data[keys.LS_INFLATE_CONTRIBUTIONS] !== undefined || data.inflateContributions !== undefined) {
      inflateContributions.value = Boolean(
        data[keys.LS_INFLATE_CONTRIBUTIONS] ?? data.inflateContributions
      );
    }
    if (data[keys.LS_INFLATE_WITHDRAWALS] !== undefined || data.inflateWithdrawals !== undefined) {
      inflateWithdrawals.value = Boolean(
        data[keys.LS_INFLATE_WITHDRAWALS] ?? data.inflateWithdrawals
      );
    }
    if (data[keys.LS_RETIREMENT_TAX_RATE] !== undefined || data.retirementTaxRate !== undefined) {
      retirementTaxRate.value = data[keys.LS_RETIREMENT_TAX_RATE] ?? data.retirementTaxRate;
    }
    const rawInstruments = data[keys.LS_INSTRUMENTS] || data.instruments;
    if (rawInstruments) {
      instruments.value = rawInstruments.map(
        (storedInstrument: any) => {
          const currentBalanceVal = Number(storedInstrument.currentBalance) || 0;
          const annualRateVal = Number(storedInstrument.annualRate) || 0;
          const annualLimitVal = Number(storedInstrument.annualLimit ?? 0) || 0;
          const biInst = new instrument.Instrument(
            BigInt(Math.round(currentBalanceVal * 100)),
            BigInt(Math.round(annualRateVal * 1_000_000)),
            constants.PERIODS_PER_YEAR,
            storedInstrument.name ?? '',
            BigInt(Math.round(annualLimitVal * 100))
          );
          const uiInst = toUIInstrument(biInst);
          uiInst.id = storedInstrument.id;
          return uiInst;
        }
      );
    }
    if (data[keys.LS_SELECTED_CAREER_BUDGET_ID] !== undefined || data.selectedCareerBudgetId !== undefined) {
      selectedCareerBudgetId.value = data[keys.LS_SELECTED_CAREER_BUDGET_ID] ?? data.selectedCareerBudgetId;
    }
    if (data[keys.LS_VIEW_PHASE] !== undefined || data.viewPhase !== undefined) {
      viewPhase.value = data[keys.LS_VIEW_PHASE] ?? data.viewPhase;
    }
    const rawWithdrawalBudgets = data[keys.LS_WITHDRAWAL_BUDGETS] || data.withdrawalBudgets;
    if (rawWithdrawalBudgets) {
      withdrawalBudgets.value = rawWithdrawalBudgets;
    }
    if (data[keys.LS_YEARS_TO_CONTRIBUTE] !== undefined || data.yearsToContribute !== undefined) {
      yearsToContribute.value = data[keys.LS_YEARS_TO_CONTRIBUTE] ?? data.yearsToContribute;
    }
    if (data[keys.LS_YEARS_TO_SPEND] !== undefined || data.yearsToSpend !== undefined) {
      yearsToSpend.value = data[keys.LS_YEARS_TO_SPEND] ?? data.yearsToSpend;
    }
  };

  const loadState = (): void => {
    globalOptions.loadState();
    const data: Record<string, any> = {};

    const storedAccrueBeforeContribution = localStorage.getItem(
      keys.LS_ACCRUE_BEFORE_CONTRIBUTION
    );
    const storedBudgets = localStorage.getItem(keys.LS_BUDGETS);
    const storedDesiredNetIncome = localStorage.getItem(
      keys.LS_DESIRED_NET_INCOME
    );
    const storedIndexLimitsToInflation = localStorage.getItem(
      keys.LS_INDEX_LIMITS_TO_INFLATION
    );
    const storedInflateContributions = localStorage.getItem(
      keys.LS_INFLATE_CONTRIBUTIONS
    );
    const storedInflateWithdrawals = localStorage.getItem(
      keys.LS_INFLATE_WITHDRAWALS
    );
    const storedRetirementTaxRate = localStorage.getItem(
      keys.LS_RETIREMENT_TAX_RATE
    );
    const storedInstruments = localStorage.getItem(keys.LS_INSTRUMENTS);
    const storedSelectedCareerBudgetId = localStorage.getItem(keys.LS_SELECTED_CAREER_BUDGET_ID);
    const storedViewPhase = localStorage.getItem(keys.LS_VIEW_PHASE);
    const storedWithdrawalBudgets = localStorage.getItem(keys.LS_WITHDRAWAL_BUDGETS);
    const storedYearsToContribute = localStorage.getItem(
      keys.LS_YEARS_TO_CONTRIBUTE
    );
    const storedYearsToSpend = localStorage.getItem(keys.LS_YEARS_TO_SPEND);

    if (storedAccrueBeforeContribution) {
      data[keys.LS_ACCRUE_BEFORE_CONTRIBUTION] = JSON.parse(
        storedAccrueBeforeContribution
      );
    }
    if (storedBudgets) data[keys.LS_BUDGETS] = JSON.parse(storedBudgets);
    if (storedDesiredNetIncome) {
      data[keys.LS_DESIRED_NET_INCOME] = JSON.parse(storedDesiredNetIncome);
    }
    if (storedIndexLimitsToInflation) {
      data[keys.LS_INDEX_LIMITS_TO_INFLATION] = JSON.parse(storedIndexLimitsToInflation);
    }
    if (storedInflateContributions) {
      data[keys.LS_INFLATE_CONTRIBUTIONS] = JSON.parse(storedInflateContributions);
    }
    if (storedInflateWithdrawals) {
      data[keys.LS_INFLATE_WITHDRAWALS] = JSON.parse(storedInflateWithdrawals);
    }
    if (storedRetirementTaxRate) {
      data[keys.LS_RETIREMENT_TAX_RATE] = JSON.parse(storedRetirementTaxRate);
    }
    if (storedInstruments) {
      data[keys.LS_INSTRUMENTS] = JSON.parse(storedInstruments);
    }
    if (storedSelectedCareerBudgetId) {
      data[keys.LS_SELECTED_CAREER_BUDGET_ID] = JSON.parse(storedSelectedCareerBudgetId);
    }
    if (storedViewPhase) {
      data[keys.LS_VIEW_PHASE] = JSON.parse(storedViewPhase);
    }
    if (storedWithdrawalBudgets) {
      data[keys.LS_WITHDRAWAL_BUDGETS] = JSON.parse(storedWithdrawalBudgets);
    }
    if (storedYearsToContribute) {
      data[keys.LS_YEARS_TO_CONTRIBUTE] = JSON.parse(storedYearsToContribute);
    }
    if (storedYearsToSpend) {
      data[keys.LS_YEARS_TO_SPEND] = JSON.parse(storedYearsToSpend);
    }

    importState(data);
  };

  const saveState = (): void => {
    globalOptions.saveState();

    localStorage.setItem(
      keys.LS_ACCRUE_BEFORE_CONTRIBUTION,
      JSON.stringify(accrueBeforeContribution.value)
    );
    localStorage.setItem(keys.LS_BUDGETS, JSON.stringify(budgets.value));
    localStorage.setItem(
      keys.LS_DESIRED_NET_INCOME,
      JSON.stringify(desiredNetIncome.value)
    );
    localStorage.setItem(
      keys.LS_INDEX_LIMITS_TO_INFLATION,
      JSON.stringify(indexLimitsToInflation.value)
    );
    localStorage.setItem(
      keys.LS_INFLATE_CONTRIBUTIONS,
      JSON.stringify(inflateContributions.value)
    );
    localStorage.setItem(
      keys.LS_INFLATE_WITHDRAWALS,
      JSON.stringify(inflateWithdrawals.value)
    );
    localStorage.setItem(
      keys.LS_RETIREMENT_TAX_RATE,
      JSON.stringify(retirementTaxRate.value)
    );
    localStorage.setItem(keys.LS_INSTRUMENTS, JSON.stringify(instruments.value));
    localStorage.setItem(keys.LS_SELECTED_CAREER_BUDGET_ID, JSON.stringify(selectedCareerBudgetId.value));
    localStorage.setItem(keys.LS_VIEW_PHASE, JSON.stringify(viewPhase.value));
    localStorage.setItem(keys.LS_WITHDRAWAL_BUDGETS, JSON.stringify(withdrawalBudgets.value));
    localStorage.setItem(
      keys.LS_YEARS_TO_CONTRIBUTE,
      JSON.stringify(yearsToContribute.value)
    );
    localStorage.setItem(
      keys.LS_YEARS_TO_SPEND,
      JSON.stringify(yearsToSpend.value)
    );
  };

  const exportState = (): Record<string, any> => ({
    ...globalOptions.exportState(),

    [keys.LS_ACCRUE_BEFORE_CONTRIBUTION]: accrueBeforeContribution.value,
    [keys.LS_BUDGETS]: budgets.value,
    [keys.LS_DESIRED_NET_INCOME]: desiredNetIncome.value,
    [keys.LS_INDEX_LIMITS_TO_INFLATION]: indexLimitsToInflation.value,
    [keys.LS_INFLATE_CONTRIBUTIONS]: inflateContributions.value,
    [keys.LS_INFLATE_WITHDRAWALS]: inflateWithdrawals.value,
    [keys.LS_RETIREMENT_TAX_RATE]: retirementTaxRate.value,
    [keys.LS_INSTRUMENTS]: instruments.value,
    [keys.LS_SELECTED_CAREER_BUDGET_ID]: selectedCareerBudgetId.value,
    [keys.LS_VIEW_PHASE]: viewPhase.value,
    [keys.LS_WITHDRAWAL_BUDGETS]: withdrawalBudgets.value,
    [keys.LS_YEARS_TO_CONTRIBUTE]: yearsToContribute.value,
    [keys.LS_YEARS_TO_SPEND]: yearsToSpend.value,
  });

  const stateHash: ComputedRef<string> = computed(() => computeStateHash(exportState()));

  // appreciate settings
  const setInflationFactor = (newFactor: number): void => {
    globalOptions.setInflationFactor(newFactor);
  };

  const setDesiredNetIncome = (newIncome: number): void => {
    if (!Number.isNaN(newIncome) && newIncome >= 0) {
      desiredNetIncome.value = newIncome;
      saveState();
    }
  };

  const setRetirementTaxRate = (newRate: number): void => {
    if (!Number.isNaN(newRate) && newRate >= 0 && newRate < 100) {
      retirementTaxRate.value = newRate;
      saveState();
    }
  };

  const setSelectedCareerBudgetId = (id: string): void => {
    selectedCareerBudgetId.value = id;
    saveState();
  };

  const setSelectedInstrumentId = (id: string | null): void => {
    selectedInstrumentId.value = id;
  };

  const setYearsToContribute = (newYears: number): void => {
    if (
      !Number.isNaN(
        newYears && newYears > 0 && newYears < constants.MAX_DURATION_YEARS
      )
    ) {
      yearsToContribute.value = newYears;
      saveState();
    }
  };

  const setYearsToSpend = (newYears: number): void => {
    if (
      !Number.isNaN(
        newYears && newYears > 0 && newYears < constants.MAX_DURATION_YEARS
      )
    ) {
      yearsToSpend.value = newYears;
      saveState();
    }
  };

  const setPhase = (phase: string): void => {
    if (viewPhase.value !== phase) {
      unviewBudget();
      unviewInstrument();
      timeTravelPeriod.value = null;
      viewPhase.value = phase;
    }
  };

  const setTimeTravelPeriod = (period: number | null): void => {
    timeTravelPeriod.value = period;
  };

  const togglePhase = (): void => {
    setPhase(
      viewPhase.value === constants.PHASE_CAREER
        ? constants.PHASE_RETIREMENT
        : constants.PHASE_CAREER
    );
  };

  const toggleAccrueBeforeContribution = (): void => {
    accrueBeforeContribution.value = !accrueBeforeContribution.value;
  };

  const toggleDeflateAllMoney = (newFactor?: number): void => {
    globalOptions.toggleDeflateAllMoney(newFactor);
  };

  const toggleIndexLimitsToInflation = (): void => {
    indexLimitsToInflation.value = !indexLimitsToInflation.value;
  };

  const toggleInflateContributions = (): void => {
    inflateContributions.value = !inflateContributions.value;
  };

  const toggleInflateWithdrawals = (): void => {
    inflateWithdrawals.value = !inflateWithdrawals.value;
  };

  const avalanche = (): UIInstrument[] => {
    const biInsts = instruments.value.map((inst) => toBigIntInstrument(inst));
    const sortedBi = sorting.sortWith(
      sorting.sortWith(biInsts, sorting.snowball),
      sorting.avalanche
    );
    return sortedBi.map(bi => instruments.value.find(ui => ui.id === bi.id)!);
  };

  const deflate = (amount: number, periods: number): number =>
    globalOptions.deflate(amount, periods);

  const sortInstruments = () => {
    instruments.value = avalanche();
  };

  // form functions
  const openBudgetForm = (): void => {
    budgetFormActive.value = true;
  };
  const openInstrumentForm = (): void => {
    instrumentFormActive.value = true;
  };
  const openOptionsForm = (): void => {
    optionsFormActive.value = true;
  };

  const exitBudgetForm = (): void => {
    budgetFormActive.value = false;
    currentBudgetId.value = null;
  };
  const exitInstrumentForm = (): void => {
    instrumentFormActive.value = false;
    currentInstrumentId.value = null;
  };
  const exitOptionsForm = (): void => {
    optionsFormActive.value = false;
  };

  // Instruments
  const getInstrument = (id: string): UIInstrument | undefined =>
    instrumentsWithTotals.value.find((instrument) => instrument.id === id);

  const deleteInstrument = (id: string): void => {
    instruments.value = instruments.value.filter(
      (instrument: UIInstrument) => instrument.id !== id
    );
  };
  const editInstrument = (id: string): void => {
    currentInstrumentId.value = id;
    openInstrumentForm();
  };
  const getInstrumentIndex = (id: string): number =>
    instrumentsWithTotals.value.findIndex(
      (instrument: UIInstrument) => instrument.id === id
    );
  const getInstrumentName = (id: string): string => getInstrument(id)!.name;
  const unviewInstrument = (): void => {
    instrumentDetailsPanelActive.value = false;
    currentInstrumentId.value = null;
  };
  const viewInstrument = (id: string): void => {
    currentInstrumentId.value = id;
    instrumentDetailsPanelActive.value = true;
  };

  // Budgets
  const getBudget = (id: string): MonthlyBudget | undefined =>
    monthlyBudgets.value.find((budget) => budget.id === id);

  const deleteBudget = (id: string): void => {
    budgets.value = budgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
  };
  const editBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };
  const getBudgetColor = (id: string): string =>
    globalOptions.colorPalette[getBudgetIndex(id) % globalOptions.colorPalette.length];
  const getBudgetIndex = (id: string): number =>
    monthlyBudgets.value.findIndex((budget) => budget.id === id) + 1;
  const getBudgetName = (id: string): string =>
    id === constants.DEFAULT
      ? constants.NAME_MIN_BUDGET
      : `${constants.BUDGET} ${getBudgetIndex(id)}`;
  const getBudgetAbsoluteRate = (id: string): string => {
    const budget = getBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };
  const unviewBudget = (): void => {
    budgetDetailsPanelActive.value = false;
    currentBudgetId.value = null;
  };
  const viewBudget = (id: string): void => {
    currentBudgetId.value = id;
    budgetDetailsPanelActive.value = true;
  };

  const getWithdrawalBudget = (id: string): MonthlyBudget | undefined =>
    monthlyWithdrawalBudgets.value.find((budget) => budget.id === id);

  const getWithdrawalBudgetName = (id: string): string => {
    if (id === constants.DEFAULT) return 'Target Income';
    const index = withdrawalBudgets.value.findIndex(b => b.id === id) + 1;
    return `Withdrawal ${index}`;
  };

  const getWithdrawalBudgetAbsoluteRate = (id: string): string => {
    const budget = getWithdrawalBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };

  const deleteWithdrawalBudget = (id: string): void => {
    withdrawalBudgets.value = withdrawalBudgets.value.filter(
      (budget: Budget) => budget.id !== id && budget.id !== constants.DEFAULT
    );
  };

  const editWithdrawalBudget = (id: string): void => {
    currentBudgetId.value = id;
    openBudgetForm();
  };

  const getNumWithdrawals = (
    instrumentId: string,
    budgetId: string
  ): number =>
    getWithdrawalSchedule(instrumentId, budgetId).amortizationSchedule.length;

  const createWithdrawalBudget = (proposedBudget: number): string => {
    const budget = <Budget>{
      id: generateId(),
      relative: proposedBudget,
    };
    if (currentBudgetId.value && currentBudgetId.value !== constants.DEFAULT) {
      deleteWithdrawalBudget(currentBudgetId.value);
      currentBudgetId.value = null;
    }
    withdrawalBudgets.value.push(budget);
    withdrawalBudgets.value.sort((a: Budget, b: Budget) => b.relative - a.relative);
    return budget.id;
  };

  // Creation functions

  // Budget
  const createBudget = (proposedBudget: number): string => {
    const budget = <Budget>{
      id: generateId(),
      relative: proposedBudget,
    };
    if (currentBudgetId.value && currentBudgetId.value !== constants.DEFAULT) {
      deleteBudget(currentBudgetId.value);
      currentBudgetId.value = null;
    }
    budgets.value.push(budget);
    budgets.value.sort((a: Budget, b: Budget) => b.relative - a.relative);
    return budget.id;
  };

  // Instrument
  const createInstrument = (
    currentBalance: number,
    interestRate: number,
    name: string,
    annualLimit: number
  ): string => {
    const biInst = new instrument.Instrument(
      BigInt(Math.round(currentBalance * 100)),
      BigInt(Math.round(interestRate * 1_000_000)),
      constants.PERIODS_PER_YEAR,
      name,
      annualLimit ? BigInt(Math.round(annualLimit * 100)) : undefined
    );
    biInst.id = generateId();
    const uiInst = toUIInstrument(biInst);
    if (
      currentInstrumentId.value &&
      currentInstrumentId.value !== constants.TOTALS
    ) {
      deleteInstrument(currentInstrumentId.value);
      currentInstrumentId.value = null;
    }
    instruments.value.push(uiInst);
    sortInstruments();
    return uiInst.id;
  };

  // ease-of-use getters over computed values
  const getContributionSchedule = (
    instrumentId: string,
    budgetId: string
  ): contributionTypes.ContributionSchedule => {
    const instSchedules = contributionSchedules.value[instrumentId];
    return (instSchedules && instSchedules[budgetId]) || ({
      lifetimeGrowth: 0n,
      lifetimeContribution: 0n,
      amortizationSchedule: [],
    } as unknown as contributionTypes.ContributionSchedule);
  };

  const getNominalContributionSchedule = (
    instrumentId: string,
    budgetId: string
  ): contributionTypes.ContributionSchedule => {
    const biEntry = nominalContributionBiScenarios.value[budgetId]?.[instrumentId];
    return biEntry
      ? toFloatSingleContributionSchedule(biEntry)
      : ({
          lifetimeGrowth: 0n,
          lifetimeContribution: 0n,
          amortizationSchedule: [],
        } as unknown as contributionTypes.ContributionSchedule);
  };

  const getWithdrawalSchedule = (
    instrumentId: string,
    budgetId: string
  ): withdrawalTypes.WithdrawalSchedule => {
    const instSchedules = withdrawalSchedules.value[instrumentId];
    return (instSchedules && instSchedules[budgetId]) || ({
      lifetimeGrowth: 0n,
      lifetimeWithdrawal: 0n,
      amortizationSchedule: [],
    } as unknown as withdrawalTypes.WithdrawalSchedule);
  };

  const getNominalWithdrawalSchedule = (
    instrumentId: string,
    budgetId: string
  ): withdrawalTypes.WithdrawalSchedule => {
    const biEntry = nominalWithdrawalBiScenarios.value[budgetId]?.[instrumentId];
    return biEntry
      ? toFloatSingleWithdrawalSchedule(biEntry)
      : ({
          lifetimeGrowth: 0n,
          lifetimeWithdrawal: 0n,
          amortizationSchedule: [],
        } as unknown as withdrawalTypes.WithdrawalSchedule);
  };

  const getEffectiveGrowthRate = (
    instrumentId: string,
    budgetId: string
  ): number | null => {
    const initialBalance =
      instrumentId === constants.TOTALS
        ? totalCurrentBalance.value
        : Number(getInstrument(instrumentId)?.currentBalance || 0);

    if (viewPhase.value === constants.PHASE_CAREER) {
      const schedule = getContributionSchedule(instrumentId, budgetId);
      return calculateEffectiveGrowthRate(
        initialBalance,
        schedule,
        accrueBeforeContribution.value,
        constants.PERIODS_PER_YEAR
      );
    }

    const baseCareerId =
      selectedCareerBudgetId.value &&
      contributionSchedules.value[instrumentId]?.[selectedCareerBudgetId.value]
        ? selectedCareerBudgetId.value
        : constants.DEFAULT;
    const careerSchedule = getContributionSchedule(instrumentId, baseCareerId);
    const startingBalance =
      careerSchedule.amortizationSchedule.length > 0
        ? Number(
            careerSchedule.amortizationSchedule[
              careerSchedule.amortizationSchedule.length - 1
            ].currentBalance
          )
        : initialBalance;
    const withdrawalSchedule = getWithdrawalSchedule(instrumentId, budgetId);
    return calculateEffectiveWithdrawalGrowthRate(
      startingBalance,
      withdrawalSchedule,
      true,
      constants.PERIODS_PER_YEAR
    );
  };

  const getSteadyStateMonthlyWithdrawal = (
    instrumentId: string,
    budgetId: string
  ): number => {
    const isTotals = instrumentId === constants.TOTALS;
    const targetInstruments = isTotals
      ? instruments.value
      : instruments.value.filter(i => i.id === instrumentId);

    if (targetInstruments.length === 0) return 0;

    const N = yearsToSpend.value * constants.PERIODS_PER_YEAR;
    if (N <= 0) return 0;

    const nominalCareerScenario = nominalContributionBiScenarios.value[budgetId];
    const taxRate = Number(retirementTaxRateEffective.value || 0);
    let totalNetCents = 0n;

    targetInstruments.forEach(inst => {
      const sched = nominalCareerScenario?.[inst.id];
      const finalNominalBalCents = sched && sched.amortizationSchedule.length > 0
        ? sched.amortizationSchedule[sched.amortizationSchedule.length - 1].currentBalance
        : BigInt(Math.round((inst.currentBalance || 0) * 100));

      if (finalNominalBalCents <= 0n) return;

      const biInst = new instrument.Instrument(
        finalNominalBalCents,
        BigInt(Math.round((inst.annualRate || 0) * 1_000_000)),
        inst.periodsPerYear || constants.PERIODS_PER_YEAR,
        inst.name,
        0n
      );

      let grossPeriodicCents: bigint;
      if (effectiveInflateWithdrawals.value) {
        grossPeriodicCents = biInst.calculateMaxWithdrawal(
          N,
          finalNominalBalCents,
          careerOffsetPeriods.value,
          globalOptions.inflationRateBigInt,
          globalOptions.inflationOptions
        );
      } else {
        const nominalGrossCents = biInst.calculateMaxWithdrawal(
          N,
          finalNominalBalCents,
          careerOffsetPeriods.value
        );
        if (isInflationActive.value) {
          const retirementIdx = inflation.computePriceIndex(
            careerOffsetPeriods.value,
            globalOptions.inflationRateBigInt,
            constants.PERIODS_PER_YEAR,
            globalOptions.inflationOptions
          );
          grossPeriodicCents = inflation.deflateAmount(nominalGrossCents, retirementIdx);
        } else {
          grossPeriodicCents = nominalGrossCents;
        }
      }

      const netPeriodicCents = BigInt(Math.round(Number(grossPeriodicCents) * (1 - taxRate)));
      totalNetCents += netPeriodicCents;
    });

    return Number(totalNetCents) / 100;
  };

  const getCrossoverPeriod = (
    instrumentId: string,
    budgetId: string
  ): number | null => {
    const schedule = getContributionSchedule(instrumentId, budgetId);
    if (!schedule || !schedule.amortizationSchedule || schedule.amortizationSchedule.length === 0) {
      return null;
    }
    if (schedule.lifetimeContribution <= 0) {
      return null;
    }
    const avgContribution = Number(schedule.lifetimeContribution) / schedule.amortizationSchedule.length;
    for (const record of schedule.amortizationSchedule) {
      const contrib = Number(record.contribution);
      const growth = Number(record.growth);
      const threshold = contrib > 0 ? contrib : avgContribution;
      if (growth >= threshold) {
        return record.period;
      }
    }
    return null;
  };

  const getCrossoverPoint = (
    instrumentId: string,
    budgetId: string
  ): CrossoverPointResult => {
    const schedule = getContributionSchedule(instrumentId, budgetId);
    if (!schedule || Number(schedule.lifetimeContribution) <= 0) {
      return {
        period: null,
        formatted: 'N/A',
        reached: false,
      };
    }
    const period = getCrossoverPeriod(instrumentId, budgetId);
    if (period === null) {
      return {
        period: null,
        formatted: `> ${yearsToContribute.value} yrs`,
        reached: false,
      };
    }
    const formatted = globalOptions.periodsAsDates
      ? (globalOptions.Period(period, true) as string)
      : `Period ${period}`;
    return {
      period,
      formatted,
      reached: true,
    };
  };

  const classifySafeWithdrawalRate = (rate: number): { tier: SafeWithdrawalRateResult['tier']; label: string; badgeClass: string } => {
    if (rate <= 3.5) {
      return {
        tier: 'safe',
        label: 'Safe',
        badgeClass: 'badge-success',
      };
    } else if (rate <= 4.5) {
      return {
        tier: 'benchmark',
        label: '4% Rule',
        badgeClass: 'badge-info',
      };
    } else if (rate <= 5.5) {
      return {
        tier: 'warning',
        label: 'Caution',
        badgeClass: 'badge-warning',
      };
    } else {
      return {
        tier: 'danger',
        label: 'High Risk',
        badgeClass: 'badge-error',
      };
    }
  };

  const getNominalStartingRetirementBalance = (instrumentId: string, careerBudgetId?: string): number => {
    const baseCareerId = careerBudgetId || selectedCareerBudgetId.value || constants.DEFAULT;
    const nominalSched = nominalContributionBiScenarios.value[baseCareerId]?.[instrumentId];
    if (nominalSched && nominalSched.amortizationSchedule.length > 0) {
      return Number(nominalSched.amortizationSchedule[nominalSched.amortizationSchedule.length - 1].currentBalance) / 100;
    }
    return getInstrument(instrumentId)?.currentBalance
      || (instrumentId === constants.TOTALS ? totalCurrentBalance.value : 0);
  };

  const getSafeWithdrawalRate = (
    instrumentId: string,
    budgetId: string
  ): SafeWithdrawalRateResult => {
    const nestEgg = getNominalStartingRetirementBalance(instrumentId);
    if (!nestEgg || nestEgg <= 0) {
      return {
        rate: 0,
        formatted: 'N/A',
        tier: 'na',
        label: 'N/A',
        badgeClass: 'badge-ghost',
      };
    }

    const nominalWithdrawalSched = nominalWithdrawalBiScenarios.value[budgetId]?.[instrumentId];
    let annualWithdrawal = 0;
    if (nominalWithdrawalSched && nominalWithdrawalSched.amortizationSchedule.length > 0) {
      annualWithdrawal = (Number(nominalWithdrawalSched.amortizationSchedule[0].withdrawal) / 100) * constants.PERIODS_PER_YEAR;
    } else {
      const budget = getWithdrawalBudget(budgetId);
      const monthlyNet = budget ? budget.relative : desiredNetIncome.value;
      const taxRate = retirementTaxRateEffective.value || 0;
      const baseMonthlyGross = taxRate < 1 ? monthlyNet / (1 - taxRate) : monthlyNet;
      const effectiveMonthlyGross = effectiveInflateWithdrawals.value
        ? globalOptions.inflate(baseMonthlyGross, careerOffsetPeriods.value + 1)
        : baseMonthlyGross;
      annualWithdrawal = effectiveMonthlyGross * constants.PERIODS_PER_YEAR;
    }

    if (annualWithdrawal <= 0) {
      return {
        rate: 0,
        formatted: '0.00%',
        tier: 'safe',
        label: 'Safe',
        badgeClass: 'badge-success',
      };
    }

    const rate = (annualWithdrawal / nestEgg) * 100;
    const formatted = `${rate.toFixed(2)}%`;
    const classification = classifySafeWithdrawalRate(rate);

    return {
      rate,
      formatted,
      ...classification,
    };
  };

  const getSafeWithdrawalRateForCareerBudget = (
    careerBudgetId: string,
    instrumentId: string = constants.TOTALS
  ): SafeWithdrawalRateResult => {
    const nestEgg = getNominalStartingRetirementBalance(instrumentId, careerBudgetId);
    if (!nestEgg || nestEgg <= 0) {
      return {
        rate: 0,
        formatted: 'N/A',
        tier: 'na',
        label: 'N/A',
        badgeClass: 'badge-ghost',
      };
    }

    const taxRate = retirementTaxRateEffective.value || 0;
    const baseMonthlyGross = taxRate < 1 ? desiredNetIncome.value / (1 - taxRate) : desiredNetIncome.value;
    const effectiveMonthlyGross = effectiveInflateWithdrawals.value
      ? globalOptions.inflate(baseMonthlyGross, careerOffsetPeriods.value + 1)
      : baseMonthlyGross;
    const annualWithdrawal = effectiveMonthlyGross * constants.PERIODS_PER_YEAR;

    if (annualWithdrawal <= 0) {
      return {
        rate: 0,
        formatted: '0.00%',
        tier: 'safe',
        label: 'Safe',
        badgeClass: 'badge-success',
      };
    }

    const rate = (annualWithdrawal / nestEgg) * 100;
    const formatted = `${rate.toFixed(2)}%`;
    const classification = classifySafeWithdrawalRate(rate);

    return {
      rate,
      formatted,
      ...classification,
    };
  };

  const getNumContributions = (
    instrumentId: string,
    budgetId: string
  ): number =>
    getContributionSchedule(instrumentId, budgetId).amortizationSchedule.length;

  const getMaxMoney = (instrumentId: string): number => {
    const bestSchedule = getContributionSchedule(
      instrumentId,
      monthlyBudgets.value[0].id
    );
    return Number(bestSchedule.lifetimeContribution + bestSchedule.lifetimeGrowth);
  };

  const getMaxWithdrawalMoney = (instrumentId: string): number => {
    const baseCareerId = selectedCareerBudgetId.value || constants.DEFAULT;
    const careerSchedule = getContributionSchedule(instrumentId, baseCareerId);
    let max = careerSchedule.amortizationSchedule.length > 0
      ? Number(careerSchedule.amortizationSchedule.slice(-1)[0].currentBalance)
      : (getInstrument(instrumentId)?.currentBalance || 0);

    monthlyWithdrawalBudgets.value.forEach((budget) => {
      const scheduleMap = withdrawalSchedules.value[instrumentId];
      if (!scheduleMap || !scheduleMap[budget.id]) return;
      const schedule = scheduleMap[budget.id];
      schedule.amortizationSchedule.forEach((record) => {
        if (Number(record.currentBalance) > max) max = Number(record.currentBalance);
      });
    });
    return max;
  };

  const amortizationTableHeaders: ComputedRef<
    Record<string, string | ComputedRef<string>>[]
  > = computed(() => {
    const baseHeaders = [
      { key: constants.TK_PERIOD, label: periodLabel.value },
      { key: constants.TK_TOTAL_GROWTH, label: 'Growth' },
    ];

    if (viewPhase.value === constants.PHASE_CAREER) {
      return [
        ...baseHeaders,
        { key: constants.TK_CONTRIBUTION, label: 'Contribution' },
        { key: constants.TK_CURRENT_BALANCE, label: 'Current Balance' },
      ];
    } else {
      return [
        ...baseHeaders,
        { key: 'withdrawal', label: 'Gross Withdrawal' },
        { key: 'netAmount', label: 'Net Income' },
        { key: constants.TK_CURRENT_BALANCE, label: 'Current Balance' },
      ];
    }
  });

  const resolveCounterpartAppreciateSchedule = (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ): any | null => {
    if (!globalOptions.deflateAllMoney || globalOptions.inflationRateBigInt <= 0n || !schedule?.amortizationSchedule?.length) {
      return null;
    }
    if (counterpartSchedule && counterpartSchedule.amortizationSchedule?.length === schedule.amortizationSchedule.length) {
      return counterpartSchedule;
    }
    return null;
  };

  const formatMoneyWithAlt = (primary: number, secondary?: number): string => {
    if (typeof globalOptions.MoneyWithParenthetical === 'function') {
      return globalOptions.MoneyWithParenthetical(primary, secondary);
    }
    const primaryStr = globalOptions.Money(primary);
    return secondary === undefined ? primaryStr : `${primaryStr} (${globalOptions.Money(secondary)})`;
  };

  const amortizationTableRows = (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => {
    const counterpart = resolveCounterpartAppreciateSchedule(schedule, counterpartSchedule);
    return schedule.amortizationSchedule.map(
      (record: any, idx: number) => {
        const alt = counterpart?.amortizationSchedule?.[idx];
        const row: Record<string, string> = {
          [constants.TK_PERIOD]: globalOptions.Period(record.period, true) as string,
          [constants.TK_TOTAL_GROWTH]: formatMoneyWithAlt(
            Number(record.growth),
            alt !== undefined ? Number(alt.growth) : undefined
          ),
          [constants.TK_CURRENT_BALANCE]: Number(record.currentBalance) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                Number(record.currentBalance),
                alt !== undefined ? Number(alt.currentBalance) : undefined
              ),
        };

        if ('contribution' in record) {
          row[constants.TK_CONTRIBUTION] = Number(record.contribution) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                Number(record.contribution),
                alt !== undefined ? Number(alt.contribution) : undefined
              );
        }

        if ('withdrawal' in record) {
          row['withdrawal'] = Number(record.withdrawal) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                Number(record.withdrawal),
                alt !== undefined ? Number(alt.withdrawal) : undefined
              );
          row['netAmount'] = Number(record.netAmount) === 0
            ? globalOptions.Money(0)
            : formatMoneyWithAlt(
                Number(record.netAmount),
                alt !== undefined ? Number(alt.netAmount) : undefined
              );
        }

        return row;
      }
    );
  };

  const amortizationTableTotals = (
    schedule: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule,
    counterpartSchedule?: contributionTypes.ContributionSchedule | withdrawalTypes.WithdrawalSchedule
  ) => {
    const counterpart = resolveCounterpartAppreciateSchedule(schedule, counterpartSchedule);
    const lifetimeGrowth = Number(schedule.lifetimeGrowth);
    const altGrowth = counterpart ? Number(counterpart.lifetimeGrowth) : undefined;
    const totals: Record<string, string> = {
      [constants.TK_PERIOD]: 'Totals',
      [constants.TK_TOTAL_GROWTH]: formatMoneyWithAlt(lifetimeGrowth, altGrowth),
    };

    const finalBal = Number(schedule.amortizationSchedule.slice(-1)[0]?.currentBalance || 0);
    const altFinalBal = counterpart
      ? Number(counterpart.amortizationSchedule.slice(-1)[0]?.currentBalance || 0)
      : undefined;

    if ('lifetimeContribution' in schedule) {
      const lifetimeContrib = Number(schedule.lifetimeContribution);
      const altContrib = counterpart ? Number(counterpart.lifetimeContribution) : undefined;
      totals[constants.TK_CONTRIBUTION] = lifetimeContrib === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(lifetimeContrib, altContrib);
      totals[constants.TK_CURRENT_BALANCE] = finalBal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(finalBal, altFinalBal);
    }

    if ('lifetimeWithdrawal' in schedule) {
      const lifetimeWithdrawal = Number(schedule.lifetimeWithdrawal);
      const altWithdrawal = counterpart ? Number(counterpart.lifetimeWithdrawal) : undefined;
      totals['withdrawal'] = lifetimeWithdrawal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(lifetimeWithdrawal, altWithdrawal);
      const totalNet = schedule.amortizationSchedule.reduce((acc, r: any) => acc + Number(r.netAmount || 0), 0);
      const altTotalNet = counterpart
        ? counterpart.amortizationSchedule.reduce((acc: number, r: any) => acc + Number(r.netAmount || 0), 0)
        : undefined;
      totals['netAmount'] = totalNet === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(totalNet, altTotalNet);
      totals[constants.TK_CURRENT_BALANCE] = finalBal === 0
        ? globalOptions.Money(0)
        : formatMoneyWithAlt(finalBal, altFinalBal);
    }

    return totals;
  };

  const buildAmortizationTableTitle = (
    instrument: UIInstrument,
    monthlyBudget: Budget
  ): string => {
    const budgetRate = viewPhase.value === constants.PHASE_CAREER
      ? getBudgetName(monthlyBudget.id)
      : getWithdrawalBudgetName(monthlyBudget.id);

    return `Amortization Table${globalOptions.cymSuffix} - ${getInstrumentName(
      instrument.id
    )} | ${budgetRate}`;
  };

  const buildAmortizationTableSubtitle = (
    instrument: UIInstrument,
    monthlyBudget: Budget
  ): string => {
    const countLabel = viewPhase.value === constants.PHASE_CAREER ? 'Contributions' : 'Withdrawals';
    const count = viewPhase.value === constants.PHASE_CAREER
      ? getNumContributions(instrument.id, monthlyBudget.id)
      : getNumWithdrawals(instrument.id, monthlyBudget.id);

    return `(${globalOptions.Money(
      instrument.currentBalance
    )} | ${globalOptions.Percent(
      instrument.annualRate * 100
    )} | ${globalOptions.Money(
      (monthlyBudget as MonthlyBudget).absolute
    )}/month | ${count} ${countLabel})`;
  };

  const buildInstrumentSubtitle = (
    instrument: UIInstrument
  ): string =>
    `(${globalOptions.Money(
      instrument.currentBalance
    )} | ${globalOptions.Percent(instrument.annualRate * 100)})`;

  /** return */

  return {
    // STATE
    accrueBeforeContribution,
    budgetDetailsPanelActive,
    budgetFormActive,
    budgets,
    currentBudgetId,
    currentInstrumentId,
    deflateAllMoney,
    desiredNetIncome,
    indexLimitsToInflation,
    inflateContributions,
    inflateWithdrawals,
    retirementTaxRate,
    inflationFactor,
    instrumentDetailsPanelActive,
    instrumentFormActive,
    instruments,
    minimumBudget,
    optionsFormActive,
    selectedCareerBudgetId,
    selectedInstrumentId,
    timeTravelPeriod,
    viewPhase,
    withdrawalBudgets,
    yearsToContribute,
    yearsToSpend,

    // GETTERS
    amortizationTableHeaders,
    balancesGraphs,
    budgetCardGraphConfig,
    budgetFormTitle,
    cardGraphs,
    contributionScenarios,
    contributionSchedules,
    contributionsVsGrowthGraphs,
    escapeVelocityGraphs,
    graphs,
    graphXScale,
    inflationRate,
    retirementTaxRateEffective,
    instrumentCardGraphConfig,
    instrumentFormTitle,
    instrumentsWithTotals,
    monthlyBudgets,
    monthlyWithdrawalBudgets,
    passiveIncomeGraphs,
    periodLabel,
    purchasingPowerGraphs,
    totalAnnualLimit,
    totalCurrentBalance,
    totalMaxPeriodsPerYear,
    totalsAsAnInstrument,
    careerRetirementComparison,
    investmentTabularAnalysis,
    retirementTabularAnalysis,
    withdrawalBalancesGraphs,
    withdrawalLongevityEnvelopeGraphs,
    withdrawalPurchasingPowerGraphs,
    withdrawalScenarios,
    withdrawalSchedules,
    withdrawalYieldVsDrawdownGraphs,

    // ACTIONS
    amortizationTableRows,
    amortizationTableTotals,
    avalanche,
    buildAmortizationTableSubtitle,
    buildAmortizationTableTitle,
    buildInstrumentSubtitle,
    clearState,
    createBudget,
    createWithdrawalBudget,
    createInstrument,
    deflate,
    deleteBudget,
    deleteWithdrawalBudget,
    deleteInstrument,
    editBudget,
    editWithdrawalBudget,
    editInstrument,
    exitBudgetForm,
    exitInstrumentForm,
    exitOptionsForm,
    exportState,
    getBudget,
    getBudgetColor,
    getBudgetComparativeAnalysis,
    getBudgetIndex,
    getBudgetName,
    getInstrumentComparativeAnalysis,
    getWithdrawalBudget,
    getWithdrawalBudgetName,
    getContributionSchedule,
    getNominalContributionSchedule,
    getNominalWithdrawalSchedule,
    getWithdrawalSchedule,
    getSteadyStateMonthlyWithdrawal,
    getEffectiveGrowthRate,
    getCrossoverPeriod,
    getCrossoverPoint,
    getSafeWithdrawalRate,
    getSafeWithdrawalRateForCareerBudget,
    getInstrument,
    getInstrumentIndex,
    getInstrumentName,
    getMaxMoney,
    getMaxWithdrawalMoney,
    getNumContributions,
    getNumWithdrawals,
    importState,
    loadState,
    openBudgetForm,
    openInstrumentForm,
    openOptionsForm,
    saveState,
    setSelectedCareerBudgetId,
    setSelectedInstrumentId,
    setTimeTravelPeriod,
    setDesiredNetIncome,
    setRetirementTaxRate,
    setInflationFactor,
    setPhase,
    setYearsToContribute,
    setYearsToSpend,
    sortInstruments,
    stateHash,
    toggleAccrueBeforeContribution,
    toggleDeflateAllMoney,
    toggleIndexLimitsToInflation,
    toggleInflateContributions,
    toggleInflateWithdrawals,
    togglePhase,
    unviewBudget,
    unviewInstrument,
    viewBudget,
    viewInstrument,
  };
});

export type AppreciateCoreStore = ReturnType<typeof useAppreciateCoreStore>;

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAppreciateCoreStore, import.meta.hot));
}
