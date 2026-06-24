import { z } from "zod";

export const nicknameSchema = z
  .string()
  .min(2, "昵称至少 2 位")
  .max(16, "昵称最多 16 位")
  .regex(/^[\u4e00-\u9fa5A-Za-z0-9_]+$/, "昵称只支持中文、英文、数字、下划线");

export const passwordSchema = z.string().min(6, "密码至少 6 位").max(32, "密码最多 32 位");

export const userSchema = z.object({
  id: z.string(),
  nickname: nicknameSchema,
  passwordHash: z.string(),
  avatarId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const publicUserSchema = userSchema.omit({ passwordHash: true });

export type User = z.infer<typeof userSchema>;
export type PublicUser = z.infer<typeof publicUserSchema>;

export const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  nickname: user.nickname,
  avatarId: user.avatarId,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});
