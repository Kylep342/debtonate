import { mount } from '@vue/test-utils';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import BaseModal from '@/apps/shared/components/ui/BaseModal.vue';
import BaseCard from '@/apps/shared/components/ui/BaseCard.vue';

describe('BaseModal Component', () => {
  beforeEach(() => {
    // We need to patch the global HTMLDialogElement prototype because JSDOM doesn't support it
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = vi.fn();
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = vi.fn();
    }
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
});
