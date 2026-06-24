<script setup lang="ts">
import { computed } from "vue";
import type { PublicUser } from "../types/auth";
import type { GameRoom, RoomParticipant } from "../types/lobby";
import type { RpsChoice, RpsMatchState } from "../types/rps";
import type { UserGameStats } from "../types/stats";
import RpsBattlePanel from "./RpsBattlePanel.vue";

const props = defineProps<{
  currentUser: PublicUser;
  errorMessage: string;
  isCreatingNextRoom: boolean;
  isLeaving: boolean;
  isLoadingStats: boolean;
  rpsErrorMessage: string;
  rpsState: RpsMatchState | null;
  room: GameRoom;
  socketStatus: string;
  stats: UserGameStats[];
  statsErrorMessage: string;
}>();

defineEmits<{
  chooseRps: [choice: RpsChoice];
  createNextRoom: [];
  leaveRoom: [];
  reconnectRps: [];
  refreshRoom: [];
  returnToLobby: [];
}>();

const avatarUrl = (avatarId: string) => `/official-avatars/${avatarId}.jpg`;

const formatTime = (value: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));

const isCurrentUser = (player: RoomParticipant | null) => player?.userId === props.currentUser.id;

const displayRoom = computed(() => props.rpsState?.room ?? props.room);
</script>

<template>
  <section class="waiting-room" aria-labelledby="waiting-room-title">
    <header class="waiting-room-header">
      <div>
        <p class="eyebrow">Waiting room</p>
        <h1 id="waiting-room-title">{{ displayRoom.gameName }}</h1>
      </div>
      <div class="waiting-room-actions">
        <button type="button" class="secondary-button" @click="$emit('refreshRoom')">刷新</button>
        <button type="button" class="secondary-button" @click="$emit('reconnectRps')">重连</button>
        <button type="button" class="secondary-button" :disabled="isLeaving" @click="$emit('leaveRoom')">
          {{ isLeaving ? "退出中" : "退出房间" }}
        </button>
      </div>
    </header>

    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
    <p v-if="rpsErrorMessage" class="form-error" role="alert">{{ rpsErrorMessage }}</p>

    <div class="waiting-table">
      <article class="player-seat">
        <span class="screen-label">Host</span>
        <img :src="avatarUrl(displayRoom.host.avatarId)" alt="" />
        <h2>{{ displayRoom.host.nickname }}</h2>
        <p>{{ isCurrentUser(displayRoom.host) ? "你创建了这个房间" : "房主正在等待开局" }}</p>
      </article>

      <div class="match-console">
        <span class="screen-label">{{ displayRoom.roomType === "private" ? "Private" : "Public" }}</span>
        <strong>BO{{ displayRoom.config.bo }}</strong>
        <p>先赢 {{ displayRoom.config.winTarget }} 局，每回合 {{ displayRoom.config.roundSeconds }} 秒。</p>
        <div class="room-code-display">
          <span>{{ displayRoom.roomType === "private" ? "房间码" : "大厅状态" }}</span>
          <b>{{ displayRoom.roomCode ?? "公开可见" }}</b>
        </div>
        <small>
          {{
            displayRoom.guest
              ? "双方已到齐，实时对战已接入。"
              : `等待对手到 ${formatTime(displayRoom.joinDeadlineAt)}`
          }}
        </small>
      </div>

      <article class="player-seat" :class="{ empty: !displayRoom.guest }">
        <span class="screen-label">Guest</span>
        <template v-if="displayRoom.guest">
          <img :src="avatarUrl(displayRoom.guest.avatarId)" alt="" />
          <h2>{{ displayRoom.guest.nickname }}</h2>
          <p>{{ isCurrentUser(displayRoom.guest) ? "你已加入房间" : "对手已加入" }}</p>
        </template>
        <template v-else>
          <div class="empty-avatar" aria-hidden="true">?</div>
          <h2>等待对手</h2>
          <p>朋友可从大厅进入，或使用房间码加入。</p>
        </template>
      </article>
    </div>

    <RpsBattlePanel
      v-if="rpsState"
      :current-user="currentUser"
      :is-loading-stats="isLoadingStats"
      :is-creating-next-room="isCreatingNextRoom"
      :socket-status="socketStatus"
      :stats="stats"
      :stats-error-message="statsErrorMessage"
      :state="rpsState"
      @choose="$emit('chooseRps', $event)"
      @create-next-room="$emit('createNextRoom')"
      @return-to-lobby="$emit('returnToLobby')"
    />
  </section>
</template>
