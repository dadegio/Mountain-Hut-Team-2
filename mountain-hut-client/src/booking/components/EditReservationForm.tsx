import { useEffect, useState } from "react";
import { getAllergens } from "../api/allergens-api.ts";
import { updateStaffBooking } from "../api/bookings-api.ts";
import {
  MAX_PARTY_SIZE,
  type Allergen,
  type StaffBooking,
  type UpdateStaffBookingRequest,
} from "../types/booking.ts";
import { ApiError } from "../../shared/api/client.ts";
import Icon from "../../shared/components/Icon.tsx";
import Notice from "../../shared/components/Notice.tsx";
import { inputBase, primaryButton, secondaryButton } from "../../shared/styles.ts";

const MAX_DESCRIPTION = 1000;

const fieldLabel = "mb-1.5 block text-base font-medium text-stone-700";

function saveErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 401:
        return "Your session has ended. Please log in again.";
      case 404:
        return "This reservation no longer exists. Please reload the list.";
      case 409:
        return err.message; // not placed any more, or not enough seats
      case 400:
        return "Some details are invalid. Please check the changes.";
    }
  }
  return "Something went wrong. Please try again.";
}

function sameIds(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

interface EditReservationFormProps {
  booking: StaffBooking;
  onCancel: () => void;
  onSaved: (updated: StaffBooking) => void;
}

// MH-249 / MH-240: staff change the party size, notes and allergens of a
// placed reservation. The tables are allocated again by the backend
export default function EditReservationForm({ booking, onCancel, onSaved }: EditReservationFormProps) {
  const id = booking.bookingId;
  const originalIds = booking.allergens.map((a) => a.id);

  const [partySize, setPartySize] = useState(booking.partySize);
  const [description, setDescription] = useState(booking.description ?? "");
  const [allergenIds, setAllergenIds] = useState<number[]>(originalIds);
  const [allergens, setAllergens] = useState<Allergen[] | null>(null);
  const [allergensError, setAllergensError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getAllergens()
      .then((list) => {
        if (active) setAllergens(list);
      })
      .catch((err: Error) => {
        if (active) setAllergensError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleAllergen(allergenId: number, checked: boolean) {
    setAllergenIds((ids) => (checked ? [...ids, allergenId] : ids.filter((other) => other !== allergenId)));
    setError(null);
  }

  async function handleSave() {
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > MAX_PARTY_SIZE) {
      return setError(`Party size must be between 1 and ${MAX_PARTY_SIZE}.`);
    }

    // send only what actually changed
    const changes: UpdateStaffBookingRequest = {};
    if (partySize !== booking.partySize) changes.partySize = partySize;
    const nextDescription = description.trim() || null;
    if (nextDescription !== (booking.description?.trim() || null)) changes.description = nextDescription;
    if (!sameIds(allergenIds, originalIds)) changes.allergenIds = allergenIds;
    if (Object.keys(changes).length === 0) return setError("You haven't changed anything yet.");

    setError(null);
    setSaving(true);
    try {
      onSaved(await updateStaffBooking(id, changes));
    } catch (err) {
      setError(saveErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div
      role="group"
      aria-label={`Edit reservation #${id}`}
      className="mt-2 space-y-4 rounded-xl border border-green-100 bg-green-50/40 p-4 animate-fade-up"
    >
      <p className="flex items-center gap-2 text-base font-semibold text-stone-900">
        <Icon name="pencil" className="h-5 w-5 text-green-700" />
        Edit this reservation
      </p>

      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div>
          <label htmlFor={`edit-party-${id}`} className={fieldLabel}>
            People
          </label>
          <input
            id={`edit-party-${id}`}
            type="number"
            min={1}
            max={MAX_PARTY_SIZE}
            value={partySize === 0 ? "" : partySize}
            onChange={(e) => {
              setPartySize(Number(e.target.value));
              setError(null);
            }}
            className={`${inputBase} w-full`}
          />
        </div>

        <div>
          <label htmlFor={`edit-notes-${id}`} className={fieldLabel}>
            Notes
          </label>
          <textarea
            id={`edit-notes-${id}`}
            rows={2}
            maxLength={MAX_DESCRIPTION}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setError(null);
            }}
            className={`${inputBase} w-full`}
          />
        </div>
      </div>

      <fieldset>
        <legend className={fieldLabel}>Allergens</legend>
        {allergensError ? (
          <p className="text-base text-red-700">Could not load the allergens: {allergensError}</p>
        ) : !allergens ? (
          <p className="text-base text-stone-500">Loading allergens…</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {allergens.map((allergen) => {
              const checked = allergenIds.includes(allergen.id);
              return (
                <label
                  key={allergen.id}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-base cursor-pointer transition ${
                    checked
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-stone-300 bg-white text-stone-700 hover:border-green-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => toggleAllergen(allergen.id, e.target.checked)}
                    className="h-4 w-4 accent-green-600"
                  />
                  {allergen.name}
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {error && <Notice>{error}</Notice>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
        <button type="button" onClick={handleSave} disabled={saving} className={primaryButton}>
          <Icon name="check" className="h-5 w-5" />
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
