<script setup lang="ts">
import { ChevronDown, ChevronUp, Copy, Trash2, X } from '@lucide/vue'
import { TooltipButton } from '@/components/ui/tooltip'

/** 条目右上角的「上移 / 下移 / 删除」三连，信息项、区块条目、要点共用 */
const props = withDefaults(
  defineProps<{
    canUp?: boolean
    canDown?: boolean
    /** 无障碍名称后缀：「信息」→ 上移信息 / 下移信息 */
    suffix?: string
    /** 只有删除、没有上下移动（如要点列表） */
    move?: boolean
    size?: 'icon-xs' | 'icon-sm'
    removeIcon?: 'trash' | 'x'
    removeLabel?: string
    /** 传入后显示「复制」按钮 */
    copyLabel?: string
  }>(),
  {
    canUp: true,
    canDown: true,
    suffix: '',
    move: true,
    size: 'icon-sm',
    removeIcon: 'trash',
    removeLabel: '删除',
  },
)

const emit = defineEmits<{
  (e: 'up'): void
  (e: 'down'): void
  (e: 'copy'): void
  (e: 'remove'): void
}>()
</script>

<template>
  <div class="flex items-center justify-end gap-0.5">
    <template v-if="move">
      <TooltipButton
        :label="`上移${suffix}`"
        variant="ghost"
        :size="size"
        class="text-muted-foreground"
        :disabled="!canUp"
        @click="emit('up')"
        ><ChevronUp
      /></TooltipButton>
      <TooltipButton
        :label="`下移${suffix}`"
        variant="ghost"
        :size="size"
        class="text-muted-foreground"
        :disabled="!canDown"
        @click="emit('down')"
        ><ChevronDown
      /></TooltipButton>
    </template>
    <TooltipButton
      v-if="copyLabel"
      :label="copyLabel"
      variant="ghost"
      :size="size"
      class="text-muted-foreground"
      @click="emit('copy')"
      ><Copy
    /></TooltipButton>
    <TooltipButton
      :label="removeLabel"
      variant="ghost"
      :size="size"
      class="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      @click="emit('remove')"
      ><Trash2 v-if="removeIcon === 'trash'" /><X v-else />
    </TooltipButton>
  </div>
</template>
