import { sendValidationError } from "#src/shared/errors";
import { coercedPositiveIdField } from "#src/shared/fields";
import type { FastifyInstance } from "fastify";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";

import { getAvailability } from "../services/availability.ts";

const realDate = (value: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const [, year, month, day] = match.map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

const querySchema = z.object({
  date: z.string().refine(realDate),
  partySize: coercedPositiveIdField.max(1000).default(1),
  slotId: coercedPositiveIdField.optional(),
});

export async function availabilityRoutes(app: FastifyInstance) {
  app.get(
    "/availability",
    {
      schema: {
        tags: ["Availability"],
        summary: "Check the free seats of a day",
        description:
          "A day with no slots answers `200` with an empty `slots` list.",
        operationId: "getAvailability",
        // querystring: querySchema,
        // response: {
        //   [StatusCodes.OK]: availabilityResponseSchema.describe(
        //     "The slots of that day, by start time",
        //   ),
        //   [StatusCodes.BAD_REQUEST]: errorSchema,
        //   [StatusCodes.NOT_FOUND]: errorSchema.describe(
        //     "`slotId` is not a slot of that day",
        //   ),
        // },
      },
    },
    async (request, reply) => {
      const parsed = querySchema.safeParse(request.query);

      if (!parsed.success) {
        return sendValidationError(reply, "Invalid query parameters", parsed.error.issues);
      }

      const { date, partySize, slotId } = parsed.data;
      const availability = await getAvailability(date, partySize);

      if (slotId === undefined) {
        return availability;
      }

      const slot = availability.slots.find((item) => item.slotId === slotId);

      if (!slot) {
        return reply.status(StatusCodes.NOT_FOUND).send({
          error: "Slot not configured for date",
        });
      }

      return { date, partySize, slots: [slot] };
    },
  );
}
