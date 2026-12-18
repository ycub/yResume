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
    plain?: boolean
    disabled?: boolean
    class?: HTMLAttributes['class']
  }>(),
  {
    variant: 'outline',
    size: 'sm',
  },
)

const plainClass =
  'inline-flex h-7 items-center rounded px-2 text-[13px] text-[#3f4652] outline-none transition-colors hover:bg-[#e6e9ee] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c7cdd6] data-[open]:bg-[#e6e9ee]'
</script>

<template>
  <UiMenuTrigger v-bind="$attrs" :disabled="disabled">
    <template #render="{ props: partProps }">
      <button
        v-bind="partProps"
        :class="cn(plain ? plainClass : buttonVariants({ variant, size }), props.class)"
      >
        <slot />
      </button>
    </template>
  </UiMenuTrigger>
</template>
