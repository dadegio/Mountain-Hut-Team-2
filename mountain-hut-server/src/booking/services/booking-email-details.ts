import { hutSlotStartMs } from "../rules/booking-rules.ts";
import { formatBookingRequirements, type BookingConfirmation } from "./booking-notification.ts";

export function bookingEmailDetails(
  reference: string, hikerName: string,
  slot: { date: string; from: string; to: string }, partySize: number,
  description: string | null | undefined, allergens: readonly string[],
): BookingConfirmation {
  return {
    reference, hikerName,
    slotStart: new Date(hutSlotStartMs(slot.date, slot.from)),
    slotEnd: new Date(hutSlotStartMs(slot.date, slot.to)),
    partySize, requirements: formatBookingRequirements(description, allergens),
  };
}
