import { z } from "zod";

export const officialAvatarSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  sortOrder: z.number().int().nonnegative()
});

export type OfficialAvatar = z.infer<typeof officialAvatarSchema>;
