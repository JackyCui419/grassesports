import { ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { ProfileUpdateInput, PublicUser } from "../types/auth";

export const useProfile = () => {
  const isSavingProfile = ref(false);
  const profileErrorMessage = ref("");

  const saveProfile = async (token: string, input: ProfileUpdateInput): Promise<PublicUser | null> => {
    isSavingProfile.value = true;
    profileErrorMessage.value = "";

    try {
      return await apiClient.updateProfile(token, input);
    } catch (error) {
      profileErrorMessage.value = error instanceof Error ? error.message : "资料保存失败。";
      return null;
    } finally {
      isSavingProfile.value = false;
    }
  };

  return {
    isSavingProfile,
    profileErrorMessage,
    saveProfile
  };
};
