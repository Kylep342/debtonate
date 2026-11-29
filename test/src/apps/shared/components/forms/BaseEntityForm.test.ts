import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import BaseEntityForm from '@/apps/shared/components/forms/BaseEntityForm.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import { FormField } from '@/apps/shared/types/app';

describe('BaseEntityForm Component', () => {
  const mockFields: FormField[] = [
    { key: 'f1', label: 'Field 1', type: 'number', required: true },
    { key: 'f2', label: 'Field 2', type: 'text', required: false },
  ];

  const defaultProps = {
    modalId: 'test-modal',
    title: 'Test Form',
    fields: mockFields,
    initialValues: { f1: null, f2: '' },
    saveButtonText: 'Save',
    isActive: true,
    onExit: vi.fn(),
    onSubmit: vi.fn(),
  };

  const globalConfig = {
    components: {
      BaseModal,
      BaseButton,
      BaseCard
    }
  };

  it('renders correctly with fields', () => {
    const wrapper = mount(BaseEntityForm, {
      props: defaultProps,
      global: globalConfig
    });

    expect(wrapper.find('h2').text()).toBe('Test Form');
    expect(wrapper.findAll('input').length).toBe(2);
    expect(wrapper.find('input[type="number"]').exists()).toBe(true);
    expect(wrapper.find('input[type="text"]').exists()).toBe(true);
  });

  it('populates initial values', () => {
    const wrapper = mount(BaseEntityForm, {
      props: {
        ...defaultProps,
        initialValues: { f1: 123, f2: 'hello' }
      },
      global: globalConfig
    });

    const inputs = wrapper.findAll('input');
    expect((inputs[0].element as HTMLInputElement).value).toBe('123');
    expect((inputs[1].element as HTMLInputElement).value).toBe('hello');
  });

  it('disables submit button when required fields are missing', () => {
    const wrapper = mount(BaseEntityForm, {
      props: defaultProps,
      global: globalConfig
    });

    const submitBtn = wrapper.find('button.btn-success');
    expect(submitBtn.attributes('disabled')).toBeDefined();
  });

  it('enables submit button when required fields are valid', async () => {
    const wrapper = mount(BaseEntityForm, {
      props: defaultProps,
      global: globalConfig
    });

    await wrapper.find('input[type="number"]').setValue(100);

    const submitBtn = wrapper.find('button.btn-success');
    expect(submitBtn.attributes('disabled')).toBeUndefined();
  });

  it('calls onSubmit with form data when clicked', async () => {
    const onSubmit = vi.fn();
    const wrapper = mount(BaseEntityForm, {
      props: {
        ...defaultProps,
        onSubmit
      },
      global: globalConfig
    });

    await wrapper.find('input[type="number"]').setValue(100);
    await wrapper.find('input[type="text"]').setValue('optional text');
    await wrapper.find('button.btn-success').trigger('click');

    expect(onSubmit).toHaveBeenCalledWith({ f1: 100, f2: 'optional text' });
  });

  it('calls onExit when exit button is clicked', async () => {
    const onExit = vi.fn();
    const wrapper = mount(BaseEntityForm, {
      props: {
        ...defaultProps,
        onExit
      },
      global: globalConfig
    });

    await wrapper.find('button.btn-ghost').trigger('click');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('renders appropriate placeholders for instrument and loan name fields', () => {
    const fieldsWithPlaceholders: FormField[] = [
      { key: 'name', label: 'Instrument Name (Optional)', type: 'text', required: false },
      { key: 'name', label: 'Loan Name (Optional)', type: 'text', required: false },
      { key: 'name', label: 'Custom Field', type: 'text', placeholder: 'Custom Placeholder', required: false },
    ];

    const wrapper = mount(BaseEntityForm, {
      props: {
        ...defaultProps,
        fields: fieldsWithPlaceholders,
        initialValues: {}
      },
      global: globalConfig
    });

    const inputs = wrapper.findAll('input[type="text"]');
    expect(inputs[0].attributes('placeholder')).toBe('e.g., Pension, Stock, Property');
    expect(inputs[1].attributes('placeholder')).toBe('e.g., Auto Loan, Student Loan, Mortgage');
    expect(inputs[2].attributes('placeholder')).toBe('Custom Placeholder');
  });

  it('computes live estimatedPayment, formats currency/adornments with Pinia, and validates required text fields', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);

    const loanFields: FormField[] = [
      { key: 'name', label: 'Loan Name', type: 'text', required: true },
      { key: 'principal', label: 'Principal', type: 'number', required: true },
      { key: 'currentBalance', label: 'Current Balance (Optional)', type: 'number', required: false },
      { key: 'interestRate', label: 'Interest Rate', type: 'number', required: true },
      { key: 'termInYears', label: 'Term', type: 'number', required: true },
      { key: 'fees', label: 'Fees (Optional)', type: 'number', required: false },
      { key: 'annualLimit', label: 'Annual Limit (Optional)', type: 'number', required: false },
    ];

    const wrapper = mount(BaseEntityForm, {
      props: {
        ...defaultProps,
        fields: loanFields,
        initialValues: {
          name: '',
          principal: null,
          currentBalance: null,
          interestRate: null,
          termInYears: null,
          fees: null,
          annualLimit: null,
        },
      },
      global: {
        ...globalConfig,
        plugins: [pinia],
      },
    });

    // Required text field missing -> submit disabled, no monthly payment estimate yet
    expect(wrapper.find('button.btn-success').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).not.toContain('Monthly Payment');
    expect(wrapper.text()).toContain('%');
    expect(wrapper.text()).toContain('yrs');

    // Fill fields to trigger live estimatedPayment calculation
    await wrapper.find('#test-modal-name').setValue('Mortgage');
    await wrapper.find('#test-modal-principal').setValue(300000);
    await wrapper.find('#test-modal-interestRate').setValue(6);
    await wrapper.find('#test-modal-termInYears').setValue(30);

    expect(wrapper.find('button.btn-success').attributes('disabled')).toBeUndefined();
    expect(wrapper.text()).toContain('Monthly Payment');
    expect(wrapper.text()).toContain('$1798.65/mo');

    // Placeholders for specialized fields
    expect(wrapper.find('#test-modal-principal').attributes('placeholder')).toBe('0.00');
    expect(wrapper.find('#test-modal-currentBalance').attributes('placeholder')).toBe('0.00');
    expect(wrapper.find('#test-modal-interestRate').attributes('placeholder')).toBe('0.00');
    expect(wrapper.find('#test-modal-termInYears').attributes('placeholder')).toBe('30');
    expect(wrapper.find('#test-modal-fees').attributes('placeholder')).toBe('0.00');
    expect(wrapper.find('#test-modal-annualLimit').attributes('placeholder')).toBe('0.00');

    // Reactive initialValues update
    await wrapper.setProps({
      initialValues: {
        name: 'Updated Loan',
        principal: 10000,
        currentBalance: 9000,
        interestRate: 5,
        termInYears: 5,
        fees: 0,
        annualLimit: 0,
      },
    });
    expect((wrapper.find('#test-modal-name').element as HTMLInputElement).value).toBe('Updated Loan');
  });
});
