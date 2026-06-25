<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AdminConsole from "./components/AdminConsole.vue";
import AuthPage from "./components/AuthPage.vue";
import ChatPanel from "./components/ChatPanel.vue";
import CreateRoomPanel from "./components/CreateRoomPanel.vue";
import FeedbackPanel from "./components/FeedbackPanel.vue";
import FriendsPanel from "./components/FriendsPanel.vue";
import LobbyHero from "./components/LobbyHero.vue";
import ProfilePanel from "./components/ProfilePanel.vue";
import PublicRoomsPreview from "./components/PublicRoomsPreview.vue";
import RoomWaitingView from "./components/RoomWaitingView.vue";
import { useAdminOverview } from "./composables/useAdminOverview";
import { useAuthSession } from "./composables/useAuthSession";
import { useFriendChat } from "./composables/useFriendChat";
import { useFriends } from "./composables/useFriends";
import { useFeedback } from "./composables/useFeedback";
import { useLobbyData } from "./composables/useLobbyData";
import { useProfile } from "./composables/useProfile";
import { useRooms } from "./composables/useRooms";
import { useRpsSocket } from "./composables/useRpsSocket";
import { useStats } from "./composables/useStats";
import type { CreateFeedbackInput } from "./types/feedback";
import type { CreateRoomInput, Game } from "./types/lobby";

const { avatars, enabledGame, errorMessage, games, isLoading, loadLobbyData } = useLobbyData();
const {
  authError,
  clearSession,
  currentUser,
  isCheckingSession,
  isSubmittingAuth,
  login,
  register,
  token,
  updateCurrentUser
} = useAuthSession();
const {
  clearCurrentRoom,
  createRoom,
  currentRoom,
  isCreatingRoom,
  isJoiningRoom,
  isLeavingRoom,
  isLoadingRooms,
  joinRoom,
  joinRoomByCode,
  leaveCurrentRoom,
  loadPublicRooms,
  publicRooms,
  refreshCurrentRoom,
  roomErrorMessage
} = useRooms();
const {
  choose: chooseRps,
  reconnect: reconnectRps,
  rpsErrorMessage,
  rpsState,
  socketStatus
} = useRpsSocket({
  room: currentRoom,
  token
});
const {
  isLoadingStats,
  loadMyStats,
  statsErrorMessage,
  userStats
} = useStats();
const {
  adminErrorMessage,
  adminOverview,
  isLoadingAdmin,
  loadAdminOverview
} = useAdminOverview();
const {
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
} = useFriends();
const {
  chatErrorMessage,
  chatMessages,
  chatRealtimeNotice,
  clearChat,
  clearChatRealtimeNotice,
  connectChatRealtime,
  disconnectChatRealtime,
  isLoadingChat,
  isSendingChatMessage,
  loadFriendMessages,
  sendFriendGameInvite,
  sendFriendMessage
} = useFriendChat();
const {
  isSavingProfile,
  profileErrorMessage,
  saveProfile
} = useProfile();
const {
  clearFeedbackMessages,
  feedbackErrorMessage,
  feedbackSuccessMessage,
  isSubmittingFeedback,
  submitFeedback
} = useFeedback();

const activeView = ref<"admin" | "chat" | "friends" | "lobby" | "profile">("lobby");
const isCreateRoomOpen = ref(false);
const isFeedbackOpen = ref(false);
const pendingInviteFriendId = ref<string | null>(null);
const selectedChatFriendId = ref<string | null>(null);
const selectedRoomGame = ref<Game | null>(null);
const isCreatingInvite = computed(() => Boolean(pendingInviteFriendId.value) && (isCreatingRoom.value || isSendingChatMessage.value));
const chatPanelErrorMessage = computed(() => chatErrorMessage.value || roomErrorMessage.value);

const showLobby = () => {
  activeView.value = "lobby";
};

const showAdmin = () => {
  activeView.value = "admin";
};

const showFriends = () => {
  activeView.value = "friends";
};

