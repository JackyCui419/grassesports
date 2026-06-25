<script setup lang="ts">
import type { AdminOverview } from "../types/admin";
import type { OfficialAvatar, RoomStatus, RoomType } from "../types/lobby";

const props = defineProps<{
  avatars: OfficialAvatar[];
  errorMessage: string;
  isLoading: boolean;
  overview: AdminOverview | null;
}>();

defineEmits<{
  refresh: [];
}>();

const avatarUrl = (avatarId: string): string =>
  props.avatars.find((avatar) => avatar.id === avatarId)?.url ?? "";

const formatTime = (value: string | null): string => {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit"
  }).format(new Date(value));
};

const roomStatusLabel: Record<RoomStatus, string> = {
  closed: "已关闭",
  ended: "已结束",
  playing: "对战中",
  waiting: "等待中"
};

const roomTypeLabel: Record<RoomType, string> = {
  private: "私密",
  public: "公开"
};

const feedbackCategoryLabel = {
  bug: "功能问题",
  chat: "聊天邀请",
  match: "对战异常",
  mobile: "手机体验",
  other: "其他"
} as const;
</script>

<template>
  <section class="admin-console">
    <header class="admin-hero">
      <div>
        <p class="screen-label">OPS / LIVE</p>
        <h1>管理控制台</h1>
      </div>
      <button type="button" :disabled="isLoading" @click="$emit('refresh')">
        {{ isLoading ? "刷新中" : "刷新" }}
      </button>
    </header>

    <div v-if="errorMessage" class="notice" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" @click="$emit('refresh')">重试</button>
    </div>

    <div class="admin-metrics">
      <article>
        <span>用户</span>
        <strong>{{ overview?.totalUsers ?? 0 }}</strong>
      </article>
      <article>
        <span>房间</span>
        <strong>{{ overview?.totalRooms ?? 0 }}</strong>
      </article>
      <article>
        <span>等待</span>
        <strong>{{ overview?.roomCounts.waiting ?? 0 }}</strong>
      </article>
      <article>
        <span>对战</span>
        <strong>{{ overview?.roomCounts.playing ?? 0 }}</strong>
      </article>
      <article>
        <span>公开 / 私密</span>
        <strong>{{ overview?.roomTypeCounts.public ?? 0 }} / {{ overview?.roomTypeCounts.private ?? 0 }}</strong>
      </article>
      <article>
        <span>反馈</span>
        <strong>{{ overview?.feedback.length ?? 0 }}</strong>
      </article>
    </div>

    <div class="admin-grid">
      <section class="admin-panel">
        <div class="section-heading">
          <h2>用户</h2>
          <span>{{ overview?.users.length ?? 0 }} 人</span>
        </div>

        <div v-if="!overview?.users.length" class="admin-empty">暂无用户</div>
        <div v-else class="admin-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>昵称</th>
                <th>胜</th>
                <th>负</th>
                <th>胜率</th>
                <th>注册</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="user in overview.users" :key="user.id">
                <td>
                  <span class="admin-user-cell">
                    <img v-if="avatarUrl(user.avatarId)" :src="avatarUrl(user.avatarId)" alt="" />
                    <b>{{ user.nickname }}</b>
                  </span>
                </td>
                <td>{{ user.totalWins }}</td>
                <td>{{ user.totalLosses }}</td>
                <td>{{ user.totalWinRate }}%</td>
                <td>{{ formatTime(user.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="admin-panel">
        <div class="section-heading">
          <h2>房间</h2>
          <span>{{ overview?.rooms.length ?? 0 }} 间</span>
        </div>

        <div v-if="!overview?.rooms.length" class="admin-empty">暂无房间</div>
        <div v-else class="admin-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>房间</th>
                <th>类型</th>
                <th>状态</th>
                <th>规则</th>
                <th>玩家</th>
                <th>创建</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="room in overview.rooms" :key="room.id">
                <td>
                  <b>{{ room.gameName }}</b>
                  <small>#{{ room.id.slice(0, 8) }}</small>
                </td>
                <td>{{ roomTypeLabel[room.roomType] }}</td>
                <td>
                  <span class="status-dot" :class="room.status">{{ roomStatusLabel[room.status] }}</span>
                </td>
                <td>BO{{ room.config.bo }}</td>
                <td>{{ room.currentPlayers }} / {{ room.maxPlayers }}</td>
                <td>{{ formatTime(room.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="admin-panel admin-feedback-panel">
      <div class="section-heading">
        <h2>最近反馈</h2>
        <span>{{ overview?.feedback.length ?? 0 }} 条</span>
      </div>

      <div v-if="!overview?.feedback.length" class="admin-empty">暂无反馈</div>
      <div v-else class="feedback-list">
        <article v-for="item in overview.feedback" :key="item.id" class="feedback-item">
          <div class="feedback-item-head">
            <span>{{ feedbackCategoryLabel[item.category] }}</span>
            <time>{{ formatTime(item.createdAt) }}</time>
          </div>
          <p>{{ item.content }}</p>
          <footer>
            <b>{{ item.user?.nickname ?? "已删除用户" }}</b>
            <span>{{ item.pagePath }}</span>
            <span v-if="item.contact">{{ item.contact }}</span>
          </footer>
        </article>
      </div>
    </section>
  </section>
</template>
