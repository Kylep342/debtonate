import { defineComponent } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { usePlanSharing } from '@/apps/shared/composables/usePlanSharing';
import * as planSharingUtils from '@/apps/shared/functions/planSharing';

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
});
