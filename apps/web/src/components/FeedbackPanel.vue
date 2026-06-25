<script setup lang="ts">
import { reactive } from "vue";
import type { CreateFeedbackInput, FeedbackCategory } from "../types/feedback";

defineProps<{
  errorMessage: string;
  isSubmitting: boolean;
  successMessage: string;
}>();

const emit = defineEmits<{
  close: [];
  submit: [input: CreateFeedbackInput];
}>();

const formState = reactive<{
  category: FeedbackCategory;
  contact: string;
  content: string;
}>({
  category: "mobile",
  contact: "",
  content: ""
});

const categoryOptions: Array<{ label: string; value: FeedbackCategory }> = [
  { label: "手机体验", value: "mobile" },
  { label: "功能问题", value: "bug" },
  { label: "对战异常", value: "match" },
  { label: "聊天邀请", value: "chat" },
  { label: "其他", value: "other" }
];

const submit = () => {
  const content = formState.content.trim();

  if (content.length < 5) {
    return;
  }

  emit("submit", {
    category: formState.category,
    contact: formState.contact.trim() || undefined,
    content,
    pagePath: window.location.pathname
  });
};
</script>

<template>
  <section class="feedback-backdrop" aria-labelledby="feedback-title" role="dialog" aria-modal="true">
    <form class="feedback-panel" @submit.prevent="submit">
      <div class="feedback-stripe" aria-hidden="true"></div>
      <header class="feedback-header">
        <div>
          <p class="screen-label">TRIAL FEEDBACK</p>
          <h2 id="feedback-title">反馈问题</h2>
        </div>
        <button class="icon-button" type="button" aria-label="关闭反馈" @click="$emit('close')">×</button>
      </header>

      <label>
        <span>类型</span>
        <select v-model="formState.category">
          <option v-for="option in categoryOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>

      <label>
        <span>问题</span>
        <textarea
          v-model="formState.content"
          maxlength="800"
          placeholder="比如：手机流量下加入房间后一直停在等待中。"
          rows="5"
        ></textarea>
      </label>

      <label>
        <span>联系方式</span>
        <input v-model="formState.contact" maxlength="120" placeholder="选填" type="text" />
      </label>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      <p v-if="successMessage" class="form-success" role="status">{{ successMessage }}</p>

      <div class="feedback-actions">
        <button class="secondary" type="button" @click="$emit('close')">关闭</button>
        <button type="submit" :disabled="isSubmitting || formState.content.trim().length < 5">
          {{ isSubmitting ? "提交中" : "提交反馈" }}
        </button>
      </div>
    </form>
  </section>
</template>
