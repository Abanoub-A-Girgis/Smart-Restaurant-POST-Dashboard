import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OrderStore } from '../../../core/order.store';
import { OrderSearchComponent } from './order-search.component';

describe('OrderSearchComponent', () => {
  let fixture: ComponentFixture<OrderSearchComponent>;
  const store = {
    orderQuery: signal(''),
    selectedChannel: signal<'All'>('All'),
    selectedPriority: signal<'All'>('All'),
    clearAdvancedFilters: jasmine.createSpy('clearAdvancedFilters'),
  };

  beforeEach(async () => {
    store.orderQuery.set('');
    await TestBed.configureTestingModule({
      imports: [OrderSearchComponent],
      providers: [{ provide: OrderStore, useValue: store }],
    }).compileComponents();
    fixture = TestBed.createComponent(OrderSearchComponent);
    fixture.detectChanges();
  });

  it('writes the entered order ID to the store', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = '#1049';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(store.orderQuery()).toBe('#1049');
    expect(fixture.nativeElement.querySelector('.search-clear')).not.toBeNull();
  });

  it('focuses the order search with Ctrl+K', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    expect(document.activeElement).toBe(input);
  });
});
