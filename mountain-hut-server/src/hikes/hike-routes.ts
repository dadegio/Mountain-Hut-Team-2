import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { StatusCodes } from "http-status-codes";

import { requireHiker, requireStaff } from "#src/shared/hooks/require-role";
import { validateHikeChronology } from "#src/hikes/hike-validation";
import { hikeParamsSchema, registerHikeSchema } from "#src/hikes/hike-schema";
import { HikesRepository } from "#src/hikes/hikes";
import { completeHike, withOutcome } from "#src/hikes/hike-completion";

export const hikeRoutes: FastifyPluginAsync = async (server) => {
  const typed = server.withTypeProvider<ZodTypeProvider>();

  typed.get(
    "/",
    {
      preHandler: requireStaff,
      schema: {
        tags: ["Hikes"],
        summary: "List hikes for hut staff",
        description:
          "Roles: `EMPLOYEE`, `MANAGER`. Ordered by expected return; includes hiker contact details.",
      },
    },
    async (_request, reply) => {
      return reply
        .status(StatusCodes.OK)
        .send(await HikesRepository.listRegisteredHikes());
    },
  );

  typed.get(
    "/mine",
    {
      preHandler: requireHiker,
      schema: {
        tags: ["Hikes"],
        summary: "List my registered hikes",
        description:
          "Roles: `HIKER`. The account is determined from the session, not request parameters. " +
          "Each hike has `completedAt` and `outcome` (`COMPLETED`, `CANCELLED`, or null while not confirmed).",
      },
    },
    async (request, reply) => {
      const hikes = await HikesRepository.listMyHikes(request.user!.id);
      return reply.status(StatusCodes.OK).send(hikes.map(withOutcome));
    },
  );

  typed.post(
    "/",
    {
      preHandler: requireHiker,
      schema: {
        tags: ["Hikes"],
        summary: "Register my planned hike",
        description:
          "Roles: `HIKER`. Departure must be in the future, return after departure, and a hike lasts at most 24 hours. " +
          "It cannot overlap another hike of the same hiker. Date-times must contain Z or an explicit UTC offset.",
        body: registerHikeSchema,
      },
    },
    async (request, reply) => {
      const chronologyError = validateHikeChronology(request.body);
      if (chronologyError) {
        return reply
          .status(StatusCodes.BAD_REQUEST)
          .send({ error: chronologyError });
      }

      // MH-183: a hiker cannot be on two hikes at the same time
      const overlapping = await HikesRepository.findOverlappingHike(
        request.user!.id,
        request.body.departureAt,
        request.body.expectedReturnAt,
      );
      if (overlapping) {
        return reply
          .status(StatusCodes.CONFLICT)
          .send({ error: "You already have a hike registered at this time" });
      }

      const hike = await HikesRepository.registerHike(
        request.user!.id,
        request.body,
      );
      return reply.status(StatusCodes.CREATED).send(withOutcome(hike));
    },
  );

  // MH-22: the hiker confirms the safe arrival (or cancels the hike before departure)
  typed.patch(
    "/:id/complete",
    {
      preHandler: requireHiker,
      schema: {
        tags: ["Hikes"],
        summary: "Mark my hike as completed",
        description:
          "Roles: `HIKER`. Sets `completedAt` to the current time. No request body. " +
          "Doing it before the planned departure means the hike is cancelled, and `outcome` is `CANCELLED`; " +
          "otherwise it is `COMPLETED`. 404 if the hike does not exist or belongs to another hiker, " +
          "409 if it was already completed or cancelled (nothing changes).",
        operationId: "completeHike",
        params: hikeParamsSchema,
      },
    },
    async (request, reply) => {
      const result = await completeHike(request.params.id, request.user!.id);
      switch (result.status) {
        case "not-found":
          return reply
            .status(StatusCodes.NOT_FOUND)
            .send({ error: "Hike not found" });
        case "already-completed":
          return reply
            .status(StatusCodes.CONFLICT)
            .send({ error: "Hike already completed or cancelled" });
        case "completed":
          return reply.status(StatusCodes.OK).send(result.hike);
      }
    },
  );
};