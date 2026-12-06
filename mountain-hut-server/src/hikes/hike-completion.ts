import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "#src/db/database";
import { hikesTable, scheduledNotificationsTable } from "#src/db/schema";

/**
 * MH-22: a hiker marks their hike as completed.
 * Completing it before the planned departure means the hike was cancelled
 * (course clarification of 25 Nov 2026), so no extra column is needed.
 */
export type HikeOutcome = "COMPLETED" | "CANCELLED";

type HikeRow = typeof hikesTable.$inferSelect;

export function hikeOutcome(
  hike: Pick<HikeRow, "departureAt" | "completedAt">,
): HikeOutcome | null {
  if (hike.completedAt === null) return null;
  // Both are UTC ISO 8601 instants, so comparing the strings compares the times
  return hike.completedAt < hike.departureAt ? "CANCELLED" : "COMPLETED";
}

export function withOutcome<
  T extends Pick<HikeRow, "departureAt" | "completedAt">,
>(hike: T) {
  return { ...hike, outcome: hikeOutcome(hike) };
}

export type CompleteHikeResult =
  | { status: "completed"; hike: HikeRow & { outcome: HikeOutcome | null } }
  // Missing, or owned by another hiker: the route answers 404 in both cases
  | { status: "not-found" }
  | { status: "already-completed" };

/** Only the authenticated user's id may be used; never trust a client userId. */
export async function completeHike(
  hikeId: number,
  userId: number,
  now: Date = new Date(),
): Promise<CompleteHikeResult> {
  // Together, so that a completed hike never keeps alerts to send
  const [[updated]] = await db.batch([
    db
      .update(hikesTable)
      .set({ completedAt: now.toISOString() })
      .where(and(
        eq(hikesTable.id, hikeId),
        eq(hikesTable.userId, userId),
        isNull(hikesTable.completedAt),
      ))
      .returning(),
    // MH-202: no more overdue alerts, only for the owner of the hike
    db
      .update(scheduledNotificationsTable)
      .set({ status: "CANCELLED" })
      .where(and(
        eq(scheduledNotificationsTable.status, "PENDING"),
        inArray(
          scheduledNotificationsTable.hikeId,
          db
            .select({ id: hikesTable.id })
            .from(hikesTable)
            .where(and(
              eq(hikesTable.id, hikeId),
              eq(hikesTable.userId, userId),
            )),
        ),
      )),
  ]);
  if (updated) return { status: "completed", hike: withOutcome(updated) };

  const [hike] = await db
    .select({ userId: hikesTable.userId })
    .from(hikesTable)
    .where(eq(hikesTable.id, hikeId))
    .limit(1);
  if (!hike || hike.userId !== userId) return { status: "not-found" };
  return { status: "already-completed" };
}
