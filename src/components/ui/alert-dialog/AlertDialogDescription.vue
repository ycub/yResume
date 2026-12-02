<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialogDescription as UiAlertDialogDescription } from '@ui-sdk/vue/alert-dialog'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiAlertDialogDescription :class="cn('text-sm text-muted-foreground', props.class)">
    <slot />
  </UiAlertDialogDescription>
</template>
