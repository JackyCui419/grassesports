import { z } from "zod";

export const gameStatusSchema = z.enum(["enabled", "coming_soon"]);

export const gameSchema = z.object({
  id: z.string(),
  gameKey: z.string(),
  name: z.string(),
  description: z.string(),
  minPlayers: z.number().int().positive(),
  maxPlayers: z.number().int().positive(),
  status: gameStatusSchema,
  sortOrder: z.number().int().nonnegative()
});

export type Game = z.infer<typeof gameSchema>;
