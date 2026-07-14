import { discardPeriodicTasks, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { LiveOrderEventsService } from '../../core/live-order-events.service';
import { MockBackendService } from '../../core/mock-backend.service';
import { WorkspaceComponent } from './workspace.component';

describe('WorkspaceComponent integration', () => {
  const backend = jasmine.createSpyObj<MockBackendService>('MockBackendService', ['updateStatus', 'syncOperation', 'streamRecommendation']);
  const liveEvents = jasmine.createSpyObj<LiveOrderEventsService>('LiveOrderEventsService', ['stream']);

  beforeEach(async () => {
    localStorage.clear();
    backend.updateStatus.and.callFake((orderId, status, operationId) => of({ orderId, status, operationId }));
    backend.syncOperation.and.callFake(operation => of(operation));
    backend.streamRecommendation.and.returnValue(of({ status: 'success' as const, content: 'Test insight' }));
    liveEvents.stream.and.returnValue(NEVER);
    await TestBed.configureTestingModule({
      imports: [WorkspaceComponent],
      providers: [{ provide: MockBackendService, useValue: backend }, { provide: LiveOrderEventsService, useValue: liveEvents }],
    }).compileComponents();
  });

  it('moves from skeletons to accessible order cards and opens the new-order dialog', fakeAsync(() => {
    const fixture = TestBed.createComponent(WorkspaceComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.order-skeleton').length).toBe(3);

    tick(650); fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.order-card');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0].getAttribute('tabindex')).toBe('0');
    expect(fixture.nativeElement.querySelector('aside[aria-label="Primary navigation"]')).toBeTruthy();

    fixture.nativeElement.querySelector('.new-order').click(); fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.order-dialog[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    fixture.destroy(); discardPeriodicTasks();
  }));
});
