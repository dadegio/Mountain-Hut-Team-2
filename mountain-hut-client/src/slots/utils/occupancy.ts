import type { SlotTable, TimeSlot } from "../types/slot.ts";

export interface SlotOccupancy {
  booked: number;
  total: number;
}

// Booked seats of one table, never more than it has. A missing `booked`
// (e.g. a just created slot) counts as 0.
export function tableBooked(table: SlotTable): number {
  return Math.min(table.booked ?? 0, table.seats);
}

// Booked and total seats of one slot (story MH-12): sums over the slot's tables.
// A slot without tables has 0 seats.
export function slotOccupancy(slot: TimeSlot): SlotOccupancy {
  return slot.tables.reduce(
    (sum, table) => ({
      booked: sum.booked + tableBooked(table),
      total: sum.total + table.seats,
    }),
    { booked: 0, total: 0 },
  );
}
