<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DialogTitle as UiDialogTitle } from '@ui-sdk/vue/dialog'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiDialogTitle :class="cn('text-lg leading-none font-semibold', props.class)">
    <slot />
  </UiDialogTitle>
</template>
