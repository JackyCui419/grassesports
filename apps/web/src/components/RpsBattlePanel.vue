<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import type { PublicUser } from "../types/auth";
import type { RpsChoice, RpsMatchState, RpsRoundOutcome } from "../types/rps";
import type { UserGameStats } from "../types/stats";

const props = defineProps<{
  currentUser: PublicUser;
  isCreatingNextRoom: boolean;
  isLoadingStats: boolean;
  stats: UserGameStats[];
  statsErrorMessage: string;
  socketStatus: string;
  state: RpsMatchState;
}>();

defineEmits<{
  choose: [choice: RpsChoice];
  createNextRoom: [];
  returnToLobby: [];
}>();

const now = ref(Date.now());
const timer = window.setInterval(() => {
  now.value = Date.now();
}, 250);

onBeforeUnmount(() => {
  window.clearInterval(timer);
});

const choices: Array<{ label: string; value: RpsChoice }> = [
  { label: "石头", value: "rock" },
  { label: "剪刀", value: "scissors" },
  { label: "布", value: "paper" }
];

const currentPlayer = computed(() =>
  props.state.players.host.userId === props.currentUser.id
    ? props.state.players.host
    : props.state.players.guest
);

const opponentPlayer = computed(() =>
  props.state.players.host.userId === props.currentUser.id
    ? props.state.players.guest
    : props.state.players.host
);

const secondsLeft = computed(() => {
  if (!props.state.roundDeadlineAt || props.state.phase !== "choosing") {
    return 0;
  }

  return Math.max(0, Math.ceil((new Date(props.state.roundDeadlineAt).getTime() - now.value) / 1000));
});

const canChoose = computed(() => props.state.phase === "choosing" && !currentPlayer.value?.hasChosen);

const choiceLabel = (choice: RpsChoice | null) => {
  if (choice === "rock") {
    return "石头";
  }

  if (choice === "scissors") {
    return "剪刀";
  }

  if (choice === "paper") {
    return "布";
  }

  return "未出";
};

const outcomeText = (outcome: RpsRoundOutcome) => {
  const isHost = props.state.players.host.userId === props.currentUser.id;

  if (outcome === "draw") {
    return "本回合平局";
  }

  if (outcome === "void") {
    return "双方超时，本回合作废";
  }

  const currentWon =
    (outcome === "host_win" && isHost) ||
    (outcome === "guest_win" && !isHost);

  return currentWon ? "你赢下本回合" : "对手赢下本回合";
};

const finalText = computed(() => {
  if (!props.state.finalResult) {
    return "";
  }

  return props.state.finalResult.winnerUserId === props.currentUser.id ? "你赢下整场" : "你输掉整场";
});

const currentGameStats = computed(() =>
  props.stats.find((stats) => stats.gameKey === props.state.room.gameKey)
);
</script>

<template>
  <section class="rps-panel" aria-labelledby="rps-panel-title">
    <header class="rps-panel-header">
      <div>
        <p class="eyebrow">Rock paper scissors</p>
        <h2 id="rps-panel-title">第 {{ state.round }} 回合</h2>
      </div>
      <div class="socket-pill" :class="socketStatus">
        {{ socketStatus === "connected" ? "实时连接" : "连接中" }}
      </div>
    </header>

    <div class="rps-scoreboard">
      <div>
        <span>{{ state.players.host.nickname }}</span>
        <strong>{{ state.players.host.score }}</strong>
        <small>{{ state.players.host.connected ? "在线" : "离线" }}</small>
      </div>
      <div>
        <span>{{ state.players.guest?.nickname ?? "等待对手" }}</span>
        <strong>{{ state.players.guest?.score ?? 0 }}</strong>
        <small>{{ state.players.guest?.connected ? "在线" : "离线" }}</small>
      </div>
    </div>

    <div v-if="state.phase === 'waiting'" class="rps-status-card">
      <strong>等待双方连接</strong>
      <p>两边都进入房间后自动开始第一回合。</p>
    </div>

    <div v-else-if="state.phase === 'choosing'" class="rps-arena">
      <div class="round-timer">
        <span>倒计时</span>
        <strong>{{ secondsLeft }}</strong>
      </div>
      <div class="rps-choice-grid">
        <button
          v-for="choice in choices"
          :key="choice.value"
          type="button"
          :disabled="!canChoose"
          @click="$emit('choose', choice.value)"
        >
          {{ choice.label }}
        </button>
      </div>
      <p>{{ currentPlayer?.hasChosen ? "已出拳，等待对手。" : "选择一个手势。" }}</p>
    </div>

    <div v-else-if="state.phase === 'round_result' && state.lastRound" class="rps-status-card">
      <strong>{{ outcomeText(state.lastRound.outcome) }}</strong>
      <p>
        房主：{{ choiceLabel(state.lastRound.hostChoice) }} / 对手：{{ choiceLabel(state.lastRound.guestChoice) }}
      </p>
    </div>

    <div v-else-if="state.phase === 'finished'" class="rps-status-card final">
      <strong>{{ finalText }}</strong>
      <p>
        最终比分 {{ state.players.host.score }} : {{ state.players.guest?.score ?? 0 }}
        <span v-if="state.finalResult?.reason === 'disconnect'">，对手断开导致结算。</span>
      </p>
      <div class="final-stats-strip">
        <span v-if="isLoadingStats">正在同步总战绩</span>
        <span v-else-if="statsErrorMessage">{{ statsErrorMessage }}</span>
        <template v-else-if="currentGameStats">
          <span>{{ currentGameStats.wins }} 胜</span>
          <span>{{ currentGameStats.losses }} 负</span>
          <span>{{ currentGameStats.winRate }}% 胜率</span>
        </template>
      </div>
      <div class="final-action-row">
        <button type="button" :disabled="isCreatingNextRoom" @click="$emit('createNextRoom')">
          {{ isCreatingNextRoom ? "创建中" : "同规则开新房" }}
        </button>
        <button type="button" class="secondary-button" @click="$emit('returnToLobby')">返回大厅</button>
      </div>
    </div>

    <p class="rps-footnote">
      {{ opponentPlayer?.nickname ?? "对手" }}{{ opponentPlayer?.hasChosen ? " 已出拳" : " 未出拳" }}
    </p>
  </section>
</template>
