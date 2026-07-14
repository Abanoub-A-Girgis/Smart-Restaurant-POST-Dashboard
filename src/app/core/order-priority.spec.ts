import { HIGH_PRIORITY_AFTER_MINUTES, priorityFromCreatedAt, URGENT_PRIORITY_AFTER_MINUTES } from './order-priority';

describe('time-based order priority', () => {
  const now = new Date('2026-07-14T12:00:00Z').getTime();
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60000);

  it('keeps orders normal before ten minutes', () => {
    expect(priorityFromCreatedAt(minutesAgo(HIGH_PRIORITY_AFTER_MINUTES - 1), now)).toBe('normal');
  });

  it('promotes orders to high at ten minutes', () => {
    expect(priorityFromCreatedAt(minutesAgo(HIGH_PRIORITY_AFTER_MINUTES), now)).toBe('high');
  });

  it('promotes orders to urgent at twenty minutes', () => {
    expect(priorityFromCreatedAt(minutesAgo(URGENT_PRIORITY_AFTER_MINUTES), now)).toBe('urgent');
  });
});
