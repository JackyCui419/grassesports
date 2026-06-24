<script setup lang="ts">
import { computed, ref } from "vue";
import type { PublicUser } from "../types/auth";
import type { ChatMessageSummary, GameInvitePayload } from "../types/chat";
import type { FriendListPayload } from "../types/friends";
import type { OfficialAvatar } from "../types/lobby";

const props = defineProps<{
  avatars: OfficialAvatar[];
  currentUser: PublicUser;
  errorMessage: string;
  friendState: FriendListPayload;
  isCreatingInvite: boolean;
  isJoiningInvite: boolean;
  isLoadingFriends: boolean;
  isLoadingMessages: boolean;
  isSending: boolean;
  messages: ChatMessageSummary[];
  realtimeNotice: string;
  selectedFriendId: string | null;
}>();

const emit = defineEmits<{
  inviteToGame: [friendId: string];
  joinInvite: [roomCode: string];
  refreshFriends: [];
  refreshMessages: [];
  selectFriend: [friendId: string];
  sendMessage: [content: string];
}>();

const draftMessage = ref("");

const selectedFriend = computed(() =>
  props.friendState.friends.find((friend) => friend.id === props.selectedFriendId) ?? null
);

const avatarUrl = (avatarId: string): string =>
  props.avatars.find((avatar) => avatar.id === avatarId)?.url ?? "";

const formatTime = (value: string): string =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));

const formatDateTime = (value: string): string =>
  new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit"
  }).format(new Date(value));

const formatInviteMode = (invite: GameInvitePayload): string =>
  `BO${invite.bo} · ${invite.winTarget} 胜结算`;

const handleSend = () => {
  const content = draftMessage.value.trim();

  if (!content) {
    return;
  }

  emit("sendMessage", content);
  draftMessage.value = "";
};
</script>

<template>
  <section class="chat-console">
    <header class="chat-hero">
      <div>
        <p class="screen-label">TEXT / 24H</p>
        <h1>聊天</h1>
      </div>
      <button type="button" :disabled="isLoadingFriends" @click="$emit('refreshFriends')">
        {{ isLoadingFriends ? "刷新中" : "刷新好友" }}
      </button>
    </header>

    <div v-if="errorMessage" class="notice" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" @click="$emit('refreshMessages')">重试</button>
    </div>

    <div class="chat-grid">
      <aside class="chat-sidebar">
        <div class="section-heading">
          <h2>会话</h2>
          <span>{{ friendState.friends.length }} 人</span>
        </div>

        <div v-if="!friendState.friends.length" class="chat-empty">
          先添加好友，再开始聊天
        </div>
        <div v-else class="chat-friend-list">
          <button
            v-for="friend in friendState.friends"
            :key="friend.id"
            type="button"
            :class="{ active: friend.id === selectedFriendId }"
            @click="$emit('selectFriend', friend.id)"
          >
            <img v-if="avatarUrl(friend.avatarId)" :src="avatarUrl(friend.avatarId)" alt="" />
            <span>{{ friend.nickname }}</span>
          </button>
        </div>
      </aside>

      <section class="chat-thread">
        <div v-if="selectedFriend" class="chat-thread-header">
          <span class="friend-identity">
            <img
              v-if="avatarUrl(selectedFriend.avatarId)"
              :src="avatarUrl(selectedFriend.avatarId)"
              alt=""
            />
            <b>{{ selectedFriend.nickname }}</b>
          </span>
          <div class="chat-thread-actions">
            <button
              type="button"
              class="secondary"
              :disabled="isLoadingMessages"
              @click="$emit('refreshMessages')"
            >
              {{ isLoadingMessages ? "同步中" : "同步" }}
            </button>
            <button
              type="button"
              :disabled="isCreatingInvite"
              @click="$emit('inviteToGame', selectedFriend.id)"
            >
              {{ isCreatingInvite ? "创建中" : "邀请对战" }}
            </button>
          </div>
        </div>

        <div v-if="!selectedFriend" class="chat-empty thread-empty">
          选择一个好友开始聊天
        </div>
        <template v-else>
          <p v-if="realtimeNotice" class="chat-realtime-note" role="status">{{ realtimeNotice }}</p>
          <div class="message-stream" aria-live="polite">
            <div v-if="isLoadingMessages" class="chat-empty">正在同步消息</div>
            <div v-else-if="!messages.length" class="chat-empty">还没有消息</div>
            <template v-else>
              <article
                v-for="message in messages"
                :key="message.id"
                class="message-bubble"
                :class="{ mine: message.senderId === currentUser.id }"
              >
                <span>{{ message.senderId === currentUser.id ? "我" : message.sender.nickname }}</span>
                <div
                  v-if="message.messageType === 'game_invite' && message.gameInvite"
                  class="game-invite-card"
                >
                  <div class="game-invite-header">
                    <p>对战邀请</p>
                    <strong>{{ message.gameInvite.gameName }}</strong>
                  </div>
                  <dl class="game-invite-meta">
                    <div>
                      <dt>规则</dt>
                      <dd>{{ formatInviteMode(message.gameInvite) }}</dd>
                    </div>
                    <div>
                      <dt>房间码</dt>
                      <dd>{{ message.gameInvite.roomCode }}</dd>
                    </div>
                    <div>
                      <dt>有效期</dt>
                      <dd>{{ formatDateTime(message.gameInvite.roomExpiresAt) }}</dd>
                    </div>
                  </dl>
                  <div class="game-invite-actions">
                    <span v-if="message.senderId === currentUser.id" class="game-invite-status">
                      等待好友加入
                    </span>
                    <button
                      v-else
                      type="button"
                      :disabled="isJoiningInvite"
                      @click="$emit('joinInvite', message.gameInvite.roomCode)"
                    >
                      {{ isJoiningInvite ? "加入中" : "加入房间" }}
                    </button>
                  </div>
                </div>
                <p v-else>{{ message.content }}</p>
                <small>{{ formatTime(message.createdAt) }} · 24 小时后过期</small>
              </article>
            </template>
          </div>

          <form class="chat-composer" @submit.prevent="handleSend">
            <input
              v-model="draftMessage"
              maxlength="500"
              placeholder="输入消息"
              type="text"
            />
            <button type="submit" :disabled="isSending || !draftMessage.trim()">
              {{ isSending ? "发送中" : "发送" }}
            </button>
          </form>
        </template>
      </section>
    </div>
  </section>
</template>
