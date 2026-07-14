import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Order } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';
import { AiRecommendationComponent } from './ai-recommendation.component';

describe('AiRecommendationComponent', () => {
  let fixture: ComponentFixture<AiRecommendationComponent>;
  const store = jasmine.createSpyObj<OrderStore>('OrderStore', ['requestRecommendation', 'cancelRecommendation']);
  const order: Order = {
    id: '2001', customer: 'Test Customer', channel: 'Online', status: 'Received', priority: 'normal',
    createdAt: new Date(), promisedMinutes: 20, items: [], total: 0, version: 1,
    ai: { status: 'streaming', content: 'Partial recommendation', attempts: 1 },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiRecommendationComponent],
      providers: [{ provide: OrderStore, useValue: store }],
    }).compileComponents();
    fixture = TestBed.createComponent(AiRecommendationComponent);
    fixture.componentRef.setInput('order', order);
    fixture.detectChanges();
  });

  it('renders streaming content and delegates cancellation', () => {
    const buttons = fixture.nativeElement.querySelectorAll('button');
    expect(fixture.nativeElement.textContent).toContain('Partial recommendation');
    buttons[1].click();
    expect(store.cancelRecommendation).toHaveBeenCalledWith('2001');
  });
});
