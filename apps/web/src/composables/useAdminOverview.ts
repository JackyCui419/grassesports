import { ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { AdminOverview } from "../types/admin";

export const useAdminOverview = () => {
  const adminErrorMessage = ref("");
  const adminOverview = ref<AdminOverview | null>(null);
  const isLoadingAdmin = ref(false);

  const loadAdminOverview = async (token: string) => {
    isLoadingAdmin.value = true;
    adminErrorMessage.value = "";

    try {
      adminOverview.value = await apiClient.getAdminOverview(token);
    } catch (error) {
      adminErrorMessage.value = error instanceof Error ? error.message : "管理数据加载失败。";
    } finally {
      isLoadingAdmin.value = false;
    }
  };

  return {
    adminErrorMessage,
    adminOverview,
    isLoadingAdmin,
    loadAdminOverview
  };
};
