<template>
  <div class="in-progress-action">
    <font-awesome-icon
      :icon="['fas', 'spinner']"
      class="fa-btn fa-spin" />
    {{textContent}}
  </div>
</template>

<script setup lang="ts">
defineProps<{
  textContent: string,
}>()
</script>
