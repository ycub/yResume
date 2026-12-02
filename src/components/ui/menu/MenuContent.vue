<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MenuContent as UiMenuContent } from '@ui-sdk/vue/menu'
import { cn } from 'cn'

const props = withDefaults(
  defineProps<{
    side?: 'top' | 'right' | 'bottom' | 'left' | 'start' | 'end'
    align?: 'start' | 'center' | 'end'
    sideOffset?: number
    class?: HTMLAttributes['class']
  }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <UiMenuContent
    :side="side"
    :align="align"
    :side-offset="sideOffset"
    :class="
      cn(
        'z-50 min-w-32 rounded-md border border-[#e3e5e8] bg-popover p-1 text-popover-foreground shadow-md',
        'origin-(--transform-origin) transition-[opacity,scale] duration-150',
        'data-[starting-style]:scale-95 data-[starting-style]:opacity-0',
        'data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
        props.class,
      )
    "
  >
    <slot />
  </UiMenuContent>
</template>
