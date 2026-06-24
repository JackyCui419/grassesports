<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { BoRule, CreateRoomInput, Game, RoomType } from "../types/lobby";

const props = defineProps<{
  errorMessage: string;
  forcedRoomType?: RoomType | null;
  game: Game | null;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  close: [];
  create: [input: CreateRoomInput];
}>();

const roomType = ref<RoomType>("public");
const bo = ref<BoRule>(3);

watch(
  () => props.forcedRoomType,
  (nextRoomType) => {
    if (nextRoomType) {
      roomType.value = nextRoomType;
    }
  },
  { immediate: true }
);

const effectiveRoomType = computed(() => props.forcedRoomType ?? roomType.value);
const winTarget = computed(() => Math.floor(bo.value / 2) + 1);
const selectedGameName = computed(() => props.game?.name ?? "石头剪刀布");

const boOptions: BoRule[] = [1, 3, 5, 7, 9, 11];

const handleCreateRoom = () => {
  if (!props.game || props.isSubmitting) {
    return;
  }

  emit("create", {
    bo: bo.value,
    gameId: props.game.id,
    roomType: effectiveRoomType.value
  });
};
</script>

<template>
  <div class="room-panel-backdrop" role="presentation" @click.self="emit('close')">
    <section class="room-panel" aria-labelledby="create-room-title" role="dialog" aria-modal="true">
      <header class="room-panel-header">
        <div>
          <p class="eyebrow">Create room</p>
          <h2 id="create-room-title">创建{{ selectedGameName }}房间</h2>
        </div>
        <button class="icon-button" type="button" aria-label="关闭创建房间面板" @click="emit('close')">
          ×
        </button>
      </header>

      <div class="room-panel-grid">
        <fieldset>
          <legend>房间类型</legend>
          <div v-if="forcedRoomType" class="locked-room-type">
            <strong>私密邀请房</strong>
            <small>创建后会生成房间码，并发送给当前聊天好友。</small>
          </div>
          <template v-else>
            <label class="segmented-option">
              <input v-model="roomType" type="radio" value="public" />
              <span>
                <strong>大厅公开房</strong>
                <small>展示在大厅，别人可以自由进入。</small>
              </span>
            </label>
            <label class="segmented-option">
              <input v-model="roomType" type="radio" value="private" />
              <span>
                <strong>私密房</strong>
                <small>需要房间码，适合发给朋友。</small>
              </span>
            </label>
          </template>
        </fieldset>

        <fieldset>
          <legend>BO 规则</legend>
          <div class="bo-selector" role="radiogroup" aria-label="选择 BO 规则">
            <label v-for="option in boOptions" :key="option">
              <input v-model="bo" type="radio" :value="option" />
              <span>BO{{ option }}</span>
            </label>
          </div>
        </fieldset>
      </div>

      <div class="room-summary">
        <span>{{ effectiveRoomType === "public" ? "公开房" : "私密房" }}</span>
        <span>BO{{ bo }}</span>
        <span>先赢 {{ winTarget }} 局</span>
      </div>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <footer class="room-panel-actions">
        <button type="button" class="secondary" @click="emit('close')">先不创建</button>
        <button type="button" :disabled="!props.game || props.isSubmitting" @click="handleCreateRoom">
          {{ props.isSubmitting ? "创建中" : "确认创建" }}
        </button>
      </footer>
    </section>
  </div>
</template>
