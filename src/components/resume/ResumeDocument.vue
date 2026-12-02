<script setup lang="ts">
import { computed } from 'vue'
import type { ResumeData } from '../../lib/resume-model'
import { githubHandleOf } from '../../lib/resume-model'
import { resolveTheme } from '../../lib/resume-theme'
import ResumeBody from './ResumeBody.vue'
import ContributionsChart from './parts/ContributionsChart.vue'

const props = defineProps<{ data: ResumeData; contrib?: any }>()
const resolved = computed(() => resolveTheme(props.data.theme))
const handle = computed(() => githubHandleOf(props.data))
</script>

<template>
  <ResumeBody :data="data">
    <template #contrib>
      <ContributionsChart
        v-if="handle && contrib && resolved.showContrib"
        :user="handle"
        :days="contrib.days"
        :total="contrib.total"
      />
      <slot name="contrib" />
    </template>
  </ResumeBody>
</template>
