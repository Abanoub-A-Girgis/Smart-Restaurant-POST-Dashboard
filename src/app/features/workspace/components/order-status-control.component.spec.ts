import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Order } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';
import { OrderStatusControlComponent } from './order-status-control.component';

describe('OrderStatusControlComponent', () => {
  let fixture: ComponentFixture<OrderStatusControlComponent>;
  const store = jasmine.createSpyObj<OrderStore>('OrderStore', ['mutationFor', 'advanceStatus', 'retryStatusUpdate']);
  const order: Order = {
    id: '2002', customer: 'Test Customer', channel: 'Walk-in', status: 'Received', priority: 'normal',
    createdAt: new Date(), promisedMinutes: 20, items: [], total: 0, version: 1,
    ai: { status: 'idle', content: '', attempts: 0 },
  };

  beforeEach(async () => {
    store.mutationFor.and.returnValue(null);
    await TestBed.configureTestingModule({
      imports: [OrderStatusControlComponent],
      providers: [{ provide: OrderStore, useValue: store }],
    }).compileComponents();
    fixture = TestBed.createComponent(OrderStatusControlComponent);
    fixture.componentRef.setInput('order', order);
    fixture.detectChanges();
  });

  it('derives the next status and delegates the command', () => {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.textContent).toContain('Preparing');
    button.click();
    expect(store.advanceStatus).toHaveBeenCalledWith('2002');
  });
});
