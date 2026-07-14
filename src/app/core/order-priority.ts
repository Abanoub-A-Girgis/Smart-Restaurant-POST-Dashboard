import { Priority } from './models';

export const HIGH_PRIORITY_AFTER_MINUTES = 10;
export const URGENT_PRIORITY_AFTER_MINUTES = 20;

export function priorityFromCreatedAt(createdAt: Date, now = Date.now()): Priority {
  const ageMinutes = Math.max(0, (now - createdAt.getTime()) / 60000);
  if (ageMinutes >= URGENT_PRIORITY_AFTER_MINUTES) return 'urgent';
  if (ageMinutes >= HIGH_PRIORITY_AFTER_MINUTES) return 'high';
  return 'normal';
}
