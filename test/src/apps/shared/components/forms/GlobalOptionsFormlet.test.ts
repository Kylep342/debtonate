import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GlobalOptionsFormlet from '@/apps/shared/components/forms/GlobalOptionsFormlet.vue';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import htmlid from '@/apps/shared/constants/elementIds';

describe('GlobalOptionsFormlet Component', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'false');
    localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const globalConfig = {
    components: {
      BaseButton,
    },
  };

  it('renders theme and periodsAsDates toggles and calls store methods on click', async () => {
    const store = useGlobalOptionsStore();
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });

    expect(wrapper.text()).toContain('Theme Appearance');
    expect(wrapper.text()).toContain('Periods as Dates');
    expect(wrapper.find(`#${htmlid.THEME_PICKER}`).exists()).toBe(false);

    const buttons = wrapper.findAllComponents(BaseButton);
    const initialDarkMode = store.darkMode;
    await buttons[0].trigger('click');
    expect(store.darkMode).toBe(!initialDarkMode);

    const initialDates = store.periodsAsDates;
    await buttons[1].trigger('click');
    expect(store.periodsAsDates).toBe(!initialDates);
  });

  it('renders currency and language selects and updates currency on change', async () => {
    const store = useGlobalOptionsStore();
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });

    const currencySelect = wrapper.find<HTMLSelectElement>(`#${htmlid.GLOBAL_OPTIONS_ID}-currency`);
    expect(currencySelect.exists()).toBe(true);
    await currencySelect.setValue('EUR');
    expect(store.currency).toBe('EUR');

    const languageSelect = wrapper.find<HTMLSelectElement>(`#${htmlid.GLOBAL_OPTIONS_ID}-language`);
    expect(languageSelect.exists()).toBe(true);
    await languageSelect.setValue('de-DE');
    expect(store.language).toBe('de-DE');
  });

  it('controls unified inflation lens, rate, and compounding cadence', async () => {
    const store = useGlobalOptionsStore();
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });

    expect(wrapper.text()).toContain("Adjust for Inflation (Today's Dollars / CYM)");
    expect(wrapper.text()).toContain('Annual Inflation Rate');

    const rateInput = wrapper.find<HTMLInputElement>(`#${htmlid.GLOBAL_OPTIONS_ID}-inflation-factor`);
    expect(rateInput.exists()).toBe(true);
    await rateInput.setValue('4.5');
    expect(store.inflationFactor).toBe(4.5);

    const lensToggle = wrapper.find(`#${htmlid.GLOBAL_OPTIONS_ID}-inflation-lens`);
    expect(lensToggle.exists()).toBe(true);
    expect(lensToggle.text()).toBe('Inflation: Off');
    expect(store.deflateAllMoney).toBe(false);
    await lensToggle.trigger('click');
    expect(store.deflateAllMoney).toBe(true);
    expect(lensToggle.text()).toBe('Inflation: On');

    const annualBtn = wrapper.find(`#${htmlid.GLOBAL_OPTIONS_ID}-inflation-cadence-annual`);
    const periodicBtn = wrapper.find(`#${htmlid.GLOBAL_OPTIONS_ID}-inflation-cadence-periodic`);
    await annualBtn.trigger('click');
    expect(store.inflationCadence).toBe('annual');
    expect(wrapper.text()).toContain('annual steps');

    await periodicBtn.trigger('click');
    expect(store.inflationCadence).toBe('periodic');
    expect(wrapper.text()).toContain('monthly compounding');
  });

  it('allows setting a custom start date and resetting back to today', async () => {
    const store = useGlobalOptionsStore();
    store.setLanguage('en-US');
    store.togglePeriodsAsDates();
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });

    const dateInput = wrapper.find<HTMLInputElement>(`#${htmlid.INPUT_BASE_DATE}`);
    expect(dateInput.exists()).toBe(true);
    expect(dateInput.element.value).toBe(store.baseDateIso);
    expect(wrapper.find(`#${htmlid.BTN_RESET_BASE_DATE}`).exists()).toBe(false);

    await dateInput.setValue('2029-04-10');
    expect(store.baseDateIso).toBe('2029-04-10');
    expect(store.isCustomBaseDate).toBe(true);
    expect(wrapper.text()).toContain(new Date(2029, 4, 10).toLocaleDateString('en-US'));

    const resetBtn = wrapper.find(`#${htmlid.BTN_RESET_BASE_DATE}`);
    expect(resetBtn.exists()).toBe(true);
    await resetBtn.trigger('click');
    expect(store.isCustomBaseDate).toBe(false);
    expect(wrapper.find(`#${htmlid.BTN_RESET_BASE_DATE}`).exists()).toBe(false);
  });

  it('shows ThemePicker only when VITE_ENABLE_THEME_LIBRARY=true', () => {
    vi.stubEnv('VITE_ENABLE_THEME_LIBRARY', 'true');
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });
    expect(wrapper.find(`#${htmlid.THEME_PICKER}`).exists()).toBe(true);
    expect(wrapper.text()).toContain('browse all built-in color palettes');
  });

  it('toggles Chart Textures & Shapes under the Accessibility section and persists preference', async () => {
    const store = useGlobalOptionsStore();
    const wrapper = mount(GlobalOptionsFormlet, { global: globalConfig });

    expect(wrapper.text()).toContain('Accessibility');
    expect(wrapper.text()).toContain('Chart Textures & Shapes');

    const toggleBtn = wrapper.find(`#${htmlid.BTN_TOGGLE_CHART_TEXTURES}`);
    expect(toggleBtn.exists()).toBe(true);
    expect(store.chartTexturesEnabled).toBe(false);
    expect(toggleBtn.text()).toBe('Off');
    expect(toggleBtn.attributes('aria-pressed')).toBe('false');

    await toggleBtn.trigger('click');
    expect(store.chartTexturesEnabled).toBe(true);
    expect(toggleBtn.text()).toBe('On');
    expect(toggleBtn.attributes('aria-pressed')).toBe('true');

    await toggleBtn.trigger('click');
    expect(store.chartTexturesEnabled).toBe(false);
  });
});
