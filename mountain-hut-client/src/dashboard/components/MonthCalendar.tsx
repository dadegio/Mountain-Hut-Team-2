import OccupancyBar from "../../shared/components/OccupancyBar.tsx";
import type { DataState, OccupancySlot } from "../types/occupancy.ts";
import { WEEKDAY_NAMES, dayOfMonth, isSameMonth, monthWeeks } from "../utils/calendar.ts";
import { STATUS_STYLE, dayCellStyle, dayLabel, occupancyOf } from "../utils/occupancy.ts";

interface MonthCalendarProps {
  selected: string; // the month shown is the month of this day
  today: string;
  byDate: Map<string, OccupancySlot[]>;
  state: DataState;
  onSelect: (date: string) => void;
}

// A month from Monday to Sunday: every day shows its status, slots and booked seats
export default function MonthCalendar({ selected, today, byDate, state, onSelect }: MonthCalendarProps) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-7 gap-1 sm:gap-2" aria-hidden="true">
        {WEEKDAY_NAMES.map((name) => (
          <span key={name} className="text-center text-xs font-semibold uppercase tracking-wider text-stone-500">
            {name}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2" aria-busy={state === "loading"}>
        {monthWeeks(selected).flat().map((date) => {
          const slots = byDate.get(date);
          const day = occupancyOf(slots ?? []);
          const style = STATUS_STYLE[day.status];
          const outside = !isSameMonth(date, selected);
          const isSelected = date === selected;
          const isToday = date === today;

          return (
            <button
              key={date}
              type="button"
              aria-pressed={isSelected}
              aria-label={dayLabel(date, slots, state)}
              onClick={() => onSelect(date)}
              className={`flex min-h-16 sm:min-h-24 flex-col gap-1 rounded-lg border p-1.5 sm:p-2 text-left transition-all cursor-pointer hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-green-600 ${
                dayCellStyle(state, day.status)
              } ${outside ? "opacity-40" : ""} ${isSelected ? "ring-2 ring-green-700 shadow-md" : ""}`}
            >
              <span className="flex items-center justify-between gap-1">
                <span
                  className={`flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold ${
                    isToday ? "bg-green-700 text-white" : date < today ? "text-stone-400" : "text-stone-800"
                  }`}
                >
                  {dayOfMonth(date)}
                </span>
                {state === "ready" && <span className={`w-2 h-2 rounded-full ${style.dot}`} aria-hidden="true" />}
              </span>

              {state === "ready" && slots && slots.length > 0 && (
                <span className="hidden sm:flex flex-col gap-1 mt-auto">
                  <span className="text-xs text-stone-600">
                    {slots.length} {slots.length === 1 ? "slot" : "slots"} · {day.booked}/{day.total}
                  </span>
                  <OccupancyBar booked={day.booked} total={day.total} size="sm" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
