<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DialogDescription as UiDialogDescription } from '@ui-sdk/vue/dialog'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiDialogDescription :class="cn('text-sm text-muted-foreground', props.class)">
    <slot />
  </UiDialogDescription>
</template>
