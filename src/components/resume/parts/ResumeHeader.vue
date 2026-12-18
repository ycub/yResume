<script setup lang="ts">
import { computed } from 'vue'
import type { ResumeData } from '../../../lib/resume-model'
import { t } from '~/lib/i18n'
import InfoList from './InfoList.vue'

const props = defineProps<{ data: ResumeData }>()
const showPhoto = computed(() => !!props.data.photo)
</script>

<template>
  <header class="r-header" :class="{ 'r-has-photo': showPhoto }">
    <img v-if="showPhoto" class="r-photo" :src="data.photo" :alt="t('照片')" />
    <h1 class="r-name" data-edit="name">{{ data.name || t('姓名') }}</h1>
    <p class="r-role" :class="{ 'r-empty-value': !data.role }" data-edit="role">{{ data.role }}</p>
    <InfoList :data="data" />
  </header>
</template>
