import z from "zod";

export const listSlotsQuerySchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
  })
  .refine((q) => q.from <= q.to, {
    message: "'from' must be on or before 'to'",
    path: ["to"],
  });
