<script setup lang="ts">
import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from '@lucide/vue'
import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/vue/toast'
import { t } from '~/lib/i18n'

/** 通知区：图标随 toast 类型变化，文字与动作由 ui-sdk 的 Toast 部件渲染 */
const ICONS = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  error: OctagonX,
  loading: Loader2,
} as const
</script>

<template>
  <ToastRegion
    :aria-label="t('通知')"
    side="bottom"
    align="end"
    class="pointer-events-none z-[70] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2 p-4"
  >
    <template #default="{ toast }">
      <Toast
        class="pointer-events-auto flex w-full items-center gap-2.5 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0"
      >
        <component
          :is="ICONS[toast.type as keyof typeof ICONS]"
          v-if="toast.type !== 'default'"
          class="size-4 shrink-0"
          :class="{
            'text-emerald-600': toast.type === 'success',
            'text-amber-600': toast.type === 'warning',
            'text-destructive': toast.type === 'error',
            'text-[#6b7280]': toast.type === 'info',
            'animate-spin': toast.type === 'loading',
          }"
          aria-hidden="true"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <ToastTitle class="font-medium" />
          <ToastDescription class="text-xs text-muted-foreground empty:hidden" />
        </div>
        <ToastAction
          v-if="toast.action"
          class="shrink-0 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground"
        />
      </Toast>
    </template>
  </ToastRegion>
</template>
