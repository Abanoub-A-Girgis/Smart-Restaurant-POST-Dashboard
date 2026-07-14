import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCTS } from '../../../core/mock-data';
import { Order } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';
import { ToastService } from '../../../core/toast.service';
import { OrderDraftStore } from '../order-draft.store';
import { NewOrderDialogComponent } from './new-order-dialog.component';

describe('NewOrderDialogComponent', () => {
  let fixture: ComponentFixture<NewOrderDialogComponent>;
  let draft: OrderDraftStore;
  const orders = jasmine.createSpyObj<OrderStore>('OrderStore', ['createOrder', 'selectOrder']);
  const toasts = jasmine.createSpyObj<ToastService>('ToastService', ['show']);
  const created: Order = {
    id: 'M1', customer: 'Nadia', channel: 'Online', status: 'Received', priority: 'normal',
    createdAt: new Date(), promisedMinutes: 25, items: [], total: 12, version: 1,
    ai: { status: 'idle', content: '', attempts: 0 },
  };

  beforeEach(async () => {
    orders.createOrder.calls.reset(); orders.selectOrder.calls.reset(); toasts.show.calls.reset();
    orders.createOrder.and.returnValue(created);
    await TestBed.configureTestingModule({
      imports: [NewOrderDialogComponent],
      providers: [{ provide: OrderStore, useValue: orders }, { provide: ToastService, useValue: toasts }],
    }).compileComponents();
    draft = TestBed.inject(OrderDraftStore); draft.reset(); draft.open.set(true);
    fixture = TestBed.createComponent(NewOrderDialogComponent); fixture.detectChanges();
  });

  it('blocks submission until required order data exists', () => {
    fixture.componentInstance.placeOrder();
    expect(orders.createOrder).not.toHaveBeenCalled();
    expect(toasts.show).toHaveBeenCalledWith(jasmine.stringContaining('customer name'), 'error');
  });

  it('submits the cart, closes it, and selects the created order', () => {
    draft.customer.set('Nadia'); draft.channel.set('Online'); draft.add(PRODUCTS.find(product => product.available)!);
    fixture.componentInstance.placeOrder();
    expect(orders.createOrder).toHaveBeenCalled();
    expect(orders.selectOrder).toHaveBeenCalledWith('M1');
    expect(draft.open()).toBeFalse();
    expect(draft.lines()).toEqual([]);
    expect(toasts.show).toHaveBeenCalledWith('Order #M1 was created.', 'success');
  });
});
