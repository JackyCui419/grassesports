<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { ProfileUpdateInput, PublicUser } from "../types/auth";
import type { OfficialAvatar } from "../types/lobby";
import type { UserGameStats } from "../types/stats";

const props = defineProps<{
  avatars: OfficialAvatar[];
  errorMessage: string;
  isLoadingStats: boolean;
  isSaving: boolean;
  stats: UserGameStats[];
  statsErrorMessage: string;
  user: PublicUser;
}>();

const emit = defineEmits<{
  refreshStats: [];
  save: [input: ProfileUpdateInput];
}>();

const draftAvatarId = ref(props.user.avatarId);
const draftNickname = ref(props.user.nickname);

watch(
  () => props.user,
  (user) => {
    draftAvatarId.value = user.avatarId;
    draftNickname.value = user.nickname;
  }
);

const currentAvatarUrl = computed(
  () => props.avatars.find((avatar) => avatar.id === props.user.avatarId)?.url ?? ""
);

const totalStats = computed(() => {
  const wins = props.stats.reduce((sum, item) => sum + item.wins, 0);
  const losses = props.stats.reduce((sum, item) => sum + item.losses, 0);
  const totalMatches = wins + losses;

  return {
    losses,
    totalMatches,
    winRate: totalMatches === 0 ? 0 : Math.round((wins / totalMatches) * 100),
    wins
  };
});

const hasChanges = computed(
  () => draftAvatarId.value !== props.user.avatarId || draftNickname.value.trim() !== props.user.nickname
);

const handleSave = () => {
  if (!hasChanges.value) {
    return;
  }

  emit("save", {
    avatarId: draftAvatarId.value,
    nickname: draftNickname.value.trim()
  });
};
</script>

<template>
  <section class="profile-console">
    <header class="profile-hero">
      <div class="profile-card">
        <img v-if="currentAvatarUrl" :src="currentAvatarUrl" alt="" />
        <div>
          <p class="screen-label">PLAYER / CARD</p>
          <h1>{{ user.nickname }}</h1>
          <span>草地电竞小游戏</span>
        </div>
      </div>
      <button type="button" class="secondary" :disabled="isLoadingStats" @click="$emit('refreshStats')">
        {{ isLoadingStats ? "同步中" : "同步战绩" }}
      </button>
    </header>

    <div v-if="errorMessage" class="notice" role="alert">
      <span>{{ errorMessage }}</span>
    </div>

    <div v-if="statsErrorMessage" class="notice" role="alert">
      <span>{{ statsErrorMessage }}</span>
      <button type="button" @click="$emit('refreshStats')">重试</button>
    </div>

    <div class="profile-grid">
      <section class="profile-panel">
        <div class="section-heading">
          <h2>总战绩</h2>
          <span>{{ totalStats.totalMatches }} 局</span>
        </div>
        <div class="profile-metrics">
          <article>
            <span>胜</span>
            <strong>{{ totalStats.wins }}</strong>
          </article>
          <article>
            <span>负</span>
            <strong>{{ totalStats.losses }}</strong>
          </article>
          <article>
            <span>胜率</span>
            <strong>{{ totalStats.winRate }}%</strong>
          </article>
        </div>

        <div class="profile-game-stats">
          <article v-for="item in stats" :key="item.gameId">
            <span>{{ item.gameKey === "rock_paper_scissors" ? "石头剪刀布" : item.gameKey }}</span>
            <strong>{{ item.wins }} 胜 / {{ item.losses }} 负</strong>
            <small>{{ item.winRate }}%</small>
          </article>
        </div>
      </section>

      <section class="profile-panel">
        <div class="section-heading">
          <h2>编辑</h2>
          <span>官方头像</span>
        </div>

        <form class="profile-form" @submit.prevent="handleSave">
          <label>
            昵称
            <input v-model.trim="draftNickname" maxlength="16" minlength="2" type="text" />
          </label>

          <fieldset class="profile-avatar-grid">
            <legend>头像</legend>
            <label v-for="avatar in avatars" :key="avatar.id">
              <input v-model="draftAvatarId" :value="avatar.id" name="profile-avatar" type="radio" />
              <img :src="avatar.url" alt="" />
            </label>
          </fieldset>

          <div class="profile-actions">
            <button type="submit" :disabled="isSaving || !hasChanges || !draftNickname">
              {{ isSaving ? "保存中" : "保存资料" }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </section>
</template>
