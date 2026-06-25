import { ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { CreateFeedbackInput, TrialFeedback } from "../types/feedback";

export const useFeedback = () => {
  const feedbackErrorMessage = ref("");
  const feedbackSuccessMessage = ref("");
  const isSubmittingFeedback = ref(false);
  const lastFeedback = ref<TrialFeedback | null>(null);

  const clearFeedbackMessages = () => {
    feedbackErrorMessage.value = "";
    feedbackSuccessMessage.value = "";
  };

  const submitFeedback = async (token: string, input: CreateFeedbackInput): Promise<TrialFeedback | null> => {
    isSubmittingFeedback.value = true;
    clearFeedbackMessages();

    try {
      const feedback = await apiClient.submitFeedback(token, input);
      lastFeedback.value = feedback;
      feedbackSuccessMessage.value = "已收到，下一轮会优先看这个问题。";
      return feedback;
    } catch (error) {
      feedbackErrorMessage.value = error instanceof Error ? error.message : "反馈提交失败。";
      return null;
    } finally {
      isSubmittingFeedback.value = false;
    }
  };

  return {
    clearFeedbackMessages,
    feedbackErrorMessage,
    feedbackSuccessMessage,
    isSubmittingFeedback,
    lastFeedback,
    submitFeedback
  };
};
