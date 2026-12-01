import z from "zod";

export const listSlotsQuerySchema = z.object({ date: z.iso.date() });
