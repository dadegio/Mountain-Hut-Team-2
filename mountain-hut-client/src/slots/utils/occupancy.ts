import type { TimeSlot } from "../types/slot.ts";

export interface SlotOccupancy {
  booked: number;
  total: number;
}

// Booked and total seats of one slot (story MH-12): sums over the slot's tables.
// A table never counts more booked seats than it has. A slot without tables
// has 0 seats, and a missing `booked` (e.g. a just created slot) counts as 0.
export function slotOccupancy(slot: TimeSlot): SlotOccupancy {
  return slot.tables.reduce(
    (sum, table) => ({
      booked: sum.booked + Math.min(table.booked ?? 0, table.seats),
      total: sum.total + table.seats,
    }),
    { booked: 0, total: 0 },
  );
}
