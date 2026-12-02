<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialogTitle as UiAlertDialogTitle } from '@ui-sdk/vue/alert-dialog'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiAlertDialogTitle :class="cn('text-lg leading-none font-semibold', props.class)">
    <slot />
  </UiAlertDialogTitle>
</template>
