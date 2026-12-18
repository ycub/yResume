<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DialogBackdrop, DialogClose, DialogContent as UiDialogContent } from '@ui-sdk/vue/dialog'
import { X } from '@lucide/vue'
import { cn } from 'cn'
import { popupBackdropClass, popupPanelClass } from '@/components/ui/popup-surface'
import { t } from '~/lib/i18n'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    showCloseButton?: boolean
    initialFocus?: 'auto' | 'content' | 'none'
  }>(),
  {
    showCloseButton: true,
  },
)
</script>

<template>
  <DialogBackdrop :class="popupBackdropClass" />
  <UiDialogContent
    v-bind="$attrs"
    :initial-focus="initialFocus"
    :class="cn(popupPanelClass, props.class)"
  >
    <slot />

    <DialogClose
      v-if="showCloseButton"
      :aria-label="t('关闭')"
      class="absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none"
    >
      <X class="size-4" />
    </DialogClose>
  </UiDialogContent>
</template>
