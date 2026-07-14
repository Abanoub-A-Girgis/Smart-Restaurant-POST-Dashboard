import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { INITIAL_ORDERS } from '../../../core/mock-data';
import { OrderStore } from '../../../core/order.store';
import { OrderDetailsDrawerComponent } from './order-details-drawer.component';

describe('OrderDetailsDrawerComponent', () => {
  let fixture: ComponentFixture<OrderDetailsDrawerComponent>;
  const selectedOrder = signal(INITIAL_ORDERS[0]);
  const store = {
    selectedOrder,
    selectOrder: jasmine.createSpy('selectOrder'),
    requestRecommendation: jasmine.createSpy('requestRecommendation'),
  };

  beforeEach(async () => {
    store.selectOrder.calls.reset(); selectedOrder.set(INITIAL_ORDERS[0]);
    await TestBed.configureTestingModule({
      imports: [OrderDetailsDrawerComponent], providers: [{ provide: OrderStore, useValue: store }],
    }).compileComponents();
    fixture = TestBed.createComponent(OrderDetailsDrawerComponent); fixture.detectChanges();
  });

  it('renders accessible order details and the complete status timeline', () => {
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain(`Order #${INITIAL_ORDERS[0].id}`);
    expect(fixture.nativeElement.querySelectorAll('.status-timeline li').length).toBe(5);
  });

  it('closes from the Escape key', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(store.selectOrder).toHaveBeenCalledWith(null);
  });
});
