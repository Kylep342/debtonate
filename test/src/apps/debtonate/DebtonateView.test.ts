import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DebtonateView from '@/apps/debtonate/DebtonateView.vue';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { getAppHistoryRef, resetAllStateHistory } from '@/apps/shared/composables/useStateHistory';
import constants from '@/apps/debtonate/constants/constants';
import { DEBTONATE_STARTER_SCENARIOS } from '@/apps/shared/constants/starterScenarios';

describe('DebtonateView Component', () => {
  beforeEach(() => {
    localStorage.clear();
    resetAllStateHistory();
    setActivePinia(createPinia());
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    window.innerWidth = 1200;
  });

  const globalConfig = {
    stubs: {
      HeaderBar: {
        name: 'HeaderBar',
        props: ['appName', 'phaseLabel', 'mobilePhaseLabel', 'phaseButtons'],
        emits: ['open-options'],
        template: '<header data-testid="header-bar" />',
      },
      FooterBar: { template: '<footer data-testid="footer-bar" />' },
      PrintableReport: { template: '<article data-testid="printable-report" />' },
      BudgetForm: { template: '<div data-testid="budget-form" />' },
      LoanForm: { template: '<div data-testid="loan-form" />' },
      OptionsForm: { template: '<div data-testid="options-form" />' },
      RefinancingForm: { template: '<div data-testid="refinancing-form" />' },
      GlossaryModal: { template: '<div data-testid="glossary-modal" />' },
      ShareExportModal: { template: '<div data-testid="share-export-modal" />' },
      BudgetDetailsPanel: { template: '<div data-testid="budget-details" />' },
      LoanDetailsPanel: { template: '<div data-testid="loan-details" />' },
      LoansPanel: { template: '<div data-testid="loans-panel" />' },
      BudgetsPanel: { template: '<div data-testid="budgets-panel" />' },
      SiteIntro: {
        name: 'SiteIntro',
        props: ['appName', 'appDescription', 'itemType', 'budgetAction', 'scenarios'],
        emits: ['selectScenario'],
        template: '<div data-testid="site-intro" />',
      },
      DebtonateApplet: { template: '<div data-testid="debtonate-applet" />' },
      RepatriateApplet: { template: '<div data-testid="repatriate-applet" />' },
      BaseAlert: { template: '<div data-testid="base-alert">{{ message }}</div>', props: ['message'] },
    },
  };

  it('renders desktop layout with SiteIntro when loans array is empty', () => {
    const store = useDebtonateCoreStore();
    store.loans = [];

    const wrapper = mount(DebtonateView, { global: globalConfig });

    expect(wrapper.find('a.skip-to-main').attributes('href')).toBe('#main-content');
    expect(wrapper.find('main#main-content').exists()).toBe(true);
    expect(wrapper.find('h1.sr-only').text()).toContain(constants.NAME_DEBTONATE);
    expect(wrapper.find('[data-testid="site-intro"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="debtonate-applet"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="loans-panel"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="budgets-panel"]').exists()).toBe(true);
  });

  it('renders DebtonateApplet when loans exist and phase is DEBTONATE', () => {
    const store = useDebtonateCoreStore();
    store.createLoan(10000, 5, 3, 'Auto Loan', 10000, 0);
    store.viewPhase = constants.PHASE_DEBTONATE;

    const wrapper = mount(DebtonateView, { global: globalConfig });

    expect(wrapper.find('[data-testid="site-intro"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="debtonate-applet"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="repatriate-applet"]').exists()).toBe(false);
  });

  it('renders RepatriateApplet when loans exist and phase is REPATRIATE', () => {
    const store = useDebtonateCoreStore();
    store.createLoan(10000, 5, 3, 'Auto Loan', 10000, 0);
    store.viewPhase = constants.PHASE_REPATRIATE;

    const wrapper = mount(DebtonateView, { global: globalConfig });

    expect(wrapper.find('[data-testid="repatriate-applet"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="debtonate-applet"]').exists()).toBe(false);
  });

  it('switches tabs in mobile view and shows summary pill when tab is not analysis', async () => {
    window.innerWidth = 500;
    const store = useDebtonateCoreStore();
    store.createLoan(5000, 15, 2, 'Credit Card', 5000, 0);
    store.viewPhase = constants.PHASE_DEBTONATE;

    const wrapper = mount(DebtonateView, { global: globalConfig });

    const tabs = wrapper.findAll('.tabs [role="tab"]');
    expect(tabs.length).toBe(3);
    expect(tabs[2].attributes('aria-selected')).toBe('true');

    // Switch to loans tab
    await tabs[0].trigger('click');
    expect(tabs[0].attributes('aria-selected')).toBe('true');
    expect(wrapper.find('[data-testid="loans-panel"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="budgets-panel"]').exists()).toBe(false);

    // Summary pill should be visible in loans tab
    const summaryBtn = wrapper.find('button.pointer-events-auto');
    expect(summaryBtn.exists()).toBe(true);

    // Clicking summary pill returns to analysis tab
    await summaryBtn.trigger('click');
    expect(wrapper.find('[data-testid="debtonate-applet"]').exists()).toBe(true);

    // Switch to budgets tab
    await tabs[1].trigger('click');
    expect(wrapper.find('[data-testid="budgets-panel"]').exists()).toBe(true);
  });

  it('calls autoLoadIfEnabled on mounted', () => {
    const globalOptions = useGlobalOptionsStore();
    const spy = vi.spyOn(globalOptions, 'autoLoadIfEnabled');

    mount(DebtonateView, { global: globalConfig });

    expect(spy).toHaveBeenCalledWith('debtonate', expect.any(Function));
  });

  it('triggers debounced state.saveState when autoSaveState is enabled and loans change', async () => {
    vi.useFakeTimers();
    const store = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();
    globalOptions.setAutoSaveState(true);
    const saveSpy = vi.spyOn(store, 'saveState');

    mount(DebtonateView, { global: globalConfig });

    store.createLoan(5000, 4, 2, 'Auto Loan', 5000, 0);
    await vi.advanceTimersByTimeAsync(500);

    expect(saveSpy).toHaveBeenCalled();
    const history = getAppHistoryRef('debtonate');
    expect(history.value.length).toBeGreaterThan(0);
    expect(history.value[0].summary).toContain('1 loan');
    vi.useRealTimers();
  });

  it('wires HeaderBar phase controls and options action to the Debtonate store', async () => {
    const store = useDebtonateCoreStore();
    const wrapper = mount(DebtonateView, { global: globalConfig });
    const header = wrapper.findComponent({ name: 'HeaderBar' });

    expect(header.props('appName')).toBe(constants.NAME_DEBTONATE);
    expect(header.props('phaseLabel')).toBe(constants.PT_CURRENT_DEBT);
    expect(header.props('mobilePhaseLabel')).toBe('Debt');

    const phaseButtons = header.props('phaseButtons') as Array<{ text: string; onClick: () => void }>;
    phaseButtons.find((b) => b.text === constants.PT_REFINANCING)?.onClick();
    await wrapper.vm.$nextTick();

    expect(store.viewPhase).toBe(constants.PHASE_REPATRIATE);
    expect(header.props('phaseLabel')).toBe(constants.PT_REFINANCING);
    expect(header.props('mobilePhaseLabel')).toBe('Refi');

    phaseButtons.find((b) => b.text === constants.PT_CURRENT_DEBT)?.onClick();
    await wrapper.vm.$nextTick();
    expect(store.viewPhase).toBe(constants.PHASE_DEBTONATE);

    header.vm.$emit('open-options');
    await wrapper.vm.$nextTick();
    expect(store.optionsFormActive).toBe(true);
  });

  it('hydrates state, switches out of SiteIntro, and records history when a starter scenario is selected', async () => {
    const store = useDebtonateCoreStore();
    const wrapper = mount(DebtonateView, { global: globalConfig });

    const siteIntro = wrapper.findComponent({ name: 'SiteIntro' });
    expect(siteIntro.exists()).toBe(true);
    expect(siteIntro.props('scenarios')).toEqual(DEBTONATE_STARTER_SCENARIOS);

    const refiScenario = DEBTONATE_STARTER_SCENARIOS.find((s) => s.id === 'debtonate-refinance')!;
    siteIntro.vm.$emit('selectScenario', refiScenario);
    await wrapper.vm.$nextTick();

    expect(store.loans.length).toBe(1);
    expect(store.loans[0].name).toBe('30-Year Mortgage');
    expect(store.selectedLoanId).toBe(store.loans[0].id);
    expect(store.viewPhase).toBe(constants.PHASE_REPATRIATE);
    expect(wrapper.find('[data-testid="site-intro"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="repatriate-applet"]').exists()).toBe(true);
    expect(getAppHistoryRef('debtonate').value.length).toBeGreaterThan(0);
  });
});
