import type { PublicUser } from "../users/userModel.js";
import { toPublicUser } from "../users/userModel.js";
import { userRepository } from "../users/userRepository.js";
import { feedbackRepository } from "./feedbackRepository.js";
import type { CreateFeedbackInput, TrialFeedback, TrialFeedbackSummary } from "./feedbackModel.js";

const attachUser = async (feedback: TrialFeedback): Promise<TrialFeedbackSummary> => {
  const user = await userRepository.findById(feedback.userId);

  return {
    ...feedback,
    user: user ? toPublicUser(user) : null
  };
};

export const feedbackService = {
  async createFeedback(input: Omit<CreateFeedbackInput, "userId"> & { user: PublicUser }): Promise<TrialFeedbackSummary> {
    const feedback = await feedbackRepository.create({
      category: input.category,
      contact: input.contact,
      content: input.content,
      pagePath: input.pagePath,
      userAgent: input.userAgent,
      userId: input.user.id
    });

    return {
      ...feedback,
      user: input.user
    };
  },

  async listRecentFeedback(limit = 20): Promise<TrialFeedbackSummary[]> {
    return Promise.all((await feedbackRepository.listRecent(limit)).map(attachUser));
  }
};
