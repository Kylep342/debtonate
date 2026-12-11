import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { nextTick } from 'vue';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';

describe('BaseModal Component', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
    // We need to patch the global HTMLDialogElement prototype because JSDOM doesn't support it
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = vi.fn();
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = vi.fn();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders correctly with slots', () => {
    const wrapper = mount(BaseModal, {
      props: {
        id: 'test-modal',
        bodyClasses: ['custom-modal-body']
      },
      slots: {
        header: '<h2>Modal Header</h2>',
        body: '<p>Modal Body Content</p>',
        actions: '<button>Submit</button>'
      },
      global: {
        components: {
          BaseCard
        }
      }
    });

    expect(wrapper.find('dialog').attributes('id')).toBe('test-modal');
    expect(wrapper.find('header').text()).toBe('Modal Header');
    expect(wrapper.find('.custom-modal-body').exists()).toBe(true);
    expect(wrapper.find('p').text()).toBe('Modal Body Content');
    expect(wrapper.find('button').text()).toBe('Submit');
  });

  it('applies custom boxClasses to modal-box', () => {
    const wrapper = mount(BaseModal, {
      props: {
        id: 'test-modal',
        boxClasses: ['modal-details-box', 'custom-box-class'],
      },
      global: {
        components: {
          BaseCard,
        },
      },
    });

    const modalBox = wrapper.find('.modal-box');
    expect(modalBox.exists()).toBe(true);
    expect(modalBox.classes()).toContain('modal-details-box');
    expect(modalBox.classes()).toContain('custom-box-class');
  });

  it('resizes individually by default (compositeSize="auto") and applies composite classes when specified', () => {
    const defaultWrapper = mount(BaseModal, {
      props: { id: 'auto-modal' },
      global: { components: { BaseCard } },
    });
    const defaultBox = defaultWrapper.find('.modal-box');
    expect(defaultBox.classes()).not.toContain('modal-composite-details');
    expect(defaultBox.classes()).not.toContain('modal-composite-share');

    const detailsWrapper = mount(BaseModal, {
      props: { id: 'details-modal', compositeSize: 'details' },
      global: { components: { BaseCard } },
    });
    expect(detailsWrapper.find('.modal-box').classes()).toContain('modal-composite-details');

    const shareWrapper = mount(BaseModal, {
      props: { id: 'share-modal', compositeSize: 'share' },
      global: { components: { BaseCard } },
    });
    expect(shareWrapper.find('.modal-box').classes()).toContain('modal-composite-share');
  });

  it('supports expanded maxWidth variants (5xl, 6xl) and renders subHeader slot outside card-body', () => {
    const wrapper = mount(BaseModal, {
      props: {
        id: 'wide-modal',
        maxWidth: '6xl',
      },
      slots: {
        header: '<h2>Header</h2>',
        subHeader: '<div class="pinned-toolbar">Toolbar</div>',
        body: '<div class="meat-content">Meat</div>',
      },
      global: { components: { BaseCard } },
    });

    const modalBox = wrapper.find('.modal-box');
    expect(modalBox.classes()).toContain('max-w-6xl');
    expect(modalBox.classes()).toContain('max-h-[94vh]');
    expect(wrapper.find('.pinned-toolbar').exists()).toBe(true);
    expect(wrapper.find('.card-body .pinned-toolbar').exists()).toBe(false);
    expect(wrapper.find('.card-body .meat-content').exists()).toBe(true);
  });

  it('emits exit when the dialog is closed', async () => {
    const wrapper = mount(BaseModal, {
      props: {
        id: 'test-modal'
      },
      global: {
        components: {
          BaseCard
        }
      }
    });

    // Simulate closing the dialog
    await wrapper.find('dialog').trigger('close');

    expect(wrapper.emitted('exit')).toBeTruthy();
    expect(wrapper.emitted('exit')?.length).toBe(1);
  });

  it('maps every maxWidth prop value to its Tailwind class', () => {
    const cases: Array<[any, string]> = [
      ['sm', 'max-w-sm'],
      ['md', 'max-w-md'],
      ['lg', 'max-w-lg'],
      ['xl', 'max-w-xl'],
      ['2xl', 'max-w-2xl'],
      ['3xl', 'max-w-3xl'],
      ['4xl', 'max-w-4xl'],
      ['5xl', 'max-w-5xl'],
      ['6xl', 'max-w-6xl'],
      ['fit', 'max-w-fit'],
      ['unknown', 'max-w-xl'],
    ];

    cases.forEach(([maxWidth, expectedClass]) => {
      const wrapper = mount(BaseModal, {
        props: { id: `modal-${maxWidth}`, maxWidth },
        global: { components: { BaseCard } },
      });
      expect(wrapper.find('.modal-box').classes()).toContain(expectedClass);
    });
  });

  it('separates scroll container from padded body content so bottom padding is preserved on scroll', () => {
    const scrollingWrapper = mount(BaseModal, {
      props: {
        id: 'options-modal',
        bodyClasses: ['p-3', 'sm:p-4'],
      },
      slots: {
        body: '<div class="options-content">Options</div>',
        actions: '<button>Done</button>',
      },
      global: { components: { BaseCard } },
    });

    const scrollContainer = scrollingWrapper.find('.card-body');
    expect(scrollContainer.classes()).toContain('p-0');
    expect(scrollContainer.classes()).toContain('overflow-y-auto');

    const innerContent = scrollingWrapper.find('.modal-body-content');
    expect(innerContent.exists()).toBe(true);
    expect(innerContent.classes()).toContain('shrink-0');
    expect(innerContent.classes()).toContain('p-3');
    expect(innerContent.classes()).toContain('sm:p-4');
    expect(innerContent.classes()).not.toContain('p-4');

    // Details flex-fill modals use flex-1 min-h-0 on the padded inner container
    const detailsWrapper = mount(BaseModal, {
      props: {
        id: 'details-flex-modal',
        compositeSize: 'details',
        bodyClasses: ['p-2.5', 'sm:p-4', 'flex', 'flex-col'],
      },
      slots: {
        body: '<div class="table-wrap">Table</div>',
      },
      global: { components: { BaseCard } },
    });

    const detailsInner = detailsWrapper.find('.modal-body-content');
    expect(detailsInner.classes()).toContain('flex-1');
    expect(detailsInner.classes()).toContain('min-h-0');
    expect(detailsInner.classes()).not.toContain('shrink-0');
  });

  it('switches flex-fill details modals into compact unified-scroll layout on short or mobile viewports', async () => {
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);

    const wrapper = mount(BaseModal, {
      props: {
        id: 'responsive-details-modal',
        compositeSize: 'details',
        bodyClasses: ['p-2.5', 'sm:p-4', 'flex', 'flex-col'],
      },
      slots: {
        header: '<h2>Budget Details</h2>',
        subHeader: '<div class="details-ribbon">Stats & Tabs</div>',
        body: '<div class="details-table-host">Table</div>',
        actions: '<button>Done</button>',
      },
      global: { components: { BaseCard } },
    });

    // Normal desktop viewport: pinned subHeader outside card-body, flex-fill body with single scroll container
    expect(wrapper.find('.modal-box').classes()).toContain('modal-details-flex');
    expect(wrapper.find('.modal-box').classes()).not.toContain('modal-details-compact');
    expect(wrapper.find('.card-body').classes()).toContain('overflow-y-hidden');
    expect(wrapper.find('.card-body .details-ribbon').exists()).toBe(false);
    expect(wrapper.find('.details-ribbon').exists()).toBe(true);
    expect(wrapper.find('.modal-body-content').classes()).toContain('flex-1');
    expect(wrapper.find('.modal-body-content').classes()).not.toContain('shrink-0');

    // Opening browser console reduces viewport height (e.g. 1440x450)
    vi.stubGlobal('innerHeight', 450);
    window.dispatchEvent(new Event('resize'));
    await nextTick();

    expect(wrapper.find('.modal-box').classes()).toContain('modal-details-compact');
    expect(wrapper.find('.card-body').classes()).toContain('overflow-y-auto');
    expect(wrapper.find('.card-body').classes()).toContain('overscroll-y-contain');
    expect(wrapper.find('.card-body .modal-scrollable-subheader .details-ribbon').exists()).toBe(true);
    expect(wrapper.find('.modal-body-content').classes()).toContain('shrink-0');
    expect(wrapper.find('.modal-body-content').classes()).not.toContain('flex-1');
    expect(wrapper.find('header').classes()).toContain('py-1.5');
    expect(wrapper.find('.card-actions').classes()).toContain('py-1.5');

    // Narrow mobile portrait viewport (e.g. 390x844) also uses compact unified-scroll layout
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal('innerHeight', 844);
    window.dispatchEvent(new Event('resize'));
    await nextTick();

    expect(wrapper.find('.modal-box').classes()).toContain('modal-details-compact');
    expect(wrapper.find('.card-body').classes()).toContain('overflow-y-auto');
    expect(wrapper.find('.card-body .modal-scrollable-subheader .details-ribbon').exists()).toBe(true);
    expect(wrapper.find('header').classes()).toContain('py-2.5');

    // Restoring full desktop viewport returns to pinned subHeader split layout
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
    window.dispatchEvent(new Event('resize'));
    await nextTick();

    expect(wrapper.find('.modal-box').classes()).not.toContain('modal-details-compact');
    expect(wrapper.find('.card-body').classes()).toContain('overflow-y-hidden');
    expect(wrapper.find('.card-body .details-ribbon').exists()).toBe(false);
    expect(wrapper.find('.modal-body-content').classes()).toContain('flex-1');
  });

  it('keeps subHeader pinned for non-flex scrolling details modals (e.g. Glossary) even on short viewports', async () => {
    vi.stubGlobal('innerWidth', 1280);
    vi.stubGlobal('innerHeight', 420);

    const wrapper = mount(BaseModal, {
      props: {
        id: 'glossary-modal',
        compositeSize: 'details',
        bodyClasses: ['p-3', 'sm:p-4'],
      },
      slots: {
        header: '<h3>Glossary</h3>',
        subHeader: '<input class="glossary-search" />',
        body: '<div class="glossary-list">Entries</div>',
      },
      global: { components: { BaseCard } },
    });

    await nextTick();

    expect(wrapper.find('.modal-box').classes()).not.toContain('modal-details-compact');
    expect(wrapper.find('.card-body .glossary-search').exists()).toBe(false);
    expect(wrapper.find('.glossary-search').exists()).toBe(true);
  });
});
