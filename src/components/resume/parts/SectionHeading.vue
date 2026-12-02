<script setup lang="ts">
defineProps<{ id: string; title: string }>()
</script>

<template>
  <h2 class="r-section-h" :id="`heading-${id}`" :data-edit="`sections.${id}.title`">
    {{ title }}
  </h2>
</template>
