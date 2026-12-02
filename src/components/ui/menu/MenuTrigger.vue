<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MenuTrigger as UiMenuTrigger } from '@ui-sdk/vue/menu'
import { cn } from 'cn'
import type { ButtonVariants } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button'

/** 触发按钮统一用按钮外观；触发器本身的键盘/展开行为来自 MenuTrigger */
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
  <UiMenuTrigger v-bind="$attrs" :disabled="disabled">
    <template #render="{ props: partProps }">
      <button v-bind="partProps" :class="cn(buttonVariants({ variant, size }), props.class)">
        <slot />
      </button>
    </template>
  </UiMenuTrigger>
</template>
