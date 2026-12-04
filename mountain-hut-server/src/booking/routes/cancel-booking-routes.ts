import type { FastifyInstance } from "fastify";
import { BookingError } from "../services/booking.ts";
import { cancelBookingWithDetails } from "../services/cancel-booking.ts";
import { hutSlotStartMs } from "../rules/booking-rules.ts";
import {
  formatBookingRequirements,
  sendBookingCancellation,
} from "../services/booking-notification.ts";
import { SmtpEmailSender, type EmailSender } from "../../notifications/sender.ts";
import { requireHiker } from "#src/shared/hooks/require-role";

export async function cancelBookingRoutes(
  app: FastifyInstance,
  options: { emailSender?: EmailSender } = {},
) {
  const mailSender = options.emailSender ?? new SmtpEmailSender();
  app.delete(
    "/bookings/:bookingId",
    {
      preHandler: requireHiker,
      schema: {
        tags: ["Bookings"],
        summary: "Cancel a booking",
        description: `Roles: \`HIKER\`. Cancels a placed booking at any time. All table
reservations for this booking are set to \`CANCELED\`, releasing the seats.`,
        operationId: "cancelBooking",
        // params: bookingParamSchema,
        // response: {
        //   200: canceledBookingSchema.describe("Booking canceled"),
        //   400: errorSchema.describe("Invalid booking id"),
        //   401: errorSchema.describe("Nobody is signed in"),
        //   403: errorSchema.describe(
        //     "The signed-in user does not have the right role",
        //   ),
        //   404: errorSchema.describe(
        //     "The booking does not exist or belongs to someone else",
        //   ),
        //   409: errorSchema.describe(
        //     "The booking is not \`PLACED\`",
        //   ),
        // },
      },
    },
    async (request, reply) => {
      const rawId = (request.params as { bookingId: string }).bookingId;
      const bookingId = Number(rawId);

      if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(bookingId)) {
        return reply.status(400).send({
          error: "Invalid booking ID",
        });
      }

      try {
        const {
          cancellation: result,
          slot,
          partySize,
          description,
          allergens,
        } = await cancelBookingWithDetails({
          bookingId,
          userId: request.user!.id,
        });

        if (request.user!.email) {
          void sendBookingCancellation(mailSender, request.user!.email, {
            reference: `MH-${result.id}`,
            hikerName: `${request.user!.name} ${request.user!.surname ?? ""}`.trim(),
            slotStart: new Date(hutSlotStartMs(slot.date, slot.from)),
            slotEnd: new Date(hutSlotStartMs(slot.date, slot.to)),
            partySize,
            requirements: formatBookingRequirements(description, allergens),
          }).catch((err) => {
            request.log.error({ err, bookingId }, "Failed to send booking cancellation email");
          });
        }
        return reply.status(200).send(result);
      } catch (error) {
        if (error instanceof BookingError) {
          return reply.status(error.statusCode).send({ error: error.message });
        }
        request.log.error(error);
        return reply.status(500).send({ error: "Internal server error" });
      }
    },
  );
}
