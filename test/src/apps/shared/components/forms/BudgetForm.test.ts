import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import SharedBudgetForm from '@/apps/shared/components/forms/BudgetForm.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';

describe('Shared BudgetForm Component', () => {
  const defaultProps = {
    modalId: 'budgetModal',
    title: 'Edit Budget',
    label: 'Budget Amount',
    initialAmount: 500,
    saveButtonText: 'Save',
    isActive: true,
    onExit: vi.fn(),
    onSubmit: vi.fn()
  };

  const globalConfig = {
    components: {
      BaseModal,
      BaseButton,
      BaseCard
    }
  };

  it('renders correctly with title and initial amount', () => {
    const wrapper = mount(SharedBudgetForm, {
      props: defaultProps,
      global: globalConfig
    });

    expect(wrapper.find('h2').text()).toBe('Edit Budget');
    expect(wrapper.find('input[type="number"]').exists()).toBe(true);
    expect((wrapper.find('input[type="number"]').element as HTMLInputElement).value).toBe('500');
  });

  it('disables submit when amount is 0 or negative', async () => {
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: 0
      },
      global: globalConfig
    });

    const submitBtn = wrapper.find('button.btn-success');
    expect(submitBtn.attributes('disabled')).toBeDefined();
  });

  it('calls onSubmit with amount when clicked', async () => {
    const onSubmit = vi.fn();
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        onSubmit
      },
      global: globalConfig
    });

    await wrapper.find('input[type="number"]').setValue(1200);
    await wrapper.find('button.btn-success').trigger('click');

    expect(onSubmit).toHaveBeenCalledWith(1200);
  });

  it('renders global minimum banner, in-addition notice, and dynamic breakdown when minimumAmount is provided', async () => {
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        minimumAmount: 1250,
        initialAmount: 250
      },
      global: globalConfig
    });

    expect(wrapper.text()).toContain('Current Global Minimum');
    expect(wrapper.text()).toContain('in addition');
    expect(wrapper.text()).toContain('Baseline Minimum:');
    expect(wrapper.text()).toContain('Extra (In Addition):');
    expect(wrapper.text()).toContain('Total Monthly Payment:');
  });

  it('omits global minimum banner when minimumAmount is undefined (Appreciate behavior)', async () => {
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        minimumAmount: undefined
      },
      global: globalConfig
    });

    expect(wrapper.text()).not.toContain('Current Global Minimum');
    expect(wrapper.text()).not.toContain('in addition');
    expect(wrapper.text()).toContain('How much in total per month you want to invest.');
  });

  it('renders custom helperText when provided', async () => {
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        helperText: 'Custom investment instructions.',
        minimumAmount: undefined
      },
      global: globalConfig
    });

    expect(wrapper.text()).toContain('Custom investment instructions.');
  });

  it('displays annualized investment when amount is positive and minimumAmount is undefined', async () => {
    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: 500,
        minimumAmount: undefined
      },
      global: globalConfig
    });

    expect(wrapper.text()).toContain('Annualized Investment:');
    expect(wrapper.text()).toContain('$6000.00/yr');
  });

  it('renders targetAmount comparisons (above, below, matching, and empty) with active Pinia formatting', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const onExit = vi.fn();

    const wrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: null,
        targetAmount: 4000,
        placeholder: 'Monthly Withdrawal',
        onExit,
      },
      global: {
        ...globalConfig,
        plugins: [pinia],
      },
    });

    expect(wrapper.text()).toContain('Target Monthly Net Income');
    expect(wrapper.text()).toContain('$4,000.00/mo');
    expect(wrapper.text()).toContain('Enter a monthly amount to compare');

    // Above target
    await wrapper.find('input[type="number"]').setValue(4500);
    expect(wrapper.text()).toContain('+$500.00/mo (Above Target)');

    // Below target
    await wrapper.find('input[type="number"]').setValue(3200);
    expect(wrapper.text()).toContain('-$800.00/mo (Below Target)');

    // Matching target
    await wrapper.find('input[type="number"]').setValue(4000);
    expect(wrapper.text()).toContain('Matches Target Goal');

    // Cancel / Exit
    const cancelBtns = wrapper.findAll('button.btn-ghost');
    await cancelBtns[cancelBtns.length - 1].trigger('click');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('uses globalOptions formatting for minimumAmount and annualized investment when Pinia is active', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);

    const minWrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: 250,
        minimumAmount: 1250,
      },
      global: {
        ...globalConfig,
        plugins: [pinia],
      },
    });
    expect(minWrapper.text()).toContain('$1,250.00');
    expect(minWrapper.text()).toContain('$1,500.00/mo');

    const investWrapper = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: 1000,
        minimumAmount: undefined,
      },
      global: {
        ...globalConfig,
        plugins: [pinia],
      },
    });
    expect(investWrapper.text()).toContain('$12,000.00/yr');

    // Without Pinia, targetAmount still formats cleanly via fallback
    const noPiniaTarget = mount(SharedBudgetForm, {
      props: {
        ...defaultProps,
        initialAmount: 4500,
        targetAmount: 4000,
      },
      global: globalConfig,
    });
    expect(noPiniaTarget.text()).toContain('+$500.00/mo (Above Target)');
  });
});
