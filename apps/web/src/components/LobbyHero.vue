<script setup lang="ts">
import { ref } from "vue";
import type { Game } from "../types/lobby";

const props = defineProps<{
  game: Game | null;
  isJoining: boolean;
  isLoading: boolean;
}>();

const emit = defineEmits<{
  createRoom: [];
  joinByCode: [roomCode: string];
}>();

const roomCode = ref("");

const submitRoomCode = () => {
  const normalizedCode = roomCode.value.trim();

  if (!/^\d{6}$/.test(normalizedCode) || props.isJoining) {
    return;
  }

  emit("joinByCode", normalizedCode);
};
</script>

<template>
  <section class="lobby-hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="eyebrow">Grass esports</p>
      <h1 id="hero-title">石头剪刀布</h1>
      <p class="hero-text">
        创建公开房或私密房，选择 BO 规则，和朋友 15 秒内出拳。
      </p>

      <div class="hero-actions">
        <button type="button" @click="$emit('createRoom')">创建房间</button>
        <form class="room-code-form" @submit.prevent="submitRoomCode">
          <input
            v-model="roomCode"
            aria-label="输入 6 位房间码"
            inputmode="numeric"
            maxlength="6"
            pattern="\\d{6}"
            placeholder="房间码"
            type="text"
          />
          <button type="submit" class="secondary" :disabled="isJoining || roomCode.trim().length !== 6">
            加入
          </button>
        </form>
      </div>
    </div>

    <div class="game-summary" aria-live="polite">
      <span class="screen-label">{{ isLoading ? "加载大厅" : "当前游戏" }}</span>
      <h2>{{ game?.name ?? "准备中" }}</h2>
      <p>{{ game?.description ?? "正在读取游戏配置。" }}</p>

      <div class="summary-grid">
        <div>
          <span>人数</span>
          <strong>2 人</strong>
        </div>
        <div>
          <span>默认</span>
          <strong>BO3</strong>
        </div>
        <div>
          <span>回合</span>
          <strong>15 秒</strong>
        </div>
      </div>
    </div>
  </section>
</template>
