import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { StatusCodes } from "http-status-codes";

import { requireHiker, requireStaff } from "#src/shared/hooks/require-role";
import { validateHikeChronology } from "#src/hikes/hike-validation";
import { registerHikeSchema, staffHikeQuerySchema } from "#src/hikes/hike-schema";
import { HikeRepository } from "#src/hikes/hike-repository";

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

  typed.get(
    "/mine",
    {
      preHandler: requireHiker,
      schema: {
        tags: ["Hikes"],
        summary: "List my registered hikes",
        description:
          "Roles: `HIKER`. The account is determined from the session, not request parameters.",
      },
    },
    async (request, reply) => {
      return reply
        .status(StatusCodes.OK)
        .send(await HikeRepository.listMyHikes(request.user!.id));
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
          "Roles: `HIKER`. Departure must be in the future, return after departure. Date-times must contain Z or an explicit UTC offset.",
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

      return reply
        .status(StatusCodes.CREATED)
        .send(
          await HikeRepository.registerHike(request.user!.id, request.body),
        );
    },
  );
};
