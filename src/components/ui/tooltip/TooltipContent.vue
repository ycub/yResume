<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TooltipContent as UiTooltipContent } from '@ui-sdk/vue/tooltip'
import { cn } from 'cn'

const props = defineProps<{
  side?: 'top' | 'bottom' | 'left' | 'right'
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiTooltipContent
    :side="props.side"
    :side-offset="6"
    :class="
      cn(
        'z-50 rounded-md bg-[#111827] px-2 py-1 text-[11px] leading-none text-white shadow-md',
        'origin-(--transform-origin) transition-[opacity,scale] duration-100',
        'data-[starting-style]:scale-95 data-[starting-style]:opacity-0',
        'data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
        props.class,
      )
    "
  >
    <slot />
  </UiTooltipContent>
</template>
