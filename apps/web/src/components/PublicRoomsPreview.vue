<script setup lang="ts">
import type { PublicRoom } from "../types/lobby";

defineProps<{
  errorMessage: string;
  isJoining: boolean;
  isLoading: boolean;
  rooms: PublicRoom[];
}>();

defineEmits<{
  createRoom: [];
  joinRoom: [roomId: string];
  refreshRooms: [];
}>();

const avatarUrl = (avatarId: string) => `/official-avatars/${avatarId}.jpg`;

const formatTime = (value: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
</script>

<template>
  <section class="public-rooms" aria-labelledby="public-rooms-title">
    <div class="section-heading">
      <div>
        <p class="eyebrow">Public rooms</p>
        <h2 id="public-rooms-title">公开房间</h2>
      </div>
      <div class="section-actions">
        <button type="button" class="secondary-button" @click="$emit('refreshRooms')">刷新</button>
        <button type="button" class="secondary-button" @click="$emit('createRoom')">创建房间</button>
      </div>
    </div>

    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

    <div v-if="isLoading" class="empty-rooms" aria-live="polite">
      <div>
        <strong>正在读取公开房间</strong>
        <p>大厅马上回来。</p>
      </div>
      <div class="room-card-preview" aria-hidden="true">
        <span>...</span>
        <span>同步中</span>
      </div>
    </div>

    <div v-else-if="rooms.length === 0" class="empty-rooms">
      <div>
        <strong>还没有公开房间</strong>
        <p>创建一个 BO3 或 BO5 房间，朋友可以从大厅直接进入。</p>
      </div>
      <div class="room-card-preview" aria-hidden="true">
        <span>BO3</span>
        <span>等待 1 人</span>
      </div>
    </div>

    <div v-else class="public-room-list">
      <article v-for="room in rooms" :key="room.id" class="public-room-card">
        <header class="public-room-card-header">
          <img :src="avatarUrl(room.host.avatarId)" alt="" />
          <div>
            <span class="screen-label">{{ room.gameName }}</span>
            <h3>{{ room.host.nickname }}</h3>
          </div>
        </header>
        <div class="public-room-meta">
          <span>BO{{ room.config.bo }}</span>
          <span>先赢 {{ room.config.winTarget }}</span>
          <span>{{ room.currentPlayers }}/{{ room.maxPlayers }}</span>
        </div>
        <footer class="public-room-card-actions">
          <p>等待到 {{ formatTime(room.joinDeadlineAt) }}</p>
          <button
            type="button"
            class="secondary-button"
            :disabled="isJoining"
            @click="$emit('joinRoom', room.id)"
          >
            进入房间
          </button>
        </footer>
      </article>
    </div>
  </section>
</template>
