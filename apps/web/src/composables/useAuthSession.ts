import { onMounted, ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { AuthCredentials, PublicUser, RegisterInput } from "../types/auth";

const storageKey = "grass-esports-token";

export const useAuthSession = () => {
  const token = ref<string | null>(localStorage.getItem(storageKey));
  const currentUser = ref<PublicUser | null>(null);
  const isCheckingSession = ref(Boolean(token.value));
  const isSubmittingAuth = ref(false);
  const authError = ref("");

  const setSession = (nextToken: string, user: PublicUser) => {
    token.value = nextToken;
    currentUser.value = user;
    localStorage.setItem(storageKey, nextToken);
  };

  const clearSession = () => {
    token.value = null;
    currentUser.value = null;
    localStorage.removeItem(storageKey);
  };

  const updateCurrentUser = (user: PublicUser) => {
    currentUser.value = user;
  };

  const restoreSession = async () => {
    if (!token.value) {
      isCheckingSession.value = false;
      return;
    }

    try {
      currentUser.value = await apiClient.getMe(token.value);
    } catch {
      clearSession();
    } finally {
      isCheckingSession.value = false;
    }
  };

  const login = async (input: AuthCredentials) => {
    isSubmittingAuth.value = true;
    authError.value = "";

    try {
      const result = await apiClient.login(input);
      setSession(result.token, result.user);
    } catch (error) {
      authError.value = error instanceof Error ? error.message : "登录失败。";
    } finally {
      isSubmittingAuth.value = false;
    }
  };

  const register = async (input: RegisterInput) => {
    isSubmittingAuth.value = true;
    authError.value = "";

    try {
      const result = await apiClient.register(input);
      setSession(result.token, result.user);
    } catch (error) {
      authError.value = error instanceof Error ? error.message : "注册失败。";
    } finally {
      isSubmittingAuth.value = false;
    }
  };

  onMounted(restoreSession);

  return {
    authError,
    clearSession,
    currentUser,
    isCheckingSession,
    isSubmittingAuth,
    login,
    register,
    token,
    updateCurrentUser
  };
};
