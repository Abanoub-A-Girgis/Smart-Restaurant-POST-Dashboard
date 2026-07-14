import { signal } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { PRODUCTS } from '../../../core/mock-data';
import { OrderStore } from '../../../core/order.store';
import { ToastService } from '../../../core/toast.service';
import { OrderDraftStore } from '../order-draft.store';
import { ProductSearchComponent } from './product-search.component';

describe('ProductSearchComponent', () => {
  const toasts = jasmine.createSpyObj<ToastService>('ToastService', ['show']);
  const orders = { selectedChannel: signal<'All'>('All'), selectedPriority: signal<'All'>('All'), clearAdvancedFilters: jasmine.createSpy('clearAdvancedFilters') };

  beforeEach(async () => {
    toasts.show.calls.reset(); localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ProductSearchComponent], providers: [{ provide: ToastService, useValue: toasts }, { provide: OrderStore, useValue: orders }],
    }).compileComponents();
    TestBed.inject(OrderDraftStore).reset();
  });

  it('adds an available result to the active order draft', () => {
    const fixture = TestBed.createComponent(ProductSearchComponent);
    const product = PRODUCTS.find(item => item.available)!;
    fixture.componentInstance.choose(product);
    const draft = TestBed.inject(OrderDraftStore);
    expect(draft.lines()[0].product).toBe(product);
    expect(draft.open()).toBeTrue();
    expect(toasts.show).toHaveBeenCalledWith(jasmine.stringContaining('added'), 'success');
  });

  it('implements the advertised Ctrl+K keyboard shortcut', fakeAsync(() => {
    const fixture = TestBed.createComponent(ProductSearchComponent); fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })); tick(); fixture.detectChanges();
    expect(fixture.componentInstance.searchOpen).toBeTrue();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('input'));
  }));
});
