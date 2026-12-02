<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PopoverTrigger as UiPopoverTrigger } from '@ui-sdk/vue/popover'
import { cn } from 'cn'
import type { ButtonVariants } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button'

/** 弹出层的触发按钮统一用按钮外观；展开/焦点/关闭行为来自 PopoverTrigger */
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
    disabled?: boolean
    class?: HTMLAttributes['class']
  }>(),
  {
    variant: 'outline',
    size: 'sm',
  },
)
</script>

<template>
  <UiPopoverTrigger v-bind="$attrs" :disabled="disabled">
    <template #render="{ props: partProps }">
      <button v-bind="partProps" :class="cn(buttonVariants({ variant, size }), props.class)">
        <slot />
      </button>
    </template>
  </UiPopoverTrigger>
</template>
