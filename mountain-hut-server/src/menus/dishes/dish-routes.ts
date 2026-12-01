import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";

import { DISH_TYPE } from "#src/db/schema";
import { DishError, DishRepository } from "#src/menus/dishes/dish-repository";
import { requireStaff } from "#src/shared/hooks/require-role";

export const dishSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string().nullable(),
  course: z.enum(DISH_TYPE),
});

export const createDishSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  course: z.enum(DISH_TYPE),
  allergenIds: z.array(z.number().int().positive()).max(100).default([]),
}).strict();

export const dishRoutes: FastifyPluginAsync = async (server) => {
  const typed = server.withTypeProvider<ZodTypeProvider>();

  typed.get(
    "/",
    {
      schema: {
        tags: ["Dishes"],
        summary: "Get all dishes",
        operationId: "getDishes",
        response: {
          [StatusCodes.OK]: z
            .array(dishSchema)
            .describe("A list of all dishes"),
        },
      },
    },
    async (_request, reply) => {
      const dishes = await DishRepository.getDishes();
      return reply.status(StatusCodes.OK).send(dishes);
    },
  );

  typed.post(
    "/",
    {
      preHandler: requireStaff,
      schema: {
        tags: ["Dishes"],
        summary: "Define a new dish with optional allergens",
        operationId: "createDish",
        body: createDishSchema,
        response: {
          [StatusCodes.CREATED]: dishSchema,
          [StatusCodes.BAD_REQUEST]: z.object({ error: z.string() }),
          [StatusCodes.CONFLICT]: z.object({ error: z.string() }),
        },
      },
    },
    async (request, reply) => {
      try {
        const dish = await DishRepository.createDish({
          ...request.body, description: request.body.description ?? null,
          allergenIds: request.body.allergenIds ?? [],
        });
        return reply.status(StatusCodes.CREATED).send(dish);
      } catch (error) {
        if (error instanceof DishError) {
          return reply.status(error.statusCode).send({ error: error.message });
        }
        throw error;
      }
    },
  );
};
