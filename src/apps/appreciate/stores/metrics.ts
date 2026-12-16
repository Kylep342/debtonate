import { inflation, instrument } from 'moneyfunx';

import constants from '@/apps/appreciate/constants/constants';
import { AppreciateSchedulesSlice } from '@/apps/appreciate/stores/schedules';
import {
  AppreciateCoreState,
  CrossoverPointResult,
  SafeWithdrawalRateResult,
} from '@/apps/appreciate/stores/types';
import {
  calculateEffectiveGrowthRate,
  calculateEffectiveWithdrawalGrowthRate,
} from '@/apps/shared/functions/rates';
import { GlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

export const classifySafeWithdrawalRate = (
  rate: number
): { tier: SafeWithdrawalRateResult['tier']; label: string; badgeClass: string } => {
  if (rate <= 3.5) {
    return {
      tier: 'safe',
      label: 'Safe',
      badgeClass: 'badge-success',
    };
  }
  if (rate <= 4.5) {
    return {
      tier: 'benchmark',
      label: '4% Rule',
      badgeClass: 'badge-info',
    };
  }
  if (rate <= 5.5) {
    return {
      tier: 'warning',
      label: 'Caution',
      badgeClass: 'badge-warning',
    };
  }
  return {
    tier: 'danger',
    label: 'High Risk',
    badgeClass: 'badge-error',
  };
};

export const useAppreciateMetrics = (
  state: AppreciateCoreState,
  schedules: AppreciateSchedulesSlice,
  globalOptions: GlobalOptionsStore
) => {
  const getEffectiveGrowthRate = (
    instrumentId: string,
    budgetId: string
  ): number | null => {
    const initialBalance =
      instrumentId === constants.TOTALS
        ? schedules.totalCurrentBalance.value
        : Number(schedules.getInstrument(instrumentId)?.currentBalance || 0);

    if (state.viewPhase.value === constants.PHASE_CAREER) {
      const schedule = schedules.getContributionSchedule(instrumentId, budgetId);
      return calculateEffectiveGrowthRate(
        initialBalance,
        schedule,
        state.accrueBeforeContribution.value,
        constants.PERIODS_PER_YEAR
      );
    }

    const baseCareerId =
      state.selectedCareerBudgetId.value
      && schedules.contributionSchedules.value[instrumentId]?.[state.selectedCareerBudgetId.value]
        ? state.selectedCareerBudgetId.value
        : constants.DEFAULT;
    const careerSchedule = schedules.getContributionSchedule(instrumentId, baseCareerId);
    const startingBalance =
      careerSchedule.amortizationSchedule.length > 0
        ? Number(
            careerSchedule.amortizationSchedule[
              careerSchedule.amortizationSchedule.length - 1
            ].currentBalance
          )
        : initialBalance;
    const withdrawalSchedule = schedules.getWithdrawalSchedule(instrumentId, budgetId);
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
      ? state.instruments.value
      : state.instruments.value.filter((i) => i.id === instrumentId);

    if (targetInstruments.length === 0) return 0;

    const N = state.yearsToSpend.value * constants.PERIODS_PER_YEAR;
    if (N <= 0) return 0;

    const nominalCareerScenario = schedules.nominalContributionBiScenarios.value[budgetId];
    const taxRate = Number(schedules.retirementTaxRateEffective.value || 0);
    let totalNetCents = 0n;

    targetInstruments.forEach((inst) => {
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
      if (schedules.effectiveInflateWithdrawals.value) {
        grossPeriodicCents = biInst.calculateMaxWithdrawal(
          N,
          finalNominalBalCents,
          schedules.careerOffsetPeriods.value,
          globalOptions.inflationRateBigInt,
          globalOptions.inflationOptions
        );
      } else {
        const nominalGrossCents = biInst.calculateMaxWithdrawal(
          N,
          finalNominalBalCents,
          schedules.careerOffsetPeriods.value
        );
        if (schedules.isInflationActive.value) {
          const retirementIdx = inflation.computePriceIndex(
            schedules.careerOffsetPeriods.value,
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
    const schedule = schedules.getContributionSchedule(instrumentId, budgetId);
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
    const schedule = schedules.getContributionSchedule(instrumentId, budgetId);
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
        formatted: `> ${state.yearsToContribute.value} yrs`,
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

  const getNominalStartingRetirementBalance = (
    instrumentId: string,
    careerBudgetId?: string
  ): number => {
    const baseCareerId = careerBudgetId || state.selectedCareerBudgetId.value || constants.DEFAULT;
    const nominalSched = schedules.nominalContributionBiScenarios.value[baseCareerId]?.[instrumentId];
    if (nominalSched && nominalSched.amortizationSchedule.length > 0) {
      return Number(nominalSched.amortizationSchedule[nominalSched.amortizationSchedule.length - 1].currentBalance) / 100;
    }
    return schedules.getInstrument(instrumentId)?.currentBalance
      || (instrumentId === constants.TOTALS ? schedules.totalCurrentBalance.value : 0);
  };

  const buildSafeWithdrawalRateResult = (
    nestEgg: number,
    annualWithdrawal: number
  ): SafeWithdrawalRateResult => {
    if (!nestEgg || nestEgg <= 0) {
      return {
        rate: 0,
        formatted: 'N/A',
        tier: 'na',
        label: 'N/A',
        badgeClass: 'badge-ghost',
      };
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

  const getSafeWithdrawalRate = (
    instrumentId: string,
    budgetId: string
  ): SafeWithdrawalRateResult => {
    const nestEgg = getNominalStartingRetirementBalance(instrumentId);
    if (!nestEgg || nestEgg <= 0) {
      return buildSafeWithdrawalRateResult(0, 0);
    }

    const nominalWithdrawalSched = schedules.nominalWithdrawalBiScenarios.value[budgetId]?.[instrumentId];
    let annualWithdrawal = 0;
    if (nominalWithdrawalSched && nominalWithdrawalSched.amortizationSchedule.length > 0) {
      annualWithdrawal = (Number(nominalWithdrawalSched.amortizationSchedule[0].withdrawal) / 100) * constants.PERIODS_PER_YEAR;
    } else {
      const budget = schedules.getWithdrawalBudget(budgetId);
      const monthlyNet = budget ? budget.relative : state.desiredNetIncome.value;
      const taxRate = schedules.retirementTaxRateEffective.value || 0;
      const baseMonthlyGross = taxRate < 1 ? monthlyNet / (1 - taxRate) : monthlyNet;
      const effectiveMonthlyGross = schedules.effectiveInflateWithdrawals.value
        ? globalOptions.inflate(baseMonthlyGross, schedules.careerOffsetPeriods.value + 1)
        : baseMonthlyGross;
      annualWithdrawal = effectiveMonthlyGross * constants.PERIODS_PER_YEAR;
    }

    return buildSafeWithdrawalRateResult(nestEgg, annualWithdrawal);
  };

  const getSafeWithdrawalRateForCareerBudget = (
    careerBudgetId: string,
    instrumentId: string = constants.TOTALS
  ): SafeWithdrawalRateResult => {
    const nestEgg = getNominalStartingRetirementBalance(instrumentId, careerBudgetId);
    if (!nestEgg || nestEgg <= 0) {
      return buildSafeWithdrawalRateResult(0, 0);
    }

    const taxRate = schedules.retirementTaxRateEffective.value || 0;
    const baseMonthlyGross = taxRate < 1 ? state.desiredNetIncome.value / (1 - taxRate) : state.desiredNetIncome.value;
    const effectiveMonthlyGross = schedules.effectiveInflateWithdrawals.value
      ? globalOptions.inflate(baseMonthlyGross, schedules.careerOffsetPeriods.value + 1)
      : baseMonthlyGross;
    const annualWithdrawal = effectiveMonthlyGross * constants.PERIODS_PER_YEAR;

    return buildSafeWithdrawalRateResult(nestEgg, annualWithdrawal);
  };

  return {
    getEffectiveGrowthRate,
    getSteadyStateMonthlyWithdrawal,
    getCrossoverPeriod,
    getCrossoverPoint,
    getSafeWithdrawalRate,
    getSafeWithdrawalRateForCareerBudget,
  };
};

export type AppreciateMetricsSlice = ReturnType<typeof useAppreciateMetrics>;
