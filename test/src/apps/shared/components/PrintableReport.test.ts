import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import appreciateConstants from '@/apps/appreciate/constants/constants';
import { useAppreciateCoreStore } from '@/apps/appreciate/stores/core';
import debtonateConstants from '@/apps/debtonate/constants/constants';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import PrintableReport from '@/apps/shared/components/PrintableReport.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('PrintableReport Component', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('renders an empty-state message when Debtonate has no loans', () => {
    const wrapper = mount(PrintableReport, {
      props: { appType: 'debtonate' },
    });

    expect(wrapper.find(`#${elementIds.PRINT_REPORT_ROOT}`).exists()).toBe(true);
    expect(wrapper.text()).toContain('Debtonate — Debt Payoff Executive Summary');
    expect(wrapper.text()).toContain('No loans are configured in this plan yet.');
  });

  it('renders full Debtonate executive metrics, budgets, loan inventory, and annual milestones', () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setLanguage('en-US');
    globalOptions.setCurrency('USD');
    globalOptions.setBaseDate('2027-01-15');
    globalOptions.togglePeriodsAsDates();
    globalOptions.toggleDeflateAllMoney(3);

    const store = useDebtonateCoreStore();
    store.createLoan(12000, 6.5, 3, 'Auto Loan', 12000, 0);
    store.createLoan(3000, 18.0, 2, 'Credit Card', 3000, 0);
    store.createBudget(250);

    const wrapper = mount(PrintableReport, {
      props: { appType: 'debtonate' },
    });

    const text = wrapper.text();
    expect(text).toContain('Debtonate — Debt Payoff Executive Summary');
    expect(text).toContain("Today's Dollars (CYM)");
    expect(text).toContain('Start Date: 2027-01-15');
    expect(text).toContain('Total Debt Balance');
    expect(text).toContain('Budget Scenarios');
    expect(text).toContain('Loan Inventory');
    expect(text).toContain('Auto Loan');
    expect(text).toContain('Credit Card');
    expect(text).toContain('Annual Amortization & Milestones');
    expect(text).toContain('Debt-free');
    expect(text).toContain('Paid off:');

    store.setPhase(debtonateConstants.PHASE_REPATRIATE);
    const refiWrapper = mount(PrintableReport, {
      props: { appType: 'debtonate' },
    });
    expect(refiWrapper.text()).toContain('Debt & Refinancing Executive Summary');
  });

  it('renders an empty-state message when Appreciate has no instruments', () => {
    const wrapper = mount(PrintableReport, {
      props: { appType: 'appreciate' },
    });

    expect(wrapper.text()).toContain('Appreciate — Career Investment Executive Summary');
    expect(wrapper.text()).toContain('No investment accounts are configured in this plan yet.');
  });

  it('renders Appreciate Career and Retirement executive summaries with phase-accurate labels', () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setLanguage('en-US');
    globalOptions.setCurrency('USD');

    const store = useAppreciateCoreStore();
    store.createInstrument(50000, 7, '401(k) Index', 23000);
    store.createInstrument(15000, 8, 'Taxable Brokerage', 0);
    store.createBudget(500);
    store.setYearsToContribute(5);

    const careerWrapper = mount(PrintableReport, {
      props: { appType: 'appreciate' },
    });

    const careerText = careerWrapper.text();
    expect(careerText).toContain('Appreciate — Career Investment Executive Summary');
    expect(careerText).toContain('Contribution Scenarios');
    expect(careerText).toContain('Total Contributions');
    expect(careerText).toContain('Investment Account Inventory');
    expect(careerText).toContain('401(k) Index');
    expect(careerText).toContain('Unlimited');
    expect(careerText).toContain('Annual Growth & Milestones');
    expect(careerText).toContain('Annual Contributions');

    store.setPhase(appreciateConstants.PHASE_RETIREMENT);
    store.setDesiredNetIncome(3500);
    store.setYearsToSpend(5);
    store.createWithdrawalBudget(500);

    const retireWrapper = mount(PrintableReport, {
      props: { appType: 'appreciate' },
    });

    const retireText = retireWrapper.text();
    expect(retireText).toContain('Appreciate — Retirement Drawdown Executive Summary');
    expect(retireText).toContain('Starting Nest Egg');
    expect(retireText).toContain('Safe Withdrawal Rate');
    expect(retireText).toContain('Withdrawal Scenarios');
    expect(retireText).toContain('Total Withdrawals');
    expect(retireText).toContain('Annual Drawdown & Milestones');
    expect(retireText).toContain('Annual Withdrawals');
  });
});
