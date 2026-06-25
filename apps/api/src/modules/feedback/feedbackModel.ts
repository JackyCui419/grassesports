import { z } from "zod";
import type { PublicUser } from "../users/userModel.js";

export const feedbackCategorySchema = z.enum(["bug", "mobile", "match", "chat", "other"]);

export const createFeedbackSchema = z.object({
  category: feedbackCategorySchema,
  contact: z.string().trim().max(120, "联系方式最多 120 个字符。").optional(),
  content: z.string().trim().min(5, "反馈至少 5 个字符。").max(800, "反馈最多 800 个字符。"),
  pagePath: z.string().trim().min(1).max(255, "页面路径最多 255 个字符。").optional()
});

export type FeedbackCategory = z.infer<typeof feedbackCategorySchema>;

export type TrialFeedback = {
  category: FeedbackCategory;
  contact: string | null;
  content: string;
  createdAt: string;
  id: string;
  pagePath: string;
  userAgent: string;
  userId: string;
};

export type CreateFeedbackInput = {
  category: FeedbackCategory;
  contact?: string;
  content: string;
  pagePath?: string;
  userAgent?: string;
  userId: string;
};

export type TrialFeedbackSummary = TrialFeedback & {
  user: PublicUser | null;
};
