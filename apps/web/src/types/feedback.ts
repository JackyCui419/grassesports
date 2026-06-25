import type { PublicUser } from "./auth";

export type FeedbackCategory = "bug" | "mobile" | "match" | "chat" | "other";

export type TrialFeedback = {
  category: FeedbackCategory;
  contact: string | null;
  content: string;
  createdAt: string;
  id: string;
  pagePath: string;
  user: PublicUser | null;
  userAgent: string;
  userId: string;
};

export type CreateFeedbackInput = {
  category: FeedbackCategory;
  contact?: string;
  content: string;
  pagePath?: string;
};
