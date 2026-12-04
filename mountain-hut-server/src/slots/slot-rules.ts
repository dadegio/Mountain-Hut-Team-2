// Pure rules for slots, no database access.
// Dates are "YYYY-MM-DD" and times "HH:MM": zero padded, so comparing
// the strings gives the same result as comparing the dates/times.

export interface TimeRange {
  from: string;
  to: string;
}

const hutDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Date in the hut's timezone as "YYYY-MM-DD"
export function todayString(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    hutDateFormatter
      .formatToParts(now)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Local time of the server as "HH:MM"
export function currentTimeString(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function isPastDate(date: string, today: string): boolean {
  return date < today;
}

export function isPastSlot(
  date: string,
  from: string,
  now: Date = new Date(),
): boolean {
  const today = todayString(now);
  if (date < today) return true;
  if (date === today && from <= currentTimeString(now)) return true;
  return false;
}

// Adjacent slots (12:00-13:00 and 13:00-14:00) do not overlap
export function slotsOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.from < b.to && b.from < a.to;
}

export function totalSeats(tables: { seats: number }[]): number {
  return tables.reduce((sum, table) => sum + table.seats, 0);
}
