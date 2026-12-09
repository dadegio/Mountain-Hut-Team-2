import type { DbExecutor } from "../../db/types.ts";
import {
  findBookingUser,
  findReservation,
} from "../repositories/booking-repository.ts";
import { BookingError } from "./booking.ts";

type BookingAction = "change" | "cancel";

/**
 * Validate the authenticated hiker, booking ownership and booking state.
 * Must be called inside the caller's existing transaction.
 */
export async function requireOwnedPlacedBooking(
  tx: DbExecutor,
  userId: number,
  bookingId: number,
  action: BookingAction,
) {
  const user = await findBookingUser(tx, userId);

  if (!user) {
    throw new BookingError(404, "User not found");
  }

  if (user.type !== "HIKER") {
    throw new BookingError(
      403,
      `Only hikers can ${action} bookings`,
    );
  }

  const selected = await findReservation(tx, bookingId);

  // Do not disclose another user's booking or its status.
  if (!selected || selected.userId !== userId) {
    throw new BookingError(404, "Booking not found");
  }

  if (selected.status !== "PLACED") {
    const message = action === "change"
      ? "Only placed bookings may be changed"
      : "Only placed bookings may be canceled";

    throw new BookingError(409, message);
  }

  return selected;
}
