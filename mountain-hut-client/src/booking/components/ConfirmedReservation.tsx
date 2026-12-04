import Icon from "../../shared/components/Icon.tsx";
import { primaryButton, sectionCard as card } from "../../shared/styles.ts";
import { formatDay } from "../../shared/utils/date.ts";
import { people } from "../../shared/utils/formatting.ts";
import type { SlotAvailability } from "../types/availability.ts";
import type { BookingResult } from "../types/booking.ts";
import type { HikerMatch } from "../types/hiker.ts";
import { TemporaryPassword } from "./HikerStep.tsx";

export interface Confirmed {
  booking: BookingResult;
  date: string;
  slot: SlotAvailability;
  hiker: HikerMatch;
  temporaryPassword: string | null;
}

const seats = (n: number) => `${n} ${n === 1 ? "seat" : "seats"}`;

export default function ConfirmedReservation({
  confirmed,
  onNew,
}: {
  confirmed: Confirmed;
  onNew: () => void;
}) {
  const { booking, date, slot, hiker, temporaryPassword } = confirmed;
  const tableCode = (tableId: number) =>
    slot.tables.find((t) => t.tableId === tableId)?.code ?? `#${tableId}`;

  return (
    <div className={`${card} space-y-5 text-center`}>
      <div className="flex justify-center">
        <span className="relative flex items-center justify-center w-20 h-20 rounded-full bg-green-100 text-green-700 animate-pop-in">
          <span
            className="absolute inset-0 rounded-full bg-green-200 animate-ping opacity-40"
            aria-hidden="true"
          />
          <Icon name="check" className="relative w-10 h-10" />
        </span>
      </div>
      <p className="text-xl font-semibold text-green-700">
        ✓ Reservation confirmed
      </p>
      <p className="inline-flex items-center gap-2 rounded-xl bg-green-50 px-4 py-2 text-2xl font-bold text-stone-900">
        <Icon name="tables" className="w-6 h-6 text-green-700" />
        {booking.reservations
          .map((r) => `${tableCode(r.tableId)} · ${seats(r.seats)}`)
          .join(", ")}
      </p>
      <p className="flex items-center justify-center gap-2 text-base text-stone-600">
        <Icon name="users" className="w-5 h-5 text-stone-400" />
        {hiker.name} {hiker.surname} · {people(booking.partySize)} ·{" "}
        {formatDay(date, "short")}, {slot.from}–{slot.to}
      </p>
      {temporaryPassword && (
        <div className="text-left">
          <TemporaryPassword password={temporaryPassword} email={hiker.email} />
        </div>
      )}
      <button type="button" onClick={onNew} className={primaryButton}>
        <Icon name="plus" className="w-5 h-5" />
        New reservation
      </button>
    </div>
  );
}
