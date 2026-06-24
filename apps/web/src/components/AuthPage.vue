<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { AuthCredentials, RegisterInput } from "../types/auth";
import type { OfficialAvatar } from "../types/lobby";

const props = defineProps<{
  avatars: OfficialAvatar[];
  errorMessage: string;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  login: [input: AuthCredentials];
  register: [input: RegisterInput];
}>();

const mode = ref<"login" | "register">("login");
const nickname = ref("");
const password = ref("");
const selectedAvatarId = ref("avatar-01");

const title = computed(() => (mode.value === "login" ? "登录草地电竞" : "注册草地电竞"));
const submitLabel = computed(() => (mode.value === "login" ? "登录" : "注册并进入"));

watch(
  () => props.avatars,
  (avatars) => {
    if (avatars[0] && !avatars.some((avatar) => avatar.id === selectedAvatarId.value)) {
      selectedAvatarId.value = avatars[0].id;
    }
  },
  { immediate: true }
);

const submit = () => {
  const baseInput = {
    nickname: nickname.value.trim(),
    password: password.value
  };

  if (mode.value === "login") {
    emit("login", baseInput);
    return;
  }

  emit("register", {
    ...baseInput,
    avatarId: selectedAvatarId.value
  });
};
</script>

<template>
  <main class="auth-shell">
    <section class="auth-panel" aria-labelledby="auth-title">
      <div class="auth-intro">
        <span class="brand-mark">BO</span>
        <p class="eyebrow">Grass esports</p>
        <h1 id="auth-title">{{ title }}</h1>
        <p>先登录，再进大厅。MVP 阶段不开放游客模式。</p>
      </div>

      <div class="auth-tabs" role="tablist" aria-label="登录注册切换">
        <button
          type="button"
          :class="{ active: mode === 'login' }"
          @click="mode = 'login'"
        >
          登录
        </button>
        <button
          type="button"
          :class="{ active: mode === 'register' }"
          @click="mode = 'register'"
        >
          注册
        </button>
      </div>

      <form class="auth-form" @submit.prevent="submit">
        <label>
          昵称
          <input v-model="nickname" autocomplete="username" maxlength="16" minlength="2" required />
        </label>

        <label>
          密码
          <input
            v-model="password"
            autocomplete="current-password"
            maxlength="32"
            minlength="6"
            required
            type="password"
          />
        </label>

        <fieldset v-if="mode === 'register'" class="auth-avatar-field">
          <legend>选择官方头像</legend>
          <div class="auth-avatar-grid">
            <label v-for="avatar in avatars" :key="avatar.id">
              <input v-model="selectedAvatarId" type="radio" :value="avatar.id" />
              <img :src="avatar.url" :alt="avatar.name" />
            </label>
          </div>
        </fieldset>

        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

        <button type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "处理中" : submitLabel }}
        </button>
      </form>
    </section>
  </main>
</template>
