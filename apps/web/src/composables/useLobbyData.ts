import { computed, onMounted, ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { Game, OfficialAvatar } from "../types/lobby";

export const useLobbyData = () => {
  const games = ref<Game[]>([]);
  const avatars = ref<OfficialAvatar[]>([]);
  const isLoading = ref(true);
  const errorMessage = ref("");

  const enabledGame = computed(() => games.value.find((game) => game.status === "enabled") ?? null);
  const comingSoonGames = computed(() => games.value.filter((game) => game.status === "coming_soon"));

  const loadLobbyData = async () => {
    isLoading.value = true;
    errorMessage.value = "";

    try {
      const [gameList, avatarList] = await Promise.all([
        apiClient.getGames(),
        apiClient.getOfficialAvatars()
      ]);

      games.value = gameList;
      avatars.value = avatarList;
    } catch {
      errorMessage.value = "大厅暂时没连上，稍后再试。";
    } finally {
      isLoading.value = false;
    }
  };

  onMounted(loadLobbyData);

  return {
    avatars,
    comingSoonGames,
    enabledGame,
    errorMessage,
    games,
    isLoading,
    loadLobbyData
  };
};
