import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ConnectivityService } from './connectivity.service';
import { MockBackendService } from './mock-backend.service';
import { OrderStore } from './order.store';

describe('OrderStore', () => {
  const backend = jasmine.createSpyObj<MockBackendService>('MockBackendService', ['updateStatus', 'syncOperation', 'streamRecommendation']);
  let store: OrderStore;

  beforeEach(() => {
    localStorage.clear();
    backend.updateStatus.calls.reset();
    backend.syncOperation.calls.reset();
    backend.streamRecommendation.calls.reset();
    backend.updateStatus.and.returnValue(of({ orderId: '1049', status: 'Preparing', operationId: 'test' }));
    backend.syncOperation.and.callFake(operation => of(operation));
    TestBed.configureTestingModule({ providers: [{ provide: MockBackendService, useValue: backend }] });
    store = TestBed.inject(OrderStore);
  });

  it('optimistically advances status and sends a deduplicated command', () => {
    const order = store.orders().find(item => item.id === '1049')!;
    expect(order.status).toBe('Received');
    store.advanceStatus(order.id);
    expect(store.orders().find(item => item.id === order.id)!.status).toBe('Preparing');
    expect(backend.updateStatus).toHaveBeenCalledTimes(1);
  });

  it('queues offline actions and synchronizes on reconnect', fakeAsync(() => {
    store.connectivity.simulate(false);
    store.advanceStatus('1049');
    expect(store.pendingCount()).toBe(1);
    store.connectivity.simulate(true);
    TestBed.flushEffects();
    tick();
    expect(backend.syncOperation).toHaveBeenCalled();
    expect(store.pendingCount()).toBe(0);
  }));

  it('moves AI through streaming success and exposes errors for retry', () => {
    backend.streamRecommendation.and.returnValue(of(
      { status: 'streaming' as const, content: 'Add a drink' },
      { status: 'success' as const, content: 'Add a drink to this meal', kind: 'upsell' as const },
    ));
    store.requestRecommendation('1050');
    expect(store.orders().find(order => order.id === '1050')!.ai.status).toBe('success');

    backend.streamRecommendation.and.returnValue(throwError(() => new Error('timeout')));
    store.requestRecommendation('1052');
    expect(store.orders().find(order => order.id === '1052')!.ai).toEqual(jasmine.objectContaining({ status: 'error', content: 'timeout' }));
  });

});
