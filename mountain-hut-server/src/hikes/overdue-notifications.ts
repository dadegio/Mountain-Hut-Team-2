export const OVERDUE_NOTIFICATION_THRESHOLDS_HOURS = [
  2,
  3,
  4,
  5,
  6,
] as const;
export type OverdueNotificationThresholdHours =
  (typeof OVERDUE_NOTIFICATION_THRESHOLDS_HOURS)[number];

export function buildOverdueNotificationJobs(
  hikeId: number,
  expectedReturnAt: string,
) {
  const expectedReturnTimestamp = Date.parse(expectedReturnAt);
  if (!Number.isFinite(expectedReturnTimestamp)) {
    throw new RangeError("Expected return time must be a valid date");
  }

  return OVERDUE_NOTIFICATION_THRESHOLDS_HOURS.map((hours, index) => ({
    hikeId,
    fireAt: new Date(
      expectedReturnTimestamp + hours * 60 * 60 * 1000,
    ).toISOString(),
    sequenceNumber: index + 1,
    status: "PENDING" as const,
  }));
}
