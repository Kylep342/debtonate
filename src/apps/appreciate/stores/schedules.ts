import {
  contributions,
  contributionTypes,
  inflation,
  instrument,
  primitives,
  withdrawals,
  withdrawalTypes,
} from 'moneyfunx';
import { computed, ComputedRef } from 'vue';

import constants from '@/apps/appreciate/constants/constants';
import {
  toBigIntInstrument,
  toFloatContributionSchedule,
  toFloatSingleContributionSchedule,
  toFloatSingleWithdrawalSchedule,
  toFloatWithdrawalSchedule,
} from '@/apps/appreciate/stores/converters';
import { AppreciateCoreState } from '@/apps/appreciate/stores/types';
import { ContributionScenario, UIInstrument } from '@/apps/appreciate/types/core';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { MonthlyBudget } from '@/apps/shared/types/core';

export const useAppreciateSchedules = (
  state: AppreciateCoreState,
  globalOptions: GlobalOptionsStore
) => {
  // Totals across all instruments
  const inflationRate: ComputedRef<number> = computed(() => globalOptions.inflationRate);

  const retirementTaxRateEffective: ComputedRef<number> = computed(
    () => state.retirementTaxRate.value / 100
  );

  const totalAnnualLimit: ComputedRef<number> = computed(() =>
    state.instruments.value.reduce(
      (annualLimit, inst) => annualLimit + inst.annualLimit,
      0
    )
  );

  const totalCurrentBalance: ComputedRef<number> = computed(() =>
    state.instruments.value.reduce(
      (totalBalance, inst) => totalBalance + inst.currentBalance,
      0
    )
  );

  const totalMaxPeriodsPerYear: ComputedRef<number> = computed(() =>
    state.instruments.value.reduce(
      (curMax, inst) => Math.max(curMax, inst.periodsPerYear),
      0
    )
  );

  // Derived instrument collections
  const totalsAsAnInstrument: ComputedRef<UIInstrument> = computed(() => ({
    id: constants.TOTALS,
    name: constants.NAME_TOTALS_AS_AN_INSTRUMENT,
    currentBalance: totalCurrentBalance.value,
    annualRate: 0,
    periodsPerYear: totalMaxPeriodsPerYear.value,
    periodicRate: 0,
    annualLimit: totalAnnualLimit.value,
  }));

  const instrumentsWithTotals: ComputedRef<UIInstrument[]> = computed(() => [
    totalsAsAnInstrument.value,
    ...state.instruments.value,
  ]);

  const careerOffsetPeriods: ComputedRef<number> = computed(
    () => state.yearsToContribute.value * constants.PERIODS_PER_YEAR
  );

  // Budgets
  const monthlyBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [...state.budgets.value, state.minimumBudget].map((budget) => ({
      ...budget,
      absolute: budget.relative,
    }))
  );

  const monthlyWithdrawalBudgets: ComputedRef<MonthlyBudget[]> = computed(() =>
    [
      ...state.withdrawalBudgets.value,
      { id: constants.DEFAULT, relative: state.desiredNetIncome.value },
    ].map((budget) => ({
      ...budget,
      absolute: budget.relative,
    }))
  );

  // Entity lookups
  const getInstrument = (id: string): UIInstrument | undefined =>
    instrumentsWithTotals.value.find((inst) => inst.id === id);

  const getInstrumentIndex = (id: string): number =>
    instrumentsWithTotals.value.findIndex((inst) => inst.id === id);

  const getInstrumentName = (id: string): string => getInstrument(id)!.name;

  const getBudget = (id: string): MonthlyBudget | undefined =>
    monthlyBudgets.value.find((budget) => budget.id === id);

  const getBudgetIndex = (id: string): number =>
    monthlyBudgets.value.findIndex((budget) => budget.id === id) + 1;

  const getBudgetColor = (id: string): string =>
    globalOptions.colorPalette[getBudgetIndex(id) % globalOptions.colorPalette.length];

  const getBudgetName = (id: string): string =>
    id === constants.DEFAULT
      ? constants.NAME_MIN_BUDGET
      : `${constants.BUDGET} ${getBudgetIndex(id)}`;

  const getBudgetAbsoluteRate = (id: string): string => {
    const budget = getBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };

  const getWithdrawalBudget = (id: string): MonthlyBudget | undefined =>
    monthlyWithdrawalBudgets.value.find((budget) => budget.id === id);

  const getWithdrawalBudgetName = (id: string): string => {
    if (id === constants.DEFAULT) return 'Target Income';
    const index = state.withdrawalBudgets.value.findIndex((b) => b.id === id) + 1;
    return `Withdrawal ${index}`;
  };

  const getWithdrawalBudgetAbsoluteRate = (id: string): string => {
    const budget = getWithdrawalBudget(id);
    const suffix = globalOptions.periodsAsDates ? 'month' : 'period';
    return budget ? `${globalOptions.Money(budget.absolute)}/${suffix}` : id;
  };

  // Inflation lenses & toggles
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
    () => isInflationActive.value && state.inflateContributions.value
  );

  const effectiveIndexLimitsToInflation: ComputedRef<boolean> = computed(
    () => isInflationActive.value && state.indexLimitsToInflation.value
  );

  const effectiveInflateWithdrawals: ComputedRef<boolean> = computed(
    () => isInflationActive.value && state.inflateWithdrawals.value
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

  // Pure BigInt nominal career contribution scenarios
  const nominalContributionBiScenarios: ComputedRef<
    Record<string, contributionTypes.InstrumentsContributionSchedule>
  > = computed(() => {
    const scenarios: Record<string, contributionTypes.InstrumentsContributionSchedule> = {};
    monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
      const biInstruments = state.instruments.value.map((inst) => toBigIntInstrument(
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
        state.yearsToContribute.value * constants.PERIODS_PER_YEAR,
        state.accrueBeforeContribution.value,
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
    return state.instruments.value.map((inst) => {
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
          buildWithdrawalInput(state.desiredNetIncome.value),
          state.yearsToSpend.value * constants.PERIODS_PER_YEAR,
          retirementTaxRateEffective.value,
          true,
          careerOffsetPeriods.value
        )
      );
      comparison[careerBudget.id] = toFloatWithdrawalSchedule(biSchedule);
    });
    return comparison;
  });

  // Contribution scenarios & schedules
  const contributionScenarios: ComputedRef<Record<string, ContributionScenario>> = computed(() => {
    const scenarios: Record<string, ContributionScenario> = {};
    monthlyBudgets.value.forEach((budget: MonthlyBudget) => {
      const biSchedule = lensContributionSchedule(nominalContributionBiScenarios.value[budget.id]);
      scenarios[budget.id] = {
        contributionAmount: budget.relative,
        contributionSchedule: toFloatContributionSchedule(biSchedule),
      };
    });
    return scenarios;
  });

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

    instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      schedules[inst.id] = {};
    });

    Object.keys(schedules).forEach((instrumentId: string) => {
      Object.keys(contributionScenarios.value).forEach((budgetId: string) => {
        const schedule = contributionScenarios.value[budgetId];
        schedules[instrumentId][budgetId] = {
          ...schedule.contributionSchedule[instrumentId],
        };
      });
    });
    return schedules;
  });

  // Withdrawal scenarios & schedules
  const nominalWithdrawalBiScenarios: ComputedRef<
    Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule>
  > = computed(() => {
    const scenarios: Record<string, withdrawalTypes.InstrumentsWithdrawalSchedule> = {};
    const baseBudgets = state.viewPhase.value === constants.PHASE_CAREER
      ? monthlyBudgets.value
      : monthlyWithdrawalBudgets.value;

    const baseCareerId = (
      state.selectedCareerBudgetId.value
      && nominalContributionBiScenarios.value[state.selectedCareerBudgetId.value]
    )
      ? state.selectedCareerBudgetId.value
      : constants.DEFAULT;

    baseBudgets.forEach((budget: MonthlyBudget) => {
      const retirementInstruments = buildRetirementBigIntInstruments(baseCareerId);
      scenarios[budget.id] = withdrawals.drawdownInstruments(
        retirementInstruments,
        buildWithdrawalInput(budget.relative),
        state.yearsToSpend.value * constants.PERIODS_PER_YEAR,
        retirementTaxRateEffective.value,
        true,
        careerOffsetPeriods.value
      );
    });
    return scenarios;
  });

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

    instrumentsWithTotals.value.forEach((inst: UIInstrument) => {
      schedules[inst.id] = {};
    });

    Object.keys(schedules).forEach((instrumentId: string) => {
      Object.keys(withdrawalScenarios.value).forEach((budgetId: string) => {
        const schedule = withdrawalScenarios.value[budgetId];
        schedules[instrumentId][budgetId] = {
          ...schedule[instrumentId],
        };
      });
    });
    return schedules;
  });

  // Schedule lookup getters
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

  const getNumContributions = (instrumentId: string, budgetId: string): number =>
    getContributionSchedule(instrumentId, budgetId).amortizationSchedule.length;

  const getNumWithdrawals = (instrumentId: string, budgetId: string): number =>
    getWithdrawalSchedule(instrumentId, budgetId).amortizationSchedule.length;

  const getMaxMoney = (instrumentId: string): number => {
    const bestSchedule = getContributionSchedule(instrumentId, monthlyBudgets.value[0].id);
    return Number(bestSchedule.lifetimeContribution + bestSchedule.lifetimeGrowth);
  };

  const getMaxWithdrawalMoney = (instrumentId: string): number => {
    const baseCareerId = state.selectedCareerBudgetId.value || constants.DEFAULT;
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

  return {
    inflationRate,
    retirementTaxRateEffective,
    totalAnnualLimit,
    totalCurrentBalance,
    totalMaxPeriodsPerYear,
    totalsAsAnInstrument,
    instrumentsWithTotals,
    careerOffsetPeriods,
    monthlyBudgets,
    monthlyWithdrawalBudgets,
    getInstrument,
    getInstrumentIndex,
    getInstrumentName,
    getBudget,
    getBudgetIndex,
    getBudgetColor,
    getBudgetName,
    getBudgetAbsoluteRate,
    getWithdrawalBudget,
    getWithdrawalBudgetName,
    getWithdrawalBudgetAbsoluteRate,
    lensWithdrawalSchedule,
    isInflationActive,
    effectiveInflateWithdrawals,
    buildWithdrawalInput,
    nominalContributionBiScenarios,
    buildRetirementBigIntInstruments,
    careerRetirementComparison,
    contributionScenarios,
    realContributionScenarios,
    contributionSchedules,
    nominalWithdrawalBiScenarios,
    withdrawalScenarios,
    realWithdrawalScenarios,
    withdrawalSchedules,
    getContributionSchedule,
    getNominalContributionSchedule,
    getWithdrawalSchedule,
    getNominalWithdrawalSchedule,
    getNumContributions,
    getNumWithdrawals,
    getMaxMoney,
    getMaxWithdrawalMoney,
  };
};

export type AppreciateSchedulesSlice = ReturnType<typeof useAppreciateSchedules>;
