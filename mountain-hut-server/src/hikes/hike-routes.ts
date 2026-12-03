import type {
  // FastifyInstance,
  FastifyRequest,
  FastifyReply,
  FastifyPluginAsync,
} from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { StatusCodes } from "http-status-codes";

import { hikeIdParamsSchema, hikePartySchema } from "./party-validation.ts";
import { listHikeParty, replaceHikeParty } from "./party-members.ts";

import { requireHiker, requireStaff } from "#src/shared/hooks/require-role";
import { validateHikeChronology } from "#src/hikes/hike-validation";
import {
  registerHikeSchema,
  staffHikeQuerySchema,
  hikeParamsSchema,
} from "#src/hikes/hike-schema";
import { HikeRepository } from "#src/hikes/hike-repository";
import { completeHike, withOutcome } from "#src/hikes/hike-completion";

function requireRole(
  request: FastifyRequest,
  reply: FastifyReply,
  allowed: readonly string[],
) {
  if (!request.user) {
    reply.status(401).send({ error: "Authentication required" });
    return false;
  }
  if (!allowed.includes(request.user.type)) {
    reply.status(403).send({ error: "Insufficient permissions" });
    return false;
  }
  return true;
}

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
          "Roles: `EMPLOYEE`, `MANAGER`. Without filters returns all hikes. Optional departureAt (latest departure) and expectedReturnAt (earliest expected return) are inclusive overlap bounds. status=active includes started, uncompleted hikes, even overdue. Ordered by expected return time, then hike ID; includes hiker contact details.",
        querystring: staffHikeQuerySchema,
      },
    },
    async (request, reply) => {
      return reply
        .status(StatusCodes.OK)
        .send(await HikeRepository.listRegisteredHikes(request.query));
    },
  );

  typed.get("/hikes/:id/party-members", async (request, reply) => {
    if (!requireRole(request, reply, ["HIKER", "EMPLOYEE", "MANAGER"])) return;
    const params = hikeIdParamsSchema.safeParse(request.params);
    if (!params.success)
      return reply.status(400).send({ error: "Invalid hike id" });
    try {
      const ownerId =
        request.user!.type === "HIKER" ? request.user!.id : undefined;
      const party = await listHikeParty(params.data.id, ownerId);
      if (!party) return reply.status(404).send({ error: "Hike not found" });
      return reply.status(200).send(party);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

  typed.put("/hikes/:id/party-members", async (request, reply) => {
    if (!requireRole(request, reply, ["HIKER"])) return;
    const params = hikeIdParamsSchema.safeParse(request.params);
    if (!params.success)
      return reply.status(400).send({ error: "Invalid hike id" });
    const parsed = hikePartySchema.safeParse(request.body);
    if (!parsed.success)
      return reply.status(400).send({
        error: "Invalid request body",
        details: parsed.error.issues,
      });
    try {
      const party = await replaceHikeParty(
        params.data.id,
        request.user!.id,
        parsed.data,
      );
      if (!party) return reply.status(404).send({ error: "Hike not found" });
      return reply.status(200).send(party);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

  typed.get("/hikes", async (request, reply) => {
    if (!requireRole(request, reply, ["EMPLOYEE", "MANAGER"])) return;
    try {
      return reply.status(200).send(await HikeRepository.listRegisteredHikes());
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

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
      const hikes = await HikeRepository.listMyHikes(request.user!.id);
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
      const overlapping = await HikeRepository.findOverlappingHike(
        request.user!.id,
        request.body.departureAt,
        request.body.expectedReturnAt,
      );
      if (overlapping) {
        return reply
          .status(StatusCodes.CONFLICT)
          .send({ error: "You already have a hike registered at this time" });
      }

      const hike = await HikeRepository.registerHike(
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
