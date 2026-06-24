<script setup lang="ts">
import type { Game } from "../types/lobby";

defineProps<{
  games: Game[];
}>();

defineEmits<{
  createRoom: [game: Game];
}>();
</script>

<template>
  <section class="game-rail" aria-labelledby="game-rail-title">
    <div class="section-heading">
      <p class="eyebrow">Game rail</p>
      <h2 id="game-rail-title">选择小游戏</h2>
    </div>

    <div class="game-track">
      <article
        v-for="game in games"
        :key="game.id"
        class="game-tile"
        :class="{ 'is-live': game.status === 'enabled' }"
      >
        <span class="game-status">{{ game.status === "enabled" ? "可创建房间" : "即将开放" }}</span>
        <h3>{{ game.name }}</h3>
        <p>{{ game.description }}</p>
        <footer>
          <span>{{ game.minPlayers }}v{{ game.maxPlayers }}</span>
          <button
            type="button"
            :disabled="game.status !== 'enabled'"
            @click="$emit('createRoom', game)"
          >
            {{ game.status === "enabled" ? "创建房间" : "锁定" }}
          </button>
        </footer>
      </article>
    </div>
  </section>
</template>
