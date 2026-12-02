<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toggle } from '@ui-sdk/vue/toggle'
import { cn } from 'cn'
import { inject } from 'vue'
import type { ToggleGroupStyle, ToggleVariants } from '.'
import { toggleVariants } from '.'

const props = defineProps<{
  value: string
  disabled?: boolean
  variant?: ToggleVariants['variant']
  size?: ToggleVariants['size']
  class?: HTMLAttributes['class']
}>()

const context = inject<ToggleGroupStyle>('toggleGroupStyle', {})
</script>

<template>
  <Toggle
    data-slot="toggle-group-item"
    :value="value"
    :disabled="disabled"
    :class="
      cn(
        toggleVariants({
          variant: context.variant ?? variant,
          size: context.size ?? size,
        }),
        'relative w-auto min-w-0 shrink-0 px-3',
        'first:rounded-l-md first:rounded-r-none last:rounded-l-none last:rounded-r-md',
        '[&:not(:first-child)]:-ml-px',
        'hover:z-10 focus-visible:z-10 data-[pressed]:z-10',
        props.class,
      )
    "
  >
    <slot />
  </Toggle>
</template>
