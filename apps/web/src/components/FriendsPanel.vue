<script setup lang="ts">
import { computed, ref } from "vue";
import type { PublicUser } from "../types/auth";
import type { FriendListPayload } from "../types/friends";
import type { OfficialAvatar } from "../types/lobby";

const props = defineProps<{
  avatars: OfficialAvatar[];
  errorMessage: string;
  friendState: FriendListPayload;
  isActionPending: boolean;
  isLoading: boolean;
  isSearching: boolean;
  searchResults: PublicUser[];
}>();

const emit = defineEmits<{
  acceptRequest: [requestId: string];
  refresh: [];
  search: [nickname: string];
  sendRequest: [targetUserId: string];
}>();

const searchNickname = ref("");

const avatarUrl = (avatarId: string): string =>
  props.avatars.find((avatar) => avatar.id === avatarId)?.url ?? "";

const relatedUserIds = computed(() => {
  const ids = new Set<string>();

  props.friendState.friends.forEach((friend) => ids.add(friend.id));
  props.friendState.incomingRequests.forEach((request) => ids.add(request.requester.id));
  props.friendState.outgoingRequests.forEach((request) => ids.add(request.recipient.id));

  return ids;
});

const relationLabel = (userId: string): string => {
  if (props.friendState.friends.some((friend) => friend.id === userId)) {
    return "已是好友";
  }

  if (props.friendState.incomingRequests.some((request) => request.requester.id === userId)) {
    return "待你处理";
  }

  if (props.friendState.outgoingRequests.some((request) => request.recipient.id === userId)) {
    return "已申请";
  }

  return "加好友";
};

const handleSearch = () => {
  emit("search", searchNickname.value);
};
</script>

<template>
  <section class="friends-console">
    <header class="friends-hero">
      <div>
        <p class="screen-label">SQUAD / SOCIAL</p>
        <h1>好友</h1>
      </div>
      <button type="button" :disabled="isLoading" @click="$emit('refresh')">
        {{ isLoading ? "刷新中" : "刷新" }}
      </button>
    </header>

    <div v-if="errorMessage" class="notice" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" @click="$emit('refresh')">重试</button>
    </div>

    <div class="friends-grid">
      <section class="friends-panel">
        <div class="section-heading">
          <h2>找人</h2>
          <span>{{ searchResults.length }} 个结果</span>
        </div>

        <form class="friend-search-form" @submit.prevent="handleSearch">
          <input
            v-model.trim="searchNickname"
            maxlength="16"
            placeholder="输入昵称"
            type="search"
          />
          <button type="submit" :disabled="isSearching || !searchNickname">
            {{ isSearching ? "搜索中" : "搜索" }}
          </button>
        </form>

        <div v-if="!searchResults.length" class="friend-empty">输入昵称搜索用户</div>
        <div v-else class="friend-stack">
          <article v-for="user in searchResults" :key="user.id" class="friend-row">
            <span class="friend-identity">
              <img v-if="avatarUrl(user.avatarId)" :src="avatarUrl(user.avatarId)" alt="" />
              <b>{{ user.nickname }}</b>
            </span>
            <button
              type="button"
              :class="{ secondary: relatedUserIds.has(user.id) }"
              :disabled="isActionPending || relatedUserIds.has(user.id)"
              @click="$emit('sendRequest', user.id)"
            >
              {{ relationLabel(user.id) }}
            </button>
          </article>
        </div>

        <div class="friend-section">
          <div class="section-heading compact">
            <h3>收到的申请</h3>
            <span>{{ friendState.incomingRequests.length }}</span>
          </div>

          <div v-if="!friendState.incomingRequests.length" class="friend-empty">暂无申请</div>
          <div v-else class="friend-stack">
            <article
              v-for="request in friendState.incomingRequests"
              :key="request.id"
              class="friend-row"
            >
              <span class="friend-identity">
                <img
                  v-if="avatarUrl(request.requester.avatarId)"
                  :src="avatarUrl(request.requester.avatarId)"
                  alt=""
                />
                <b>{{ request.requester.nickname }}</b>
              </span>
              <button
                type="button"
                :disabled="isActionPending"
                @click="$emit('acceptRequest', request.id)"
              >
                接受
              </button>
            </article>
          </div>
        </div>
      </section>

      <section class="friends-panel">
        <div class="section-heading">
          <h2>名单</h2>
          <span>{{ friendState.friends.length }} 人</span>
        </div>

        <div v-if="!friendState.friends.length" class="friend-empty">还没有好友</div>
        <div v-else class="friend-card-grid">
          <article v-for="friend in friendState.friends" :key="friend.id" class="friend-card">
            <img v-if="avatarUrl(friend.avatarId)" :src="avatarUrl(friend.avatarId)" alt="" />
            <div>
              <b>{{ friend.nickname }}</b>
              <span>好友</span>
            </div>
          </article>
        </div>

        <div class="friend-section">
          <div class="section-heading compact">
            <h3>发出的申请</h3>
            <span>{{ friendState.outgoingRequests.length }}</span>
          </div>

          <div v-if="!friendState.outgoingRequests.length" class="friend-empty">暂无待处理申请</div>
          <div v-else class="friend-stack">
            <article
              v-for="request in friendState.outgoingRequests"
              :key="request.id"
              class="friend-row"
            >
              <span class="friend-identity">
                <img
                  v-if="avatarUrl(request.recipient.avatarId)"
                  :src="avatarUrl(request.recipient.avatarId)"
                  alt=""
                />
                <b>{{ request.recipient.nickname }}</b>
              </span>
              <span class="friend-pending">等待中</span>
            </article>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>
