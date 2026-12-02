<script setup lang="ts">
import type { ResumeData } from '../../../lib/resume-model'
import RichText from './RichText.vue'

defineProps<{ data: ResumeData }>()
</script>

<template>
  <div class="r-summary r-prose" :class="{ 'r-empty-value': !data.summary }">
    <p :class="{ 'r-empty-value': !data.summary }" data-edit="summary">
      <RichText :text="data.summary" />
    </p>
  </div>
</template>