const showChat = () => {
  activeView.value = "chat";
};

const showProfile = () => {
  activeView.value = "profile";
};

const openFeedback = () => {
  clearFeedbackMessages();
  isFeedbackOpen.value = true;
};

const closeFeedback = () => {
  isFeedbackOpen.value = false;
};

const openCreateRoom = (game?: Game | null) => {
  clearCurrentRoom();
  activeView.value = "lobby";
  pendingInviteFriendId.value = null;
  selectedRoomGame.value = game ?? enabledGame.value;
  isCreateRoomOpen.value = true;
};

const openInviteRoom = (friendId: string) => {
  clearCurrentRoom();
  pendingInviteFriendId.value = friendId;
  selectedRoomGame.value = enabledGame.value;
  isCreateRoomOpen.value = true;
};

const closeCreateRoom = () => {
  pendingInviteFriendId.value = null;
  isCreateRoomOpen.value = false;
};

const handleCreateRoom = async (input: CreateRoomInput) => {
  if (!token.value) {
    return;
  }

  const inviteFriendId = pendingInviteFriendId.value;
  const room = await createRoom(token.value, input);

  if (room) {
    closeCreateRoom();

    if (inviteFriendId) {
      selectedChatFriendId.value = inviteFriendId;
      await sendFriendGameInvite(token.value, inviteFriendId, room.id);
    }
  }
};

const handleJoinRoom = async (roomId: string) => {
  if (!token.value) {
    return;
  }

  await joinRoom(token.value, roomId);
};

const handleJoinByCode = async (roomCode: string) => {
  if (!token.value) {
    return;
  }

  await joinRoomByCode(token.value, roomCode);
};

const handleJoinInvite = async (roomCode: string) => {
  if (!token.value) {
    return;
  }

  await joinRoomByCode(token.value, roomCode);
};

const handleRefreshCurrentRoom = async () => {
  if (!token.value) {
    return;
  }

  await refreshCurrentRoom(token.value);
};

const handleLeaveRoom = async () => {
  if (!token.value) {
    return;
  }

  await leaveCurrentRoom(token.value);
};

const handleReturnToLobby = async () => {
  clearCurrentRoom();
  activeView.value = "lobby";
  await loadPublicRooms();
};

const handleCreateNextRoom = async () => {
  if (!token.value || !currentRoom.value) {
    return;
  }

  const sourceRoom = rpsState.value?.room ?? currentRoom.value;

  await createRoom(token.value, {
    bo: sourceRoom.config.bo,
    gameId: sourceRoom.gameId,
    roomType: sourceRoom.roomType
  });
};

const handleRefreshAdmin = async () => {
  if (!token.value) {
    return;
  }

  await loadAdminOverview(token.value);
};

const handleRefreshFriends = async () => {
  if (!token.value) {
    return;
  }

  await loadFriends(token.value);
};

const handleSearchFriends = async (nickname: string) => {
  if (!token.value) {
    return;
  }

  await searchFriends(token.value, nickname);
};

const handleSendFriendRequest = async (targetUserId: string) => {
  if (!token.value) {
    return;
  }

  await sendFriendRequest(token.value, targetUserId);
};

const handleAcceptFriendRequest = async (requestId: string) => {
  if (!token.value) {
    return;
  }

  await acceptFriendRequest(token.value, requestId);
};

const handleSelectChatFriend = async (friendId: string) => {
  selectedChatFriendId.value = friendId;
  clearChatRealtimeNotice();

  if (!token.value) {
    return;
  }

  await loadFriendMessages(token.value, friendId);
};

const handleRefreshChatMessages = async () => {
  if (!token.value || !selectedChatFriendId.value) {
    return;
  }

  await loadFriendMessages(token.value, selectedChatFriendId.value);
};

const handleSendChatMessage = async (content: string) => {
  if (!token.value || !selectedChatFriendId.value) {
    return;
  }

  await sendFriendMessage(token.value, selectedChatFriendId.value, content);
};

