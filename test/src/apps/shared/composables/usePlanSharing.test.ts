import { defineComponent } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { usePlanSharing } from '@/apps/shared/composables/usePlanSharing';
import * as planSharingUtils from '@/apps/shared/functions/planSharing';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';

describe('usePlanSharing composable', () => {
  beforeEach(() => {
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    window.location.hash = '';
  });

  it('detects and imports plan when hash contains plan', async () => {
    const importStateMock = vi.fn();
    const fakePlan = { loans: [{ id: '1', name: 'Test' }] };

    vi.spyOn(planSharingUtils, 'parseShareUrlHash').mockResolvedValue(fakePlan);
    window.location.hash = '#plan=dummy-token';

    const { isPlanLoadedFromUrl, planLoadedMessage, checkAndLoadUrlPlan } = usePlanSharing({
      appType: 'debtonate',
      importState: importStateMock,
    });

    await checkAndLoadUrlPlan();

    expect(importStateMock).toHaveBeenCalledWith(fakePlan);
    expect(isPlanLoadedFromUrl.value).toBe(true);
    expect(planLoadedMessage.value).toBe('Shared plan loaded from link!');
  });

  it('does nothing when hash does not contain plan', async () => {
    const importStateMock = vi.fn();
    window.location.hash = '#other-section';

    const { isPlanLoadedFromUrl, checkAndLoadUrlPlan } = usePlanSharing({
      appType: 'debtonate',
      importState: importStateMock,
    });

    await checkAndLoadUrlPlan();

    expect(importStateMock).not.toHaveBeenCalled();
    expect(isPlanLoadedFromUrl.value).toBe(false);
  });

  it('allows manual dismissal of plan alert', async () => {
    const importStateMock = vi.fn();
    const fakePlan = { loans: [] };
    vi.spyOn(planSharingUtils, 'parseShareUrlHash').mockResolvedValue(fakePlan);
    window.location.hash = '#plan=token';

    const { isPlanLoadedFromUrl, dismissPlanAlert, checkAndLoadUrlPlan } = usePlanSharing({
      appType: 'debtonate',
      importState: importStateMock,
    });

    await checkAndLoadUrlPlan();
    expect(isPlanLoadedFromUrl.value).toBe(true);

    dismissPlanAlert();
    expect(isPlanLoadedFromUrl.value).toBe(false);
  });

  it('registers lifecycle listeners on mount, auto-dismisses after timeout, and cleans up on unmount', async () => {
    // Drain any pending JSDOM async hashchange tasks from earlier tests
    await new Promise((r) => setTimeout(r, 0));
    vi.useFakeTimers();
    const importStateMock = vi.fn();
    const parseSpy = vi.spyOn(planSharingUtils, 'parseShareUrlHash').mockResolvedValue({ loans: [{ id: 'a' }] });
    window.history.replaceState(null, '', '#plan=first');

    const Host = defineComponent({
      setup() {
        return usePlanSharing({
          appType: 'debtonate',
          importState: importStateMock,
        });
      },
      template: '<div>{{ isPlanLoadedFromUrl }}</div>',
    });

    const wrapper = mount(Host);
    await flushPromises();
    expect(importStateMock).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.isPlanLoadedFromUrl).toBe(true);
    importStateMock.mockClear();

    // Trigger hashchange to replace timer
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
    expect(importStateMock).toHaveBeenCalledTimes(1);

    // Auto-dismiss after 5000ms
    vi.advanceTimersByTime(5100);
    await flushPromises();
    expect(wrapper.vm.isPlanLoadedFromUrl).toBe(false);

    // Null plan guard
    importStateMock.mockClear();
    parseSpy.mockResolvedValueOnce(null);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
    expect(importStateMock).not.toHaveBeenCalled();

    // Trigger again so dismissTimer is active on unmount
    parseSpy.mockResolvedValueOnce({ loans: [{ id: 'b' }] });
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
    wrapper.unmount();

    vi.useRealTimers();
  });

  it('does not show loaded toast when importState throws on malformed plan', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const importStateMock = vi.fn(() => {
      throw new Error('corrupt payload');
    });
    vi.spyOn(planSharingUtils, 'parseShareUrlHash').mockResolvedValue({ bad: true });
    window.location.hash = '#plan=corrupt';

    const { isPlanLoadedFromUrl, checkAndLoadUrlPlan } = usePlanSharing({
      appType: 'debtonate',
      importState: importStateMock,
    });

    await checkAndLoadUrlPlan();

    expect(importStateMock).toHaveBeenCalledTimes(1);
    expect(isPlanLoadedFromUrl.value).toBe(false);
    errorSpy.mockRestore();
  });

  it('hydrates real Debtonate store with loans, budgets, and fallback keys from URL hash', async () => {
    setActivePinia(createPinia());
    const debtonateStore = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();

    const payload = {
      currency: 'EUR',
      language: 'de-DE',
      loans: [
        {
          id: 'loan-1',
          name: 'Euro Debt',
          principal: 35000,
          annualRate: 0.045,
          termInYears: 5,
          currentBalance: 35000,
        },
      ],
      budgets: [
        { id: 'b-1', relative: 100 },
        { id: 'b-2', relative: 400 },
      ],
    };

    const shareUrl = await planSharingUtils.buildShareUrl(payload, 'http://localhost:5173/');
    window.location.hash = new URL(shareUrl).hash;

    const { isPlanLoadedFromUrl, checkAndLoadUrlPlan } = usePlanSharing({
      appType: 'debtonate',
      importState: debtonateStore.importState,
    });

    await checkAndLoadUrlPlan();

    expect(isPlanLoadedFromUrl.value).toBe(true);
    expect(globalOptions.currency).toBe('EUR');
    expect(globalOptions.language).toBe('de-DE');
    expect(debtonateStore.loans).toHaveLength(1);
    expect(debtonateStore.loans[0].principal).toBe(35000);
    expect(debtonateStore.budgets).toHaveLength(2);
  });
});
