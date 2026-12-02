<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tooltip, TooltipTrigger } from '@ui-sdk/vue/tooltip'
import { buttonVariants, type ButtonVariants } from '@/components/ui/button'
import { cn } from 'cn'
import TooltipContent from './TooltipContent.vue'

// 图标按钮 + 悬停/聚焦提示：label 同时作为无障碍名称。
// 触发器用原生 button（同 MenuTrigger），避免 ui-sdk Button 的 action 收到合并后的 onClick 数组。
// 禁用时不套 Tooltip：禁用按钮键盘不可达，提示无意义，且会触发 ui-sdk 的告警。
const props = withDefaults(
  defineProps<{
    label: string
    side?: 'top' | 'bottom' | 'left' | 'right'
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
    disabled?: boolean
    class?: HTMLAttributes['class']
  }>(),
  { variant: 'outline', size: 'sm', side: 'bottom' },
)

const emit = defineEmits<{ (e: 'click', ev: MouseEvent): void }>()
</script>

<template>
  <button
    v-if="disabled"
    type="button"
    disabled
    :aria-label="label"
    :class="cn(buttonVariants({ variant, size }), props.class)"
  >
    <slot />
  </button>
  <Tooltip v-else>
    <TooltipTrigger>
      <template #render="{ props: partProps }">
        <button
          v-bind="partProps"
          type="button"
          :aria-label="label"
          :class="cn(buttonVariants({ variant, size }), props.class)"
          @click="(ev: MouseEvent) => emit('click', ev)"
        >
          <slot />
        </button>
      </template>
    </TooltipTrigger>
    <TooltipContent :side="side">{{ label }}</TooltipContent>
  </Tooltip>
</template>