const handleRefreshProfileStats = async () => {
  if (!token.value) {
    return;
  }

  await loadMyStats(token.value);
};

const handleSaveProfile = async (input: { avatarId?: string; nickname?: string }) => {
  if (!token.value) {
    return;
  }

  const user = await saveProfile(token.value, input);

  if (user) {
    updateCurrentUser(user);
  }
};

const handleSubmitFeedback = async (input: CreateFeedbackInput) => {
  if (!token.value) {
    return;
  }

  const feedback = await submitFeedback(token.value, {
    ...input,
    pagePath: currentRoom.value ? `room:${currentRoom.value.gameKey}` : activeView.value
  });

  if (feedback) {
    await handleRefreshAdmin();
  }
};

const handleLogout = () => {
  activeView.value = "lobby";
  selectedChatFriendId.value = null;
  clearChat();
  disconnectChatRealtime();
  clearSession();
};

watch(
  () => [rpsState.value?.phase, rpsState.value?.room.id, token.value],
  async ([phase, roomId, nextToken]) => {
    if (phase !== "finished" || !roomId || !nextToken) {
      return;
    }

    await loadMyStats(nextToken);
  }
);

watch(
  () => [token.value, currentUser.value?.id],
  ([nextToken, userId]) => {
    if (!nextToken || !userId) {
      disconnectChatRealtime();
      return;
    }

    connectChatRealtime(nextToken, userId, () => selectedChatFriendId.value);
  },
  { immediate: true }
);

watch(
  () => [activeView.value, token.value],
  async ([view, nextToken]) => {
    if (view !== "admin" || !nextToken) {
      return;
    }

    await loadAdminOverview(nextToken);
  }
);

watch(
  () => [activeView.value, token.value],
  async ([view, nextToken]) => {
    if (view !== "friends" || !nextToken) {
      return;
    }

    await loadFriends(nextToken);
  }
);

watch(
  () => [activeView.value, token.value],
  async ([view, nextToken]) => {
    if (view !== "chat" || !nextToken) {
      return;
    }

    await loadFriends(nextToken);
  }
);

watch(
  () => [activeView.value, token.value],
  async ([view, nextToken]) => {
    if (view !== "profile" || !nextToken) {
      return;
    }

    await loadMyStats(nextToken);
  }
);
</script>

