import OccupancyBar from "../../shared/components/OccupancyBar.tsx";
import type { DataState, OccupancySlot } from "../types/occupancy.ts";
import { WEEKDAY_NAMES, dayOfMonth, weekDays } from "../utils/calendar.ts";
import { STATUS_STYLE, dayCellStyle, dayLabel, occupancyOf } from "../utils/occupancy.ts";

interface WeekCalendarProps {
  selected: string; // the week shown is the week of this day
  today: string;
  byDate: Map<string, OccupancySlot[]>;
  state: DataState;
  onSelect: (date: string) => void;
}

// One column per day, with every slot and its booked seats
export default function WeekCalendar({ selected, today, byDate, state, onSelect }: WeekCalendarProps) {
  return (
    <div className="grid gap-2 md:grid-cols-7" aria-busy={state === "loading"}>
      {weekDays(selected).map((date, i) => {
        const slots = byDate.get(date) ?? [];
        const day = occupancyOf(slots);
        const style = STATUS_STYLE[day.status];
        const isSelected = date === selected;
        const isToday = date === today;

        return (
          <button
            key={date}
            type="button"
            aria-pressed={isSelected}
            aria-label={dayLabel(date, byDate.get(date), state)}
            onClick={() => onSelect(date)}
            className={`flex md:min-h-64 flex-col gap-2 rounded-lg border p-2 text-left transition-all cursor-pointer hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-green-600 ${
              dayCellStyle(state, day.status)
            } ${isSelected ? "ring-2 ring-green-700 shadow-md" : ""}`}
          >
            <span className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">{WEEKDAY_NAMES[i]}</span>
                <span
                  className={`flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold ${
                    isToday ? "bg-green-700 text-white" : date < today ? "text-stone-400" : "text-stone-800"
                  }`}
                >
                  {dayOfMonth(date)}
                </span>
              </span>
              {state === "ready" && <span className={`w-2 h-2 rounded-full ${style.dot}`} aria-hidden="true" />}
            </span>

            {state === "ready" &&
              (slots.length === 0 ? (
                <span className="text-xs text-stone-400">No slots</span>
              ) : (
                <span className="flex flex-col gap-2">
                  {slots.map((slot) => {
                    const occupancy = occupancyOf([slot]);
                    return (
                      <span key={slot.id} className="flex flex-col gap-1 rounded-md border border-stone-200 bg-white p-1.5 shadow-xs">
                        <span className="text-xs font-semibold text-stone-800">
                          {slot.from}–{slot.to}
                        </span>
                        <span className="text-xs text-stone-500">
                          {occupancy.booked}/{occupancy.total} booked
                        </span>
                        <OccupancyBar booked={occupancy.booked} total={occupancy.total} size="sm" />
                      </span>
                    );
                  })}
                </span>
              ))}
          </button>
        );
      })}
    </div>
  );
}
