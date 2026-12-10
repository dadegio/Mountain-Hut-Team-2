import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { getStaffBookings } from "../api/bookings-api.ts";
import NewReservationForm from "../components/NewReservationForm.tsx";
import StaffReservationList from "../components/StaffReservationList.tsx";
import { matchesReservation } from "../rules/reservation-search.ts";
import type { StaffBooking } from "../types/booking.ts";
import PageHeader from "../../shared/components/PageHeader.tsx";
import Icon from "../../shared/components/Icon.tsx";
import Spinner from "../../shared/components/Spinner.tsx";
import { inputBase, primaryButton, sectionCard as card } from "../../shared/styles.ts";
import { formatDay, shiftDate, todayString } from "../../shared/utils/date.ts";

// The list shows today and the next 30 days
const RANGE_DAYS = 30;

const emptyLine =
  "rounded-xl border-2 border-dashed border-stone-300 px-4 py-4 text-center text-base text-stone-500";

// MH-249: staff see the reservations of the coming days, search them,
// and create new ones with the existing flow
export default function ManageReservationsPage() {
  const [searchParams] = useSearchParams();
  // Fixed when the page opens, so the range does not move while staff work
  const [from] = useState(todayString);
  const to = shiftDate(from, RANGE_DAYS);

  const [bookings, setBookings] = useState<StaffBooking[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  // ?new=1 (the dashboard shortcut) opens the creation flow straight away
  const [creating, setCreating] = useState(searchParams.get("new") === "1");

  useEffect(() => {
    let active = true;
    getStaffBookings(from, to)
      .then((list) => {
        if (!active) return;
        setBookings(list);
        setLoadError(null);
      })
      .catch((err: Error) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to, reload]);

  function refresh() {
    setLoading(true);
    setReload((value) => value + 1);
  }

  const matching = bookings?.filter((booking) => matchesReservation(booking, query)) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        icon="calendar"
        eyebrow="Staff · Front desk"
        title="Manage reservations"
        subtitle="The reservations of the coming days, and new ones for hikers who call, write or arrive at the hut."
      />

      <section aria-label="Reservations of the coming days" className={`${card} space-y-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-64 flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              aria-label="Search reservations"
              className={`${inputBase} w-full pl-10`}
            />
          </div>
          <p className="text-base text-stone-600">
            Today – {formatDay(to, "short")}
          </p>
        </div>

        {loading && !bookings ? (
          <p role="status" className="flex items-center gap-3 text-base text-stone-500">
            <Spinner />
            Loading reservations…
          </p>
        ) : loadError ? (
          <div role="alert" className="space-y-3">
            <p className="flex items-center gap-2 text-base text-red-700">
              <Icon name="warning" className="h-5 w-5" />
              Could not load the reservations: {loadError}
            </p>
            <button type="button" onClick={refresh} className={primaryButton}>
              <Icon name="repeat" className="h-5 w-5" />
              Retry
            </button>
          </div>
        ) : bookings && bookings.length === 0 ? (
          <p className={emptyLine}>No reservations yet</p>
        ) : matching.length === 0 ? (
          <p className={emptyLine}>No reservations match your search</p>
        ) : (
          <StaffReservationList bookings={matching} />
        )}
      </section>

      {/* Works even when the list could not be loaded */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setCreating((open) => !open)}
          aria-expanded={creating}
          aria-label={creating ? "Close the new reservation" : "Create a new reservation"}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-green-700 text-white shadow-md transition-all hover:bg-green-800 hover:shadow-lg active:scale-95 cursor-pointer"
        >
          <Icon name={creating ? "close" : "plus"} className="h-7 w-7" />
        </button>
        <span aria-hidden="true" className="text-base font-medium text-stone-700">
          {creating ? "Close" : "Create a new reservation"}
        </span>
      </div>

      {creating && <NewReservationForm onCreated={refresh} />}
    </div>
  );
}
