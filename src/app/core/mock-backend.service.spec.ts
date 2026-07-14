import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { MockBackendService } from './mock-backend.service';
import { PendingOperation } from './models';

describe('MockBackendService offline idempotency', () => {
  it('processes an operation ID only once when it is delivered repeatedly', fakeAsync(() => {
    const service = TestBed.inject(MockBackendService);
    const operation: PendingOperation = {
      operationId: 'idempotent-1', orderId: '1049', targetStatus: 'Preparing',
      previousStatus: 'Received', baseVersion: 1, createdAt: Date.now(), attempts: 0,
    };
    spyOn(Math, 'random').and.returnValue(.5);
    const acknowledgements: PendingOperation[] = [];

    service.syncOperation(operation).subscribe(value => acknowledgements.push(value));
    service.syncOperation(operation).subscribe(value => acknowledgements.push(value));
    tick(180);

    expect(acknowledgements.length).toBe(2);
    expect(service.processedOperationCount()).toBe(1);
  }));
});
