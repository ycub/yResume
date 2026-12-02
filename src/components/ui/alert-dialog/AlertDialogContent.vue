<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AlertDialogBackdrop,
  AlertDialogContent as UiAlertDialogContent,
} from '@ui-sdk/vue/alert-dialog'
import { cn } from 'cn'
import { popupBackdropClass, popupPanelClass } from '@/components/ui/popup-surface'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <AlertDialogBackdrop :class="popupBackdropClass" />
  <UiAlertDialogContent v-bind="$attrs" :class="cn(popupPanelClass, props.class)">
    <slot />
  </UiAlertDialogContent>
</template>
