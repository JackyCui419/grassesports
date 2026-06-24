import { ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { UserGameStats } from "../types/stats";

export const useStats = () => {
  const isLoadingStats = ref(false);
  const statsErrorMessage = ref("");
  const userStats = ref<UserGameStats[]>([]);

  const loadMyStats = async (token: string) => {
    isLoadingStats.value = true;
    statsErrorMessage.value = "";

    try {
      userStats.value = await apiClient.getMyStats(token);
    } catch (error) {
      statsErrorMessage.value = error instanceof Error ? error.message : "战绩同步失败。";
    } finally {
      isLoadingStats.value = false;
    }
  };

  return {
    isLoadingStats,
    loadMyStats,
    statsErrorMessage,
    userStats
  };
};
