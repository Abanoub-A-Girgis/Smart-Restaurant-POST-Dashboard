import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  it('announces and automatically removes transient feedback', fakeAsync(() => {
    const service = TestBed.inject(ToastService);
    service.show('Order created', 'success');
    expect(service.messages()).toEqual([jasmine.objectContaining({ text: 'Order created', tone: 'success' })]);
    tick(3500);
    expect(service.messages()).toEqual([]);
  }));
});
