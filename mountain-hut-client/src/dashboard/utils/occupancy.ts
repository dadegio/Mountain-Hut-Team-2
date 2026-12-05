import { formatDay } from "../../shared/utils/date.ts";
import type { DataState, Occupancy, OccupancySlot, OccupancyStatus } from "../types/occupancy.ts";

// Booked seats of a slot, never more than its seats
function bookedSeats(slot: OccupancySlot): number {
  const booked = slot.tables.reduce((sum, table) => sum + Math.min(table.booked, table.seats), 0);
  return Math.min(booked, slot.totalSeats);
}

function statusOf(slotCount: number, booked: number, total: number): OccupancyStatus {
  if (slotCount === 0) return "no-slots";
  // a slot without tables has no seats left either
  if (booked >= total) return "full";
  if (booked === 0) return "no-bookings";
  return "partly-booked";
}

// Totals of a group of slots: one slot, or all the slots of a day
export function occupancyOf(slots: OccupancySlot[]): Occupancy {
  const booked = slots.reduce((sum, slot) => sum + bookedSeats(slot), 0);
  const total = slots.reduce((sum, slot) => sum + slot.totalSeats, 0);
  return { booked, total, free: total - booked, status: statusOf(slots.length, booked, total) };
}

// Slots grouped by day, each day sorted by start time
export function slotsByDate(slots: OccupancySlot[]): Map<string, OccupancySlot[]> {
  const byDate = new Map<string, OccupancySlot[]>();
  for (const slot of slots) {
    byDate.set(slot.date, [...(byDate.get(slot.date) ?? []), slot]);
  }
  for (const daySlots of byDate.values()) {
    daySlots.sort((a, b) => a.from.localeCompare(b.from));
  }
  return byDate;
}

// Text read by screen readers for one day, e.g.
// "Tuesday 1 December 2026: Partly booked, 2 slots, 10 of 24 seats booked"
export function dayLabel(date: string, slots: OccupancySlot[] | undefined, state: DataState): string {
  if (state === "loading") return `${formatDay(date)}: loading`;
  if (state === "error") return `${formatDay(date)}: occupancy not available`;
  const day = occupancyOf(slots ?? []);
  const status = STATUS_STYLE[day.status].label;
  if (!slots || slots.length === 0) return `${formatDay(date)}: ${status}`;
  const count = `${slots.length} ${slots.length === 1 ? "slot" : "slots"}`;
  return `${formatDay(date)}: ${status}, ${count}, ${day.booked} of ${day.total} seats booked`;
}

// Label and colours of each status, shared by the calendar, the legend and the day details
export const STATUS_STYLE: Record<OccupancyStatus, { label: string; cell: string; dot: string }> = {
  "no-slots": { label: "No slots", cell: "bg-stone-50 border-stone-200", dot: "bg-stone-300" },
  "no-bookings": { label: "No bookings yet", cell: "bg-white border-green-300", dot: "bg-green-500" },
  "partly-booked": { label: "Partly booked", cell: "bg-amber-50 border-amber-300", dot: "bg-amber-500" },
  full: { label: "Full", cell: "bg-red-50 border-red-300", dot: "bg-red-500" },
};

// Background and border of a calendar day: neutral while loading or when the
// slots could not be loaded, so an error never looks like "No slots"
export function dayCellStyle(state: DataState, status: OccupancyStatus): string {
  if (state === "loading") return "bg-white border-stone-200 animate-pulse";
  if (state === "error") return "bg-white border-dashed border-stone-300";
  return STATUS_STYLE[status].cell;
}
