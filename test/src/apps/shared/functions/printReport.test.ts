import { describe, expect, it, vi } from 'vitest';
import {
  buildAppreciateAnnualSummary,
  buildDebtonateAnnualSummary,
  triggerPrintReport,
} from '@/apps/shared/functions/printReport';

describe('printReport helpers', () => {
  describe('buildDebtonateAnnualSummary', () => {
    it('returns an empty list for empty schedules', () => {
      expect(buildDebtonateAnnualSummary([])).toEqual([]);
    });

    it('aggregates monthly payments into annual rows with exact cent precision and payoff milestones', () => {
      const records = Array.from({ length: 15 }, (_, idx) => {
        const period = idx + 1;
        return {
          period,
          principal: 100.1,
          interest: 10.05,
          principalRemaining: period === 15 ? 0 : (15 - period) * 100,
        };
      });

      const rows = buildDebtonateAnnualSummary(
        records,
        [
          { name: 'Credit Card', payoffPeriod: 6 },
          { name: 'Auto Loan', payoffPeriod: 15 },
        ],
        12,
      );

      expect(rows).toHaveLength(2);
      expect(rows[0]).toEqual({
        year: 1,
        startPeriod: 1,
        endPeriod: 12,
        annualPayment: 1321.8,
        annualPrincipal: 1201.2,
        annualInterest: 120.6,
        endingBalance: 300,
        milestones: ['Paid off: Credit Card'],
      });
      expect(rows[1]).toEqual({
        year: 2,
        startPeriod: 13,
        endPeriod: 15,
        annualPayment: 330.45,
        annualPrincipal: 300.3,
        annualInterest: 30.15,
        endingBalance: 0,
        milestones: ['Paid off: Auto Loan', 'Debt-free'],
      });
    });
  });

  describe('buildAppreciateAnnualSummary', () => {
    it('returns an empty list for empty schedules', () => {
      expect(buildAppreciateAnnualSummary([], { isRetirement: false })).toEqual([]);
    });

    it('aggregates career contributions and marks the crossover year', () => {
      const records = Array.from({ length: 24 }, (_, idx) => ({
        period: idx + 1,
        contribution: 500,
        growth: (idx + 1) * 30,
        currentBalance: 10000 + (idx + 1) * 600,
      }));

      const rows = buildAppreciateAnnualSummary(records, {
        isRetirement: false,
        periodsPerYear: 12,
        crossoverPeriod: 17,
      });

      expect(rows).toHaveLength(2);
      expect(rows[0].annualFlow).toBe(6000);
      expect(rows[0].milestones).toEqual([]);
      expect(rows[1].year).toBe(2);
      expect(rows[1].milestones).toEqual(['Crossover reached']);
    });

    it('aggregates retirement withdrawals and marks portfolio depletion once', () => {
      const records = Array.from({ length: 24 }, (_, idx) => ({
        period: idx + 1,
        withdrawal: 1000,
        growth: 50,
        currentBalance: idx < 11 ? (11 - idx) * 1000 : 0,
      }));

      const rows = buildAppreciateAnnualSummary(records, {
        isRetirement: true,
        periodsPerYear: 12,
      });

      expect(rows).toHaveLength(2);
      expect(rows[0].annualFlow).toBe(12000);
      expect(rows[0].endingBalance).toBe(0);
      expect(rows[0].milestones).toEqual(['Portfolio depleted']);
      expect(rows[1].milestones).toEqual([]);
    });
  });

  describe('triggerPrintReport', () => {
    it('runs beforePrint hook and invokes window.print', () => {
      const order: string[] = [];
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
        order.push('print');
      });

      const ok = triggerPrintReport(() => {
        order.push('before');
      });

      expect(ok).toBe(true);
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(order).toEqual(['before', 'print']);
      printSpy.mockRestore();
    });

    it('returns false when window.print is unavailable', () => {
      const originalPrint = window.print;
      (window as any).print = undefined;

      expect(triggerPrintReport()).toBe(false);

      window.print = originalPrint;
    });
  });
});
