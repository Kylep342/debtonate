import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ShareExportModal from '@/apps/shared/components/ShareExportModal.vue';
import BaseButton from '@/apps/shared/components/ui/BaseButton.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import elementIds from '@/apps/shared/constants/elementIds';
import { useGlobalOptionsStore } from '@/apps/shared/stores/globalOptions';
import { useDebtonateCoreStore } from '@/apps/debtonate/stores/core';
import { parseShareUrlHash } from '@/apps/shared/functions/planSharing';
import * as exportUtils from '@/apps/shared/functions/export';

describe('ShareExportModal Component', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  const globalConfig = {
    components: {
      BaseButton,
      BaseCard,
      BaseModal,
    },
  };

  it('renders modal header and tabs with direct element IDs', () => {
    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    expect(wrapper.text()).toContain('Share & Export Plan');
    expect(wrapper.find(`#${elementIds.TAB_SHARE_LINK}`).exists()).toBe(true);
    expect(wrapper.find(`#${elementIds.TAB_BACKUP_RESTORE}`).exists()).toBe(true);
  });

  it('switches between tabs on click', async () => {
    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    const backupTab = wrapper.find(`#${elementIds.TAB_BACKUP_RESTORE}`);
    expect(backupTab.exists()).toBe(true);
    await backupTab.trigger('click');
    expect(wrapper.text()).toContain('Export Full Plan Backup');
    expect(wrapper.text()).toContain('Restore Plan from File');

    const shareTab = wrapper.find(`#${elementIds.TAB_SHARE_LINK}`);
    expect(shareTab.exists()).toBe(true);
    await shareTab.trigger('click');
    expect(wrapper.text()).toContain('Bookmarkable / Shareable URL');
  });

  it('copies share link to clipboard on button click', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    const mockClipboard = { writeText: writeTextSpy };
    Object.defineProperty(window.navigator, 'clipboard', {
      value: mockClipboard,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      writable: true,
      configurable: true,
    });

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    await vi.waitFor(() => {
      const input = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_SHARE_URL}`);
      expect(input.element.value).toContain('http');
    });

    const copyBtn = wrapper.find(`#${elementIds.BTN_COPY_SHARE_LINK}`);
    expect(copyBtn.exists()).toBe(true);

    await copyBtn.trigger('click');
    await flushPromises();
    expect(writeTextSpy).toHaveBeenCalled();
  });

  it('triggers plan backup JSON download from backup tab', async () => {
    const jsonSpy = vi.spyOn(exportUtils, 'exportToJson').mockImplementation(() => {});

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    await wrapper.find(`#${elementIds.TAB_BACKUP_RESTORE}`).trigger('click');

    const downloadPlanBtn = wrapper.find(`#${elementIds.BTN_DOWNLOAD_PLAN_JSON}`);
    expect(downloadPlanBtn.exists()).toBe(true);
    await downloadPlanBtn.trigger('click');
    expect(jsonSpy).toHaveBeenCalled();
  });

  it('closes modal when exit button is clicked', async () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.openShareExport();
    expect(globalOptions.isShareExportActive).toBe(true);

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    const exitBtn = wrapper.find(`#${elementIds.BTN_SHARE_EXPORT_CLOSE}`);
    expect(exitBtn.exists()).toBe(true);
    await exitBtn.trigger('click');
    expect(globalOptions.isShareExportActive).toBe(false);
  });

  it('closes modal when Done button is clicked', async () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.openShareExport();
    expect(globalOptions.isShareExportActive).toBe(true);

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    const doneBtn = wrapper.find(`#${elementIds.BTN_SHARE_EXPORT_DONE}`);
    expect(doneBtn.exists()).toBe(true);
    await doneBtn.trigger('click');
    expect(globalOptions.isShareExportActive).toBe(false);
  });

  it('renders correct plan stats for Debtonate and Appreciate', () => {
    const debtonateWrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });
    expect(debtonateWrapper.text()).toContain('Debts');
    expect(debtonateWrapper.text()).toContain('Total Debt');
    expect(debtonateWrapper.text()).toContain('Total Min Payment');

    const appreciateWrapper = mount(ShareExportModal, {
      props: { appType: 'appreciate' },
      global: globalConfig,
    });
    expect(appreciateWrapper.text()).toContain('Accounts');
    expect(appreciateWrapper.text()).toContain('Total Balance');
    expect(appreciateWrapper.text()).toContain('Total Monthly Limit');
  });

  it('restores valid JSON backup, reports parse errors, triggers hidden file input, and handles timers', async () => {
    vi.useFakeTimers();
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      writable: true,
      configurable: true,
    });

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    // Focus share URL input to trigger select()
    const shareInput = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_SHARE_URL}`);
    const selectSpy = vi.spyOn(shareInput.element, 'select');
    await shareInput.trigger('focus');
    expect(selectSpy).toHaveBeenCalled();

    // Copy twice to hit clearTimeout branch and expiry timeout
    const copyBtn = wrapper.find(`#${elementIds.BTN_COPY_SHARE_LINK}`);
    await copyBtn.trigger('click');
    await flushPromises();
    expect(copyBtn.text()).toContain('Copied!');
    await copyBtn.trigger('click');
    await flushPromises();
    vi.advanceTimersByTime(2600);
    await flushPromises();
    expect(copyBtn.text()).toContain('Copy Link');

    // Switch to backup tab
    await wrapper.find(`#${elementIds.TAB_BACKUP_RESTORE}`).trigger('click');
    const fileInput = wrapper.find<HTMLInputElement>('input[type="file"]');
    const clickSpy = vi.spyOn(fileInput.element, 'click');
    await wrapper.find(`#${elementIds.BTN_UPLOAD_PLAN_JSON}`).trigger('click');
    expect(clickSpy).toHaveBeenCalled();

    // Empty files guard
    Object.defineProperty(fileInput.element, 'files', {
      value: [],
      configurable: true,
    });
    await fileInput.trigger('change');

    // Mock FileReader for synchronous deterministic testing
    const readerState: { onload: ((e: any) => void) | null } = { onload: null };
    const readAsTextMock = vi.fn();
    vi.stubGlobal('FileReader', class {
      set onload(fn: any) {
        readerState.onload = fn;
      }
      readAsText(file: File) {
        readAsTextMock(file);
      }
    });

    // Valid JSON upload
    const validFile = new File([JSON.stringify({ budgets: [] })], 'backup.json', { type: 'application/json' });
    Object.defineProperty(fileInput.element, 'files', {
      value: [validFile],
      configurable: true,
    });
    await fileInput.trigger('change');
    expect(readAsTextMock).toHaveBeenCalledWith(validFile);
    readerState.onload?.({ target: { result: JSON.stringify({ budgets: [] }) } });
    await flushPromises();
    expect(wrapper.text()).toContain('Successfully restored backup.json!');

    vi.advanceTimersByTime(4100);
    await flushPromises();
    expect(wrapper.text()).not.toContain('Successfully restored backup.json!');

    // Invalid JSON upload
    const badFile = new File(['not-json'], 'broken.json', { type: 'application/json' });
    Object.defineProperty(fileInput.element, 'files', {
      value: [badFile],
      configurable: true,
    });
    await fileInput.trigger('change');
    readerState.onload?.({ target: { result: '{bad json' } });
    await flushPromises();
    expect(wrapper.text()).toContain('Failed to parse JSON file');

    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('regenerates share URL when store state mutates after initial mount and round-trips full plan', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    const mockClipboard = { writeText: writeTextSpy };
    Object.defineProperty(window.navigator, 'clipboard', {
      value: mockClipboard,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      writable: true,
      configurable: true,
    });

    const debtonateStore = useDebtonateCoreStore();
    const globalOptions = useGlobalOptionsStore();

    // Mount while store is completely empty (matching real DebtonateView mount order)
    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    await vi.waitFor(() => {
      const input = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_SHARE_URL}`);
      expect(input.element.value).toContain('#plan=');
    });
    const initialEmptyUrl = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_SHARE_URL}`).element.value;

    // Mutate store after mount: set EUR, add 1 loan (€35,000) and 2 budgets
    globalOptions.setCurrency('EUR');
    debtonateStore.createLoan(35000, 0.05, 5, 'Auto Loan', 35000, 0);
    debtonateStore.createBudget(200);
    debtonateStore.createBudget(500);
    globalOptions.openShareExport();

    await vi.waitFor(() => {
      const updatedUrl = wrapper.find<HTMLInputElement>(`#${elementIds.INPUT_SHARE_URL}`).element.value;
      expect(updatedUrl).not.toBe(initialEmptyUrl);
    });

    // Click Copy Link and verify the copied URL decodes to the live plan (not empty state)
    await wrapper.find(`#${elementIds.BTN_COPY_SHARE_LINK}`).trigger('click');
    await flushPromises();

    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    const copiedUrl = writeTextSpy.mock.calls[0][0] as string;
    const decoded = await parseShareUrlHash(new URL(copiedUrl).hash);
    expect(decoded).not.toBeNull();

    // Import into a brand-new Pinia store instance to verify full end-to-end hydration
    setActivePinia(createPinia());
    const freshGlobal = useGlobalOptionsStore();
    const freshDebtonate = useDebtonateCoreStore();
    freshDebtonate.importState(decoded!);

    expect(freshGlobal.currency).toBe('EUR');
    expect(freshDebtonate.loans).toHaveLength(1);
    expect(freshDebtonate.loans[0].principal).toBe(35000);
    expect(freshDebtonate.budgets).toHaveLength(2);
  });

  it('closes modal and invokes window.print when Print / Save as PDF is clicked', async () => {
    const globalOptions = useGlobalOptionsStore();
    globalOptions.openShareExport();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const wrapper = mount(ShareExportModal, {
      props: { appType: 'debtonate' },
      global: globalConfig,
    });

    const printBtn = wrapper.find(`#${elementIds.BTN_PRINT_REPORT}`);
    expect(printBtn.exists()).toBe(true);
    await printBtn.trigger('click');

    expect(globalOptions.isShareExportActive).toBe(false);
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });
});