<template>
  <main v-if="isCheckingSession" class="auth-shell">
    <section class="auth-panel">
      <p class="eyebrow">Session</p>
      <h1>正在进入大厅</h1>
      <p>正在确认登录状态。</p>
    </section>
  </main>

  <AuthPage
    v-else-if="!currentUser"
    :avatars="avatars"
    :error-message="authError"
    :is-submitting="isSubmittingAuth"
    @login="login"
    @register="register"
  />

  <main v-else class="app-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="返回游戏大厅">
        <span class="brand-mark">BO</span>
        <span>草地电竞小游戏</span>
      </a>
      <nav aria-label="主导航">
        <button type="button" :class="{ active: activeView === 'lobby' }" @click="showLobby">大厅</button>
        <button type="button" :class="{ active: activeView === 'admin' }" @click="showAdmin">管理</button>
        <button type="button" :class="{ active: activeView === 'friends' }" @click="showFriends">好友</button>
        <button type="button" :class="{ active: activeView === 'chat' }" @click="showChat">聊天</button>
        <button type="button" :class="{ active: activeView === 'profile' }" @click="showProfile">个人</button>
      </nav>
      <div v-if="currentUser" class="session-chip">
        <span>{{ currentUser.nickname }}</span>
        <button type="button" class="chip-feedback" @click="openFeedback">反馈</button>
        <button type="button" @click="handleLogout">退出</button>
      </div>
    </header>

    <div v-if="errorMessage" class="notice" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" @click="loadLobbyData">重试</button>
    </div>

    <RoomWaitingView
      v-if="currentRoom"
      :current-user="currentUser"
      :error-message="roomErrorMessage"
      :is-leaving="isLeavingRoom"
      :is-creating-next-room="isCreatingRoom"
      :is-loading-stats="isLoadingStats"
      :rps-error-message="rpsErrorMessage"
      :rps-state="rpsState"
      :room="currentRoom"
      :socket-status="socketStatus"
      :stats="userStats"
      :stats-error-message="statsErrorMessage"
      @choose-rps="chooseRps"
      @create-next-room="handleCreateNextRoom"
      @leave-room="handleLeaveRoom"
      @reconnect-rps="reconnectRps"
      @refresh-room="handleRefreshCurrentRoom"
      @return-to-lobby="handleReturnToLobby"
    />

    <AdminConsole
      v-else-if="activeView === 'admin'"
      :avatars="avatars"
      :error-message="adminErrorMessage"
      :is-loading="isLoadingAdmin"
      :overview="adminOverview"
      @refresh="handleRefreshAdmin"
    />

    <FriendsPanel
      v-else-if="activeView === 'friends'"
      :avatars="avatars"
      :error-message="friendErrorMessage"
      :friend-state="friendState"
      :is-action-pending="isFriendActionPending"
      :is-loading="isLoadingFriends"
      :is-searching="isSearchingFriends"
      :search-results="friendSearchResults"
      @accept-request="handleAcceptFriendRequest"
      @refresh="handleRefreshFriends"
      @search="handleSearchFriends"
      @send-request="handleSendFriendRequest"
    />

    <ChatPanel
      v-else-if="activeView === 'chat'"
      :avatars="avatars"
      :current-user="currentUser"
      :error-message="chatPanelErrorMessage"
      :friend-state="friendState"
      :is-creating-invite="isCreatingInvite"
      :is-joining-invite="isJoiningRoom"
      :is-loading-friends="isLoadingFriends"
      :is-loading-messages="isLoadingChat"
      :is-sending="isSendingChatMessage"
      :messages="chatMessages"
      :realtime-notice="chatRealtimeNotice"
      :selected-friend-id="selectedChatFriendId"
      @invite-to-game="openInviteRoom"
      @join-invite="handleJoinInvite"
      @refresh-friends="handleRefreshFriends"
      @refresh-messages="handleRefreshChatMessages"
      @select-friend="handleSelectChatFriend"
      @send-message="handleSendChatMessage"
    />

    <ProfilePanel
      v-else-if="activeView === 'profile'"
      :avatars="avatars"
      :error-message="profileErrorMessage"
      :is-loading-stats="isLoadingStats"
      :is-saving="isSavingProfile"
      :stats="userStats"
      :stats-error-message="statsErrorMessage"
      :user="currentUser"
      @refresh-stats="handleRefreshProfileStats"
      @save="handleSaveProfile"
    />

    <template v-else>
      <LobbyHero
        :game="enabledGame"
        :is-joining="isJoiningRoom"
        :is-loading="isLoading"
        @create-room="openCreateRoom"
        @join-by-code="handleJoinByCode"
      />
      <PublicRoomsPreview
        :error-message="roomErrorMessage"
        :is-joining="isJoiningRoom"
        :is-loading="isLoadingRooms"
        :rooms="publicRooms"
        @create-room="openCreateRoom"
        @join-room="handleJoinRoom"
        @refresh-rooms="loadPublicRooms"
      />
    </template>

    <CreateRoomPanel
      v-if="isCreateRoomOpen && !currentRoom"
      :error-message="roomErrorMessage"
      :forced-room-type="pendingInviteFriendId ? 'private' : null"
      :game="selectedRoomGame"
      :is-submitting="isCreatingRoom"
      @create="handleCreateRoom"
      @close="closeCreateRoom"
    />

    <FeedbackPanel
      v-if="isFeedbackOpen"
      :error-message="feedbackErrorMessage"
      :is-submitting="isSubmittingFeedback"
      :success-message="feedbackSuccessMessage"
      @close="closeFeedback"
      @submit="handleSubmitFeedback"
    />
  </main>
</template>
