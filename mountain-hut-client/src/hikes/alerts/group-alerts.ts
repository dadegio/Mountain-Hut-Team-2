import type { OverdueHikeAlert, OverdueNotification } from "../types/overdue.ts";

// Hours past the expected return for each alert: 1 -> 2 hours ... 5 -> 6 hours
export const hoursLate = (sequenceNumber: number) => sequenceNumber + 1;

/**
 * One entry per hike, so that a hiker who is 4 hours late gives one pop-up and
 * not three. Hikes with the latest alert first.
 */
export function groupByHike(notifications: OverdueNotification[]): OverdueHikeAlert[] {
  const byHike = new Map<number, OverdueHikeAlert>();
  for (const notification of notifications) {
    const group = byHike.get(notification.hikeId);
    if (!group) {
      byHike.set(notification.hikeId, { hikeId: notification.hikeId, latest: notification, ids: [notification.id] });
      continue;
    }
    group.ids.push(notification.id);
    if (notification.sequenceNumber > group.latest.sequenceNumber) group.latest = notification;
  }
  return [...byHike.values()].sort((a, b) => b.latest.createdAt.localeCompare(a.latest.createdAt));
}
