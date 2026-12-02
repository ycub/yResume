<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MenuSeparator as UiMenuSeparator } from '@ui-sdk/vue/menu'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiMenuSeparator :class="cn('-mx-1 my-1 h-px bg-border', props.class)" />
</template>
