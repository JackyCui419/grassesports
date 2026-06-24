import { onBeforeUnmount, ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { ChatMessageSummary, ChatServerMessage } from "../types/chat";

const createChatSocketUrl = (token: string): string => {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws/chat?token=${encodeURIComponent(token)}`;
};

export const useFriendChat = () => {
  const chatErrorMessage = ref("");
  const chatMessages = ref<ChatMessageSummary[]>([]);
  const chatRealtimeNotice = ref("");
  const isLoadingChat = ref(false);
  const isSendingChatMessage = ref(false);
  let chatSocket: WebSocket | null = null;

  const appendMessage = (message: ChatMessageSummary) => {
    if (chatMessages.value.some((currentMessage) => currentMessage.id === message.id)) {
      return;
    }

    chatMessages.value = [...chatMessages.value, message];
  };

  const clearChat = () => {
    chatErrorMessage.value = "";
    chatMessages.value = [];
    chatRealtimeNotice.value = "";
  };

  const clearChatRealtimeNotice = () => {
    chatRealtimeNotice.value = "";
  };

  const disconnectChatRealtime = () => {
    if (!chatSocket) {
      return;
    }

    chatSocket.close();
    chatSocket = null;
  };

  const connectChatRealtime = (
    token: string,
    currentUserId: string,
    getSelectedFriendId: () => string | null
  ) => {
    disconnectChatRealtime();
    chatSocket = new WebSocket(createChatSocketUrl(token));

    chatSocket.addEventListener("message", (event) => {
      const payload = JSON.parse(event.data) as ChatServerMessage;

      if (payload.type === "chat:ready") {
        return;
      }

      if (payload.type === "error") {
        chatErrorMessage.value = payload.message;
        return;
      }

      const message = payload.message;
      const peerId = message.senderId === currentUserId ? message.recipientId : message.senderId;

      if (peerId === getSelectedFriendId()) {
        appendMessage(message);
        return;
      }

      if (message.senderId !== currentUserId) {
        chatRealtimeNotice.value = `${message.sender.nickname} 发来新消息`;
      }
    });

    chatSocket.addEventListener("error", () => {
      chatErrorMessage.value = "聊天实时连接失败。";
    });
  };

  const loadFriendMessages = async (token: string, friendId: string) => {
    isLoadingChat.value = true;
    chatErrorMessage.value = "";
    chatRealtimeNotice.value = "";

    try {
      const payload = await apiClient.getFriendMessages(token, friendId);
      chatMessages.value = payload.messages;
    } catch (error) {
      chatErrorMessage.value = error instanceof Error ? error.message : "聊天记录加载失败。";
    } finally {
      isLoadingChat.value = false;
    }
  };

  const sendFriendMessage = async (token: string, friendId: string, content: string) => {
    isSendingChatMessage.value = true;
    chatErrorMessage.value = "";

    try {
      const message = await apiClient.sendFriendMessage(token, friendId, content);
      appendMessage(message);
    } catch (error) {
      chatErrorMessage.value = error instanceof Error ? error.message : "消息发送失败。";
    } finally {
      isSendingChatMessage.value = false;
    }
  };

  const sendFriendGameInvite = async (token: string, friendId: string, roomId: string) => {
    isSendingChatMessage.value = true;
    chatErrorMessage.value = "";

    try {
      const message = await apiClient.sendFriendGameInvite(token, friendId, roomId);
      appendMessage(message);
    } catch (error) {
      chatErrorMessage.value = error instanceof Error ? error.message : "邀请发送失败。";
    } finally {
      isSendingChatMessage.value = false;
    }
  };

  onBeforeUnmount(disconnectChatRealtime);

  return {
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
  };
};
