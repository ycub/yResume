<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Button as UiButton } from '@ui-sdk/vue/button'
import { cn } from 'cn'
import type { ButtonVariants } from '.'
import { buttonVariants } from '.'

/** 统一的按钮外观；行为（pending / disabled / 键盘）来自 @ui-sdk/vue 的 Button */
const props = withDefaults(
  defineProps<{
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
    class?: HTMLAttributes['class']
    disabled?: boolean
    type?: 'button' | 'reset' | 'submit'
  }>(),
  {
    type: 'button',
  },
)
</script>

<template>
  <UiButton
    data-slot="button"
    :disabled="disabled"
    :type="type"
    :class="cn(buttonVariants({ variant, size }), props.class)"
  >
    <slot />
  </UiButton>
</template>
