import { Injectable } from '@angular/core';
import { concat, defer, Observable, of, throwError, timer } from 'rxjs';
import { delay, mergeMap } from 'rxjs/operators';
import { AiRecommendation, OrderStatus, PendingOperation } from './models';

@Injectable({ providedIn: 'root' })
export class MockBackendService {
  private readonly processedOperations = new Map<string, PendingOperation>();

  updateStatus(orderId: string, status: OrderStatus, operationId: string): Observable<{ orderId: string; status: OrderStatus; operationId: string }> {
    return timer(350 + Math.random() * 450).pipe(mergeMap(() => Math.random() < .18
      ? throwError(() => new Error('Status update could not be confirmed'))
      : of({ orderId, status, operationId })));
  }

  syncOperation(operation: PendingOperation): Observable<PendingOperation> {
    return defer(() => {
      const existing = this.processedOperations.get(operation.operationId);
      if (existing) return of(existing).pipe(delay(40));
      if (Math.random() < .22) return throwError(() => new Error('Temporary sync failure'));
      this.processedOperations.set(operation.operationId, operation);
      return of(operation).pipe(delay(180));
    });
  }

  processedOperationCount(): number { return this.processedOperations.size; }

  streamRecommendation(orderId: string, attempt: number): Observable<Partial<AiRecommendation>> {
    const content = Number(orderId) % 2
      ? 'Add a cold drink to improve basket value. The meal currently has no beverage.'
      : 'Delivery traffic is elevated. Confirm the courier handoff within eight minutes.';
    const words = content.split(' ');
    if (attempt === 1 && Number(orderId) % 5 === 3) {
      return timer(650).pipe(mergeMap(() => throwError(() => new Error('Assistant timed out'))));
    }
    return concat(
      of({ status: 'loading' as const, content: '' }),
      ...words.map((_, index) => of({
        status: index === words.length - 1 ? 'success' as const : 'streaming' as const,
        content: words.slice(0, index + 1).join(' '),
        kind: Number(orderId) % 2 ? 'upsell' as const : 'risk' as const,
      }).pipe(delay(index === 0 ? 500 : 60))),
    );
  }
}
