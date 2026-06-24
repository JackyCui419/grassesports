<script setup lang="ts">
import type { OfficialAvatar } from "../types/lobby";

defineProps<{
  avatars: OfficialAvatar[];
}>();
</script>

<template>
  <section class="avatar-strip" aria-labelledby="avatar-strip-title">
    <div class="section-heading">
      <p class="eyebrow">Profile</p>
      <h2 id="avatar-strip-title">官方头像</h2>
    </div>

    <div class="avatar-list">
      <figure v-for="avatar in avatars" :key="avatar.id" class="avatar-option">
        <img :src="avatar.url" :alt="avatar.name" />
        <figcaption>{{ avatar.name }}</figcaption>
      </figure>
    </div>
  </section>
</template>
