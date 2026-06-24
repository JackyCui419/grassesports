import { ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { PublicUser } from "../types/auth";
import type { FriendListPayload } from "../types/friends";

const emptyFriendList = (): FriendListPayload => ({
  friends: [],
  incomingRequests: [],
  outgoingRequests: []
});

export const useFriends = () => {
  const friendErrorMessage = ref("");
  const friendSearchResults = ref<PublicUser[]>([]);
  const friendState = ref<FriendListPayload>(emptyFriendList());
  const isFriendActionPending = ref(false);
  const isLoadingFriends = ref(false);
  const isSearchingFriends = ref(false);

  const loadFriends = async (token: string) => {
    isLoadingFriends.value = true;
    friendErrorMessage.value = "";

    try {
      friendState.value = await apiClient.getFriends(token);
    } catch (error) {
      friendErrorMessage.value = error instanceof Error ? error.message : "好友数据加载失败。";
    } finally {
      isLoadingFriends.value = false;
    }
  };

  const searchFriends = async (token: string, nickname: string) => {
    isSearchingFriends.value = true;
    friendErrorMessage.value = "";

    try {
      friendSearchResults.value = await apiClient.searchFriends(token, nickname);
    } catch (error) {
      friendErrorMessage.value = error instanceof Error ? error.message : "搜索用户失败。";
    } finally {
      isSearchingFriends.value = false;
    }
  };

  const sendFriendRequest = async (token: string, targetUserId: string) => {
    isFriendActionPending.value = true;
    friendErrorMessage.value = "";

    try {
      await apiClient.sendFriendRequest(token, targetUserId);
      await loadFriends(token);
    } catch (error) {
      friendErrorMessage.value = error instanceof Error ? error.message : "好友申请发送失败。";
    } finally {
      isFriendActionPending.value = false;
    }
  };

  const acceptFriendRequest = async (token: string, requestId: string) => {
    isFriendActionPending.value = true;
    friendErrorMessage.value = "";

    try {
      friendState.value = await apiClient.acceptFriendRequest(token, requestId);
    } catch (error) {
      friendErrorMessage.value = error instanceof Error ? error.message : "好友申请处理失败。";
    } finally {
      isFriendActionPending.value = false;
    }
  };

  return {
    acceptFriendRequest,
    friendErrorMessage,
    friendSearchResults,
    friendState,
    isFriendActionPending,
    isLoadingFriends,
    isSearchingFriends,
    loadFriends,
    searchFriends,
    sendFriendRequest
  };
};
